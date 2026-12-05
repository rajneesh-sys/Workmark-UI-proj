import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryClient } from "../../services/query/query-client";
import type { CompanyView } from "../../types/api";
import { UserRole, type UserRole as Role } from "../../types/auth";
import { AuthProvider, useAuth } from "../auth/AuthProvider";
import { getMyCompany, updateMyCompany } from "./companies-api";
import { CompanyProfilePage } from "./CompanyProfilePage";

vi.mock("./companies-api", () => ({
  getMyCompany: vi.fn(),
  updateMyCompany: vi.fn(),
}));

const company: CompanyView = {
  id: "company-1",
  companyName: "Northwind Studio",
  email: "hello@northwind.test",
  phone: null,
  address: null,
  timeZoneId: "UTC",
  status: "ACTIVE",
  createdAt: "2025-01-01T00:00:00Z",
  updatedAt: "2025-01-01T00:00:00Z",
};

function Session({ role, children }: { role: Role; children: ReactNode }) {
  const { user, establishSession } = useAuth();
  if (!user) {
    return (
      <button
        type="button"
        onClick={() =>
          establishSession({
            accessToken: "test-token",
            tokenType: "Bearer",
            expiresIn: 3600,
            user: {
              id: "user-1",
              companyId: "company-1",
              employeeId: null,
              email: "user@example.test",
              role,
            },
          })
        }
      >
        Start session
      </button>
    );
  }
  return children;
}

function renderProfile(role: Role) {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter>
          <Session role={role}>
            <CompanyProfilePage />
          </Session>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  queryClient.clear();
  vi.clearAllMocks();
  vi.mocked(getMyCompany).mockResolvedValue(company);
  vi.mocked(updateMyCompany).mockResolvedValue({
    ...company,
    timeZoneId: "America/Los_Angeles",
    updatedAt: "2025-01-02T00:00:00Z",
  });
});

describe("company profile role permissions", () => {
  it("allows Company Admin to update the current company profile", async () => {
    const user = userEvent.setup();
    renderProfile(UserRole.CompanyAdmin);
    await user.click(screen.getByRole("button", { name: "Start session" }));

    expect(await screen.findByLabelText("Company name")).toHaveValue(
      "Northwind Studio",
    );
    expect(
      screen.getByRole("button", { name: "Save company profile" }),
    ).toBeVisible();
  });

  it("keeps HR company profile access read-only", async () => {
    const user = userEvent.setup();
    renderProfile(UserRole.HR);
    await user.click(screen.getByRole("button", { name: "Start session" }));

    expect(
      await screen.findByText("Company profile is read-only"),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Save company profile" }),
    ).toBeNull();
    expect(screen.queryByLabelText("Company name")).toBeNull();
  });

  it("validates timezone values and confirms a valid timezone change", async () => {
    const user = userEvent.setup();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    renderProfile(UserRole.CompanyAdmin);
    await user.click(screen.getByRole("button", { name: "Start session" }));

    const timeZone = await screen.findByLabelText("Company time zone");
    await user.clear(timeZone);
    await user.type(timeZone, "Not/AZone");
    await user.click(
      screen.getByRole("button", { name: "Save company profile" }),
    );
    expect(
      await screen.findByText("Enter a valid IANA timezone identifier."),
    ).toBeVisible();
    expect(updateMyCompany).not.toHaveBeenCalled();

    await user.clear(timeZone);
    await user.type(timeZone, "America/Los_Angeles");
    await user.click(
      screen.getByRole("button", { name: "Save company profile" }),
    );
    expect(
      await screen.findByRole("heading", {
        name: "Change the company time zone?",
      }),
    ).toBeVisible();
    expect(updateMyCompany).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Confirm time zone" }));

    await waitFor(() => {
      expect(updateMyCompany).toHaveBeenCalledWith({
        companyName: company.companyName,
        email: company.email,
        phone: null,
        address: null,
        timeZoneId: "America/Los_Angeles",
      });
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["attendance"],
    });
  });
});
