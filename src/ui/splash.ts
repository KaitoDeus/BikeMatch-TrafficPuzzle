export function runRealtimeLoadingBar(
  loadWork: Promise<void>,
  splashBarFill: HTMLDivElement,
  splashPercent: HTMLSpanElement,
  splashStatus: HTMLSpanElement
): Promise<void> {
  return new Promise((resolve) => {
    let assetsDone = false;
    void loadWork.finally(() => {
      assetsDone = true;
    });

    const minDurationMs = 1350;
    const startMs = performance.now();

    const step = (now: number) => {
      const elapsed = now - startMs;
      const timeProgress = Math.min(1, elapsed / minDurationMs);
      const eased = 1 - Math.pow(1 - timeProgress, 2.2);
      const cap = assetsDone ? 1 : 0.88;
      const pct = Math.min(100, Math.round(eased * cap * 100));

      splashBarFill.style.width = `${pct}%`;
      splashPercent.textContent = `${pct}%`;
      splashStatus.textContent = 'Loading...';

      if (assetsDone && timeProgress >= 1) {
        splashBarFill.style.width = '100%';
        splashPercent.textContent = '100%';
        window.setTimeout(resolve, 140);
        return;
      }
      requestAnimationFrame(step);
    };

    requestAnimationFrame(step);
  });
}
