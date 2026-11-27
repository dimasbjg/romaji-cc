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

const COPIED_STYLE_ATTRIBUTE = "data-jr-copied-style";

function romajiSegmentOf(romajiLine: HTMLElement): HTMLElement | null {
  return romajiLine.querySelector<HTMLElement>(`.${OUR_CLASSES.romajiSegment}`);
}

function copyCaptionLook(segment: HTMLElement, captionLine: Element): void {
  const captionSegment = captionLine.querySelector<HTMLElement>(SELECTORS.captionSegment);
  const captionStyle = captionSegment?.getAttribute("style") ?? "";
  segment.setAttribute("style", captionStyle);
  segment.setAttribute(COPIED_STYLE_ATTRIBUTE, captionStyle);
  segment.style.color = ROMAJI_COLOR;
  const captionSize = captionSegment?.style.fontSize ?? "";
  if (captionSize.endsWith("px")) {
    segment.style.fontSize = `${Number.parseFloat(captionSize) * ROMAJI_SIZE_RATIO}px`;
  }
}

export function showRomaji(romajiLine: HTMLElement, captionLine: Element, romaji: string): void {
  const segment = romajiSegmentOf(romajiLine);
  if (!segment) return;
  copyCaptionLook(segment, captionLine);
  segment.textContent = romaji;
}

export function refreshLook(romajiLine: HTMLElement, captionLine: Element): void {
  const segment = romajiSegmentOf(romajiLine);
  if (!segment?.hasAttribute(COPIED_STYLE_ATTRIBUTE)) return;
  const captionStyle = captionLine.querySelector(SELECTORS.captionSegment)?.getAttribute("style") ?? "";
  if (segment.getAttribute(COPIED_STYLE_ATTRIBUTE) !== captionStyle) copyCaptionLook(segment, captionLine);
}

export function removeRomajiLines(root: Element): void {
  root.querySelectorAll(`.${OUR_CLASSES.romajiLine}`).forEach((line) => line.remove());
}
