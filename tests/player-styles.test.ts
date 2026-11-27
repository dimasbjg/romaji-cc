// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { addPlayerStyles } from "../src/content/player-styles";

function addRomajiLine(): { line: HTMLElement; segment: HTMLElement } {
  const player = document.createElement("div");
  document.body.appendChild(player);
  const line = document.createElement("span");
  line.className = "jr-romaji-line";
  const segment = document.createElement("span");
  segment.className = "ytp-caption-segment jr-romaji-segment";
  // What YouTube puts on its own caption text, which we copy onto ours.
  segment.setAttribute("style", "display: inline-block; white-space: pre-wrap;");
  line.appendChild(segment);
  player.appendChild(line);
  addPlayerStyles(player);
  return { line, segment };
}

it("keeps romaji on one line even with YouTube's copied pre-wrap", () => {
  const { segment } = addRomajiLine();
  expect(getComputedStyle(segment).whiteSpace).toBe("nowrap");
});

it("centers the romaji line, so a line wider than the caption box sticks out evenly on both sides", () => {
  const { line } = addRomajiLine();
  expect(getComputedStyle(line).display).toBe("flex");
  expect(getComputedStyle(line).justifyContent).toBe("center");
});
