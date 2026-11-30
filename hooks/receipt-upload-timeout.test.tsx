import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { fundingService } from "@/services/funding.service";
import { repaymentService } from "@/services/repayment.service";
import {
  fundingKeys,
  useConfirmTransferWithReceipt,
  useUploadReceipt,
} from "./use-funding";
import { repaymentKeys, usePayWithReceipt } from "./use-repayment";

afterEach(() => vi.restoreAllMocks());

it.each([
  {
    useReceiptMutation: useUploadReceipt,
    mockRequest: () => vi.spyOn(fundingService, "uploadReceipt"),
    keys: [fundingKeys.myTranches()],
  },
  {
    useReceiptMutation: useConfirmTransferWithReceipt,
    mockRequest: () => vi.spyOn(fundingService, "confirmTransferWithReceipt"),
    keys: [fundingKeys.myRounds()],
  },
  {
    useReceiptMutation: () => usePayWithReceipt("ticket"),
    mockRequest: () => vi.spyOn(repaymentService, "payWithReceipt"),
    keys: [repaymentKeys.all, fundingKeys.all],
  },
])(
  "refreshes affected queries after a receipt upload times out",
  async ({ useReceiptMutation, mockRequest, keys }) => {
    const timeout = { message: "Upload timed out", timedOut: true };
    mockRequest().mockRejectedValue(timeout);
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useReceiptMutation(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          trancheId: "ticket",
          repaymentDayIds: ["day"],
          file: new File([], "receipt.png"),
          idempotencyKey: "receipt-key",
        }),
      ).rejects.toEqual(timeout);
    });

    for (const queryKey of keys) {
      expect(invalidate).toHaveBeenCalledWith({ queryKey });
    }
  },
);
