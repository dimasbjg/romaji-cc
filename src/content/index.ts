import { logDebug, logWarning } from "../shared/log";
import { DEFAULT_ROMANIZE_OPTIONS } from "../romaji/romaji-options";
import { createLineRomanizer } from "../romaji/romanize";
import { buildKuromoji, createTokenizerLoader } from "../romaji/tokenizer";
import { watchCaptions } from "./caption-observer";
import { measureLongestPause } from "./pause-meter";
import { watchForPlayer } from "./player-finder";

async function loadDictionary() {
  const { result, longestPauseMs } = await measureLongestPause(() => buildKuromoji(chrome.runtime.getURL("dict/")));
  logDebug(`longest page freeze while loading the dictionary: ${longestPauseMs} ms`);
  return result;
}

function start(): void {
  logDebug(`started, version ${chrome.runtime.getManifest().version}`);
  const romanizeLine = createLineRomanizer(createTokenizerLoader(loadDictionary));
  let stopCaptions: (() => void) | undefined;
  watchForPlayer((player) => {
    stopCaptions?.();
    stopCaptions = undefined;
    if (!player) return;
    const where = player.ownerDocument === document ? "the page" : "the PiP window";
    logDebug(`watching captions in ${where}`);
    stopCaptions = watchCaptions(player, romanizeLine, DEFAULT_ROMANIZE_OPTIONS);
  });
}

try {
  start();
} catch (error) {
  logWarning("couldn't start", error);
}
