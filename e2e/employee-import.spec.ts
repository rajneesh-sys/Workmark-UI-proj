import type { Page } from "@playwright/test";
import { expect, mockTenantDashboard, test } from "./fixtures";

const companyId = "55555555-5555-4555-8555-555555555555";
const actorId = "66666666-6666-4666-8666-666666666666";
const importId = "77777777-7777-4777-8777-777777777777";
const timestamp = "2026-01-01T00:00:00Z";

const response = (data: unknown, message = "OK") => ({
  success: true,
  message,
  data,
  timestamp,
});

function row(
  rowNumber: number,
  status: string,
  overrides: Record<string, unknown> = {},
) {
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
      designation: "Engineer",
      managerEmployeeCode: "",
      joiningDate: "2025-01-15",
    },
    errors: [],
    warnings: [],
    employeeId: null,
    ...overrides,
  };
}

async function signInAsAdmin(page: Page) {
  await mockTenantDashboard(page, companyId, actorId);
  await page.route("**/api/v1/auth/login", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        response({
          accessToken: "test-access-token",
          tokenType: "Bearer",
          expiresIn: 3600,
          user: {
            id: actorId,
            companyId,
            employeeId: null,
            email: "admin@example.test",
            role: "COMPANY_ADMIN",
          },
        }),
      ),
    });
  });
  await page.goto("/login");
  await page.getByLabel("Email address").fill("admin@example.test");
  await page.getByRole("textbox", { name: "Password" }).fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/workspace");
}

test("Company Admin previews, fixes and confirms a bulk employee import", async ({
  page,
}) => {
  let uploads = 0;
  let confirmed = false;
  let employeesListed = 0;
  // Sign in first so the dashboard mocks are registered before the import-specific routes below.
  await signInAsAdmin(page);

  await page.route("**/api/v1/employees/imports/limits", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        response({
          maxFileBytes: 2097152,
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
              field: "joiningDate",
              header: "Joining Date",
              required: true,
              description: "Format YYYY-MM-DD.",
              example: "2025-01-15",
            },
          ],
        }),
      ),
    });
  });
  await page.route("**/api/v1/employees/imports/template?*", async (route) => {
    expect(route.request().headers()["authorization"]).toBe(
      "Bearer test-access-token",
    );
    await route.fulfill({
      status: 200,
      headers: {
        "content-type": "text/csv",
        "content-disposition":
          'attachment; filename="workmark-employee-import-template.csv"',
      },
      body: "Employee Code,First Name,Last Name,Email,Phone,Department,Designation,Manager Employee Code,Joining Date\n",
    });
  });
  await page.route(
    (url) =>
      url.pathname === "/api/v1/employees/imports" &&
      url.origin === "http://127.0.0.1:4173",
    async (route) => {
      const request = route.request();
      expect(request.method()).toBe("POST");
      expect(request.headers()["content-type"]).toContain(
        "multipart/form-data",
      );
      expect(request.headers()["authorization"]).toBe(
        "Bearer test-access-token",
      );
      uploads += 1;
      const rows =
        uploads === 1
          ? [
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
            ]
          : [row(2, "VALID"), row(3, "VALID")];
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify(
          response({
            id: importId,
            fileName: "people.csv",
            fileFormat: "CSV",
            status: "PENDING_CONFIRMATION",
            mode: null,
            provisionAccounts: false,
            actorId,
            actorEmail: "admin@example.test",
            createdAt: timestamp,
            expiresAt: "2099-01-02T00:00:00Z",
            completedAt: null,
            failureReason: null,
            ignoredColumns: uploads === 1 ? ["Notes"] : [],
            summary: {
              totalRows: 2,
              validRows: uploads === 1 ? 1 : 2,
              invalidRows: uploads === 1 ? 1 : 0,
              duplicateRows: 0,
              createdRows: null,
              skippedRows: null,
              accountsProvisioned: null,
            },
            rows,
          }),
        ),
      });
    },
  );
  await page.route(
    `**/api/v1/employees/imports/${importId}/confirm`,
    async (route) => {
      expect(route.request().method()).toBe("POST");
      expect(route.request().postDataJSON()).toEqual({
        mode: "ALL_OR_NOTHING",
        provisionAccounts: false,
      });
      confirmed = true;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          response({
            id: importId,
            fileName: "people.csv",
            fileFormat: "CSV",
            status: "COMPLETED",
            mode: "ALL_OR_NOTHING",
            provisionAccounts: false,
            actorId,
            actorEmail: "admin@example.test",
            createdAt: timestamp,
            expiresAt: "2099-01-02T00:00:00Z",
            completedAt: timestamp,
            failureReason: null,
            ignoredColumns: [],
            summary: {
              totalRows: 2,
              validRows: 2,
              invalidRows: 0,
              duplicateRows: 0,
              createdRows: 2,
              skippedRows: 0,
              accountsProvisioned: null,
            },
            rows: [
              row(2, "CREATED", { employeeId: "e-2" }),
              row(3, "CREATED", { employeeId: "e-3" }),
            ],
          }),
        ),
      });
    },
  );
  await page.route(
    (url) =>
      url.pathname === "/api/v1/employees" &&
      url.origin === "http://127.0.0.1:4173",
    async (route) => {
      employeesListed += 1;
      const content = confirmed
        ? [
            {
              id: "e-2",
              companyId,
              employeeCode: "WM-2",
              firstName: "Asha",
              lastName: "Row2",
              email: "row2@example.com",
              phone: null,
              departmentId: null,
              managerId: null,
              designation: "Engineer",
              joiningDate: "2025-01-15",
              status: "ACTIVE",
            },
          ]
        : [];
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          response({
            content,
            pageNumber: 0,
            pageSize: 20,
            totalElements: content.length,
            totalPages: 1,
            first: true,
            last: true,
          }),
        ),
      });
    },
  );

  await page.getByRole("link", { name: "People", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Employee directory" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Import employees" }).click();
  await expect(
    page.getByRole("heading", { name: "Import employees" }),
  ).toBeVisible();
  await expect(page.getByText("Unique within the company.")).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV template (.csv)" }).click();
  expect((await download).suggestedFilename()).toBe(
    "workmark-employee-import-template.csv",
  );

  await page.getByTestId("employee-import-file").setInputFiles({
    name: "people.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Employee Code,First Name\nWM-2,Asha\n"),
  });
  await expect(page.getByText("people.csv")).toBeVisible();
  await page.getByRole("button", { name: "Validate and preview" }).click();

  await expect(page.getByText("Review people.csv")).toBeVisible();
  await expect(page.getByText("Ignored columns: Notes")).toBeVisible();
  await expect(
    page.getByText("Joining Date must use the format YYYY-MM-DD"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Import 0 employee(s)" }),
  ).toBeDisabled();
  await page.getByRole("tab", { name: "Invalid (1)" }).click();
  await expect(page.getByRole("row")).toHaveCount(2);

  await page.getByRole("button", { name: "Upload a different file" }).click();
  await page.getByTestId("employee-import-file").setInputFiles({
    name: "people.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Employee Code,First Name\nWM-2,Asha\nWM-3,Asha\n"),
  });
  await page.getByRole("button", { name: "Validate and preview" }).click();
  await expect(
    page.getByText("All 2 row(s) passed validation and can be imported."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Import 2 employee(s)" }).click();
  await expect(
    page.getByRole("heading", { name: "Import 2 employee(s)?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Confirm import" }).click();

  await expect(page.getByText("Import completed")).toBeVisible();
  await expect(
    page.getByText("2 employee record(s) were created from people.csv."),
  ).toBeVisible();
  const listedBefore = employeesListed;
  await page.getByRole("button", { name: "Open employee directory" }).click();
  await expect(page.getByText("Asha Row2")).toBeVisible();
  expect(employeesListed).toBeGreaterThan(listedBefore);
  expect(uploads).toBe(2);
});

test("Managers cannot open the import page", async ({ page }) => {
  await mockTenantDashboard(page, companyId, actorId);
  await page.route("**/api/v1/auth/login", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        response({
          accessToken: "test-access-token",
          tokenType: "Bearer",
          expiresIn: 3600,
          user: {
            id: actorId,
            companyId,
            employeeId: actorId,
            email: "manager@example.test",
            role: "MANAGER",
          },
        }),
      ),
    });
  });
  await page.goto("/login");
  await page.getByLabel("Email address").fill("manager@example.test");
  await page.getByRole("textbox", { name: "Password" }).fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/workspace");

  await page.getByRole("link", { name: "People", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Employee directory" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Import employees" }),
  ).toHaveCount(0);
  await page.goto("/team/import");
  await expect(
    page.getByRole("heading", { name: "Import employees" }),
  ).toHaveCount(0);
  await expect(page).not.toHaveURL(/\/team\/import$/);
});
