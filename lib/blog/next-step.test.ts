import { describe, expect, it } from "vitest";

import { articleNextStep } from "./next-step";

describe("articleNextStep", () => {
  it.each([
    ["cach-tinh-diem-hoa-von-quan-ca-phe", "/tinh-diem-hoa-von"],
    ["vay-von-cho-doanh-nghiep-nhap-hang", "/rate"],
    ["vay-von-tra-gop-hang-ngay-cach-hoat-dong-va-chi-phi-thuc-te", "/rate"],
  ])("sends %s to %s", (slug, path) => {
    expect(articleNextStep(slug).path).toBe(path);
  });
});
