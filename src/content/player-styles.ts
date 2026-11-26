import { ROMAJI_COLOR } from "./romaji-look";
import { OUR_CLASSES } from "./youtube-selectors";

const CSS = `
.${OUR_CLASSES.romajiLine} { display: block; white-space: nowrap; }
.${OUR_CLASSES.romajiSegment} { color: ${ROMAJI_COLOR}; padding: 0 0.25em; }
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
