import DictionaryLoader from "kuromoji/src/loader/DictionaryLoader";

type LoadCallback = (error: unknown, dic: unknown) => void;

async function fetchUnzipped(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`couldn't fetch ${url} (status ${response.status})`);
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

export class FetchDictionaryLoader extends DictionaryLoader {
  private reportFailure: (error: unknown) => void = () => {};

  constructor(dicPath: string) {
    super(dicPath);
    const baseUrl = dicPath.endsWith("/") ? dicPath : `${dicPath}/`;
    // kuromoji calls this without `this` and passes a URL that path.join may have broken, so only the file name is used.
    this.loadArrayBuffer = (url, callback) => {
      const fileName = url.slice(url.lastIndexOf("/") + 1);
      fetchUnzipped(baseUrl + fileName).then(
        (buffer) => {
          // kuromoji builds the dictionary inside this callback; a throw there would otherwise never reach load's caller.
          try {
            callback(null, buffer);
          } catch (error) {
            this.reportFailure(error);
          }
        },
        (error: unknown) => callback(error),
      );
    };
  }

  override load(callback: LoadCallback): void {
    let finished = false;
    const finishOnce: LoadCallback = (error, dic) => {
      if (finished) return;
      finished = true;
      callback(error, dic);
    };
    this.reportFailure = (error) => finishOnce(error, undefined);
    super.load(finishOnce);
  }
}
