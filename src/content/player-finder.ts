import { SELECTORS } from "./youtube-selectors";

export interface PlayerEnvironment {
  page: Document;
  pipDocument: () => Document | undefined;
  onPipChange: (listener: () => void) => () => void;
}

type DocumentPictureInPicture = EventTarget & { window: Window | null };

function documentPip(): DocumentPictureInPicture | undefined {
  return Reflect.get(window, "documentPictureInPicture") as DocumentPictureInPicture | undefined;
}

function listenToPip(listener: () => void): () => void {
  const pip = documentPip();
  if (!pip) return () => {};
  let pipWindow: Window | null = null;
  const onEnter = () => {
    pipWindow = pip.window;
    pipWindow?.addEventListener("pagehide", listener);
    listener();
  };
  pip.addEventListener("enter", onEnter);
  return () => {
    pip.removeEventListener("enter", onEnter);
    pipWindow?.removeEventListener("pagehide", listener);
  };
}

function browserEnvironment(): PlayerEnvironment {
  return {
    page: document,
    pipDocument: () => documentPip()?.window?.document,
    onPipChange: listenToPip,
  };
}

function isAlive(player: HTMLElement): boolean {
  return player.isConnected && !(player.ownerDocument.defaultView?.closed ?? false);
}

export function watchForPlayer(
  onPlayerChange: (player: HTMLElement | null) => void,
  environment: PlayerEnvironment = browserEnvironment(),
): () => void {
  let current: HTMLElement | null = null;
  let pageObserver: MutationObserver | undefined;

  const find = (): HTMLElement | null => {
    if (current && isAlive(current)) return current;
    const pipPlayer = environment.pipDocument()?.querySelector<HTMLElement>(SELECTORS.player);
    if (pipPlayer && isAlive(pipPlayer)) return pipPlayer;
    return environment.page.querySelector<HTMLElement>(SELECTORS.player);
  };

  const stopWatchingPage = () => {
    pageObserver?.disconnect();
    pageObserver = undefined;
  };

  const check = () => {
    const player = find();
    if (player !== current) {
      current = player;
      onPlayerChange(player);
    }
    if (player) {
      stopWatchingPage();
    } else if (!pageObserver) {
      pageObserver = new MutationObserver(check);
      pageObserver.observe(environment.page.documentElement, { childList: true, subtree: true });
    }
  };

  environment.page.addEventListener("yt-navigate-finish", check);
  const stopListeningToPip = environment.onPipChange(check);
  check();

  return () => {
    environment.page.removeEventListener("yt-navigate-finish", check);
    stopListeningToPip();
    stopWatchingPage();
  };
}
