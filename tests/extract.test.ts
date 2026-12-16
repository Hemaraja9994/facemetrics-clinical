import { describe, expect, it } from "vitest";
import { tidy } from "../src/lib/client/extract";

describe("record text tidy-up", () => {
  it("collapses spaces and blank lines", () => {
    expect(tidy("Hb  12.5 g/dL \r\n\n\n\nPlatelets\t\t2.1 lakh  \n")).toBe("Hb 12.5 g/dL\n\nPlatelets 2.1 lakh");
  });
});
