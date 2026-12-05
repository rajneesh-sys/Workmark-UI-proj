import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { Building2, Pencil, Plus, Trash2 } from "lucide-react";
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
import { Pagination } from "../../components/ui/Pagination";
import { Textarea } from "../../components/ui/Textarea";
import { queryKeys } from "../../services/query/query-keys";
import { UserRole } from "../../types/auth";
import type { DepartmentRequest, DepartmentView } from "../../types/api";
import { useAuth } from "../auth/AuthProvider";
import {
  createDepartment,
  deleteDepartment,
  listDepartments,
  updateDepartment,
} from "./departments-api";

const departmentSchema = z.object({
  departmentName: z
    .string()
    .trim()
    .min(1, "Enter a department name.")
    .max(120, "Department names must be 120 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(500, "Descriptions must be 500 characters or fewer."),
});

type DepartmentFormValues = z.infer<typeof departmentSchema>;

function DepartmentDialog({
  department,
  onOpenChange,
}: {
  department: DepartmentView | null;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const form = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentSchema),
    defaultValues: {
      departmentName: department?.departmentName ?? "",
      description: department?.description ?? "",
    },
  });
  const mutation = useMutation({
    mutationFn: (request: DepartmentRequest) =>
      department
        ? updateDepartment(department.id, request)
        : createDepartment(request),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.departments.all,
      });
      onOpenChange(false);
    },
  });
  const onSubmit = form.handleSubmit((values) => {
    mutation.mutate({
      departmentName: values.departmentName,
      description: values.description || null,
    });
  });

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {department ? "Edit department" : "Create department"}
          </DialogTitle>
          <DialogDescription>
            Departments are scoped to the current company.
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
        >
          <div className="form-field">
            <label htmlFor="department-name">Department name</label>
            <Input id="department-name" {...form.register("departmentName")} />
            {form.formState.errors.departmentName?.message ? (
              <span className="field-error">
                {form.formState.errors.departmentName.message}
              </span>
            ) : null}
          </div>
          <div className="form-field">
            <label htmlFor="department-description">
              Description (optional)
            </label>
            <Textarea
              id="department-description"
              rows={4}
              {...form.register("description")}
            />
            {form.formState.errors.description?.message ? (
              <span className="field-error">
                {form.formState.errors.description.message}
              </span>
            ) : null}
          </div>
          <div className="dialog-actions">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Save department"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DepartmentDirectoryPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canManage =
    user?.role === UserRole.CompanyAdmin || user?.role === UserRole.HR;
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState("departmentName,asc");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentView | null>(null);
  const [deleting, setDeleting] = useState<DepartmentView | null>(null);
  const params = { page, size: 20, sort };
  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments.list(params),
    queryFn: ({ signal }) => listDepartments(params, signal),
  });
  const deleteMutation = useMutation({
    mutationFn: (department: DepartmentView) => deleteDepartment(department.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.departments.all,
      });
    },
  });
  const columns: readonly DataTableColumn<DepartmentView>[] = [
    {
      key: "departmentName",
      header: (
        <button
          type="button"
          className="table-sort"
          onClick={() => {
            setPage(0);
            setSort((current) =>
              current === "departmentName,asc"
                ? "departmentName,desc"
                : "departmentName,asc",
            );
          }}
        >
          Department {sort === "departmentName,asc" ? "↑" : "↓"}
        </button>
      ),
      render: (department) => department.departmentName,
    },
    {
      key: "description",
      header: "Description",
      render: (department) => department.description ?? "—",
    },
    {
      key: "status",
      header: "Status",
      render: (department) => (
        <Badge tone={department.status === "ACTIVE" ? "green" : "neutral"}>
          {department.status}
        </Badge>
      ),
    },
    ...(canManage
      ? [
          {
            key: "actions",
            header: "Actions",
            render: (department: DepartmentView) => (
              <div className="table-actions">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={`Edit ${department.departmentName}`}
                  onClick={() => {
                    setEditing(department);
                    setDialogOpen(true);
                  }}
                >
                  <Pencil size={15} aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={`Delete ${department.departmentName}`}
                  onClick={() => setDeleting(department)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </Button>
              </div>
            ),
          } satisfies DataTableColumn<DepartmentView>,
        ]
      : []),
  ];

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">Organization</span>
          <h1>Departments</h1>
          <p>
            Company-scoped records. Managers can view departments; only Company
            Admin and HR can manage them.
          </p>
        </div>
        {canManage ? (
          <Button
            type="button"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Add department
          </Button>
        ) : null}
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Department directory</CardTitle>
          <CardDescription>
            {departmentsQuery.isSuccess
              ? `${departmentsQuery.data.totalElements} departments in the current company.`
              : "Department data is scoped by the backend to your company."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {deleteMutation.isError ? (
            <p className="form-alert" role="alert">
              {deleteMutation.error.message}
            </p>
          ) : null}
          {departmentsQuery.isPending ? (
            <div
              className="table-loading"
              role="status"
              aria-label="Loading departments"
            >
              <div className="skeleton" />
              <div className="skeleton" />
              <div className="skeleton" />
            </div>
          ) : departmentsQuery.isError ? (
            <ErrorState
              title="Unable to load departments"
              description={departmentsQuery.error.message}
              onRetry={() => void departmentsQuery.refetch()}
            />
          ) : departmentsQuery.data.content.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No departments found"
              description="Create a department to organize company employee records."
            />
          ) : (
            <>
              <DataTable
                caption="Company departments"
                columns={columns}
                rows={departmentsQuery.data.content}
                getRowKey={(department) => department.id}
              />
              <Pagination
                page={departmentsQuery.data.pageNumber}
                totalPages={departmentsQuery.data.totalPages}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      {dialogOpen ? (
        <DepartmentDialog
          key={editing?.id ?? "new"}
          department={editing}
          onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) setEditing(null);
          }}
        />
      ) : null}
      <ConfirmationDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Delete department?"
        description="A department that is still referenced by employees cannot be deleted."
        confirmLabel="Delete department"
        destructive
        onConfirm={() => {
          if (deleting) deleteMutation.mutate(deleting);
        }}
      />
    </div>
  );
}
