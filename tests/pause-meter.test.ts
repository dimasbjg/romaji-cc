import { expect, it, vi } from "vitest";
import { measureLongestPause } from "../src/content/pause-meter";

function fakeObserver(durations: number[]) {
  const stop = vi.fn();
  const observe = (onDuration: (ms: number) => void) => {
    queueMicrotask(() => durations.forEach(onDuration));
    return stop;
  };
  return { observe, stop };
}

it("reports the longest pause seen while the work runs", async () => {
  const { observe, stop } = fakeObserver([50, 230, 120]);
  const work = () => new Promise<string>((resolve) => setTimeout(() => resolve("tokenizer"), 0));
  await expect(measureLongestPause(work, observe)).resolves.toEqual({ result: "tokenizer", longestPauseMs: 230 });
  expect(stop).toHaveBeenCalledTimes(1);
});

it("reports 0 when nothing paused the page", async () => {
  const { observe } = fakeObserver([]);
  await expect(measureLongestPause(async () => 1, observe)).resolves.toEqual({ result: 1, longestPauseMs: 0 });
});

it("stops observing when the work fails", async () => {
  const { observe, stop } = fakeObserver([]);
  await expect(measureLongestPause(async () => Promise.reject(new Error("no dictionary")), observe)).rejects.toThrow(
    "no dictionary",
  );
  expect(stop).toHaveBeenCalledTimes(1);
});
