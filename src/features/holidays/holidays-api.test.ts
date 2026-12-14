import { AxiosHeaders, type AxiosAdapter } from "axios";
import { afterEach, describe, expect, it } from "vitest";
import { apiClient } from "../../services/api/api-client";
import {
  addHoliday,
  archiveHolidayCalendar,
  createHolidayCalendar,
  getHolidayCalendar,
  listHolidayCalendars,
  listHolidays,
  publishHolidayCalendar,
} from "./holidays-api";

const companyId = "11111111-1111-4111-8111-111111111111";
const calendarId = "22222222-2222-4222-8222-222222222222";
const actorId = "33333333-3333-4333-8333-333333333333";
const createdAt = "2026-01-01T00:00:00Z";
const calendar = {
  id: calendarId,
  companyId,
  calendarName: "Company holidays",
  year: 2027,
  status: "DRAFT",
  effectiveFrom: "2027-01-01",
  effectiveTo: null,
  createdBy: actorId,
  updatedBy: actorId,
  createdAt,
  updatedAt: createdAt,
};
const holiday = {
  id: actorId,
  calendarId,
  holidayDate: "2027-01-01",
  holidayName: "New Year",
  holidayType: "MANDATORY",
  description: null,
  createdAt,
};

afterEach(() => {
  delete apiClient.defaults.adapter;
  apiClient.defaults.baseURL = "http://localhost/api/v1";
});

describe("holiday calendar API contracts", () => {
  it("uses the company-scoped endpoints and direct controller response bodies", async () => {
    apiClient.defaults.baseURL = "https://api.example.test/api/v1";
    const calls: Array<{ method: string; path: string; body: unknown }> = [];
    apiClient.defaults.adapter = (async (config) => {
      calls.push({
        method: (config.method ?? "").toUpperCase(),
        path: new URL(apiClient.getUri(config)).pathname,
        body: config.data
          ? typeof config.data === "string"
            ? JSON.parse(config.data)
            : config.data
          : null,
      });
      const path = config.url ?? "";
      const data =
        path.endsWith("/holidays") && config.method === "get"
          ? [holiday]
          : path.endsWith("/holidays")
            ? holiday
            : path.endsWith("/publish")
              ? { ...calendar, status: "PUBLISHED" }
              : path.endsWith("/archive")
                ? { ...calendar, status: "ARCHIVED" }
                : path === `/companies/${companyId}/holiday-calendars`
                  ? config.method === "get"
                    ? [calendar]
                    : calendar
                  : calendar;
      return {
        config,
        status: config.method === "post" ? 201 : 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        data,
      };
    }) satisfies AxiosAdapter;

    await expect(listHolidayCalendars(companyId)).resolves.toEqual([calendar]);
    await expect(getHolidayCalendar(companyId, calendarId)).resolves.toEqual(
      calendar,
    );
    await expect(listHolidays(companyId, calendarId)).resolves.toEqual([
      holiday,
    ]);
    await expect(
      createHolidayCalendar(companyId, {
        calendarName: "Company holidays",
        year: 2027,
        effectiveFrom: "2027-01-01",
        effectiveTo: null,
      }),
    ).resolves.toMatchObject({ status: "DRAFT" });
    await expect(
      addHoliday(companyId, calendarId, {
        holidayDate: "2027-01-01",
        holidayName: "New Year",
        holidayType: "MANDATORY",
        description: null,
      }),
    ).resolves.toMatchObject({ holidayName: "New Year" });
    await expect(
      publishHolidayCalendar(companyId, calendarId),
    ).resolves.toMatchObject({ status: "PUBLISHED" });
    await expect(
      archiveHolidayCalendar(companyId, calendarId),
    ).resolves.toMatchObject({ status: "ARCHIVED" });

    expect(calls.map(({ method, path }) => [method, path])).toEqual([
      ["GET", `/api/v1/companies/${companyId}/holiday-calendars`],
      ["GET", `/api/v1/companies/${companyId}/holiday-calendars/${calendarId}`],
      [
        "GET",
        `/api/v1/companies/${companyId}/holiday-calendars/${calendarId}/holidays`,
      ],
      ["POST", `/api/v1/companies/${companyId}/holiday-calendars`],
      [
        "POST",
        `/api/v1/companies/${companyId}/holiday-calendars/${calendarId}/holidays`,
      ],
      [
        "POST",
        `/api/v1/companies/${companyId}/holiday-calendars/${calendarId}/publish`,
      ],
      [
        "POST",
        `/api/v1/companies/${companyId}/holiday-calendars/${calendarId}/archive`,
      ],
    ]);
    expect(calls[3]?.body).toEqual({
      calendarName: "Company holidays",
      year: 2027,
      effectiveFrom: "2027-01-01",
      effectiveTo: null,
    });
    expect(calls[4]?.body).toEqual({
      holidayDate: "2027-01-01",
      holidayName: "New Year",
      holidayType: "MANDATORY",
      description: null,
    });
  });

  it("rejects malformed controller responses instead of trusting their shape", async () => {
    apiClient.defaults.adapter = (async (config) => ({
      config,
      status: 200,
      statusText: "OK",
      headers: new AxiosHeaders(),
      data: [{ ...calendar, status: "UNKNOWN" }],
    })) satisfies AxiosAdapter;

    await expect(listHolidayCalendars(companyId)).rejects.toMatchObject({
      kind: "unknown",
      status: null,
    });
  });
});
