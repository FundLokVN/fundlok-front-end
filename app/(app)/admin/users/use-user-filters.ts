"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  parseUserFilters,
  userFiltersQuery,
  type UserFilters,
} from "./user-filters";

/**
 * The Users page's filters, held in its URL: a reload keeps them, and a link
 * to a filtered list works even while the page is open.
 *
 * `visit` changes when the filters change by any way but `setFilters`: a link
 * followed from Ask FundLok, or the sidebar's plain link. Used as a React key,
 * it starts the list fresh, so a search left in the box cannot hide the
 * accounts the link is about.
 */
export function useUserFilters() {
  const filters = parseUserFilters(useSearchParams());
  const query = userFiltersQuery(filters);
  // The filters picked here last. The URL follows a moment later, so a change
  // to anything else came from outside.
  const [chosen, setChosen] = useState(query);
  const [seen, setSeen] = useState({ query, visit: 0 });
  if (query !== seen.query) {
    const followed = query !== chosen;
    setSeen({ query, visit: followed ? seen.visit + 1 : seen.visit });
    if (followed) setChosen(query);
  }

  const setFilters = (next: UserFilters) => {
    const nextQuery = userFiltersQuery(next);
    setChosen(nextQuery);
    // Not router.replace: the filters are this browser's own, so there is
    // nothing to ask the server for. Next keeps useSearchParams in step.
    window.history.replaceState(
      null,
      "",
      window.location.pathname + (nextQuery && `?${nextQuery}`),
    );
  };

  return { filters, setFilters, visit: seen.visit };
}
