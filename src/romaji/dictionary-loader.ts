import DictionaryLoader from "kuromoji/src/loader/DictionaryLoader";

async function fetchUnzipped(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`couldn't fetch ${url} (status ${response.status})`);
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

export class FetchDictionaryLoader extends DictionaryLoader {
  constructor(dicPath: string) {
    super(dicPath);
    const baseUrl = dicPath.endsWith("/") ? dicPath : `${dicPath}/`;
    // kuromoji calls this without `this` and passes a URL that path.join may have broken, so only the file name is used.
    this.loadArrayBuffer = (url, callback) => {
      const fileName = url.slice(url.lastIndexOf("/") + 1);
      fetchUnzipped(baseUrl + fileName).then(
        (buffer) => callback(null, buffer),
        (error: unknown) => callback(error),
      );
    };
  }
}
