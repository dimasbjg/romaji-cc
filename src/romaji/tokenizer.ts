import * as kuromoji from "kuromoji";
import { logDebug, logWarning } from "../shared/log";

export type Tokenizer = kuromoji.Tokenizer<kuromoji.IpadicFeatures>;

export function createTokenizerLoader(build: () => Promise<Tokenizer>): () => Promise<Tokenizer> {
  let loading: Promise<Tokenizer> | undefined;
  return () => {
    if (!loading) {
      const startedAt = performance.now();
      loading = build().then(
        (tokenizer) => {
          logDebug(`dictionary loaded in ${Math.round(performance.now() - startedAt)} ms`);
          return tokenizer;
        },
        (error: unknown) => {
          logWarning("couldn't load the dictionary", error);
          throw error;
        },
      );
    }
    return loading;
  };
}

export function buildKuromoji(dicPath: string): Promise<Tokenizer> {
  return new Promise((resolve, reject) => {
    kuromoji.builder({ dicPath }).build((error, tokenizer) => {
      if (error) reject(error);
      else resolve(tokenizer);
    });
  });
}
