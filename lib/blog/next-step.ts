import { BREAK_EVEN_PATH } from "@/lib/locale-routing";

/** Posts about a shop's own prices and costs; every other post is about loans. */
const COSTS = /hoa-von|thuong-mai-dien-tu|mot-nghin-dong/;

/** The one page an article sends its reader to next. */
export function articleNextStep(slug: string) {
  return COSTS.test(slug)
    ? ({ path: BREAK_EVEN_PATH, key: "calculator" } as const)
    : ({ path: "/rate", key: "rate" } as const);
}
