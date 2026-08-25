//! 数据模型（对应原 `src/shared/types.ts` + `src/shared/config/schema.ts`）
//!
//! 策略：渲染层仍以 schema.ts 为 TS 类型/UI 元数据的单一事实来源；
//! Rust 端用同名同结构序列化以兼容旧磁盘数据，并在 `config.rs` 复刻
//! resolveConfig 的「版本迁移 + 缺省补默认值 + 校验」规则，双端保持同步。

use serde::{Deserialize, Serialize};

/// 当前配置结构版本（与 TS CONFIG_VERSION 保持一致）
pub const CONFIG_VERSION: u32 = 2;

// =============================================================
// 笔记 / 笔记本
// =============================================================

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Note {
    pub id: String,
    pub title: String,
    pub content: String,
    #[serde(rename = "createdAt")]
    pub created_at: u64,
    #[serde(rename = "updatedAt")]
    pub updated_at: u64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pinned: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tags: Option<Vec<String>>,
    #[serde(rename = "notebookId", default, skip_serializing_if = "Option::is_none")]
    pub notebook_id: Option<String>,
    #[serde(rename = "titleCustom", default, skip_serializing_if = "Option::is_none")]
    pub title_custom: Option<bool>,
}

/// 新建笔记的入参（渲染层 createNote 的 partial 对象，字段全可选）
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct NoteCreate {
    pub title: Option<String>,
    pub content: Option<String>,
    pub pinned: Option<bool>,
    pub tags: Option<Vec<String>>,
    #[serde(rename = "notebookId")]
    pub notebook_id: Option<String>,
}

/// 更新笔记的入参（渲染层 update 的 patch：title/content/pinned/tags/notebookId/titleCustom）
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct NotePatch {
    pub title: Option<String>,
    pub content: Option<String>,
    pub pinned: Option<bool>,
    pub tags: Option<Vec<String>>,
    #[serde(rename = "notebookId")]
    pub notebook_id: Option<String>,
    #[serde(rename = "titleCustom")]
    pub title_custom: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Notebook {
    pub id: String,
    pub name: String,
    #[serde(rename = "createdAt")]
    pub created_at: u64,
    #[serde(rename = "updatedAt")]
    pub updated_at: u64,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct NotebookCreate {
    pub name: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct NotebookPatch {
    pub name: Option<String>,
}

/// 笔记变更广播 payload（对应 TS NoteChangePayload）
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteChangePayload {
    pub r#type: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub note: Option<Note>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
}

impl NoteChangePayload {
    pub fn create(note: Note) -> Self {
        Self { r#type: "create", note: Some(note), id: None }
    }
    pub fn update(note: Note) -> Self {
        Self { r#type: "update", note: Some(note), id: None }
    }
    pub fn delete(id: String) -> Self {
        Self { r#type: "delete", note: None, id: Some(id) }
    }
}

/// 笔记本变更广播 payload（对应 TS NotebookChangePayload）
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NotebookChangePayload {
    pub r#type: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notebook: Option<Notebook>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
}

impl NotebookChangePayload {
    pub fn create(notebook: Notebook) -> Self {
        Self { r#type: "create", notebook: Some(notebook), id: None }
    }
    pub fn update(notebook: Notebook) -> Self {
        Self { r#type: "update", notebook: Some(notebook), id: None }
    }
    pub fn delete(id: String) -> Self {
        Self { r#type: "delete", notebook: None, id: Some(id) }
    }
}

// =============================================================
// 配置
// =============================================================

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WindowBounds {
    pub width: f64,
    pub height: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub x: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub y: Option<f64>,
}

/// 完整应用配置（扁平，字段与 TS configSchema 保持一致）。
/// `#[serde(default)]` = 任何字段缺失时用 `AppConfig::default()` 的默认值；
/// 未知键会被 serde 直接丢弃 → 达成「丢弃未知字段」。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct AppConfig {
    /// 结构版本（同步 CONFIG_VERSION）。不含未知字段丢弃逻辑，凭 serde 自动完成。
    #[serde(rename = "version")]
    pub version: u32,
    // ---- appearance ----
    pub theme: String,
    pub palette: String,
    pub corner_style: String,
    // ---- editor ----
    pub auto_save_delay: u32,
    pub font_size: u32,
    pub font_family: String,
    pub custom_font: String,
    pub show_word_count: bool,
    pub content_max_width: u32,
    pub auto_title: bool,
    pub auto_save: bool,
    // ---- window ----
    pub always_on_top: bool,
    pub close_action: String,
    pub window_bounds: Option<WindowBounds>,
    // ---- quickNote ----
    pub show_quick_note: bool,
    pub quick_note_pinned: bool,
    // ---- sidebar ----
    pub sidebar_width: u32,
    pub sidebar_collapsed: bool,
    pub note_sort_field: String,
    pub note_sort_order: String,
    pub sidebar_layout: String,
}

/// 枚举合法取值（对应 schema 中各 enum 的 options）
const THEME: [&str; 3] = ["light", "dark", "system"];
const PALETTE: [&str; 3] = ["warm", "classic", "onenote"];
const CORNER_STYLE: [&str; 2] = ["rounded", "sharp"];
const FONT_FAMILY: [&str; 4] = ["mono", "system", "sans", "serif"];
const NOTE_SORT_FIELD: [&str; 3] = ["updatedAt", "createdAt", "title"];
const NOTE_SORT_ORDER: [&str; 2] = ["asc", "desc"];
const SIDEBAR_LAYOUT: [&str; 2] = ["tree", "views"];
const CLOSE_ACTION: [&str; 2] = ["quit", "tray"];

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            version: CONFIG_VERSION,
            theme: "system".into(),
            palette: "warm".into(),
            corner_style: "rounded".into(),
            auto_save_delay: 2000,
            font_size: 15,
            font_family: "mono".into(),
            custom_font: String::new(),
            show_word_count: true,
            content_max_width: 0,
            auto_title: true,
            auto_save: true,
            always_on_top: false,
            close_action: "quit".into(),
            window_bounds: None,
            show_quick_note: true,
            quick_note_pinned: true,
            sidebar_width: 220,
            sidebar_collapsed: false,
            note_sort_field: "updatedAt".into(),
            note_sort_order: "desc".into(),
            sidebar_layout: "views".into(),
        }
    }
}

impl AppConfig {
    /// 复刻 TS `validateField`：number 按 min/max 裁剪、enum 必须命中取值、bounds 校验形状。
    /// 缺省补默认值已由 serde(default) 在反序列化时完成。
    pub fn normalize(&mut self) {
        clamp(&mut self.auto_save_delay, 500, 600000);
        clamp(&mut self.font_size, 12, 28);
        clamp(&mut self.content_max_width, 0, 1400);
        clamp(&mut self.sidebar_width, 108, 360);

        enum_keep(&mut self.theme, &THEME, "system");
        enum_keep(&mut self.palette, &PALETTE, "warm");
        enum_keep(&mut self.corner_style, &CORNER_STYLE, "rounded");
        enum_keep(&mut self.font_family, &FONT_FAMILY, "mono");
        enum_keep(&mut self.note_sort_field, &NOTE_SORT_FIELD, "updatedAt");
        enum_keep(&mut self.note_sort_order, &NOTE_SORT_ORDER, "desc");
        enum_keep(&mut self.sidebar_layout, &SIDEBAR_LAYOUT, "views");
        enum_keep(&mut self.close_action, &CLOSE_ACTION, "quit");
    }
}

fn clamp(v: &mut u32, min: u32, max: u32) {
    *v = (*v).clamp(min, max);
}

fn enum_keep(v: &mut String, opts: &[&str], default: &str) {
    if !opts.contains(&v.as_str()) {
        *v = default.to_string();
    }
}

/// 依据 schema 生成全默认配置
#[cfg(test)]
pub fn default_config() -> AppConfig {
    AppConfig::default()
}

// =============================================================
// 帮助函数
// =============================================================

/// 幂等伪随机 ID：Date.now().toString(36) + Math.random().toString(36).slice(2,8)
/// 用纳秒 + 计数器近似（进程内足够唯一，与旧数据不冲突，只是 ID 字符串不同）。
pub fn gen_id() -> String {
    use std::sync::atomic::{AtomicU32, Ordering};
    static COUNTER: AtomicU32 = AtomicU32::new(0);
    let ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or_default();
    let rand = COUNTER.fetch_add(1, Ordering::Relaxed).wrapping_mul(2654435761);
    format!("{}{}", radix36(ms), radix36(rand.into()))
}

fn radix36(mut v: u128) -> String {
    if v == 0 {
        return "0".into();
    }
    let chars = b"0123456789abcdefghijklmnopqrstuvwxyz";
    let mut out = Vec::new();
    while v > 0 {
        out.push(chars[(v % 36) as usize] as char);
        v /= 36;
    }
    out.iter().rev().collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_config_matches_schema() {
        let c = default_config();
        assert_eq!(c.theme, "system");
        assert_eq!(c.palette, "warm");
        assert_eq!(c.auto_save_delay, 2000);
        assert_eq!(c.font_size, 15);
        assert_eq!(c.show_word_count, true);
        assert_eq!(c.sidebar_width, 220);
        assert_eq!(c.note_sort_field, "updatedAt");
        assert_eq!(c.note_sort_order, "desc");
        assert_eq!(c.sidebar_layout, "views");
        assert_eq!(c.version, CONFIG_VERSION);
    }

    #[test]
    fn deserialize_partial_fills_defaults_and_drops_unknown() {
        let json = serde_json::json!({
            "theme": "dark",
            "someUnknownKey": 123,
            "palette": "classic"
        });
        let c: AppConfig = serde_json::from_value(json).unwrap();
        assert_eq!(c.theme, "dark");
        assert_eq!(c.palette, "classic");
        // 未指定字段补默认
        assert_eq!(c.auto_save_delay, 2000);
        assert_eq!(c.font_size, 15);
        // 未知键被丢弃（反序列化后不产生字段）
        assert!(!serde_json::to_string(&c).unwrap().contains("someUnknownKey"));
    }

    #[test]
    fn normalize_clamps_numbers_and_fixes_enums() {
        let mut c = AppConfig {
            auto_save_delay: 1, // 低于 min 500
            font_size: 99,
            sidebar_width: 5,
            palette: "pink".into(), // 非法枚举
            ..AppConfig::default()
        };
        c.normalize();
        assert_eq!(c.auto_save_delay, 500);
        assert_eq!(c.font_size, 28);
        assert_eq!(c.sidebar_width, 108);
        assert_eq!(c.palette, "warm");
    }

    #[test]
    fn camel_case_roundtrip() {
        let c = default_config();
        let json = serde_json::to_value(&c).unwrap();
        assert!(json.get("autoSaveDelay").is_some());
        assert!(json.get("noteSortField").is_some());
        assert_eq!(json.get("version"), Some(&serde_json::Value::from(CONFIG_VERSION)));
    }
}