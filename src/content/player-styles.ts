import { ROMAJI_COLOR } from "./romaji-look";
import { OUR_CLASSES } from "./youtube-selectors";

// YouTube sizes the caption box to the Japanese text. Centering in a flex line makes wider romaji stick out evenly on both sides.
// The !important beats the inline pre-wrap we copy from YouTube's caption text.
const CSS = `
.${OUR_CLASSES.romajiLine} { display: flex; justify-content: center; }
.${OUR_CLASSES.romajiSegment} { color: ${ROMAJI_COLOR}; padding: 0 0.25em; white-space: nowrap !important; }
`;

export function addPlayerStyles(player: HTMLElement): void {
  if (player.querySelector(`style.${OUR_CLASSES.style}`)) return;
  const style = player.ownerDocument.createElement("style");
  style.className = OUR_CLASSES.style;
  style.textContent = CSS;
  player.appendChild(style);
}

export function removePlayerStyles(player: HTMLElement): void {
  player.querySelector(`style.${OUR_CLASSES.style}`)?.remove();
}
