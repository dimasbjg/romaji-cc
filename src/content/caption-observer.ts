import { isJapanese } from "../romaji/detect";
import type { RomanizeOptions } from "../romaji/romaji-options";
import { addPlayerStyles, removePlayerStyles } from "./player-styles";
import { ensureRomajiLine, refreshLook, removeRomajiLines, romajiLineAfter, showRomaji } from "./romaji-line";
import { OUR_CLASSES, SELECTORS } from "./youtube-selectors";

type RomanizeLine = (text: string, options: RomanizeOptions) => Promise<string>;

const SOURCE_ATTRIBUTE = "data-jr-source";
const OUR_NODES = `.${OUR_CLASSES.romajiLine}, style.${OUR_CLASSES.style}`;
const ELEMENT_NODE = 1;

function isOurNode(node: Node): boolean {
  const element = node.nodeType === ELEMENT_NODE ? (node as Element) : node.parentElement;
  return element?.closest(OUR_NODES) != null;
}

// Removals always count: YouTube may remove our line, and it has to come back.
function isOnlyOurChange(record: MutationRecord): boolean {
  if (isOurNode(record.target)) return true;
  const added = [...record.addedNodes];
  return record.type === "childList" && record.removedNodes.length === 0 && added.length > 0 && added.every(isOurNode);
}

function removeStrayRomajiLines(player: HTMLElement): void {
  player.querySelectorAll(`.${OUR_CLASSES.romajiLine}`).forEach((line) => {
    if (!line.previousElementSibling?.matches(SELECTORS.captionLine)) line.remove();
  });
}

export function watchCaptions(player: HTMLElement, romanizeLine: RomanizeLine, options: RomanizeOptions): () => void {
  let stopped = false;
  let lastLineWasJapanese = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    observer.disconnect();
    removeRomajiLines(player);
    removePlayerStyles(player);
  };

  const romanizeInto = (romajiLine: HTMLElement, captionLine: Element, text: string) => {
    romajiLine.setAttribute(SOURCE_ATTRIBUTE, text);
    romanizeLine(text, options).then(
      (romaji) => {
        if (stopped || !romajiLine.isConnected || romajiLine.getAttribute(SOURCE_ATTRIBUTE) !== text) return;
        showRomaji(romajiLine, captionLine, romaji);
      },
      stop,
    );
  };

  const render = () => {
    if (stopped) return;
    removeStrayRomajiLines(player);
    for (const captionLine of player.querySelectorAll(SELECTORS.captionLine)) {
      const text = captionLine.textContent?.trim() ?? "";
      lastLineWasJapanese = isJapanese(text, lastLineWasJapanese);
      if (!lastLineWasJapanese) {
        romajiLineAfter(captionLine)?.remove();
        continue;
      }
      const romajiLine = ensureRomajiLine(captionLine);
      if (romajiLine.getAttribute(SOURCE_ATTRIBUTE) !== text) romanizeInto(romajiLine, captionLine, text);
      else refreshLook(romajiLine, captionLine);
    }
  };

  const observer = new MutationObserver((records) => {
    if (!records.every(isOnlyOurChange)) render();
  });

  addPlayerStyles(player);
  observer.observe(player, { childList: true, characterData: true, subtree: true });
  render();
  return stop;
}
