// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { watchCaptions } from "../src/content/caption-observer";
import type { RomanizeOptions } from "../src/romaji/romaji-options";

const OPTIONS: RomanizeOptions = { style: "macron", wordSpacing: true };
const SEGMENT_STYLE = "font-size: 20px; background: rgba(8, 8, 8, 0.75)";

let stop: (() => void) | undefined;

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function makePlayer(doc: Document = document): HTMLElement {
  const player = doc.createElement("div");
  player.id = "movie_player";
  doc.body.appendChild(player);
  return player;
}

function addCaptionWindow(player: HTMLElement, lines: string[]): HTMLElement {
  const doc = player.ownerDocument;
  const container = doc.createElement("div");
  container.className = "ytp-caption-window-container";
  const text = doc.createElement("span");
  text.className = "captions-text";
  for (const line of lines) {
    const visualLine = doc.createElement("span");
    visualLine.className = "caption-visual-line";
    const segment = doc.createElement("span");
    segment.className = "ytp-caption-segment";
    segment.setAttribute("style", SEGMENT_STYLE);
    segment.textContent = line;
    visualLine.appendChild(segment);
    text.appendChild(visualLine);
  }
  container.appendChild(text);
  player.appendChild(container);
  return container;
}

function romajiTexts(player: HTMLElement): string[] {
  return [...player.querySelectorAll(".jr-romaji-line")].map((line) => line.textContent ?? "");
}

function countingRomanizer() {
  return vi.fn(async (text: string) => `r:${text}`);
}

beforeEach(() => {
  document.body.innerHTML = "";
});

afterEach(() => stop?.());

it("puts a romaji line right after each Japanese caption line", async () => {
  const player = makePlayer();
  addCaptionWindow(player, ["こんにちは", "東京"]);
  stop = watchCaptions(player, countingRomanizer(), OPTIONS);
  await settle();
  const lines = [...player.querySelectorAll(".caption-visual-line")];
  expect(lines.map((line) => line.nextElementSibling?.textContent)).toEqual(["r:こんにちは", "r:東京"]);
});

it("makes its elements with the player's own document, as in the PiP window", async () => {
  const pipDocument = document.implementation.createHTMLDocument("pip");
  const player = makePlayer(pipDocument);
  addCaptionWindow(player, ["こんにちは"]);
  stop = watchCaptions(player, countingRomanizer(), OPTIONS);
  await settle();
  const romajiLine = player.querySelector(".jr-romaji-line");
  expect(romajiLine?.ownerDocument).toBe(pipDocument);
  expect(player.querySelector("style.jr-style")?.ownerDocument).toBe(pipDocument);
});

it("never writes an older line's romaji over a newer one", async () => {
  const player = makePlayer();
  const captions = addCaptionWindow(player, ["東京です"]);
  const pending = new Map<string, (romaji: string) => void>();
  const romanizeLine = vi.fn((text: string) => new Promise<string>((resolve) => pending.set(text, resolve)));
  stop = watchCaptions(player, romanizeLine, OPTIONS);
  captions.querySelector(".ytp-caption-segment")!.textContent = "大阪です";
  await settle();
  expect(romanizeLine).toHaveBeenCalledTimes(2);
  pending.get("大阪です")?.("ōsaka");
  await settle();
  pending.get("東京です")?.("tōkyō");
  await settle();
  expect(romajiTexts(player)).toEqual(["ōsaka"]);
});

it("doesn't romanize again because of its own changes", async () => {
  const player = makePlayer();
  addCaptionWindow(player, ["こんにちは", "東京"]);
  const romanizeLine = countingRomanizer();
  stop = watchCaptions(player, romanizeLine, OPTIONS);
  await settle();
  await settle();
  expect(romanizeLine).toHaveBeenCalledTimes(2);
  player.querySelector(".jr-romaji-segment")!.textContent = "touched";
  await settle();
  expect(romanizeLine).toHaveBeenCalledTimes(2);
});

it("keeps exactly one romaji line per caption line when YouTube rebuilds the window", async () => {
  const player = makePlayer();
  const first = addCaptionWindow(player, ["こんにちは"]);
  stop = watchCaptions(player, countingRomanizer(), OPTIONS);
  await settle();
  first.remove();
  addCaptionWindow(player, ["こんにちは", "東京"]);
  await settle();
  addCaptionWindow(player, ["大阪"]).remove();
  await settle();
  expect(romajiTexts(player)).toEqual(["r:こんにちは", "r:東京"]);
});

it("gives English lines no romaji, and removes it when a line turns English", async () => {
  const player = makePlayer();
  const captions = addCaptionWindow(player, ["Hello", "こんにちは"]);
  stop = watchCaptions(player, countingRomanizer(), OPTIONS);
  await settle();
  expect(romajiTexts(player)).toEqual(["r:こんにちは"]);
  captions.querySelectorAll(".ytp-caption-segment")[1]!.textContent = "Good morning";
  await settle();
  expect(romajiTexts(player)).toEqual([]);
});

it("stops quietly when romanizing fails", async () => {
  const unhandled = vi.fn();
  process.on("unhandledRejection", unhandled);
  const player = makePlayer();
  const captions = addCaptionWindow(player, ["こんにちは"]);
  const romanizeLine = vi.fn(async (): Promise<string> => {
    throw new Error("no dictionary");
  });
  stop = watchCaptions(player, romanizeLine, OPTIONS);
  await settle();
  captions.querySelector(".ytp-caption-segment")!.textContent = "東京";
  await settle();
  await settle();
  process.off("unhandledRejection", unhandled);
  expect(unhandled).not.toHaveBeenCalled();
  expect(romanizeLine).toHaveBeenCalledTimes(1);
  expect(player.querySelector(".jr-romaji-line")).toBeNull();
  expect(player.querySelector("style.jr-style")).toBeNull();
  expect(captions.querySelector(".ytp-caption-segment")?.textContent).toBe("東京");
});

it("removes its lines and style when stopped", async () => {
  const player = makePlayer();
  addCaptionWindow(player, ["こんにちは"]);
  const stopWatching = watchCaptions(player, countingRomanizer(), OPTIONS);
  await settle();
  stopWatching();
  expect(player.querySelector(".jr-romaji-line")).toBeNull();
  expect(player.querySelector("style.jr-style")).toBeNull();
});

it("copies the caption box look, in the romaji color at 85% size", async () => {
  const player = makePlayer();
  addCaptionWindow(player, ["こんにちは"]);
  stop = watchCaptions(player, countingRomanizer(), OPTIONS);
  await settle();
  const segment = player.querySelector<HTMLElement>(".jr-romaji-segment")!;
  const expectedColor = document.createElement("span");
  expectedColor.style.color = "#FFE680";
  expect(segment.style.fontSize).toBe("17px");
  expect(segment.style.background).toBe(
    player.querySelector<HTMLElement>(".ytp-caption-segment")!.style.background,
  );
  expect(segment.style.color).toBe(expectedColor.style.color);
});

it("brings back a romaji line that YouTube removed", async () => {
  const player = makePlayer();
  addCaptionWindow(player, ["こんにちは"]);
  stop = watchCaptions(player, countingRomanizer(), OPTIONS);
  await settle();
  player.querySelector(".jr-romaji-line")!.remove();
  await settle();
  await settle();
  expect(romajiTexts(player)).toEqual(["r:こんにちは"]);
});

it("follows a caption size change on the next player change, without new text", async () => {
  const player = makePlayer();
  const captions = addCaptionWindow(player, ["こんにちは"]);
  stop = watchCaptions(player, countingRomanizer(), OPTIONS);
  await settle();
  captions.querySelector<HTMLElement>(".ytp-caption-segment")!.style.fontSize = "30px";
  player.appendChild(player.ownerDocument.createElement("div"));
  await settle();
  expect(player.querySelector<HTMLElement>(".jr-romaji-segment")!.style.fontSize).toBe("25.5px");
});
