import { describe, expect, it } from "vitest";
import {
  NO_USER_FILTERS,
  parseUserFilters,
  userFiltersQuery,
} from "./user-filters";

const parse = (query: string) => parseUserFilters(new URLSearchParams(query));

describe("the Users page's filters in its URL", () => {
  it("reads every filter, by the API's own names", () => {
    const query =
      "role=INVESTOR&status=ACTIVE&call_outcome=NOT_CALLED&name_check=ANY&sort=next_to_call";
    expect(parse(query)).toEqual({
      role: "INVESTOR",
      status: "ACTIVE",
      callOutcome: "NOT_CALLED",
      nameCheck: "ANY",
      sort: "next_to_call",
    });
    expect(userFiltersQuery(parse(query))).toBe(query);
  });

  it("writes nothing for the defaults", () => {
    expect(parse("")).toEqual(NO_USER_FILTERS);
    expect(userFiltersQuery(NO_USER_FILTERS)).toBe("");
  });

  it("ignores values it does not know, and a search term", () => {
    expect(
      parse(
        "role=investor&status=<script>&call_outcome=ANY&name_check=FAKE&sort=name&search=Nguyen&page=4",
      ),
    ).toEqual(NO_USER_FILTERS);
  });
});
