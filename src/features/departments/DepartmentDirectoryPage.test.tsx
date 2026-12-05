import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryClient } from "../../services/query/query-client";
import type { DepartmentView, PageResponse } from "../../types/api";
import { UserRole, type UserRole as Role } from "../../types/auth";
import { AuthProvider, useAuth } from "../auth/AuthProvider";
import { listDepartments } from "./departments-api";
import { DepartmentDirectoryPage } from "./DepartmentDirectoryPage";

vi.mock("./departments-api", () => ({
  listDepartments: vi.fn(),
  createDepartment: vi.fn(),
  updateDepartment: vi.fn(),
  deleteDepartment: vi.fn(),
}));

const department: DepartmentView = {
  id: "department-1",
  companyId: "company-1",
  departmentName: "People",
  description: "People operations",
  status: "ACTIVE",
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

function renderDepartments(role: Role) {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter>
          <Session role={role}>
            <DepartmentDirectoryPage />
          </Session>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  queryClient.clear();
  vi.clearAllMocks();
  const response: PageResponse<DepartmentView> = {
    content: [department],
    pageNumber: 0,
    pageSize: 20,
    totalElements: 1,
    totalPages: 1,
    first: true,
    last: true,
  };
  vi.mocked(listDepartments).mockResolvedValue(response);
});

describe("department role permissions", () => {
  it("allows managers to view but not mutate company departments", async () => {
    const user = userEvent.setup();
    renderDepartments(UserRole.Manager);
    await user.click(screen.getByRole("button", { name: "Start session" }));

    expect(await screen.findByText("People")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Add department" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit People" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete People" })).toBeNull();
  });

  it("shows HR the audited department management controls", async () => {
    const user = userEvent.setup();
    renderDepartments(UserRole.HR);
    await user.click(screen.getByRole("button", { name: "Start session" }));

    expect(
      await screen.findByRole("button", { name: "Add department" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Edit People" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Delete People" })).toBeVisible();
  });
});
