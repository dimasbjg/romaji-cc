const TAG = "[Romaji Captions]";

export function logDebug(message: string, ...details: unknown[]): void {
  console.debug(`${TAG} ${message}`, ...details);
}

export function logWarning(message: string, ...details: unknown[]): void {
  console.warn(`${TAG} ${message}`, ...details);
}
