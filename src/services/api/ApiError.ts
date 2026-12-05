export interface ApiErrorDetails {
  status: number | null;
  message: string;
  fieldErrors: Record<string, string>;
  kind: "http" | "network" | "unknown" | "configuration";
  retryAt?: number | null;
}

export class ApiError extends Error {
  readonly status: number | null;
  readonly fieldErrors: Record<string, string>;
  readonly kind: ApiErrorDetails["kind"];
  readonly retryAt: number | null;

  constructor(details: ApiErrorDetails) {
    super(details.message);
    this.name = "ApiError";
    this.status = details.status;
    this.fieldErrors = details.fieldErrors;
    this.kind = details.kind;
    this.retryAt = details.retryAt ?? null;
  }
}
