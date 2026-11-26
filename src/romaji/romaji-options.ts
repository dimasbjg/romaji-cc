export type RomajiStyle = "macron" | "plain" | "wapuro";

export interface RomanizeOptions {
  style: RomajiStyle;
  wordSpacing: boolean;
}

export const DEFAULT_ROMANIZE_OPTIONS: RomanizeOptions = { style: "macron", wordSpacing: true };
