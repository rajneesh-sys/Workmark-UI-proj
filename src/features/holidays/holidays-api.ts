import { apiClient } from "../../services/api/api-client";
import type { HolidayCalendarView, HolidayView } from "../../types/api";
import {
  createCalendarSchema,
  createHolidaySchema,
  holidayCalendarSchema,
  holidaySchema,
  readHolidayResponse,
} from "./holiday-contracts";

export type CreateHolidayCalendarRequest = {
  calendarName: string;
  year: number;
  effectiveFrom: string;
  effectiveTo: string | null;
};

export type CreateHolidayRequest = {
  holidayDate: string;
  holidayName: string;
  holidayType: "MANDATORY" | "OPTIONAL";
  description: string | null;
};

function calendarsPath(companyId: string) {
  return `/companies/${encodeURIComponent(companyId)}/holiday-calendars`;
}

export async function listHolidayCalendars(
  companyId: string,
  signal?: AbortSignal,
): Promise<HolidayCalendarView[]> {
  const response = await apiClient.get<unknown>(calendarsPath(companyId), {
    ...(signal ? { signal } : {}),
  });
  return readHolidayResponse(response.data, holidayCalendarSchema.array());
}

export async function getHolidayCalendar(
  companyId: string,
  calendarId: string,
  signal?: AbortSignal,
): Promise<HolidayCalendarView> {
  const response = await apiClient.get<unknown>(
    `${calendarsPath(companyId)}/${encodeURIComponent(calendarId)}`,
    signal ? { signal } : {},
  );
  return readHolidayResponse(response.data, holidayCalendarSchema);
}

export async function listHolidays(
  companyId: string,
  calendarId: string,
  signal?: AbortSignal,
): Promise<HolidayView[]> {
  const response = await apiClient.get<unknown>(
    `${calendarsPath(companyId)}/${encodeURIComponent(calendarId)}/holidays`,
    signal ? { signal } : {},
  );
  return readHolidayResponse(response.data, holidaySchema.array());
}

export async function createHolidayCalendar(
  companyId: string,
  request: CreateHolidayCalendarRequest,
): Promise<HolidayCalendarView> {
  const body = createCalendarSchema.parse(request);
  const response = await apiClient.post<unknown>(
    calendarsPath(companyId),
    body,
  );
  return readHolidayResponse(response.data, holidayCalendarSchema);
}

export async function addHoliday(
  companyId: string,
  calendarId: string,
  request: CreateHolidayRequest,
): Promise<HolidayView> {
  const body = createHolidaySchema.parse(request);
  const response = await apiClient.post<unknown>(
    `${calendarsPath(companyId)}/${encodeURIComponent(calendarId)}/holidays`,
    body,
  );
  return readHolidayResponse(response.data, holidaySchema);
}

export async function publishHolidayCalendar(
  companyId: string,
  calendarId: string,
): Promise<HolidayCalendarView> {
  const response = await apiClient.post<unknown>(
    `${calendarsPath(companyId)}/${encodeURIComponent(calendarId)}/publish`,
  );
  return readHolidayResponse(response.data, holidayCalendarSchema);
}

export async function archiveHolidayCalendar(
  companyId: string,
  calendarId: string,
): Promise<HolidayCalendarView> {
  const response = await apiClient.post<unknown>(
    `${calendarsPath(companyId)}/${encodeURIComponent(calendarId)}/archive`,
  );
  return readHolidayResponse(response.data, holidayCalendarSchema);
}
