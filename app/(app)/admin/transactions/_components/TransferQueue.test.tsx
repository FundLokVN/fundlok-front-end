import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { TransferQueue } from "./TransferQueue";

const queue = vi.hoisted(() => ({ total: 21, requestedPages: [] as number[] }));

vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({ locale: "en", t: (key: string) => key }),
}));
vi.mock("./TransferReviewSheet", () => ({ TransferReviewSheet: () => null }));
vi.mock("@/hooks/use-admin-funding", () => ({
  useAdminInvestorTransfers: ({ page }: { page: number }) => {
    queue.requestedPages.push(page);
    const items =
      page === 1 || queue.total > 20
        ? [
            {
              id: "ticket",
              project_name: page === 1 ? "First project" : "Last project",
              amount_vnd: 1,
            },
          ]
        : [];
    return {
      data: { items, total: queue.total },
      isLoading: false,
      isFetching: false,
    };
  },
}));

it("returns to the last existing page after the queue shrinks", () => {
  const { rerender } = render(<TransferQueue status="NEEDS_ACTION" />);
  fireEvent.click(
    screen.getByRole("button", { name: "admin.pagination.next" }),
  );
  expect(screen.getByText("Last project")).toBeInTheDocument();

  queue.total = 20;
  rerender(<TransferQueue status="NEEDS_ACTION" />);

  expect(queue.requestedPages.at(-1)).toBe(1);
  expect(screen.getByText("First project")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "admin.pagination.next" }),
  ).toBeDisabled();
});
