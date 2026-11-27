declare module "kuromoji/src/loader/DictionaryLoader" {
  class DictionaryLoader {
    constructor(dicPath: string);
    load(callback: (error: unknown, dic: unknown) => void): void;
    loadArrayBuffer(url: string, callback: (error: unknown, buffer?: ArrayBuffer) => void): void;
  }
  export = DictionaryLoader;
}

declare module "kuromoji/src/Tokenizer" {
  import type { IpadicFeatures } from "kuromoji";
  class Tokenizer {
    constructor(dic: unknown);
    tokenize(text: string): IpadicFeatures[];
  }
  export = Tokenizer;
}
