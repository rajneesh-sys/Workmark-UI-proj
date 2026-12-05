import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useForm, useWatch } from "react-hook-form";
import type { ReactNode } from "react";
import { ArrowLeft, LoaderCircle, Save } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { ErrorState } from "../../components/ui/ErrorState";
import { Input } from "../../components/ui/Input";
import { Pagination } from "../../components/ui/Pagination";
import { queryKeys } from "../../services/query/query-keys";
import { ApiError } from "../../services/api/ApiError";
import type { EmployeeRequest, EmployeeView } from "../../types/api";
import { listDepartments, getDepartment } from "../departments/departments-api";
import {
  getEmployee,
  listEmployees,
  createEmployee,
  updateEmployee,
} from "./employees-api";

const employeeFormSchema = z.object({
  employeeCode: z.string().trim().min(1, "Enter an employee code.").max(60),
  firstName: z.string().trim().min(1, "Enter a first name.").max(100),
  lastName: z.string().trim().min(1, "Enter a last name.").max(100),
  email: z
    .string()
    .trim()
    .pipe(z.email("Enter a valid email address.").max(254)),
  phone: z.string().trim().max(40, "Phone must be 40 characters or fewer."),
  departmentId: z.string(),
  managerId: z.string(),
  designation: z
    .string()
    .trim()
    .max(120, "Designation must be 120 characters or fewer."),
  joiningDate: z.iso.date("Enter a valid joining date."),
});

type EmployeeFormValues = z.infer<typeof employeeFormSchema>;

const emptyValues: EmployeeFormValues = {
  employeeCode: "",
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  departmentId: "",
  managerId: "",
  designation: "",
  joiningDate: "",
};

function toEmployeeRequest(values: EmployeeFormValues): EmployeeRequest {
  return {
    employeeCode: values.employeeCode,
    firstName: values.firstName,
    lastName: values.lastName,
    email: values.email,
    phone: values.phone || null,
    departmentId: values.departmentId || null,
    managerId: values.managerId || null,
    designation: values.designation || null,
    joiningDate: values.joiningDate,
  };
}

const requestFields: Readonly<Record<string, keyof EmployeeFormValues>> = {
  employeeCode: "employeeCode",
  firstName: "firstName",
  lastName: "lastName",
  email: "email",
  phone: "phone",
  departmentId: "departmentId",
  managerId: "managerId",
  designation: "designation",
  joiningDate: "joiningDate",
};

function FormField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="form-field">
      <label className="form-field__label">
        {label}
        {children}
      </label>
      {error ? <span className="field-error">{error}</span> : null}
    </div>
  );
}

function EmployeeForm({ existing }: { existing?: EmployeeView }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [departmentPage, setDepartmentPage] = useState(0);
  const [managerSearch, setManagerSearch] = useState("");
  const [managerPage, setManagerPage] = useState(0);
  const form = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeFormSchema),
    defaultValues: existing
      ? {
          employeeCode: existing.employeeCode,
          firstName: existing.firstName,
          lastName: existing.lastName,
          email: existing.email,
          phone: existing.phone ?? "",
          departmentId: existing.departmentId ?? "",
          managerId: existing.managerId ?? "",
          designation: existing.designation ?? "",
          joiningDate: existing.joiningDate,
        }
      : emptyValues,
  });
  const departmentId = useWatch({
    control: form.control,
    name: "departmentId",
  });
  const managerId = useWatch({
    control: form.control,
    name: "managerId",
  });
  const departmentParams = {
    page: departmentPage,
    size: 20,
    sort: "departmentName,asc",
  };
  const departmentQuery = useQuery({
    queryKey: queryKeys.departments.list(departmentParams),
    queryFn: ({ signal }) => listDepartments(departmentParams, signal),
  });
  const selectedDepartmentQuery = useQuery({
    queryKey: queryKeys.departments.detail(departmentId),
    queryFn: ({ signal }) => getDepartment(departmentId, signal),
    enabled:
      Boolean(departmentId) &&
      !departmentQuery.data?.content.some(
        (department) => department.id === departmentId,
      ),
  });
  const managerParams = {
    page: managerPage,
    size: 20,
    sort: "lastName,asc",
    ...(managerSearch.trim() ? { search: managerSearch.trim() } : {}),
  };
  const managerQuery = useQuery({
    queryKey: queryKeys.employees.list({
      ...managerParams,
      scope: "manager-lookup",
    }),
    queryFn: ({ signal }) => listEmployees(managerParams, signal),
  });
  const mutation = useMutation({
    mutationFn: (request: EmployeeRequest) =>
      existing ? updateEmployee(existing.id, request) : createEmployee(request),
    onSuccess: async (employee) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
      ]);
      navigate(`/team/${encodeURIComponent(employee.id)}`, { replace: true });
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          const formField = requestFields[field];
          if (formField) form.setError(formField, { message });
        }
      }
    },
  });
  const selectedManagerVisible = managerQuery.data?.content.some(
    (employee) => employee.id === managerId,
  );
  const managerPlaceholder =
    managerId && !selectedManagerVisible ? (
      <option value={managerId}>Current manager assignment</option>
    ) : null;
  const departmentVisible = departmentQuery.data?.content.some(
    (department) => department.id === departmentId,
  );
  const departmentPlaceholder =
    departmentId && !departmentVisible && selectedDepartmentQuery.data ? (
      <option value={departmentId}>
        {selectedDepartmentQuery.data.departmentName}
      </option>
    ) : departmentId &&
      !departmentVisible &&
      selectedDepartmentQuery.isError ? (
      <option value={departmentId}>Current department assignment</option>
    ) : null;

  const onSubmit = form.handleSubmit((values) => {
    mutation.mutate(toEmployeeRequest(values));
  });

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <Link
            className="back-link"
            to={existing ? `/team/${encodeURIComponent(existing.id)}` : "/team"}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            {existing ? "Employee profile" : "Employee directory"}
          </Link>
          <span className="eyebrow">People</span>
          <h1>{existing ? "Edit employee" : "Add employee"}</h1>
          <p>
            Employee and company assignment fields are validated by the backend.
          </p>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>
            {existing ? "Employee information" : "New employee"}
          </CardTitle>
          <CardDescription>
            Required values match the employee request contract.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {mutation.isError ? (
            <p className="form-alert" role="alert">
              {mutation.error.message}
            </p>
          ) : null}
          <form
            className="feature-form"
            onSubmit={(event) => void onSubmit(event)}
          >
            <FormField
              label="Employee code"
              error={form.formState.errors.employeeCode?.message}
            >
              <Input {...form.register("employeeCode")} autoComplete="off" />
            </FormField>
            <FormField
              label="First name"
              error={form.formState.errors.firstName?.message}
            >
              <Input
                {...form.register("firstName")}
                autoComplete="given-name"
              />
            </FormField>
            <FormField
              label="Last name"
              error={form.formState.errors.lastName?.message}
            >
              <Input
                {...form.register("lastName")}
                autoComplete="family-name"
              />
            </FormField>
            <FormField
              label="Email"
              error={form.formState.errors.email?.message}
            >
              <Input
                {...form.register("email")}
                type="email"
                autoComplete="email"
              />
            </FormField>
            <FormField
              label="Phone (optional)"
              error={form.formState.errors.phone?.message}
            >
              <Input
                {...form.register("phone")}
                type="tel"
                autoComplete="tel"
              />
            </FormField>
            <FormField
              label="Joining date"
              error={form.formState.errors.joiningDate?.message}
            >
              <Input {...form.register("joiningDate")} type="date" />
            </FormField>
            <FormField
              label="Designation"
              error={form.formState.errors.designation?.message}
            >
              <Input {...form.register("designation")} />
            </FormField>

            <div className="form-field">
              <label htmlFor="employee-department">Department</label>
              <select
                id="employee-department"
                className="field-input"
                {...form.register("departmentId")}
              >
                <option value="">No department</option>
                {departmentPlaceholder}
                {departmentQuery.data?.content.map((department) => (
                  <option value={department.id} key={department.id}>
                    {department.departmentName}
                  </option>
                ))}
              </select>
              {departmentQuery.isError ? (
                <span className="field-error">
                  {departmentQuery.error.message}
                </span>
              ) : departmentQuery.data?.totalPages &&
                departmentQuery.data.totalPages > 1 ? (
                <Pagination
                  page={departmentPage}
                  totalPages={departmentQuery.data.totalPages}
                  onPageChange={setDepartmentPage}
                />
              ) : null}
            </div>

            <div className="form-field form-field--wide">
              <label htmlFor="manager-search">
                Search for a manager (optional)
              </label>
              <Input
                id="manager-search"
                type="search"
                value={managerSearch}
                onChange={(event) => {
                  setManagerPage(0);
                  setManagerSearch(event.target.value);
                }}
                placeholder="Search company employees"
              />
              <select
                className="field-input"
                aria-label="Manager"
                {...form.register("managerId")}
              >
                <option value="">No manager</option>
                {managerPlaceholder}
                {managerQuery.data?.content
                  .filter((employee) => employee.id !== existing?.id)
                  .map((employee) => (
                    <option value={employee.id} key={employee.id}>
                      {employee.firstName} {employee.lastName} ·{" "}
                      {employee.employeeCode}
                    </option>
                  ))}
              </select>
              {form.formState.errors.managerId?.message ? (
                <span className="field-error">
                  {form.formState.errors.managerId.message}
                </span>
              ) : null}
              {managerQuery.isError ? (
                <span className="field-error">
                  {managerQuery.error.message}
                </span>
              ) : managerQuery.data?.totalPages &&
                managerQuery.data.totalPages > 1 ? (
                <Pagination
                  page={managerPage}
                  totalPages={managerQuery.data.totalPages}
                  onPageChange={setManagerPage}
                />
              ) : null}
              <small>
                The backend verifies that the selected department and manager
                belong to this company.
              </small>
            </div>

            <div className="feature-form__actions form-field--wide">
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? (
                  <LoaderCircle size={16} className="spin" aria-hidden="true" />
                ) : (
                  <Save size={16} aria-hidden="true" />
                )}
                {mutation.isPending ? "Saving…" : "Save employee"}
              </Button>
              <Link
                className="button button--secondary"
                to={
                  existing
                    ? `/team/${encodeURIComponent(existing.id)}`
                    : "/team"
                }
              >
                Cancel
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export function EmployeeFormPage() {
  const { employeeId } = useParams();
  const employeeQuery = useQuery({
    queryKey: queryKeys.employees.detail(employeeId ?? ""),
    queryFn: ({ signal }) => {
      if (!employeeId) throw new Error("Employee ID is required.");
      return getEmployee(employeeId, signal);
    },
    enabled: Boolean(employeeId),
  });

  if (!employeeId) return <EmployeeForm />;
  if (employeeQuery.isPending) {
    return (
      <div className="feature-page">
        <div
          className="detail-loading"
          role="status"
          aria-label="Loading employee"
        >
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      </div>
    );
  }
  if (employeeQuery.isError) {
    return (
      <div className="feature-page">
        <ErrorState
          title="Unable to load employee"
          description={employeeQuery.error.message}
          onRetry={() => void employeeQuery.refetch()}
        />
      </div>
    );
  }
  return (
    <EmployeeForm key={employeeQuery.data.id} existing={employeeQuery.data} />
  );
}
