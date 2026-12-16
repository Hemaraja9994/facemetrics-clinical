import { describe, it, expect } from "vitest";
import { landmarksMarkdown } from "@/lib/landmarks/doc";

describe("docs/landmarks.md", () => {
  it("matches the code (run `npm run docs:landmarks` to regenerate)", async () => {
    await expect(landmarksMarkdown()).toMatchFileSnapshot("../docs/landmarks.md");
  });
});
