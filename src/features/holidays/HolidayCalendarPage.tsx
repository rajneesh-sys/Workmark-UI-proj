import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog";
import { DataTable, type DataTableColumn } from "../../components/ui/DataTable";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { Input } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/Toast";
import { queryKeys } from "../../services/query/query-keys";
import type { HolidayCalendarView, HolidayView } from "../../types/api";
import { UserRole } from "../../types/auth";
import { useAuth } from "../auth/AuthProvider";
import { getMyCompany } from "../companies/companies-api";
import {
  useAddHoliday,
  useArchiveHolidayCalendar,
  useCreateHolidayCalendar,
  useHolidayCalendar,
  useHolidayCalendars,
  useHolidays,
  usePublishHolidayCalendar,
} from "./holiday-query";
import type {
  CreateHolidayCalendarRequest,
  CreateHolidayRequest,
} from "./holidays-api";

const calendarFormSchema = z
  .object({
    calendarName: z.string().trim().min(1, "Enter a calendar name.").max(200),
    year: z
      .string()
      .regex(/^\d{4}$/, "Enter a year from 1900 to 2099.")
      .refine((value) => Number(value) >= 1900 && Number(value) <= 2099, {
        message: "Enter a year from 1900 to 2099.",
      }),
    effectiveFrom: z.iso.date("Enter a valid start date."),
    effectiveTo: z
      .string()
      .refine(
        (value) => value === "" || z.iso.date().safeParse(value).success,
        "Enter a valid end date.",
      ),
  })
  .refine(
    (value) => !value.effectiveTo || value.effectiveFrom <= value.effectiveTo,
    {
      message: "End date must be on or after the start date.",
      path: ["effectiveTo"],
    },
  );

const holidayFormSchema = z.object({
  holidayDate: z.iso.date("Enter a valid holiday date."),
  holidayName: z.string().trim().min(1, "Enter a holiday name.").max(200),
  holidayType: z.enum(["MANDATORY", "OPTIONAL"]),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer."),
});

type CalendarFormValues = z.infer<typeof calendarFormSchema>;
type HolidayFormValues = z.infer<typeof holidayFormSchema>;
const EMPTY_CALENDARS: HolidayCalendarView[] = [];

function CalendarDialog({
  companyId,
  onOpenChange,
}: {
  companyId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const mutation = useCreateHolidayCalendar();
  const form = useForm<CalendarFormValues>({
    resolver: zodResolver(calendarFormSchema),
    defaultValues: {
      calendarName: "",
      year: String(new Date().getFullYear()),
      effectiveFrom: `${new Date().getFullYear()}-01-01`,
      effectiveTo: "",
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const request: CreateHolidayCalendarRequest = {
      calendarName: values.calendarName,
      year: Number(values.year),
      effectiveFrom: values.effectiveFrom,
      effectiveTo: values.effectiveTo || null,
    };
    try {
      await mutation.mutateAsync({ companyId, request });
      toast({ title: "Holiday calendar created as draft" });
      onOpenChange(false);
    } catch {
      // The normalized mutation error is rendered in this dialog.
    }
  });

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create holiday calendar</DialogTitle>
          <DialogDescription>
            New calendars start as drafts. Add at least one holiday before
            publishing.
          </DialogDescription>
        </DialogHeader>
        {mutation.isError ? (
          <p className="form-alert" role="alert">
            {mutation.error.message}
          </p>
        ) : null}
        <form
          className="feature-form feature-form--single"
          onSubmit={(event) => void onSubmit(event)}
          noValidate
        >
          <div className="form-field">
            <label className="form-field__label" htmlFor="calendar-name">
              Calendar name
            </label>
            <Input
              id="calendar-name"
              maxLength={200}
              aria-invalid={Boolean(form.formState.errors.calendarName)}
              {...form.register("calendarName")}
            />
            {form.formState.errors.calendarName?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.calendarName.message}
              </span>
            ) : null}
          </div>
          <div className="form-field">
            <label className="form-field__label" htmlFor="calendar-year">
              Calendar year
            </label>
            <Input
              id="calendar-year"
              inputMode="numeric"
              aria-invalid={Boolean(form.formState.errors.year)}
              {...form.register("year")}
            />
            {form.formState.errors.year?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.year.message}
              </span>
            ) : null}
          </div>
          <div className="form-field">
            <label
              className="form-field__label"
              htmlFor="calendar-effective-from"
            >
              Effective from
            </label>
            <Input
              id="calendar-effective-from"
              type="date"
              aria-invalid={Boolean(form.formState.errors.effectiveFrom)}
              {...form.register("effectiveFrom")}
            />
            {form.formState.errors.effectiveFrom?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.effectiveFrom.message}
              </span>
            ) : null}
          </div>
          <div className="form-field">
            <label
              className="form-field__label"
              htmlFor="calendar-effective-to"
            >
              Effective to (optional)
            </label>
            <Input
              id="calendar-effective-to"
              type="date"
              aria-invalid={Boolean(form.formState.errors.effectiveTo)}
              {...form.register("effectiveTo")}
            />
            {form.formState.errors.effectiveTo?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.effectiveTo.message}
              </span>
            ) : null}
          </div>
          <div className="dialog-actions">
            <Button
              type="button"
              variant="secondary"
              disabled={mutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Creating..." : "Create draft"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function HolidayDialog({
  companyId,
  calendarId,
  onOpenChange,
}: {
  companyId: string;
  calendarId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const mutation = useAddHoliday();
  const form = useForm<HolidayFormValues>({
    resolver: zodResolver(holidayFormSchema),
    defaultValues: {
      holidayDate: "",
      holidayName: "",
      holidayType: "MANDATORY",
      description: "",
    },
  });
  const onSubmit = form.handleSubmit(async (values) => {
    const request: CreateHolidayRequest = {
      ...values,
      description: values.description || null,
    };
    try {
      await mutation.mutateAsync({ companyId, calendarId, request });
      toast({ title: "Holiday added to draft calendar" });
      onOpenChange(false);
    } catch {
      // The normalized mutation error is rendered in this dialog.
    }
  });

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a holiday</DialogTitle>
          <DialogDescription>
            Holidays can only be added while this calendar is a draft. The
            backend prevents duplicate dates and edits after publication.
          </DialogDescription>
        </DialogHeader>
        {mutation.isError ? (
          <p className="form-alert" role="alert">
            {mutation.error.message}
          </p>
        ) : null}
        <form
          className="feature-form feature-form--single"
          onSubmit={(event) => void onSubmit(event)}
          noValidate
        >
          <div className="form-field">
            <label className="form-field__label" htmlFor="holiday-date">
              Date
            </label>
            <Input
              id="holiday-date"
              type="date"
              aria-invalid={Boolean(form.formState.errors.holidayDate)}
              {...form.register("holidayDate")}
            />
            {form.formState.errors.holidayDate?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.holidayDate.message}
              </span>
            ) : null}
          </div>
          <div className="form-field">
            <label className="form-field__label" htmlFor="holiday-name">
              Holiday name
            </label>
            <Input
              id="holiday-name"
              maxLength={200}
              aria-invalid={Boolean(form.formState.errors.holidayName)}
              {...form.register("holidayName")}
            />
            {form.formState.errors.holidayName?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.holidayName.message}
              </span>
            ) : null}
          </div>
          <div className="form-field">
            <label className="form-field__label" htmlFor="holiday-type">
              Holiday type
            </label>
            <select
              id="holiday-type"
              className="field-input"
              {...form.register("holidayType")}
            >
              <option value="MANDATORY">Mandatory</option>
              <option value="OPTIONAL">Optional</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-field__label" htmlFor="holiday-description">
              Description (optional)
            </label>
            <textarea
              id="holiday-description"
              className="field-input"
              rows={3}
              maxLength={500}
              {...form.register("description")}
            />
            {form.formState.errors.description?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.description.message}
              </span>
            ) : null}
          </div>
          <div className="dialog-actions">
            <Button
              type="button"
              variant="secondary"
              disabled={mutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Adding..." : "Add holiday"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function statusTone(status: HolidayCalendarView["status"]) {
  if (status === "PUBLISHED") return "green";
  if (status === "DRAFT") return "amber";
  return "neutral";
}

export function HolidayCalendarPage() {
  const { user } = useAuth();
  const canManage =
    user?.role === UserRole.CompanyAdmin || user?.role === UserRole.HR;
  const companyQuery = useQuery({
    queryKey: queryKeys.company.current,
    queryFn: ({ signal }) => getMyCompany(signal),
    staleTime: 5 * 60_000,
  });
  const companyId = companyQuery.data?.id ?? "";
  const calendarsQuery = useHolidayCalendars(companyId);
  const [yearFilter, setYearFilter] = useState("all");
  const [selectedCalendarId, setSelectedCalendarId] = useState("");
  const [calendarDialogOpen, setCalendarDialogOpen] = useState(false);
  const [holidayDialogOpen, setHolidayDialogOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    "publish" | "archive" | null
  >(null);
  const publishMutation = usePublishHolidayCalendar();
  const archiveMutation = useArchiveHolidayCalendar();
  const { toast } = useToast();
  const allCalendars = calendarsQuery.data ?? EMPTY_CALENDARS;
  const years = useMemo(
    () =>
      [...new Set(allCalendars.map((calendar) => calendar.year))].sort(
        (a, b) => b - a,
      ),
    [allCalendars],
  );
  const filteredCalendars =
    yearFilter === "all"
      ? allCalendars
      : allCalendars.filter((calendar) => calendar.year === Number(yearFilter));
  const selectedCalendar =
    filteredCalendars.find((calendar) => calendar.id === selectedCalendarId) ??
    filteredCalendars[0];
  const selectedId = selectedCalendar?.id ?? "";
  const calendarQuery = useHolidayCalendar(companyId, selectedId);
  const calendar = calendarQuery.data ?? selectedCalendar;
  const writableCalendar = calendarQuery.isSuccess
    ? calendarQuery.data
    : undefined;
  const holidaysQuery = useHolidays(companyId, selectedId);
  const holidays = holidaysQuery.data ?? [];
  const busy = publishMutation.isPending || archiveMutation.isPending;

  const columns: readonly DataTableColumn<HolidayView>[] = [
    { key: "date", header: "Date", render: (holiday) => holiday.holidayDate },
    {
      key: "name",
      header: "Holiday",
      render: (holiday) => holiday.holidayName,
    },
    {
      key: "type",
      header: "Type",
      render: (holiday) => (
        <Badge tone={holiday.holidayType === "MANDATORY" ? "blue" : "neutral"}>
          {holiday.holidayType === "MANDATORY" ? "Mandatory" : "Optional"}
        </Badge>
      ),
    },
    {
      key: "description",
      header: "Description",
      render: (holiday) => holiday.description || "—",
    },
  ];

  const submitLifecycle = async () => {
    if (!writableCalendar || !companyId || !confirmAction) return;
    try {
      if (confirmAction === "publish") {
        await publishMutation.mutateAsync({
          companyId,
          calendarId: writableCalendar.id,
        });
        toast({ title: "Holiday calendar published" });
      } else {
        await archiveMutation.mutateAsync({
          companyId,
          calendarId: writableCalendar.id,
        });
        toast({ title: "Holiday calendar archived" });
      }
      setConfirmAction(null);
    } catch {
      // The normalized mutation error is rendered in the confirmation dialog.
    }
  };

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">Company</span>
          <h1>Holiday calendars</h1>
          <p>
            Browse company holiday calendars and their mandatory or optional
            holidays.
          </p>
        </div>
        {canManage ? (
          <Button type="button" onClick={() => setCalendarDialogOpen(true)}>
            <Plus size={16} aria-hidden="true" />
            Create calendar
          </Button>
        ) : null}
      </header>

      {companyQuery.isPending ? (
        <div
          className="table-loading"
          role="status"
          aria-label="Loading company holiday calendars"
        >
          <Skeleton />
          <Skeleton />
        </div>
      ) : companyQuery.isError ? (
        <ErrorState
          title="Unable to load company details"
          description={companyQuery.error.message}
          onRetry={() => void companyQuery.refetch()}
        />
      ) : calendarsQuery.isPending ? (
        <div
          className="table-loading"
          role="status"
          aria-label="Loading holiday calendars"
        >
          <Skeleton />
          <Skeleton />
        </div>
      ) : calendarsQuery.isError ? (
        <ErrorState
          title="Unable to load holiday calendars"
          description={calendarsQuery.error.message}
          onRetry={() => void calendarsQuery.refetch()}
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Company calendars</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="form-field">
                <label
                  className="form-field__label"
                  htmlFor="holiday-year-filter"
                >
                  Filter by year
                </label>
                <select
                  id="holiday-year-filter"
                  className="field-input"
                  value={yearFilter}
                  onChange={(event) => setYearFilter(event.target.value)}
                >
                  <option value="all">All years</option>
                  {years.map((year) => (
                    <option value={year} key={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
              {filteredCalendars.length ? (
                <DataTable
                  caption="Company holiday calendars"
                  columns={[
                    {
                      key: "year",
                      header: "Year",
                      render: (item) => item.year,
                    },
                    {
                      key: "name",
                      header: "Calendar",
                      render: (item) => item.calendarName,
                    },
                    {
                      key: "status",
                      header: "Status",
                      render: (item) => (
                        <Badge tone={statusTone(item.status)}>
                          {item.status}
                        </Badge>
                      ),
                    },
                    {
                      key: "effective",
                      header: "Effective period",
                      render: (item) =>
                        `${item.effectiveFrom} – ${item.effectiveTo ?? "No end date"}`,
                    },
                    {
                      key: "actions",
                      header: "Details",
                      render: (item) => (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          aria-label={`View ${item.calendarName}`}
                          aria-pressed={selectedId === item.id}
                          onClick={() => setSelectedCalendarId(item.id)}
                        >
                          View
                        </Button>
                      ),
                    },
                  ]}
                  rows={filteredCalendars}
                  getRowKey={(item) => item.id}
                />
              ) : (
                <EmptyState
                  icon={CalendarDays}
                  title="No calendars for this year"
                  description="Create a draft holiday calendar to start adding company holidays."
                />
              )}
            </CardContent>
          </Card>

          {selectedCalendar ? (
            <Card>
              <CardHeader>
                <CardTitle>
                  {calendar?.calendarName ?? selectedCalendar.calendarName} ·{" "}
                  {calendar?.year ?? selectedCalendar.year}
                </CardTitle>
                <p className="card-description">
                  Effective{" "}
                  {calendar?.effectiveFrom ?? selectedCalendar.effectiveFrom} to{" "}
                  {calendar?.effectiveTo ??
                    selectedCalendar.effectiveTo ??
                    "no end date"}
                  .{" "}
                  <Badge
                    tone={statusTone(
                      calendar?.status ?? selectedCalendar.status,
                    )}
                  >
                    {calendar?.status ?? selectedCalendar.status}
                  </Badge>
                </p>
                {canManage && writableCalendar ? (
                  <div className="dialog-actions">
                    {writableCalendar.status === "DRAFT" ? (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setHolidayDialogOpen(true)}
                        >
                          Add holiday
                        </Button>
                        <Button
                          type="button"
                          disabled={holidays.length === 0 || busy}
                          onClick={() => setConfirmAction("publish")}
                        >
                          Publish
                        </Button>
                      </>
                    ) : null}
                    {writableCalendar.status !== "ARCHIVED" ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => setConfirmAction("archive")}
                      >
                        Archive
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </CardHeader>
              <CardContent>
                {calendarQuery.isError ? (
                  <ErrorState
                    title="Unable to load calendar details"
                    description={calendarQuery.error.message}
                    onRetry={() => void calendarQuery.refetch()}
                  />
                ) : calendarQuery.isPending ? (
                  <div
                    className="table-loading"
                    role="status"
                    aria-label="Loading calendar details"
                  >
                    <Skeleton />
                    <Skeleton />
                  </div>
                ) : holidaysQuery.isPending ? (
                  <div
                    className="table-loading"
                    role="status"
                    aria-label="Loading holidays"
                  >
                    <Skeleton />
                    <Skeleton />
                  </div>
                ) : holidaysQuery.isError ? (
                  <ErrorState
                    title="Unable to load holidays"
                    description={holidaysQuery.error.message}
                    onRetry={() => void holidaysQuery.refetch()}
                  />
                ) : holidays.length ? (
                  <DataTable
                    caption={`Holidays in ${selectedCalendar.calendarName}`}
                    columns={columns}
                    rows={holidays}
                    getRowKey={(holiday) => holiday.id}
                  />
                ) : (
                  <EmptyState
                    title="No holidays in this calendar"
                    description={
                      calendar?.status === "DRAFT"
                        ? "Add at least one holiday before publishing this calendar."
                        : "This calendar has no holidays."
                    }
                  />
                )}
              </CardContent>
            </Card>
          ) : null}
        </>
      )}

      {calendarDialogOpen && companyId ? (
        <CalendarDialog
          companyId={companyId}
          onOpenChange={setCalendarDialogOpen}
        />
      ) : null}
      {holidayDialogOpen && writableCalendar && companyId ? (
        <HolidayDialog
          companyId={companyId}
          calendarId={writableCalendar.id}
          onOpenChange={setHolidayDialogOpen}
        />
      ) : null}
      <ConfirmationDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        title={
          confirmAction === "publish"
            ? "Publish this holiday calendar?"
            : "Archive this holiday calendar?"
        }
        description={
          confirmAction === "publish"
            ? "Published calendars become immutable. You cannot edit or remove their holidays."
            : "Archiving changes this calendar's status. It will remain available in the calendar list."
        }
        confirmLabel={
          publishMutation.isPending || archiveMutation.isPending
            ? "Saving..."
            : confirmAction === "publish"
              ? "Publish calendar"
              : "Archive calendar"
        }
        isPending={publishMutation.isPending || archiveMutation.isPending}
        closeOnConfirm={false}
        {...((publishMutation.error ?? archiveMutation.error)
          ? {
              error:
                publishMutation.error?.message ??
                archiveMutation.error?.message ??
                "The calendar action failed.",
            }
          : {})}
        onConfirm={() => void submitLifecycle()}
      />
    </div>
  );
}
