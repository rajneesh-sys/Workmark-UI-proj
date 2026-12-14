import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../../services/api/ApiError";
import { queryKeys } from "../../services/query/query-keys";
import {
  addHoliday,
  archiveHolidayCalendar,
  createHolidayCalendar,
  getHolidayCalendar,
  listHolidayCalendars,
  listHolidays,
  publishHolidayCalendar,
  type CreateHolidayCalendarRequest,
  type CreateHolidayRequest,
} from "./holidays-api";

export function useHolidayCalendars(companyId: string) {
  return useQuery({
    queryKey: queryKeys.holidays.calendars(companyId),
    queryFn: ({ signal }) => listHolidayCalendars(companyId, signal),
    enabled: Boolean(companyId),
  });
}

export function useHolidayCalendar(companyId: string, calendarId: string) {
  return useQuery({
    queryKey: queryKeys.holidays.calendar(companyId, calendarId),
    queryFn: ({ signal }) => getHolidayCalendar(companyId, calendarId, signal),
    enabled: Boolean(companyId && calendarId),
  });
}

export function useHolidays(companyId: string, calendarId: string) {
  return useQuery({
    queryKey: queryKeys.holidays.list(companyId, calendarId),
    queryFn: ({ signal }) => listHolidays(companyId, calendarId, signal),
    enabled: Boolean(companyId && calendarId),
  });
}

function useHolidayMutation<TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
) {
  const queryClient = useQueryClient();
  const refreshCalendars = async (companyId: string) =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: queryKeys.holidays.calendars(companyId),
      }),
      queryClient.invalidateQueries({ queryKey: queryKeys.holidays.all }),
    ]);

  return useMutation({
    mutationFn,
    onSuccess: (_data, variables) => {
      const companyId =
        typeof variables === "object" &&
        variables !== null &&
        "companyId" in variables &&
        typeof variables.companyId === "string"
          ? variables.companyId
          : "";
      return companyId ? refreshCalendars(companyId) : undefined;
    },
    onError: (error, variables) => {
      if (!(error instanceof ApiError) || error.status !== 409) return;
      const companyId =
        typeof variables === "object" &&
        variables !== null &&
        "companyId" in variables &&
        typeof variables.companyId === "string"
          ? variables.companyId
          : "";
      return companyId ? refreshCalendars(companyId) : undefined;
    },
  });
}

interface CalendarMutationVariables {
  companyId: string;
  calendarId: string;
}

export function useCreateHolidayCalendar() {
  return useHolidayMutation(
    ({
      companyId,
      request,
    }: {
      companyId: string;
      request: CreateHolidayCalendarRequest;
    }) => createHolidayCalendar(companyId, request),
  );
}

export function useAddHoliday() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      companyId,
      calendarId,
      request,
    }: CalendarMutationVariables & { request: CreateHolidayRequest }) =>
      addHoliday(companyId, calendarId, request),
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.holidays.list(
            variables.companyId,
            variables.calendarId,
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.holidays.calendars(variables.companyId),
        }),
      ]);
    },
    onError: async (error, variables) => {
      if (!(error instanceof ApiError) || error.status !== 409) return;
      await queryClient.invalidateQueries({
        queryKey: queryKeys.holidays.list(
          variables.companyId,
          variables.calendarId,
        ),
      });
    },
  });
}

export function usePublishHolidayCalendar() {
  return useHolidayMutation(
    ({ companyId, calendarId }: CalendarMutationVariables) =>
      publishHolidayCalendar(companyId, calendarId),
  );
}

export function useArchiveHolidayCalendar() {
  return useHolidayMutation(
    ({ companyId, calendarId }: CalendarMutationVariables) =>
      archiveHolidayCalendar(companyId, calendarId),
  );
}
