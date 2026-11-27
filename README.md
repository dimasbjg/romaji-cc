# Romaji Captions

Romaji under YouTube's Japanese captions, kanji included. Built with AI on free tokens to feed my inner
weeb and let me sing along to J-pop. Runs fully offline in your browser.

```
歩くのは大変だ
aruku no wa taihen da
```

## Status

Work in progress. Romaji shows under Japanese captions on YouTube watch pages. The settings popup
isn't built yet, so for now it always uses Hepburn with macrons (`tōkyō`), in a soft yellow, under
the Japanese line.

## Install

It isn't on the Chrome Web Store. You load it as an unpacked extension.

### From a zip

1. Unzip it into a folder you'll keep. If you move or delete the folder, the extension stops working.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the unzipped folder.

To update, replace the folder's contents with the new zip, then click the reload icon on the
extension card.

### From source

You need Node 22.12 or later.

```
npm install
npm run build
```

Then load the `dist/` folder as in steps 2 and 3 above.

## Use

Open a YouTube video and turn on Japanese captions (CC), either human-made or auto-generated. Romaji
shows up under each caption line. The first time, it takes a moment while the dictionary loads.

## Privacy

Everything runs in your browser. The extension makes no network requests of its own and has no
analytics. It only runs on youtube.com, and the only other permission it asks for is `storage`. The
Japanese dictionary ships inside the extension.

## How it works

[kuromoji.js](https://github.com/takuyaa/kuromoji.js) splits each caption line into words and finds
how the kanji are read. [WanaKana](https://github.com/WaniKani/WanaKana) turns the kana into romaji,
and our own rules handle particles (は → `wa`), long vowels and spacing.

## License

MIT, see [LICENSE](LICENSE). The extension bundles third-party code and a dictionary under their own
licenses, listed in [NOTICE](NOTICE).
