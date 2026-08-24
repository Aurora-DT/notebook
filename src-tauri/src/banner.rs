//! 悬浮旗子（速记入口）：半透明便签旗子，常驻屏幕右边缘。
//!
//! 相对 Electron 版的改动（见 TAURI_MIGRATION.md §7）：
//! - 去掉主进程对鼠标"全局"位置的轮询（Tauri 无内置全局光标 API）。
//!   展开/收起改为渲染层 `mouseenter/mouseleave` 驱动，调用本模块命令做位移动画；
//! - 拖动改由渲染层指针事件自算位移增量，逐步 `banner_move` 跟随（X 锁定展开位）。
//!
//! 本模块只负责：旗子窗口的创建/销毁/配置同步，以及位置动画与坐标计算。

use std::sync::Mutex;
use std::time::Duration;

use tauri::{AppHandle, Emitter, LogicalPosition, Manager, Position, State, WebviewUrl, WebviewWindowBuilder, Window};

use crate::commands::state::{AppState, EVT_NOTE};
use crate::db::debounce::spawn_background;
use crate::db::models::{AppConfig, NoteChangePayload, NoteCreate};

/// 旗子窗口 label
pub const BANNER_LABEL: &str = "banner";

/// 旗子窗口尺寸（逻辑 px，给 SVG 旋转留 padding）
const BANNER_W: f64 = 34.0;
const BANNER_H: f64 = 50.0;
/// 半插时露出的宽度（窗口宽度的一半）
const PEEK_W: f64 = 17.0;
/// 展开/收起动画步进与间隔（对应 Electron ANIM_STEP / ANIM_INTERVAL_MS）
const ANIM_STEP: f64 = 2.0;
const ANIM_INTERVAL: Duration = Duration::from_millis(8);
/// 速记新窗口的最小便签尺寸（对应 Electron MINIMAL_NOTE_WINDOW_SIZE）
const QUICK_WIN_W: f64 = 320.0;
const QUICK_WIN_H: f64 = 260.0;

/// 旗子位置状态（全部逻辑坐标，由本模块独占写）。
struct BannerState {
    /// 当前窗口左上角 X
    x: f64,
    /// 当前窗口左上角 Y
    y: f64,
    /// 是否正在拖动（拖动期间禁止 hover 展开/收起的位移动画）
    dragging: bool,
    /// 动画令牌：每启动一个新动画 +1，旧动画据此自灭，避免与拖动冲突
    anim: u64,
}

static STATE: Mutex<BannerState> = Mutex::new(BannerState { x: 0.0, y: 0.0, dragging: false, anim: 0 });

/// 主显示器 work area（工作区，排除任务栏）的逻辑坐标 (x, y, w, h)。
fn work_area(window: &Window) -> Option<(f64, f64, f64, f64)> {
    let mon = window.primary_monitor().ok().flatten()?;
    let scale = mon.scale_factor();
    let r = mon.work_area();
    Some((
        r.position.x as f64 / scale,
        r.position.y as f64 / scale,
        r.size.width as f64 / scale,
        r.size.height as f64 / scale,
    ))
}

/// 收起位（半插屏幕右边缘外）
fn collapsed_x(wa: (f64, f64, f64, f64)) -> f64 {
    wa.0 + wa.2 - PEEK_W
}
/// 展开位（全部露出在屏幕内）
fn expanded_x(wa: (f64, f64, f64, f64)) -> f64 {
    wa.0 + wa.2 - BANNER_W
}
/// 拖动时把 Y 限制在工作区内
fn clamp_y(y: f64, wa: (f64, f64, f64, f64)) -> f64 {
    y.clamp(wa.1, wa.1 + wa.3 - BANNER_H)
}

fn set_pos(window: &Window, x: f64, y: f64) -> tauri::Result<()> {
    window.set_position(Position::Logical(LogicalPosition::new(x, y)))
}

/// 平滑把 X 动画到 `target`（Y 保持当前值）。启动即提升动画令牌以取代前置动画。
fn animate_x(window: &Window, target: f64) {
    let token = {
        let mut s = STATE.lock().unwrap();
        s.anim += 1;
        s.anim
    };
    let from = STATE.lock().unwrap().x;
    if (from - target).abs() < 0.5 {
        let mut s = STATE.lock().unwrap();
        s.x = target;
        return;
    }
    let step = if target > from { ANIM_STEP } else { -ANIM_STEP };
    let app = window.app_handle().clone();
    let label = window.label().to_string();

    spawn_background(async move {
        let mut current = STATE.lock().unwrap().x;
        loop {
            {
                let s = STATE.lock().unwrap();
                if s.anim != token {
                    return; // 已被新的展开/收起/拖动取代
                }
            }
            current += step;
            let done = (step > 0.0 && current >= target) || (step < 0.0 && current <= target);
            if done {
                current = target;
            }
            let y = STATE.lock().unwrap().y;
            if let Some(w) = app.get_webview_window(&label) {
                let _ = w.set_position(Position::Logical(LogicalPosition::new(current, y)));
            }
            {
                let mut s = STATE.lock().unwrap();
                s.x = current;
            }
            if done {
                break;
            }
            tokio::time::sleep(ANIM_INTERVAL).await;
        }
    });
}

/// 创建旗子窗口（已存在则不动）。
pub fn create_banner_window(app: &AppHandle) -> tauri::Result<()> {
    if app.get_webview_window(BANNER_LABEL).is_some() {
        return Ok(());
    }
    let win = WebviewWindowBuilder::new(app, BANNER_LABEL, WebviewUrl::App("banner.html".into()))
        .title("悬浮旗子")
        .inner_size(BANNER_W, BANNER_H)
        .min_inner_size(BANNER_W, BANNER_H)
        .resizable(false)
        .maximizable(false)
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .shadow(false)
        .focused(false)
        .visible(false)
        .build()?;

    // 先确保可见：primary_monitor 在启动早期可能尚未就绪返回失败，
    // 若据它定位会失败并提前返回，导致旗子永久隐藏（需手动开关才重建）。
    // 因此这里无论如何先 show，再用 monitor 精确定位，查询失败则落兜底坐标
    // （位置会在首次拖动/展开时用 work_area 自动校正到屏幕边缘）。
    let _ = win.show();

    let (x, y) = match win.primary_monitor().ok().flatten() {
        Some(mon) => {
            let scale = mon.scale_factor();
            let r = mon.work_area();
            (
                (r.position.x as f64 + r.size.width as f64) / scale - PEEK_W,
                (r.position.y as f64 + r.size.height as f64 / 2.0) / scale - BANNER_H / 2.0,
            )
        }
        None => (0.0, 0.0),
    };
    {
        let mut s = STATE.lock().unwrap();
        s.x = x;
        s.y = y;
    }
    let _ = win.set_position(Position::Logical(LogicalPosition::new(x, y)));
    Ok(())
}

/// 销毁旗子窗口。
pub fn destroy_banner_window(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(BANNER_LABEL) {
        let _ = w.destroy();
    }
}

/// 按配置同步速记入口：showQuickNote 是否显示悬浮旗子。
/// 启动时与配置变更时调用。
pub async fn sync_banner(app: &AppHandle, cfg: &AppConfig) -> tauri::Result<bool> {
    if cfg.show_quick_note {
        create_banner_window(app)?;
        Ok(true)
    } else {
        destroy_banner_window(app);
        Ok(false)
    }
}

/// 展开（全部露出）——渲染层 mouseenter 时调用。
#[tauri::command]
pub fn banner_expand(window: Window) -> Result<bool, String> {
    let Some(wa) = work_area(&window) else { return Ok(false) };
    animate_x(&window, expanded_x(wa));
    Ok(true)
}

/// 收起（半插）——渲染层 mouseleave 时调用。
#[tauri::command]
pub fn banner_collapse(window: Window) -> Result<bool, String> {
    let Some(wa) = work_area(&window) else { return Ok(false) };
    animate_x(&window, collapsed_x(wa));
    Ok(true)
}

/// 开始拖动：X 锁在展开位，Y 不变；取消进行中的位移动画。
#[tauri::command]
pub fn banner_drag_start(window: Window) -> Result<bool, String> {
    let Some(wa) = work_area(&window) else { return Ok(false) };
    let x = expanded_x(wa);
    let y = {
        let mut s = STATE.lock().unwrap();
        s.anim += 1; // 取消可能正在进行的展开/收起动画
        s.dragging = true;
        s.x = x;
        s.y
    };
    let _ = set_pos(&window, x, y);
    Ok(true)
}

/// 按增量位移跟随鼠标（X 保持展开位，仅 Y 移动）。`delta_y` 为逻辑像素增量。
#[tauri::command]
pub fn banner_move(window: Window, delta_y: f64) -> Result<bool, String> {
    let Some(wa) = work_area(&window) else { return Ok(false) };
    let new_y = {
        let mut s = STATE.lock().unwrap();
        s.y = clamp_y(s.y + delta_y, wa);
        s.y
    };
    let x = STATE.lock().unwrap().x;
    let _ = set_pos(&window, x, new_y);
    Ok(true)
}

/// 结束拖动：收起（滑回边缘半插），恢复 hover 控制。
#[tauri::command]
pub fn banner_drag_end(window: Window) -> Result<bool, String> {
    {
        let mut s = STATE.lock().unwrap();
        s.dragging = false;
    }
    if let Some(wa) = work_area(&window) {
        animate_x(&window, collapsed_x(wa));
    }
    Ok(true)
}

/// 点击旗子：新建一条「速记」笔记（置顶与否由配置 quickNotePinned 决定）
/// 并打开最小便签尺寸的独立窗口（对应 Electron MINIMAL_NOTE_WINDOW_SIZE）。
#[tauri::command]
pub async fn banner_click(app: AppHandle, state: State<'_, AppState>) -> Result<bool, String> {
    let cfg = state.config.get_config().await;
    let pinned = cfg.quick_note_pinned;
    let note = state
        .notes
        .create_note(&NoteCreate {
            title: Some("速记".into()),
            pinned: Some(pinned),
            ..Default::default()
        })
        .await;
    let _ = app.emit(EVT_NOTE, NoteChangePayload::create(note.clone()));
    let _ = state
        .windows
        .open_note_window(&app, &note.id, pinned, QUICK_WIN_W, QUICK_WIN_H);
    Ok(true)
}