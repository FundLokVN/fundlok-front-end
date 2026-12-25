import type { AxiosRequestConfig } from "axios";

// Which Ask FundLok card a request confirms (backend docs/specs/admin/
// admin-assistant.md §6.7). The endpoint checks it and writes it in the audit
// row; a request without it is the dashboard's own, as before.
export const PROPOSAL_HEADER = "X-Assistant-Proposal";

/** The request config that names the card, or none for the usual request. */
export function confirming(
  proposalId: string | undefined,
): AxiosRequestConfig | undefined {
  return proposalId
    ? { headers: { [PROPOSAL_HEADER]: proposalId } }
    : undefined;
}
