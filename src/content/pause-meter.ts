type ObserveLongTasks = (onDuration: (ms: number) => void) => () => void;

function observeLongTasks(onDuration: (ms: number) => void): () => void {
  if (!PerformanceObserver.supportedEntryTypes?.includes("longtask")) return () => {};
  const observer = new PerformanceObserver((list) => list.getEntries().forEach((entry) => onDuration(entry.duration)));
  observer.observe({ type: "longtask", buffered: false });
  return () => observer.disconnect();
}

export async function measureLongestPause<T>(
  work: () => Promise<T>,
  observe: ObserveLongTasks = observeLongTasks,
): Promise<{ result: T; longestPauseMs: number }> {
  let longestPauseMs = 0;
  const stop = observe((ms) => {
    longestPauseMs = Math.max(longestPauseMs, Math.round(ms));
  });
  try {
    const result = await work();
    return { result, longestPauseMs };
  } finally {
    stop();
  }
}
