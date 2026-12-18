export const queryKeys = {
  currentUser: ["auth", "me"] as const,
  company: {
    current: ["company", "current"] as const,
    platform: {
      all: ["company", "platform"] as const,
      list: (filters: Readonly<Record<string, string | number | undefined>>) =>
        ["company", "platform", "list", filters] as const,
      summary: ["company", "platform", "summary"] as const,
      detail: (id: string) => ["company", "platform", "detail", id] as const,
      history: (id: string) => ["company", "platform", "history", id] as const,
    },
  },
  employees: {
    all: ["employees"] as const,
    list: (filters: Readonly<Record<string, string | number | undefined>>) =>
      ["employees", "list", filters] as const,
    detail: (id: string) => ["employees", "detail", id] as const,
    me: ["employees", "me"] as const,
    imports: {
      all: ["employees", "imports"] as const,
      limits: ["employees", "imports", "limits"] as const,
      history: (page: number) =>
        ["employees", "imports", "history", page] as const,
      detail: (id: string) => ["employees", "imports", "detail", id] as const,
    },
  },
  departments: {
    all: ["departments"] as const,
    list: (filters: Readonly<Record<string, string | number | undefined>>) =>
      ["departments", "list", filters] as const,
    detail: (id: string) => ["departments", "detail", id] as const,
  },
  leave: {
    all: ["leave"] as const,
    list: (filters: Readonly<Record<string, string | number | undefined>>) =>
      ["leave", "list", filters] as const,
    employeeList: (
      employeeId: string,
      filters: Readonly<Record<string, string | number | undefined>>,
    ) => ["leave", "employee-list", employeeId, filters] as const,
    pending: (filters: Readonly<Record<string, string | number | undefined>>) =>
      ["leave", "pending", filters] as const,
    detail: (id: string) => ["leave", "detail", id] as const,
    history: (
      id: string,
      filters: Readonly<Record<string, string | number | undefined>>,
    ) => ["leave", "history", id, filters] as const,
    policies: ["leave", "policies"] as const,
    myBalances: ["leave", "my-balances"] as const,
    balances: (employeeId: string) =>
      ["leave", "balances", employeeId] as const,
    ledger: (
      employeeId: string,
      filters: Readonly<Record<string, string | number | undefined>>,
    ) => ["leave", "ledger", employeeId, filters] as const,
  },
  holidays: {
    all: ["holidays"] as const,
    calendars: (companyId: string) =>
      ["holidays", "calendars", companyId] as const,
    calendar: (companyId: string, calendarId: string) =>
      ["holidays", "calendar", companyId, calendarId] as const,
    list: (companyId: string, calendarId: string) =>
      ["holidays", "list", companyId, calendarId] as const,
  },
  attendance: {
    all: ["attendance"] as const,
    open: (employeeId?: string) =>
      ["attendance", "open", employeeId ?? "self"] as const,
    list: (filters: Readonly<Record<string, string | number | undefined>>) =>
      ["attendance", "list", filters] as const,
    mine: (filters: Readonly<Record<string, string | number | undefined>>) =>
      ["attendance", "mine", filters] as const,
    daily: (filters: Readonly<Record<string, string | number | undefined>>) =>
      ["attendance", "daily", filters] as const,
    employee: (
      employeeId: string,
      filters: Readonly<Record<string, string | number | undefined>>,
    ) => ["attendance", "employee", employeeId, filters] as const,
    summary: (employeeId: string, year: number, month: number) =>
      ["attendance", "summary", employeeId, year, month] as const,
    corrections: (
      attendanceId: string,
      filters: Readonly<Record<string, string | number | undefined>>,
    ) => ["attendance", "corrections", attendanceId, filters] as const,
  },
  reporting: {
    all: ["reporting"] as const,
    workforce: (
      filters: Readonly<Record<string, string | number | undefined>>,
    ) => ["reporting", "workforce", filters] as const,
    joining: (filters: Readonly<Record<string, string | number | undefined>>) =>
      ["reporting", "joining", filters] as const,
    attendance: (
      filters: Readonly<Record<string, string | number | undefined>>,
    ) => ["reporting", "attendance", filters] as const,
    leave: (filters: Readonly<Record<string, string | number | undefined>>) =>
      ["reporting", "leave", filters] as const,
    upcoming: (
      filters: Readonly<Record<string, string | number | undefined>>,
    ) => ["reporting", "upcoming", filters] as const,
    pending: (filters: Readonly<Record<string, string | number | undefined>>) =>
      ["reporting", "pending", filters] as const,
  },
} as const;
