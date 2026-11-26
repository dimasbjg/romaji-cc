import { ROMAJI_COLOR, ROMAJI_SIZE_RATIO } from "./romaji-look";
import { OUR_CLASSES, SELECTORS } from "./youtube-selectors";

export function romajiLineAfter(captionLine: Element): HTMLElement | undefined {
  const next = captionLine.nextElementSibling;
  return next?.classList.contains(OUR_CLASSES.romajiLine) ? (next as HTMLElement) : undefined;
}

export function ensureRomajiLine(captionLine: Element): HTMLElement {
  const existing = romajiLineAfter(captionLine);
  if (existing) return existing;
  const doc = captionLine.ownerDocument;
  const line = doc.createElement("span");
  line.className = OUR_CLASSES.romajiLine;
  const segment = doc.createElement("span");
  segment.className = `ytp-caption-segment ${OUR_CLASSES.romajiSegment}`;
  line.appendChild(segment);
  captionLine.after(line);
  return line;
}

export function showRomaji(romajiLine: HTMLElement, captionLine: Element, romaji: string): void {
  const segment = romajiLine.querySelector<HTMLElement>(`.${OUR_CLASSES.romajiSegment}`);
  if (!segment) return;
  const captionSegment = captionLine.querySelector<HTMLElement>(SELECTORS.captionSegment);
  segment.setAttribute("style", captionSegment?.getAttribute("style") ?? "");
  segment.style.color = ROMAJI_COLOR;
  const captionSize = captionSegment?.style.fontSize ?? "";
  if (captionSize.endsWith("px")) {
    segment.style.fontSize = `${Number.parseFloat(captionSize) * ROMAJI_SIZE_RATIO}px`;
  }
  segment.textContent = romaji;
}

export function removeRomajiLines(root: Element): void {
  root.querySelectorAll(`.${OUR_CLASSES.romajiLine}`).forEach((line) => line.remove());
}
