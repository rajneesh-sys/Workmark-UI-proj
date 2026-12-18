import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../components/ui/Toast";
import { queryClient } from "../../services/query/query-client";
import { ApiError } from "../../services/api/ApiError";
import type {
  EmployeeImportLimits,
  EmployeeImportRow,
  EmployeeImportView,
} from "../../types/api";
import { UserRole, type UserRole as Role } from "../../types/auth";
import { AuthProvider, useAuth } from "../auth/AuthProvider";
import { EmployeeDirectoryPage } from "./EmployeeDirectoryPage";
import { EmployeeImportPage } from "./EmployeeImportPage";
import {
  confirmEmployeeImport,
  downloadImportErrorReport,
  downloadImportTemplate,
  getImportLimits,
  uploadEmployeeImport,
} from "./employee-imports-api";
import { listEmployees } from "./employees-api";

vi.mock("./employees-api", () => ({
  listEmployees: vi.fn(),
}));
vi.mock("./employee-imports-api", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./employee-imports-api")>();
  return {
    ...actual,
    getImportLimits: vi.fn(),
    downloadImportTemplate: vi.fn(),
    uploadEmployeeImport: vi.fn(),
    confirmEmployeeImport: vi.fn(),
    downloadImportErrorReport: vi.fn(),
  };
});

const limits: EmployeeImportLimits = {
  maxFileBytes: 2 * 1024 * 1024,
  maxRows: 1000,
  acceptedExtensions: [".csv", ".xlsx", ".xls"],
  columns: [
    {
      field: "employeeCode",
      header: "Employee Code",
      required: true,
      description: "Unique within the company.",
      example: "WM-1001",
    },
    {
      field: "phone",
      header: "Phone",
      required: false,
      description: "Optional.",
      example: "+91 1",
    },
  ],
};

function row(
  rowNumber: number,
  status: EmployeeImportRow["status"],
  overrides: Partial<EmployeeImportRow> = {},
): EmployeeImportRow {
  return {
    rowNumber,
    status,
    values: {
      employeeCode: `WM-${rowNumber}`,
      firstName: "Asha",
      lastName: `Row${rowNumber}`,
      email: `row${rowNumber}@example.com`,
      phone: "",
      department: "Engineering",
      designation: "",
      managerEmployeeCode: "",
      joiningDate: "2025-01-15",
    },
    errors: [],
    warnings: [],
    employeeId: null,
    ...overrides,
  };
}

function view(overrides: Partial<EmployeeImportView> = {}): EmployeeImportView {
  return {
    id: "import-1",
    fileName: "people.csv",
    fileFormat: "CSV",
    status: "PENDING_CONFIRMATION",
    mode: null,
    provisionAccounts: false,
    actorId: "user-1",
    actorEmail: "user@example.test",
    createdAt: "2026-03-10T08:00:00Z",
    expiresAt: "2099-03-11T08:00:00Z",
    completedAt: null,
    failureReason: null,
    ignoredColumns: [],
    summary: {
      totalRows: 3,
      validRows: 1,
      invalidRows: 1,
      duplicateRows: 1,
      createdRows: null,
      skippedRows: null,
      accountsProvisioned: null,
    },
    rows: [
      row(2, "VALID"),
      row(3, "INVALID", {
        errors: [
          {
            field: "joiningDate",
            code: "INVALID_DATE",
            message: "Joining Date must use the format YYYY-MM-DD",
          },
        ],
      }),
      row(4, "DUPLICATE", {
        errors: [
          {
            field: "email",
            code: "DUPLICATE_EXISTING",
            message:
              'Email "row4@example.com" already belongs to an employee in this company',
          },
        ],
      }),
    ],
    ...overrides,
  };
}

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

function renderImportPage(role: Role = UserRole.HR) {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={["/team/import"]}>
            <Session role={role}>
              <Routes>
                <Route path="/team/import" element={<EmployeeImportPage />} />
                <Route path="/team" element={<h1>Employee directory</h1>} />
              </Routes>
            </Session>
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

function csvFile(name = "people.csv", size?: number) {
  const content = size ? "x".repeat(size) : "Employee Code,First Name\n";
  return new File([content], name, { type: "text/csv" });
}

async function startAndSelectFile(file: File) {
  const user = userEvent.setup({ applyAccept: false });
  renderImportPage();
  await user.click(screen.getByRole("button", { name: "Start session" }));
  await screen.findByText("Import employees");
  await user.upload(screen.getByTestId("employee-import-file"), file);
  return user;
}

beforeEach(() => {
  queryClient.clear();
  vi.clearAllMocks();
  vi.mocked(getImportLimits).mockResolvedValue(limits);
  vi.mocked(uploadEmployeeImport).mockResolvedValue(view());
  vi.mocked(downloadImportTemplate).mockResolvedValue({
    filename: "template.xlsx",
  });
  vi.mocked(downloadImportErrorReport).mockResolvedValue({
    filename: "errors.csv",
  });
  vi.mocked(listEmployees).mockResolvedValue({
    content: [],
    pageNumber: 0,
    pageSize: 20,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
  });
});

describe("employee bulk import", () => {
  it("does not display a fallback size or allow upload when server limits fail", async () => {
    vi.mocked(getImportLimits)
      .mockRejectedValueOnce(
        new ApiError({
          status: 503,
          message: "limits unavailable",
          fieldErrors: {},
          kind: "http",
        }),
      )
      .mockResolvedValue(limits);
    const user = userEvent.setup();
    renderImportPage();
    await user.click(screen.getByRole("button", { name: "Start session" }));

    expect(
      await screen.findByText(
        "Unable to load current upload limits. Upload is disabled until they are available.",
      ),
    ).toBeVisible();
    expect(screen.queryByText(/Maximum 2 MB/)).not.toBeInTheDocument();
    expect(screen.getByTestId("employee-import-file")).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Retry limits" }));
    expect(
      await screen.findByText(/Maximum 2 MB and 1000 rows per file/),
    ).toBeVisible();
    expect(screen.getByTestId("employee-import-file")).toBeEnabled();
  });
  it("shows the import entry point only to Company Admin and HR", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter>
            <Session role={UserRole.HR}>
              <EmployeeDirectoryPage />
            </Session>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Start session" }));
    expect(
      await screen.findByRole("link", { name: "Import employees" }),
    ).toHaveAttribute("href", "/team/import");
    unmount();

    queryClient.clear();
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter>
            <Session role={UserRole.Manager}>
              <EmployeeDirectoryPage />
            </Session>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Start session" }));
    await screen.findByText("Employee directory");
    expect(
      screen.queryByRole("link", { name: "Import employees" }),
    ).not.toBeInTheDocument();
  });

  it("downloads templates and lists the template columns", async () => {
    const user = userEvent.setup();
    renderImportPage();
    await user.click(screen.getByRole("button", { name: "Start session" }));

    expect(await screen.findByText("Employee Code")).toBeVisible();
    expect(screen.getByText("Required")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Excel template (.xlsx)" }),
    );
    await user.click(
      screen.getByRole("button", { name: "CSV template (.csv)" }),
    );
    await waitFor(() =>
      expect(downloadImportTemplate).toHaveBeenNthCalledWith(1, "xlsx"),
    );
    expect(downloadImportTemplate).toHaveBeenNthCalledWith(2, "csv");
    expect(await screen.findAllByText("Template downloaded")).not.toHaveLength(
      0,
    );
  });

  it("rejects unsupported, empty and oversized files before uploading", async () => {
    const user = await startAndSelectFile(
      new File(["x"], "people.pdf", { type: "application/pdf" }),
    );
    expect(
      await screen.findByText(
        "Choose a .csv, .xlsx or .xls file exported from the template.",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Validate and preview" }),
    ).toBeDisabled();

    await user.upload(
      screen.getByTestId("employee-import-file"),
      csvFile("big.csv", 3 * 1024 * 1024),
    );
    expect(
      await screen.findByText(
        "The file is larger than 2 MB. Split it into smaller files.",
      ),
    ).toBeVisible();

    await user.upload(
      screen.getByTestId("employee-import-file"),
      new File([], "empty.csv", { type: "text/csv" }),
    );
    expect(
      await screen.findByText("The selected file is empty."),
    ).toBeVisible();
    expect(uploadEmployeeImport).not.toHaveBeenCalled();
  });

  it("surfaces backend file-level validation messages", async () => {
    vi.mocked(uploadEmployeeImport).mockRejectedValue(
      new ApiError({
        status: 400,
        message: "Please review the information and try again.",
        fieldErrors: {
          file: "Missing required columns: Last Name, Email, Joining Date",
        },
        kind: "http",
      }),
    );
    const user = await startAndSelectFile(csvFile());
    await user.click(
      screen.getByRole("button", { name: "Validate and preview" }),
    );

    expect(
      await screen.findByText(
        "Missing required columns: Last Name, Email, Joining Date",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Validate and preview" }),
    ).toBeEnabled();
  });

  it("previews validation results, filters rows and blocks atomic import when rows are invalid", async () => {
    const user = await startAndSelectFile(csvFile());
    await user.click(
      screen.getByRole("button", { name: "Validate and preview" }),
    );

    expect(await screen.findByText("Review people.csv")).toBeVisible();
    expect(uploadEmployeeImport).toHaveBeenCalledWith(expect.any(File));
    const summary = within(screen.getByLabelText("Validation summary"));
    expect(
      summary.getByText("Rows in file").nextElementSibling,
    ).toHaveTextContent("3");
    expect(summary.getByText("Valid").nextElementSibling).toHaveTextContent(
      "1",
    );
    expect(summary.getByText("Invalid").nextElementSibling).toHaveTextContent(
      "1",
    );
    expect(
      summary.getByText("Duplicates").nextElementSibling,
    ).toHaveTextContent("1");
    expect(
      screen.getByText("Joining Date must use the format YYYY-MM-DD"),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Import 0 employee(s)" }),
    ).toBeDisabled();

    await user.click(screen.getByRole("tab", { name: "Invalid (1)" }));
    expect(screen.getAllByRole("row")).toHaveLength(2);
    expect(screen.getByText("WM-3")).toBeVisible();

    await user.click(
      screen.getByRole("radio", { name: /Import valid rows only/ }),
    );
    expect(
      screen.getByRole("button", { name: "Import 1 employee(s)" }),
    ).toBeEnabled();

    await user.click(
      screen.getByRole("button", { name: "Download error report" }),
    );
    await waitFor(() =>
      expect(downloadImportErrorReport).toHaveBeenCalledWith("import-1"),
    );
  });

  it("confirms an import, shows the result and refreshes the directory cache", async () => {
    const allValid = view({
      summary: {
        totalRows: 2,
        validRows: 2,
        invalidRows: 0,
        duplicateRows: 0,
        createdRows: null,
        skippedRows: null,
        accountsProvisioned: null,
      },
      rows: [row(2, "VALID"), row(3, "VALID")],
    });
    vi.mocked(uploadEmployeeImport).mockResolvedValue(allValid);
    vi.mocked(confirmEmployeeImport).mockResolvedValue(
      view({
        status: "COMPLETED",
        mode: "ALL_OR_NOTHING",
        provisionAccounts: true,
        completedAt: "2026-03-10T08:05:00Z",
        summary: {
          totalRows: 2,
          validRows: 2,
          invalidRows: 0,
          duplicateRows: 0,
          createdRows: 2,
          skippedRows: 0,
          accountsProvisioned: 2,
        },
        rows: [
          row(2, "CREATED", { employeeId: "employee-2" }),
          row(3, "CREATED", { employeeId: "employee-3" }),
        ],
      }),
    );
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const user = await startAndSelectFile(csvFile());
    await user.click(
      screen.getByRole("button", { name: "Validate and preview" }),
    );
    await screen.findByText("Review people.csv");

    await user.click(
      screen.getByRole("checkbox", { name: /Also create login accounts/ }),
    );
    await user.click(
      screen.getByRole("button", { name: "Import 2 employee(s)" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Import 2 employee(s)?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Confirm import" }));

    expect(await screen.findByText("Import completed")).toBeVisible();
    expect(confirmEmployeeImport).toHaveBeenCalledWith("import-1", {
      mode: "ALL_OR_NOTHING",
      provisionAccounts: true,
    });
    expect(screen.getByText("Created").nextElementSibling).toHaveTextContent(
      "2",
    );
    expect(
      screen.getByText("Accounts provisioned").nextElementSibling,
    ).toHaveTextContent("2");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["employees"] });
    expect(screen.getByText("Employees imported")).toBeVisible();

    await user.click(
      screen.getByRole("button", { name: "Open employee directory" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Employee directory" }),
    ).toBeVisible();
  });

  it("explains a rejected confirmation and offers the error report", async () => {
    const allValid = view({
      summary: {
        totalRows: 1,
        validRows: 1,
        invalidRows: 0,
        duplicateRows: 0,
        createdRows: null,
        skippedRows: null,
        accountsProvisioned: null,
      },
      rows: [row(2, "VALID")],
    });
    vi.mocked(uploadEmployeeImport).mockResolvedValue(allValid);
    vi.mocked(confirmEmployeeImport).mockResolvedValue(
      view({
        status: "REJECTED",
        mode: "ALL_OR_NOTHING",
        failureReason: "Validation failed for 1 row(s); nothing was imported",
        summary: {
          totalRows: 1,
          validRows: 0,
          invalidRows: 0,
          duplicateRows: 1,
          createdRows: 0,
          skippedRows: 1,
          accountsProvisioned: null,
        },
        rows: [
          row(2, "DUPLICATE", {
            errors: [
              {
                field: "employeeCode",
                code: "DUPLICATE_EXISTING",
                message: 'Employee Code "WM-2" already exists in this company',
              },
            ],
          }),
        ],
      }),
    );
    const user = await startAndSelectFile(csvFile());
    await user.click(
      screen.getByRole("button", { name: "Validate and preview" }),
    );
    await screen.findByText("Review people.csv");
    await user.click(
      screen.getByRole("button", { name: "Import 1 employee(s)" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Confirm import" }),
    );

    expect(await screen.findByText("Import not applied")).toBeVisible();
    expect(
      screen.getByText("Validation failed for 1 row(s); nothing was imported"),
    ).toBeVisible();
    expect(
      screen.getByText('Employee Code "WM-2" already exists in this company'),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Download error report" }),
    );
    await waitFor(() =>
      expect(downloadImportErrorReport).toHaveBeenCalledWith("import-1"),
    );
    await user.click(
      screen.getByRole("button", { name: "Import another file" }),
    );
    expect(
      await screen.findByText("2. Upload the completed file"),
    ).toBeVisible();
  });
});
