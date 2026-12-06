import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  CompanyHistoryEntry,
  CompanyView,
  PageResponse,
  PlatformCompany,
  PlatformCompanySummary,
} from "../../types/api";
import {
  getCompanyHistory,
  getPlatformCompany,
  getPlatformCompanySummary,
  listPlatformCompanies,
  resendCompanyAdminActivation,
  transitionCompany,
} from "./companies-api";
import { CompaniesPage } from "./CompaniesPage";

vi.mock("./companies-api", () => ({
  getCompanyHistory: vi.fn(),
  getPlatformCompany: vi.fn(),
  getPlatformCompanySummary: vi.fn(),
  listPlatformCompanies: vi.fn(),
  resendCompanyAdminActivation: vi.fn(),
  transitionCompany: vi.fn(),
}));

const company: PlatformCompany = {
  id: "company-1",
  companyName: "Northwind Studio",
  email: "hello@northwind.test",
  phone: null,
  address: "1 Market Street",
  timeZoneId: "UTC",
  status: "ACTIVE",
  createdAt: "2026-01-01T10:00:00Z",
  updatedAt: "2026-01-02T10:00:00Z",
  companyAdmin: {
    id: "admin-1",
    name: "Morgan Reed",
    email: "admin@northwind.test",
    activationStatus: "PENDING",
  },
  employeeCount: 8,
};

const summary: PlatformCompanySummary = {
  totalCompanies: 12,
  activeCompanies: 8,
  suspendedCompanies: 2,
  archivedCompanies: 2,
  pendingAdminActivationCompanies: 3,
};

const history: CompanyHistoryEntry[] = [
  {
    id: "history-1",
    companyId: company.id,
    previousStatus: "ACTIVE",
    newStatus: "SUSPENDED",
    actorId: "super-admin-1",
    changedAt: "2026-01-02T10:00:00Z",
    reason: "Risk review",
  },
];

function companyPage(
  content: PlatformCompany[] = [company],
  pageNumber = 0,
): PageResponse<PlatformCompany> {
  return {
    content,
    pageNumber,
    pageSize: 20,
    totalElements: 21,
    totalPages: 2,
    first: pageNumber === 0,
    last: pageNumber === 1,
  };
}

function tenantView(status: CompanyView["status"]): CompanyView {
  return {
    id: company.id,
    companyName: company.companyName,
    email: company.email,
    phone: company.phone,
    address: company.address,
    timeZoneId: company.timeZoneId,
    status,
    createdAt: company.createdAt,
    updatedAt: company.updatedAt,
  };
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CompaniesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listPlatformCompanies).mockResolvedValue(companyPage());
  vi.mocked(getPlatformCompanySummary).mockResolvedValue(summary);
  vi.mocked(getPlatformCompany).mockResolvedValue(company);
  vi.mocked(getCompanyHistory).mockResolvedValue(history);
  vi.mocked(resendCompanyAdminActivation).mockResolvedValue();
  vi.mocked(transitionCompany).mockImplementation(async (_id, action) =>
    tenantView(
      action === "suspend" || action === "restore" ? "INACTIVE" : "ACTIVE",
    ),
  );
});

describe("Super Admin company directory", () => {
  it("shows previously onboarded companies and database-derived summary values", async () => {
    renderPage();

    expect(await screen.findByText("Northwind Studio")).toBeVisible();
    expect(screen.getByText("Morgan Reed")).toBeVisible();
    expect(screen.getByText("Pending", { exact: true })).toBeVisible();
    expect(
      within(screen.getByRole("row", { name: /Northwind Studio/ })).getByText(
        "8",
      ),
    ).toBeVisible();
    expect(screen.getByText("12")).toBeVisible();
    expect(screen.getByText("Pending admin activation")).toBeVisible();
    expect(listPlatformCompanies).toHaveBeenCalledWith(
      { page: 0, size: 20, sort: ["createdAt,desc"] },
      expect.any(AbortSignal),
    );
  });

  it("searches, filters, paginates, and sorts using supported directory parameters", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Northwind Studio");

    await user.type(
      screen.getByRole("searchbox", { name: "Search companies" }),
      "northwind",
    );
    await user.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => {
      expect(listPlatformCompanies).toHaveBeenLastCalledWith(
        {
          page: 0,
          size: 20,
          sort: ["createdAt,desc"],
          search: "northwind",
        },
        expect.any(AbortSignal),
      );
    });

    await user.selectOptions(
      screen.getByLabelText("Filter by company status"),
      "SUSPENDED",
    );
    await waitFor(() => {
      expect(listPlatformCompanies).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: "SUSPENDED", page: 0 }),
        expect.any(AbortSignal),
      );
    });

    await user.selectOptions(screen.getByLabelText("Companies per page"), "50");
    await waitFor(() => {
      expect(listPlatformCompanies).toHaveBeenLastCalledWith(
        expect.objectContaining({ size: 50 }),
        expect.any(AbortSignal),
      );
    });

    await user.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => {
      expect(listPlatformCompanies).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1 }),
        expect.any(AbortSignal),
      );
    });

    await user.click(screen.getByRole("button", { name: "Sort by Company" }));
    await waitFor(() => {
      expect(listPlatformCompanies).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 0, sort: ["companyName,asc"] }),
        expect.any(AbortSignal),
      );
    });
  });

  it("loads details and history, then confirms activation resend without exposing tokens", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(
      await screen.findByRole("button", { name: "View details" }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText("admin@northwind.test"),
    ).toBeVisible();
    expect(within(dialog).getByText("Risk review")).toBeVisible();
    await user.click(
      within(dialog).getByRole("button", { name: "Resend activation" }),
    );

    const confirmDialog = screen.getAllByRole("dialog").at(-1)!;
    expect(
      within(confirmDialog).getByText(/fresh one-time setup token/i),
    ).toBeVisible();
    await user.click(
      within(confirmDialog).getByRole("button", { name: "Resend activation" }),
    );
    await waitFor(() => {
      expect(resendCompanyAdminActivation).toHaveBeenCalledWith("company-1");
    });
    expect(
      await screen.findByText(/activation instructions were queued/i),
    ).toBeVisible();
  });

  it("requires a nonblank reason before any lifecycle request", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(
      await screen.findByRole("button", { name: "View details" }),
    );
    const details = screen.getAllByRole("dialog")[0]!;
    await user.click(within(details).getByRole("button", { name: "Suspend" }));

    const confirmDialog = screen.getAllByRole("dialog").at(-1)!;
    await user.type(
      within(confirmDialog).getByLabelText("Reason (required)"),
      "   ",
    );
    await user.click(
      within(confirmDialog).getByRole("button", { name: "Suspend" }),
    );
    expect(
      await within(confirmDialog).findByText(
        "Enter a reason of 1 to 1000 characters.",
      ),
    ).toBeVisible();
    expect(transitionCompany).not.toHaveBeenCalled();

    await user.clear(within(confirmDialog).getByLabelText("Reason (required)"));
    await user.type(
      within(confirmDialog).getByLabelText("Reason (required)"),
      "Risk review",
    );
    await user.click(
      within(confirmDialog).getByRole("button", { name: "Suspend" }),
    );
    await waitFor(() => {
      expect(transitionCompany).toHaveBeenCalledWith("company-1", "suspend", {
        reason: "Risk review",
      });
    });
  });

  it.each([
    ["SUSPENDED", "Reactivate", "reactivate"],
    ["ACTIVE", "Archive", "archive"],
    ["ARCHIVED", "Restore to Suspended", "restore"],
  ] as const)(
    "offers the correct %s lifecycle transition",
    async (status, actionLabel, action) => {
      const user = userEvent.setup();
      vi.mocked(getPlatformCompany).mockResolvedValue({
        ...company,
        status,
      });
      renderPage();
      await user.click(
        await screen.findByRole("button", { name: "View details" }),
      );
      const details = screen.getAllByRole("dialog")[0]!;
      await user.click(
        await within(details).findByRole("button", { name: actionLabel }),
      );
      const confirmDialog = screen.getAllByRole("dialog").at(-1)!;
      const confirmLabel =
        action === "restore" ? "Restore to Suspended" : actionLabel;
      await user.type(
        within(confirmDialog).getByLabelText("Reason (required)"),
        "Approved review",
      );
      await user.click(
        within(confirmDialog).getByRole("button", { name: confirmLabel }),
      );
      await waitFor(() => {
        expect(transitionCompany).toHaveBeenCalledWith("company-1", action, {
          reason: "Approved review",
        });
      });
    },
  );

  it("shows a retryable directory error without inventing companies", async () => {
    vi.mocked(listPlatformCompanies).mockRejectedValue(
      new Error("Permission denied"),
    );
    renderPage();
    expect(await screen.findByText("Unable to load companies")).toBeVisible();
    expect(screen.getByText("Permission denied")).toBeVisible();
    expect(screen.queryByText("Northwind Studio")).toBeNull();
  });
});
