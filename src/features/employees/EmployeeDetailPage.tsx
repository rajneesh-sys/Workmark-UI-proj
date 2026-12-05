import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Edit2, UserRound } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { Skeleton } from "../../components/ui/Skeleton";
import { queryKeys } from "../../services/query/query-keys";
import { UserRole } from "../../types/auth";
import type { AuthUserView } from "../../types/api";
import { useAuth } from "../auth/AuthProvider";
import { getDepartment } from "../departments/departments-api";
import { getEmployee, updateEmployeeStatus } from "./employees-api";
import { formatDate } from "../dashboard/dashboard-utils";
import { createEmployeeAccount } from "../accounts/accounts-api";

export function EmployeeDetailPage() {
  const { employeeId } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [confirmingAccountFor, setConfirmingAccountFor] = useState<
    string | null
  >(null);
  const [createdAccount, setCreatedAccount] = useState<{
    employeeId: string;
    user: AuthUserView;
  } | null>(null);
  const canManage =
    user?.role === UserRole.CompanyAdmin || user?.role === UserRole.HR;
  const employeeQuery = useQuery({
    queryKey: queryKeys.employees.detail(employeeId ?? ""),
    queryFn: ({ signal }) => {
      if (!employeeId) throw new Error("Employee ID is required.");
      return getEmployee(employeeId, signal);
    },
    enabled: Boolean(employeeId),
  });
  const departmentId = employeeQuery.data?.departmentId;
  const departmentQuery = useQuery({
    queryKey: queryKeys.departments.detail(departmentId ?? ""),
    queryFn: ({ signal }) => {
      if (!departmentId) throw new Error("Department ID is required.");
      return getDepartment(departmentId, signal);
    },
    enabled: Boolean(departmentId),
  });
  const statusMutation = useMutation({
    mutationFn: (status: "ACTIVE" | "INACTIVE") => {
      if (!employeeId) throw new Error("Employee ID is required.");
      return updateEmployeeStatus(employeeId, status);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.employees.all }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.employees.detail(employeeId ?? ""),
        }),
      ]);
    },
    retry: false,
  });
  const accountMutation = useMutation({
    mutationFn: (id: string) => createEmployeeAccount(id),
    retry: false,
    onSuccess: (account, id) => {
      setCreatedAccount({ employeeId: id, user: account });
      setConfirmingAccountFor(null);
    },
  });
  const employee = employeeQuery.data;
  const confirmingAccount =
    employeeId !== undefined && confirmingAccountFor === employeeId;
  const employeeCreatedAccount =
    createdAccount && createdAccount.employeeId === employee?.id
      ? createdAccount.user
      : null;
  const nextStatus = employee?.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

  if (!employeeId) {
    return (
      <EmptyState
        title="Employee not found"
        description="A valid employee record identifier is required."
      />
    );
  }

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <Link className="back-link" to="/team">
            <ArrowLeft size={15} aria-hidden="true" />
            Employee directory
          </Link>
          <span className="eyebrow">People</span>
          <h1>
            {employee
              ? `${employee.firstName} ${employee.lastName}`
              : "Employee details"}
          </h1>
          <p>Employee information returned within your authorized scope.</p>
        </div>
        {canManage && employee ? (
          <div className="feature-page__actions">
            <Link
              className="button button--secondary"
              to={`/team/${encodeURIComponent(employee.id)}/edit`}
            >
              <Edit2 size={15} aria-hidden="true" />
              Edit employee
            </Link>
            <Button
              type="button"
              variant={employee.status === "ACTIVE" ? "danger" : "secondary"}
              onClick={() => setConfirming(true)}
            >
              {employee.status === "ACTIVE" ? "Deactivate" : "Reactivate"}
            </Button>
          </div>
        ) : null}
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Employee profile</CardTitle>
          <CardDescription>
            Changes and access to this record are enforced by the backend.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {employeeQuery.isPending ? (
            <div
              className="detail-loading"
              role="status"
              aria-label="Loading employee"
            >
              <Skeleton />
              <Skeleton />
              <Skeleton />
              <Skeleton />
            </div>
          ) : employeeQuery.isError ? (
            <ErrorState
              title="Unable to load employee"
              description={employeeQuery.error.message}
              onRetry={() => void employeeQuery.refetch()}
            />
          ) : employee ? (
            <>
              {statusMutation.isError ? (
                <p className="form-alert" role="alert">
                  {statusMutation.error.message}
                </p>
              ) : null}
              <dl className="dashboard-details dashboard-details--wide">
                <div>
                  <dt>Employee code</dt>
                  <dd>{employee.employeeCode}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{employee.email}</dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{employee.phone ?? "Not provided"}</dd>
                </div>
                <div>
                  <dt>Department</dt>
                  <dd>
                    {!departmentId
                      ? "Not assigned"
                      : departmentQuery.isPending
                        ? "Loading…"
                        : departmentQuery.isError
                          ? "Unavailable"
                          : departmentQuery.data.departmentName}
                  </dd>
                </div>
                <div>
                  <dt>Designation</dt>
                  <dd>{employee.designation ?? "Not specified"}</dd>
                </div>
                <div>
                  <dt>Joining date</dt>
                  <dd>{formatDate(employee.joiningDate)}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>
                    <Badge
                      tone={employee.status === "ACTIVE" ? "green" : "neutral"}
                    >
                      {employee.status}
                    </Badge>
                  </dd>
                </div>
              </dl>
              {employee.status === "INACTIVE" ? (
                <p className="dashboard-note">
                  Reactivating this employee record does not reactivate a linked
                  user account. That account requires its supported
                  account-administration workflow.
                </p>
              ) : null}
              {canManage && employee.status === "ACTIVE" ? (
                <div className="employee-account-action">
                  {employeeCreatedAccount ? (
                    <p className="dashboard-note" role="status">
                      Login account {employeeCreatedAccount.email} was created
                      with the Employee role. Account setup must be completed
                      through the backend environment's configured delivery
                      process; setup tokens are not displayed here.
                    </p>
                  ) : (
                    <>
                      <p className="dashboard-note">
                        Employee profile creation does not create login access.
                      </p>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          accountMutation.reset();
                          setConfirmingAccountFor(employee.id);
                        }}
                      >
                        Create employee login
                      </Button>
                    </>
                  )}
                  {accountMutation.isError &&
                  accountMutation.variables === employee.id &&
                  !confirmingAccount ? (
                    <p className="form-alert" role="alert">
                      {accountMutation.error.message}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : (
            <EmptyState
              icon={UserRound}
              title="Employee not found"
              description="The record is unavailable or outside your authorized access scope."
            />
          )}
        </CardContent>
      </Card>

      {employee ? (
        <ConfirmationDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={
            nextStatus === "INACTIVE"
              ? "Deactivate employee?"
              : "Reactivate employee?"
          }
          description={
            nextStatus === "INACTIVE"
              ? "The backend deactivates the linked user account when this employee is deactivated."
              : "This reactivates the employee record only. A linked deactivated user account remains disabled."
          }
          confirmLabel={
            statusMutation.isPending
              ? "Updating…"
              : nextStatus === "INACTIVE"
                ? "Deactivate employee"
                : "Reactivate employee"
          }
          destructive={nextStatus === "INACTIVE"}
          onConfirm={() => statusMutation.mutate(nextStatus)}
        />
      ) : null}
      {employee && canManage && employee.status === "ACTIVE" ? (
        <ConfirmationDialog
          open={confirmingAccount}
          onOpenChange={(open) =>
            setConfirmingAccountFor(open ? employee.id : null)
          }
          title="Create employee login?"
          description={`Create an Employee login for ${employee.email}. The backend will verify that the employee is still active and that the email is not already in use.`}
          confirmLabel={
            accountMutation.isPending ? "Creating…" : "Create login"
          }
          isPending={accountMutation.isPending}
          closeOnConfirm={false}
          {...(accountMutation.isError &&
          accountMutation.variables === employee.id
            ? { error: accountMutation.error.message }
            : {})}
          onConfirm={() => accountMutation.mutate(employee.id)}
        />
      ) : null}
    </div>
  );
}
