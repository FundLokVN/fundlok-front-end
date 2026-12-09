import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import enDictionary from "@/lib/i18n/en.json";
import type { Project } from "@/services/projects.service";
import { SmeDashboard } from "./SmeDashboard";

const t = (key: string) => {
  const value = key
    .split(".")
    .reduce<unknown>(
      (acc, part) =>
        acc && typeof acc === "object"
          ? (acc as Record<string, unknown>)[part]
          : undefined,
      enDictionary,
    );
  return typeof value === "string" ? value : key;
};

vi.mock("@/lib/i18n", () => ({
  useTranslations: () => ({ t, locale: "en" }),
}));
vi.mock("@/hooks/use-verification-gate", () => ({
  useVerificationGate: () => ({
    needsVerification: () => false,
    openVerification: () => {},
  }),
}));
// The application panel has its own tests; here it only marks which project
// the dashboard put first.
vi.mock("./loan-application/LoanApplicationSection", () => ({
  LoanApplicationSection: ({ project }: { project: Project }) => (
    <div data-testid="current-request">{project.id}</div>
  ),
}));

const project = (id: string, status: string, amount = 50_000_000): Project => ({
  id,
  legal_name: `Cong Ty ${id}`,
  tax_id: "0101234567",
  industry: "retail",
  address: {},
  incorporation_date: "2021-04-12",
  status,
  created_at: "2026-11-01T08:00:00Z",
  loan_application: {
    requested_amount: amount,
  } as Project["loan_application"],
});

describe("SmeDashboard", () => {
  it("offers a new request once every request has ended", () => {
    render(<SmeDashboard projects={[project("repaid", "CLOSED")]} />);

    expect(
      screen.getByRole("heading", { name: "Your last request has ended" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Start a new request" }),
    ).toHaveAttribute("href", "/project-application");
  });

  it("says the documents carry over when the last request was approved", () => {
    const repaid = project("repaid", "CLOSED");
    repaid.loan_application = {
      ...repaid.loan_application,
      approval: {},
    } as Project["loan_application"];
    render(<SmeDashboard projects={[repaid]} />);

    expect(
      screen.getByText(/you only choose the new amount and term/),
    ).toBeInTheDocument();
  });

  it("offers no new request while one is in progress", () => {
    render(
      <SmeDashboard
        projects={[project("new", "DRAFT"), project("repaid", "CLOSED")]}
      />,
    );

    expect(
      screen.queryByRole("link", { name: "Start a new request" }),
    ).not.toBeInTheDocument();
  });

  it("shows the newest request first and links to each earlier one", () => {
    render(
      <SmeDashboard
        projects={[
          project("new", "DRAFT"),
          project("repaid", "CLOSED", 80_000_000),
        ]}
      />,
    );

    expect(screen.getByTestId("current-request")).toHaveTextContent("new");
    const earlier = within(
      screen.getByRole("region", { name: "Previous requests" }),
    ).getByRole("link");
    expect(earlier).toHaveAttribute("href", "/dashboard/projects/repaid");
    expect(earlier).toHaveTextContent("Cong Ty repaid");
    expect(earlier).toHaveTextContent("Requested ₫80,000,000");
    expect(earlier).toHaveTextContent("Ended");
  });

  it("joins only the address parts that are filled in", () => {
    const filed = project("new", "DRAFT");
    filed.address = {
      street: "12 Trần Phú",
      city: "Đà Lạt",
      country: "Vietnam",
    };
    render(<SmeDashboard projects={[filed]} />);

    expect(
      screen.getByText("12 Trần Phú, Đà Lạt, Vietnam"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/undefined/)).toBeNull();
  });

  it("prints a numeric address part instead of crashing on it", () => {
    const filed = project("new", "DRAFT");
    // Free-form JSON on the backend: nothing stops a number here.
    filed.address = { city: "Đà Lạt", postal_code: 66000 };
    render(<SmeDashboard projects={[filed]} />);

    expect(screen.getByText("Đà Lạt, 66000")).toBeInTheDocument();
  });

  it("says the industry is not specified instead of leaving it blank", () => {
    const filed = project("new", "DRAFT");
    filed.industry = "";
    render(<SmeDashboard projects={[filed]} />);

    expect(
      screen.getAllByText(enDictionary.dashboard.projectCard.noIndustry).length,
    ).toBeGreaterThan(0);
  });

  it("says there is no address when none of its parts are filled in", () => {
    render(<SmeDashboard projects={[project("new", "DRAFT")]} />);

    expect(
      screen.getByText(enDictionary.dashboard.sme.noAddress),
    ).toBeInTheDocument();
  });
});
