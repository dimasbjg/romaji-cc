import { pathToFileURL } from "node:url";

const NODE_22_BIN = "/opt/homebrew/opt/node@22/bin";

export function nodeVersionProblem(version) {
  const [major, minor] = version.split(".").map(Number);
  const supported = (major === 22 && minor >= 12) || major === 24 || major >= 26;
  if (supported) return null;
  return (
    `This project needs Node 22 (22.12 or later), 24, or 26 and up. You have ${version}.\n` +
    `Run this first: export PATH=${NODE_22_BIN}:$PATH`
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problem = nodeVersionProblem(process.versions.node);
  if (problem) {
    console.error(problem);
    process.exit(1);
  }
}
