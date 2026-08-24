//! 防抖写入助手：多个高频触发合并为一次静默期后的落盘。
//! 语义等价原 Electron 的 `setTimeout` 防抖：每次触发都重置倒计时，
//! 连续空闲 `delay` 后才真正执行 `flush`。

use std::future::Future;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use tokio::sync::Notify;

/// 把后台任务派发到恰当的 tokio 运行时：
/// - 当前线程在 tokio 运行时内（单测 test_rt 的 current_thread、Tauri 命令线程）→ `tokio::spawn`；
/// - 主线程 setup 等无运行时上下文处 → 回退 Tauri 全局 async runtime（`tauri::async_runtime::spawn`）。
pub fn spawn_background<F>(fut: F)
where
    F: Future<Output = ()> + Send + 'static,
{
    if tokio::runtime::Handle::try_current().is_ok() {
        tokio::spawn(fut);
    } else {
        tauri::async_runtime::spawn(fut);
    }
}

pub struct DebouncedWriter {
    delay: Duration,
    notify: Arc<Notify>,
    started: AtomicBool,
}

impl DebouncedWriter {
    pub fn new(delay: Duration) -> Self {
        Self { delay, notify: Arc::new(Notify::new()), started: AtomicBool::new(false) }
    }

    /// 启动后台防抖循环（仅首次生效）。`flush` 在静默期结束后被调用一次。
    pub fn start<F, Fut>(&self, flush: F)
    where
        F: Fn() -> Fut + Send + Sync + 'static,
        Fut: Future<Output = ()> + Send + 'static,
    {
        if self.started.swap(true, Ordering::SeqCst) {
            return;
        }
        let notify = self.notify.clone();
        let delay = self.delay;
        spawn_background(async move {
            loop {
                wait_quiet(&notify, delay).await;
                flush().await;
            }
        });
    }

    /// 登记一次触发：重置防抖倒计时，静默期结束后 flush。
    pub fn trigger(&self) {
        self.notify.notify_one();
    }
}

/// 等待一次触发，随后继续吸收后续触发，直到连续 `delay` 内无新触发才返回。
/// 用 `futures_util::future::select` 在「新触发」与「倒计时到点」间择一。
pub(crate) async fn wait_quiet(notify: &Notify, delay: Duration) {
    notify.notified().await;
    let mut deadline = tokio::time::Instant::now() + delay;
    loop {
        use futures_util::future::{Either, select};
        use std::pin::pin;
        let sleep = tokio::time::sleep_until(deadline);
        let notified = notify.notified();
        match select(pin!(sleep), pin!(notified)).await {
            Either::Left(_) => break, // 静默期结束
            Either::Right(_) => {
                // 又有新触发：重置倒计时
                deadline = tokio::time::Instant::now() + delay;
            }
        }
    }
}

/// 仅在有悬挂脏标记时用于「立即落盘」判断（等价 TS `flush` 的 `dirty`）。
pub struct Dirty(AtomicBool);
impl Dirty {
    pub fn new() -> Self {
        Self(AtomicBool::new(false))
    }
    pub fn set(&self) {
        self.0.store(true, Ordering::Relaxed);
    }
    pub fn test_and_clear(&self) -> bool {
        self.0.swap(false, Ordering::Relaxed)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;
    use crate::test_rt;

    #[test]
    fn triggers_coalesce_into_single_flush() {
        test_rt::run_async(|| async move {
            let w = DebouncedWriter::new(Duration::from_millis(60));
            let count = Arc::new(AtomicUsize::new(0));
            {
                let c = count.clone();
                w.start(move || {
                    let c = c.clone();
                    async move {
                        c.fetch_add(1, Ordering::SeqCst);
                    }
                });
            }
            // 连续触发，应合并为一次 flush
            w.trigger();
            w.trigger();
            w.trigger();
            tokio::time::sleep(Duration::from_millis(200)).await;
            assert_eq!(count.load(Ordering::SeqCst), 1, "多次触发应合并为一次 flush");
        });
    }

    #[test]
    fn separated_trigger_resets_timer() {
        test_rt::run_async(|| async move {
            let w = DebouncedWriter::new(Duration::from_millis(80));
            let count = Arc::new(AtomicUsize::new(0));
            {
                let c = count.clone();
                w.start(move || {
                    let c = c.clone();
                    async move {
                        c.fetch_add(1, Ordering::SeqCst);
                    }
                });
            }
            // 在第一次尚未到期前再次触发，重置倒计时
            w.trigger();
            tokio::time::sleep(Duration::from_millis(40)).await;
            w.trigger();
            tokio::time::sleep(Duration::from_millis(200)).await;
            assert_eq!(count.load(Ordering::SeqCst), 1, "重置计时后应仍合并为一次");
        });
    }

    #[test]
    fn dirty_flag_works() {
        let d = Dirty::new();
        assert!(!d.test_and_clear());
        d.set();
        assert!(d.test_and_clear());
        assert!(!d.test_and_clear());
    }
}