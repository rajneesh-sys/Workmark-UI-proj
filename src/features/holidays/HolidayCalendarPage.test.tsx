import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../components/ui/Toast";
import type { CompanyView, HolidayCalendarView } from "../../types/api";
import { UserRole, type UserRole as Role } from "../../types/auth";
import { AuthProvider, useAuth } from "../auth/AuthProvider";
import * as companiesApi from "../companies/companies-api";
import * as holidayApi from "./holidays-api";
import { HolidayCalendarPage } from "./HolidayCalendarPage";

vi.mock("../companies/companies-api", () => ({ getMyCompany: vi.fn() }));
vi.mock("./holidays-api", () => ({
  addHoliday: vi.fn(),
  archiveHolidayCalendar: vi.fn(),
  createHolidayCalendar: vi.fn(),
  getHolidayCalendar: vi.fn(),
  listHolidayCalendars: vi.fn(),
  listHolidays: vi.fn(),
  publishHolidayCalendar: vi.fn(),
}));

const companyId = "11111111-1111-4111-8111-111111111111";
const calendarId = "22222222-2222-4222-8222-222222222222";
const actorId = "33333333-3333-4333-8333-333333333333";
const now = "2026-01-01T00:00:00Z";
const currentYear = new Date().getFullYear();
const company: CompanyView = {
  id: companyId,
  companyName: "WorkMark Test",
  email: "workmark@example.test",
  phone: null,
  address: null,
  timeZoneId: "UTC",
  status: "ACTIVE",
  createdAt: now,
  updatedAt: now,
};
const calendar: HolidayCalendarView = {
  id: calendarId,
  companyId,
  calendarName: "Company holidays",
  year: 2027,
  status: "DRAFT",
  effectiveFrom: "2027-01-01",
  effectiveTo: null,
  createdBy: actorId,
  updatedBy: actorId,
  createdAt: now,
  updatedAt: now,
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
              id: actorId,
              companyId,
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

function renderCalendar(role: Role) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter>
            <Session role={role}>
              <HolidayCalendarPage />
            </Session>
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(companiesApi.getMyCompany).mockResolvedValue(company);
  vi.mocked(holidayApi.listHolidayCalendars).mockResolvedValue([calendar]);
  vi.mocked(holidayApi.getHolidayCalendar).mockResolvedValue(calendar);
  vi.mocked(holidayApi.listHolidays).mockResolvedValue([]);
  vi.mocked(holidayApi.createHolidayCalendar).mockResolvedValue(calendar);
});

describe("holiday calendar role-aware management", () => {
  it.each([UserRole.CompanyAdmin, UserRole.HR])(
    "%s can create a company-scoped draft calendar",
    async (role) => {
      const user = userEvent.setup();
      renderCalendar(role);
      await user.click(screen.getByRole("button", { name: "Start session" }));
      await user.click(
        await screen.findByRole("button", { name: "Create calendar" }),
      );
      await user.clear(screen.getByLabelText("Calendar name"));
      await user.type(screen.getByLabelText("Calendar name"), "2027 Holidays");
      await user.click(screen.getByRole("button", { name: "Create draft" }));

      expect(
        await screen.findByText("Holiday calendar created as draft"),
      ).toBeVisible();
      expect(holidayApi.createHolidayCalendar).toHaveBeenCalledWith(companyId, {
        calendarName: "2027 Holidays",
        year: currentYear,
        effectiveFrom: `${currentYear}-01-01`,
        effectiveTo: null,
      });
    },
  );

  it.each([UserRole.Manager, UserRole.Employee])(
    "%s can view holidays but cannot write",
    async (role) => {
      const user = userEvent.setup();
      renderCalendar(role);
      await user.click(screen.getByRole("button", { name: "Start session" }));

      expect(
        await screen.findByRole("heading", { name: "Holiday calendars" }),
      ).toBeVisible();
      expect(await screen.findByText("Company holidays · 2027")).toBeVisible();
      expect(
        screen.queryByRole("button", { name: "Create calendar" }),
      ).toBeNull();
      expect(screen.queryByRole("button", { name: "Add holiday" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Archive" })).toBeNull();
      expect(holidayApi.listHolidayCalendars).toHaveBeenCalledWith(
        companyId,
        expect.any(AbortSignal),
      );
      expect(holidayApi.createHolidayCalendar).not.toHaveBeenCalled();
    },
  );

  it("filters calendars by the year returned by the backend", async () => {
    const user = userEvent.setup();
    const nextYearCalendar = {
      ...calendar,
      id: actorId,
      calendarName: "Next year",
      year: 2028,
    };
    vi.mocked(holidayApi.listHolidayCalendars).mockResolvedValue([
      calendar,
      nextYearCalendar,
    ]);
    vi.mocked(holidayApi.getHolidayCalendar).mockImplementation(
      async (_companyId, selectedCalendarId) =>
        selectedCalendarId === actorId ? nextYearCalendar : calendar,
    );
    renderCalendar(UserRole.Employee);
    await user.click(screen.getByRole("button", { name: "Start session" }));
    await screen.findByText("Company holidays · 2027");

    await user.selectOptions(screen.getByLabelText("Filter by year"), "2028");

    expect(await screen.findByText("Next year")).toBeVisible();
    expect(screen.queryByText("Company holidays")).toBeNull();
  });

  it("validates required holiday details before submitting", async () => {
    const user = userEvent.setup();
    renderCalendar(UserRole.HR);
    await user.click(screen.getByRole("button", { name: "Start session" }));
    await user.click(
      (await screen.findAllByRole("button", { name: "Add holiday" }))[0]!,
    );
    await user.click(
      (await screen.findAllByRole("button", { name: "Add holiday" }))[0]!,
    );

    expect(
      await screen.findByText("Enter a valid holiday date."),
    ).toBeVisible();
    expect(screen.getByText("Enter a holiday name.")).toBeVisible();
    expect(holidayApi.addHoliday).not.toHaveBeenCalled();
  });
});
