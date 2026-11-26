import { buildKuromoji } from "../romaji/tokenizer";

Reflect.set(globalThis, "__romajiCaptionsBuildTokenizer", buildKuromoji);
