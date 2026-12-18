import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Upload, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { DataTable, type DataTableColumn } from "../../components/ui/DataTable";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { Input } from "../../components/ui/Input";
import { Pagination } from "../../components/ui/Pagination";
import { Skeleton } from "../../components/ui/Skeleton";
import { queryKeys } from "../../services/query/query-keys";
import { UserRole } from "../../types/auth";
import type { EmployeeView } from "../../types/api";
import { useAuth } from "../auth/AuthProvider";
import { listEmployees } from "./employees-api";

type SortField =
  | "employeeCode"
  | "firstName"
  | "lastName"
  | "email"
  | "joiningDate"
  | "status";

function SortHeader({
  label,
  field,
  currentSort,
  onSort,
}: {
  label: string;
  field: SortField;
  currentSort: string;
  onSort: (field: SortField) => void;
}) {
  const [sortField, direction] = currentSort.split(",");
  const current = sortField === field;
  return (
    <button
      type="button"
      className="table-sort"
      aria-label={`Sort by ${label}`}
      aria-pressed={current}
      onClick={() => onSort(field)}
    >
      {label}
      {current ? (direction === "asc" ? " ↑" : " ↓") : null}
    </button>
  );
}

export function EmployeeDirectoryPage() {
  const { user } = useAuth();
  const canManage =
    user?.role === UserRole.CompanyAdmin || user?.role === UserRole.HR;
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState("lastName,asc");
  const params = {
    page,
    size: 20,
    sort,
    ...(search ? { search } : {}),
  };
  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(params),
    queryFn: ({ signal }) => listEmployees(params, signal),
  });
  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(0);
    setSearch(searchInput.trim());
  };
  const handleSort = (field: SortField) => {
    const [currentField, direction] = sort.split(",");
    setSort(
      `${field},${currentField === field && direction === "asc" ? "desc" : "asc"}`,
    );
    setPage(0);
  };
  const columns: readonly DataTableColumn<EmployeeView>[] = [
    {
      key: "employeeCode",
      header: (
        <SortHeader
          label="Employee code"
          field="employeeCode"
          currentSort={sort}
          onSort={handleSort}
        />
      ),
      render: (employee) => employee.employeeCode,
    },
    {
      key: "employee",
      header: (
        <SortHeader
          label="Employee"
          field="lastName"
          currentSort={sort}
          onSort={handleSort}
        />
      ),
      render: (employee) => (
        <Link
          className="table-primary-link"
          to={`/team/${encodeURIComponent(employee.id)}`}
        >
          {employee.firstName} {employee.lastName}
        </Link>
      ),
    },
    {
      key: "email",
      header: (
        <SortHeader
          label="Email"
          field="email"
          currentSort={sort}
          onSort={handleSort}
        />
      ),
      render: (employee) => employee.email,
    },
    {
      key: "designation",
      header: "Designation",
      render: (employee) => employee.designation ?? "—",
    },
    {
      key: "joiningDate",
      header: (
        <SortHeader
          label="Joining date"
          field="joiningDate"
          currentSort={sort}
          onSort={handleSort}
        />
      ),
      render: (employee) => employee.joiningDate,
    },
    {
      key: "status",
      header: (
        <SortHeader
          label="Status"
          field="status"
          currentSort={sort}
          onSort={handleSort}
        />
      ),
      render: (employee) => (
        <Badge tone={employee.status === "ACTIVE" ? "green" : "neutral"}>
          {employee.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">People</span>
          <h1>Employee directory</h1>
          <p>
            {user?.role === UserRole.Manager
              ? "Employees in your authorized direct-report scope."
              : "Company-scoped employee records."}
          </p>
        </div>
        {canManage ? (
          <div className="feature-page__actions">
            <Link className="button button--secondary" to="/team/import">
              <Upload size={16} aria-hidden="true" />
              Import employees
            </Link>
            <Link className="button button--primary" to="/team/new">
              <Plus size={16} aria-hidden="true" />
              Add employee
            </Link>
          </div>
        ) : null}
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Employees</CardTitle>
          <CardDescription>
            {employeesQuery.isSuccess
              ? `${employeesQuery.data.totalElements} records returned for this search and access scope.`
              : "Search by name, employee code, or email. Results follow your backend access scope."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="directory-search" onSubmit={handleSearch}>
            <label className="sr-only" htmlFor="employee-search">
              Search employees
            </label>
            <Input
              id="employee-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search name, code, or email"
            />
            <Button type="submit">
              <Search size={16} aria-hidden="true" />
              Search
            </Button>
          </form>

          {employeesQuery.isPending ? (
            <div
              className="table-loading"
              role="status"
              aria-label="Loading employees"
            >
              <Skeleton />
              <Skeleton />
              <Skeleton />
              <Skeleton />
            </div>
          ) : employeesQuery.isError ? (
            <ErrorState
              title="Unable to load employees"
              description={employeesQuery.error.message}
              onRetry={() => void employeesQuery.refetch()}
            />
          ) : employeesQuery.data.content.length === 0 ? (
            <EmptyState
              icon={UsersRound}
              title={search ? "No matching employees" : "No employees found"}
              description={
                search
                  ? "Try a different search term."
                  : "There are no employee records in the data available to your role."
              }
            />
          ) : (
            <>
              <DataTable
                caption="Employee directory"
                columns={columns}
                rows={employeesQuery.data.content}
                getRowKey={(employee) => employee.id}
              />
              <Pagination
                page={employeesQuery.data.pageNumber}
                totalPages={employeesQuery.data.totalPages}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
