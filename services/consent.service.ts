import { apiClient } from "@/lib/api-client";
import { CONSENT_ENDPOINTS } from "@/lib/endpoints";

// Accepting the Terms & Services and data consent (Contract 1). Mirrors
// backend app/consent/schemas.py.

export interface ConsentStatus {
  version: string;
  // True until the user has a valid acceptance.
  required: boolean;
  accepted_at: string | null;
}

// Every box is its own field and must be true: the backend refuses anything
// else with 422.
export interface ConsentAcceptPayload {
  version: string;
  terms: true;
  data_processing: true;
  data_sharing_tpv: true;
}

export const consentService = {
  getStatus() {
    return apiClient.get<ConsentStatus>(CONSENT_ENDPOINTS.status);
  },

  accept(payload: ConsentAcceptPayload) {
    return apiClient.post<ConsentStatus>(CONSENT_ENDPOINTS.accept, payload);
  },
};
