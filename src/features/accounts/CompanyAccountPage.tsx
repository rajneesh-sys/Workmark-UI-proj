import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, LoaderCircle, Search, UsersRound } from "lucide-react";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "../../components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { Input } from "../../components/ui/Input";
import { Pagination } from "../../components/ui/Pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/Select";
import { Skeleton } from "../../components/ui/Skeleton";
import { queryKeys } from "../../services/query/query-keys";
import type {
  AuthUserView,
  CompanyAccountRequest,
  EmployeeView,
} from "../../types/api";
import { createCompanyAccount } from "./accounts-api";
import { listEmployees } from "../employees/employees-api";

const hrAccountSchema = z.object({
  displayName: z.string().trim().min(1, "Enter a name.").max(160),
  email: z.string().trim().pipe(z.email().max(254)),
});

type HrAccountValues = z.infer<typeof hrAccountSchema>;

export function CompanyAccountPage() {
  const [role, setRole] = useState<"HR" | "MANAGER">("HR");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [selectedManager, setSelectedManager] = useState<EmployeeView | null>(
    null,
  );
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [created, setCreated] = useState<AuthUserView | null>(null);
  const form = useForm<HrAccountValues>({
    resolver: zodResolver(hrAccountSchema),
    defaultValues: { displayName: "", email: "" },
  });
  const params = {
    page,
    size: 20,
    sort: "lastName,asc",
    ...(search ? { search } : {}),
  };
  const employeeQuery = useQuery({
    queryKey: queryKeys.employees.list(params),
    queryFn: ({ signal }) => listEmployees(params, signal),
    enabled: role === "MANAGER",
  });
  const mutation = useMutation({
    mutationFn: createCompanyAccount,
    retry: false,
    onSuccess: setCreated,
  });

  const createRequest = (request: CompanyAccountRequest) => {
    setCreated(null);
    setSelectionError(null);
    mutation.mutate(request);
  };

  const handleSearch = () => {
    setPage(0);
    setSearch(searchInput.trim());
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleSearch();
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (role === "HR") {
      void form.handleSubmit((values) => {
        createRequest({
          role,
          displayName: values.displayName,
          email: values.email,
        });
      })(event);
      return;
    }
    event.preventDefault();
    if (!selectedManager) {
      setSelectionError("Select an active employee for the Manager account.");
      return;
    }
    createRequest({
      role,
      employeeId: selectedManager.id,
      email: selectedManager.email,
    });
  };

  const handleRoleChange = (value: string) => {
    if (value !== "HR" && value !== "MANAGER") return;
    setRole(value);
    setCreated(null);
    setSelectionError(null);
  };

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">Company administration</span>
          <h1>Provision an account</h1>
          <p>
            Company Admin can create HR accounts or Manager accounts linked to
            active employees. Account setup is handled by the backend.
          </p>
        </div>
      </header>
      {created ? (
        <EmptyState
          icon={CheckCircle2}
          title="Account created"
          description={`${created.email} was created with the ${created.role === "HR" ? "HR" : "Manager"} role. Account setup must be completed through the backend environment's configured delivery process; setup tokens are not displayed here.`}
          action={
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setCreated(null);
                form.reset({ displayName: "", email: "" });
                setSelectedManager(null);
              }}
            >
              Provision another account
            </Button>
          }
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Account details</CardTitle>
            <CardDescription>
              Employee accounts are created separately from employee records.
              Existing emails are checked by the backend.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {mutation.isError ? (
              <p className="form-alert" role="alert">
                {mutation.error.message}
              </p>
            ) : null}
            <form
              className="feature-form feature-form--single"
              onSubmit={handleSubmit}
              noValidate
            >
              <div className="form-field">
                <label htmlFor="company-account-role">Account role</label>
                <Select value={role} onValueChange={handleRoleChange}>
                  <SelectTrigger id="company-account-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="HR">HR</SelectItem>
                    <SelectItem value="MANAGER">Manager</SelectItem>
                  </SelectContent>
                </Select>
                <small>
                  This operation supports HR and Manager only. Other roles are
                  not assignable here.
                </small>
              </div>

              {role === "HR" ? (
                <>
                  <div className="form-field">
                    <label htmlFor="company-account-name">Display name</label>
                    <Input
                      id="company-account-name"
                      autoComplete="name"
                      {...form.register("displayName")}
                    />
                    {form.formState.errors.displayName?.message ? (
                      <span className="field-error">
                        {form.formState.errors.displayName.message}
                      </span>
                    ) : null}
                  </div>
                  <div className="form-field">
                    <label htmlFor="company-account-email">Email address</label>
                    <Input
                      id="company-account-email"
                      type="email"
                      autoComplete="email"
                      {...form.register("email")}
                    />
                    {form.formState.errors.email?.message ? (
                      <span className="field-error">
                        {form.formState.errors.email.message}
                      </span>
                    ) : null}
                  </div>
                </>
              ) : (
                <div className="form-field">
                  <label htmlFor="manager-search">Find active employee</label>
                  <div className="directory-search">
                    <Input
                      id="manager-search"
                      type="search"
                      value={searchInput}
                      onChange={(event) => setSearchInput(event.target.value)}
                      onKeyDown={handleSearchKeyDown}
                      placeholder="Search name, code, or email"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleSearch}
                    >
                      <Search size={16} aria-hidden="true" />
                      Search
                    </Button>
                  </div>
                  {employeeQuery.isPending ? (
                    <div
                      className="table-loading"
                      role="status"
                      aria-label="Loading employees"
                    >
                      <Skeleton />
                      <Skeleton />
                    </div>
                  ) : employeeQuery.isError ? (
                    <ErrorState
                      title="Unable to load employees"
                      description={employeeQuery.error.message}
                      onRetry={() => void employeeQuery.refetch()}
                    />
                  ) : employeeQuery.data.content.length === 0 ? (
                    <EmptyState
                      icon={UsersRound}
                      title="No employees found"
                      description="No employee records were returned for this search."
                    />
                  ) : (
                    <>
                      <div className="form-field">
                        <label htmlFor="manager-employee">
                          Active employee
                        </label>
                        <Select
                          value={selectedManager?.id ?? ""}
                          onValueChange={(id) => {
                            const selected =
                              employeeQuery.data.content.find(
                                (employee) => employee.id === id,
                              ) ?? null;
                            setSelectedManager(selected);
                            setSelectionError(null);
                          }}
                        >
                          <SelectTrigger id="manager-employee">
                            <SelectValue placeholder="Choose an employee" />
                          </SelectTrigger>
                          <SelectContent>
                            {employeeQuery.data.content
                              .filter(
                                (employee) => employee.status === "ACTIVE",
                              )
                              .map((employee) => (
                                <SelectItem
                                  key={employee.id}
                                  value={employee.id}
                                >
                                  {employee.firstName} {employee.lastName} ·{" "}
                                  {employee.employeeCode}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {employeeQuery.data.content.every(
                        (employee) => employee.status !== "ACTIVE",
                      ) ? (
                        <p className="dashboard-note">
                          No active employees are present on this page. Search
                          or browse another page.
                        </p>
                      ) : null}
                      <Pagination
                        page={employeeQuery.data.pageNumber}
                        totalPages={employeeQuery.data.totalPages}
                        onPageChange={setPage}
                      />
                    </>
                  )}
                  {selectedManager ? (
                    <p className="dashboard-note" role="status">
                      Selected: {selectedManager.firstName}{" "}
                      {selectedManager.lastName} ({selectedManager.email}). The
                      backend will verify the employee is still active.
                    </p>
                  ) : null}
                  {selectionError ? (
                    <span className="field-error" role="alert">
                      {selectionError}
                    </span>
                  ) : null}
                </div>
              )}
              <div className="feature-form__actions">
                <Button type="submit" disabled={mutation.isPending}>
                  {mutation.isPending ? (
                    <LoaderCircle
                      size={16}
                      className="spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <UsersRound size={16} aria-hidden="true" />
                  )}
                  {mutation.isPending ? "Creating account…" : "Create account"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
