import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryClient } from "../../services/query/query-client";
import { registerCompany, updateCompanyStatus } from "./companies-api";
import { CompanyOnboardingPage } from "./CompanyOnboardingPage";

vi.mock("./companies-api", () => ({
  registerCompany: vi.fn(),
  updateCompanyStatus: vi.fn(),
}));

beforeEach(() => {
  queryClient.clear();
  vi.clearAllMocks();
  vi.mocked(registerCompany).mockResolvedValue({
    companyId: "company-1",
    companyName: "Northwind Studio",
    companyAdminId: "admin-1",
    companyAdminEmail: "admin@northwind.test",
    passwordSetupToken: "test-setup-token",
  });
  vi.mocked(updateCompanyStatus).mockResolvedValue({
    id: "company-1",
    companyName: "Northwind Studio",
    email: "hello@northwind.test",
    phone: null,
    address: null,
    timeZoneId: "UTC",
    status: "INACTIVE",
    createdAt: "2025-01-01T00:00:00Z",
    updatedAt: "2025-01-01T00:00:00Z",
  });
});

describe("Super Admin company onboarding", () => {
  it("submits the audited registration DTO without exposing the setup token", async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={queryClient}>
        <CompanyOnboardingPage />
      </QueryClientProvider>,
    );

    await user.type(screen.getByLabelText("Company name"), "Northwind Studio");
    await user.type(
      screen.getByLabelText("Company email"),
      "hello@northwind.test",
    );
    await user.type(screen.getByLabelText("Administrator name"), "Morgan Reed");
    await user.type(
      screen.getByLabelText("Administrator email"),
      "admin@northwind.test",
    );
    fireEvent.change(screen.getByLabelText("Address (optional)"), {
      target: { value: "1 Market Street" },
    });

    await user.click(screen.getByRole("button", { name: "Create company" }));

    await waitFor(() => {
      expect(registerCompany).toHaveBeenCalledWith({
        companyName: "Northwind Studio",
        companyEmail: "hello@northwind.test",
        phone: null,
        address: "1 Market Street",
        adminName: "Morgan Reed",
        adminEmail: "admin@northwind.test",
      });
    });
    expect(await screen.findByText("Company created")).toBeVisible();
    expect(
      screen.getByText(/review current activation status and resend/i),
    ).toBeVisible();
    expect(screen.queryByText("test-setup-token")).toBeNull();
  });

  it("changes status only for the company returned by onboarding after confirmation", async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={queryClient}>
        <CompanyOnboardingPage />
      </QueryClientProvider>,
    );

    await user.type(screen.getByLabelText("Company name"), "Northwind Studio");
    await user.type(
      screen.getByLabelText("Company email"),
      "hello@northwind.test",
    );
    await user.type(screen.getByLabelText("Administrator name"), "Morgan Reed");
    await user.type(
      screen.getByLabelText("Administrator email"),
      "admin@northwind.test",
    );
    await user.click(screen.getByRole("button", { name: "Create company" }));
    await screen.findByText("Company created");

    await user.click(screen.getByRole("button", { name: "Suspend company" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Suspend company",
      }),
    );
    expect(
      await screen.findByText("Enter a reason of 1 to 1000 characters."),
    ).toBeVisible();
    await user.type(screen.getByLabelText("Reason (required)"), "Risk review");
    expect(
      await screen.findByRole("heading", {
        name: "Suspend this company?",
      }),
    ).toBeVisible();
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Suspend company",
      }),
    );

    await waitFor(() => {
      expect(updateCompanyStatus).toHaveBeenCalledWith(
        "company-1",
        "INACTIVE",
        "Risk review",
      );
    });
    expect(await screen.findByText("Suspended")).toBeVisible();
  });
});
