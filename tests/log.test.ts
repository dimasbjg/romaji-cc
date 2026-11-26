import { afterEach, expect, it, vi } from "vitest";
import { logDebug, logWarning } from "../src/shared/log";

afterEach(() => vi.restoreAllMocks());

it("tags debug messages and sends them to console.debug", () => {
  const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
  logDebug("dictionary loaded in 420 ms");
  expect(debug).toHaveBeenCalledWith("[Romaji Captions] dictionary loaded in 420 ms");
});

it("tags warnings, sends them to console.warn and passes details along", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const error = new Error("boom");
  logWarning("couldn't load the dictionary", error);
  expect(warn).toHaveBeenCalledWith("[Romaji Captions] couldn't load the dictionary", error);
});
