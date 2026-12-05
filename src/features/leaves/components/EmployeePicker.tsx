import { useState, type ChangeEvent, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "../../../components/ui/Button";
import { ErrorState } from "../../../components/ui/ErrorState";
import { Input } from "../../../components/ui/Input";
import { Pagination } from "../../../components/ui/Pagination";
import { Skeleton } from "../../../components/ui/Skeleton";
import { queryKeys } from "../../../services/query/query-keys";
import type { EmployeeView } from "../../../types/api";
import { listEmployees } from "../../employees/employees-api";

interface EmployeePickerProps {
  selected: EmployeeView | null;
  onSelect: (employee: EmployeeView | null) => void;
}

export function EmployeePicker({ selected, onSelect }: EmployeePickerProps) {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const params = {
    page,
    size: 20,
    sort: "lastName,asc",
    ...(search ? { search } : {}),
  };
  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list({
      ...params,
      scope: "leave-employee-picker",
    }),
    queryFn: ({ signal }) => listEmployees(params, signal),
  });

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(0);
    setSearch(searchInput.trim());
  }

  function selectEmployee(event: ChangeEvent<HTMLSelectElement>) {
    const employee = employeesQuery.data?.content.find(
      (item) => item.id === event.target.value,
    );
    onSelect(employee ?? null);
  }

  return (
    <div className="leave-employee-picker">
      <form className="directory-search" onSubmit={submitSearch}>
        <label className="sr-only" htmlFor="leave-employee-search">
          Search employees
        </label>
        <Input
          id="leave-employee-search"
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search by name, code, or email"
        />
        <Button type="submit">Search</Button>
      </form>

      <div className="form-field">
        <label htmlFor="leave-employee-select">Employee</label>
        <select
          id="leave-employee-select"
          className="field-input"
          value={selected?.id ?? ""}
          onChange={selectEmployee}
          disabled={employeesQuery.isPending || employeesQuery.isError}
        >
          <option value="">Select an employee</option>
          {selected &&
          !employeesQuery.data?.content.some(
            (employee) => employee.id === selected.id,
          ) ? (
            <option value={selected.id}>
              {selected.firstName} {selected.lastName} · selected
            </option>
          ) : null}
          {employeesQuery.data?.content.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.firstName} {employee.lastName} · {employee.employeeCode}
            </option>
          ))}
        </select>
        <small>
          Results use the employee scope returned by the backend for your role.
        </small>
      </div>

      {employeesQuery.isPending ? (
        <div
          className="table-loading"
          role="status"
          aria-label="Loading employee options"
        >
          <Skeleton />
        </div>
      ) : employeesQuery.isError ? (
        <ErrorState
          title="Unable to load employees"
          description={employeesQuery.error.message}
          onRetry={() => void employeesQuery.refetch()}
        />
      ) : employeesQuery.data.totalPages > 1 ? (
        <Pagination
          page={employeesQuery.data.pageNumber}
          totalPages={employeesQuery.data.totalPages}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}
