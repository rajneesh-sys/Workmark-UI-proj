import { useState, type ChangeEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "../../../components/ui/ErrorState";
import { Pagination } from "../../../components/ui/Pagination";
import { Skeleton } from "../../../components/ui/Skeleton";
import { queryKeys } from "../../../services/query/query-keys";
import type { EmployeeView } from "../../../types/api";
import { listEmployees } from "../../employees/employees-api";

interface AttendanceEmployeePickerProps {
  selectedEmployee: EmployeeView | null;
  onSelectEmployee: (employee: EmployeeView | null) => void;
}

export function AttendanceEmployeePicker({
  selectedEmployee,
  onSelectEmployee,
}: AttendanceEmployeePickerProps) {
  const [page, setPage] = useState(0);
  const params = { page, size: 20, sort: "lastName,asc" };
  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list({
      ...params,
      scope: "attendance-picker",
    }),
    queryFn: ({ signal }) => listEmployees(params, signal),
  });

  function selectEmployee(event: ChangeEvent<HTMLSelectElement>) {
    const employee = employeesQuery.data?.content.find(
      (item) => item.id === event.target.value,
    );
    onSelectEmployee(employee ?? null);
  }

  return (
    <div className="attendance-employee-picker">
      <div className="form-field">
        <label className="form-field__label" htmlFor="attendance-employee">
          Employee
        </label>
        <select
          id="attendance-employee"
          className="field-input"
          value={selectedEmployee?.id ?? ""}
          onChange={selectEmployee}
          disabled={employeesQuery.isPending || employeesQuery.isError}
        >
          <option value="">Select an employee</option>
          {selectedEmployee &&
          !employeesQuery.data?.content.some(
            (employee) => employee.id === selectedEmployee.id,
          ) ? (
            <option value={selectedEmployee.id}>
              {selectedEmployee.firstName} {selectedEmployee.lastName} ·
              selected
            </option>
          ) : null}
          {employeesQuery.data?.content.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.firstName} {employee.lastName} · {employee.employeeCode}{" "}
              · {employee.status.toLowerCase()}
            </option>
          ))}
        </select>
        <small>
          Options are returned within the employee scope authorized for your
          role.
        </small>
      </div>

      {employeesQuery.isPending ? (
        <div
          className="table-loading"
          role="status"
          aria-label="Loading attendance employees"
        >
          <Skeleton />
        </div>
      ) : employeesQuery.isError ? (
        <ErrorState
          title="Unable to load employees"
          description="Check your connection and retry."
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
