import { expect, it } from "vitest";
import { nodeVersionProblem } from "../scripts/check-node-version.mjs";

it("accepts the Node versions Vitest supports", () => {
  for (const version of ["22.12.0", "22.23.4", "24.0.0", "26.1.0"]) {
    expect(nodeVersionProblem(version)).toBeNull();
  }
});

it("explains which Node to use when the version is too old or unsupported", () => {
  for (const version of ["16.13.1", "22.11.0", "23.7.0", "25.2.0"]) {
    const problem = nodeVersionProblem(version);
    expect(problem).toContain(version);
    expect(problem).toContain("/opt/homebrew/opt/node@22/bin");
  }
});
