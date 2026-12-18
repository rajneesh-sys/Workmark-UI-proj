import {
  expect,
  test as base,
  type BrowserContext,
  type Page,
} from "@playwright/test";

const frontendOrigin = "http://127.0.0.1:4173";

export async function guardNetwork(context: BrowserContext) {
  const unexpected: string[] = [];
  context.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin !== frontendOrigin) {
      unexpected.push(`${request.method()} external ${url.pathname}`);
    }
  });
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (
      url.origin !== frontendOrigin ||
      url.pathname.startsWith("/api/v1/") ||
      url.pathname === "/api/v1" ||
      ["fetch", "xhr"].includes(request.resourceType())
    ) {
      if (url.origin === frontendOrigin) {
        unexpected.push(`${request.method()} local ${url.pathname}`);
      }
      await route.abort("blockedbyclient");
      return;
    }
    await route.continue();
  });
  return unexpected;
}

export async function mockTenantDashboard(
  page: Page,
  companyId: string,
  employeeId: string,
) {
  const timestamp = "2026-03-10T08:00:00Z";
  const emptyPage = {
    content: [],
    pageNumber: 0,
    pageSize: 5,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
  };
  const data: Record<string, unknown> = {
    "/companies/me": {
      id: companyId,
      companyName: "WorkMark Test",
      email: "company@example.test",
      phone: null,
      address: null,
      timeZoneId: "UTC",
      status: "ACTIVE",
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    "/employees/me": {
      id: employeeId,
      companyId,
      employeeCode: "WM-001",
      firstName: "Morgan",
      lastName: "Reed",
      email: "morgan@example.test",
      phone: null,
      departmentId: null,
      managerId: null,
      designation: null,
      joiningDate: "2025-02-01",
      status: "ACTIVE",
    },
    "/employees": emptyPage,
    "/departments": emptyPage,
    "/leaves/mine": emptyPage,
    "/leaves/pending": emptyPage,
    "/leaves/balances/mine": [],
    "/attendance/mine": emptyPage,
    "/attendance/open": null,
    "/attendance/daily": emptyPage,
  };
  for (const [path, response] of Object.entries(data)) {
    await page.route(
      (url) =>
        url.origin === frontendOrigin && url.pathname === `/api/v1${path}`,
      async (route) => {
        if (route.request().method() !== "GET") {
          await route.fallback();
          return;
        }
        await route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "OK",
            data: response,
            timestamp,
          }),
        });
      },
    );
  }
}

export const test = base.extend<{ networkGuard: void }>({
  networkGuard: [
    async ({ context }, use) => {
      const unexpected = await guardNetwork(context);
      await use();
      expect(unexpected, "Unexpected unmocked browser requests").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect } from "@playwright/test";
