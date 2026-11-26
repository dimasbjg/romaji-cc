// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { watchForPlayer } from "../src/content/player-finder";
import { addPlayerStyles, removePlayerStyles } from "../src/content/player-styles";

let stop: (() => void) | undefined;
let pipDocument: Document | undefined;
let pipChanged: (() => void) | undefined;

function addPlayer(doc: Document): HTMLElement {
  const player = doc.createElement("div");
  player.id = "movie_player";
  doc.body.appendChild(player);
  return player;
}

function start(onChange: (player: HTMLElement | null) => void) {
  stop = watchForPlayer(onChange, {
    page: document,
    pipDocument: () => pipDocument,
    onPipChange: (listener) => {
      pipChanged = listener;
      return () => (pipChanged = undefined);
    },
  });
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  document.body.innerHTML = "";
  pipDocument = undefined;
});

afterEach(() => stop?.());

it("finds a player that's already in the page", () => {
  const player = addPlayer(document);
  const onChange = vi.fn();
  start(onChange);
  expect(onChange).toHaveBeenCalledExactlyOnceWith(player);
});

it("finds a player added later, then stops watching the page", async () => {
  const onChange = vi.fn();
  start(onChange);
  const player = addPlayer(document);
  await settle();
  expect(onChange).toHaveBeenCalledExactlyOnceWith(player);
  addPlayer(document);
  await settle();
  expect(onChange).toHaveBeenCalledTimes(1);
});

it("reports a new player after YouTube navigates", () => {
  const first = addPlayer(document);
  const onChange = vi.fn();
  start(onChange);
  first.remove();
  const second = addPlayer(document);
  document.dispatchEvent(new Event("yt-navigate-finish"));
  expect(onChange).toHaveBeenLastCalledWith(second);
});

it("reports the PiP window's player when PiP opens", () => {
  const pagePlayer = addPlayer(document);
  const onChange = vi.fn();
  start(onChange);
  pagePlayer.remove();
  pipDocument = document.implementation.createHTMLDocument("pip");
  const pipPlayer = addPlayer(pipDocument);
  pipChanged?.();
  expect(onChange).toHaveBeenLastCalledWith(pipPlayer);
});

it("reports null when the player is gone", () => {
  const player = addPlayer(document);
  const onChange = vi.fn();
  start(onChange);
  player.remove();
  document.dispatchEvent(new Event("yt-navigate-finish"));
  expect(onChange).toHaveBeenLastCalledWith(null);
});

it("adds our style tag to the player once and removes it", () => {
  const player = addPlayer(document);
  addPlayerStyles(player);
  addPlayerStyles(player);
  expect(player.querySelectorAll("style.jr-style")).toHaveLength(1);
  removePlayerStyles(player);
  expect(player.querySelectorAll("style.jr-style")).toHaveLength(0);
});
