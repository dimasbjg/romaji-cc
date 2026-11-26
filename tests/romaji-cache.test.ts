import { expect, it } from "vitest";
import { RomajiCache } from "../src/romaji/romaji-cache";

it("drops the entry used longest ago when it's full", () => {
  const cache = new RomajiCache(2);
  cache.set("a", "A");
  cache.set("b", "B");
  expect(cache.get("a")).toBe("A");
  cache.set("c", "C");
  expect(cache.get("b")).toBeUndefined();
  expect(cache.get("a")).toBe("A");
  expect(cache.get("c")).toBe("C");
});
