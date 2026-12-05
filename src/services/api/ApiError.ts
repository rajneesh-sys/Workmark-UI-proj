export interface ApiErrorDetails {
  status: number | null;
  message: string;
  fieldErrors: Record<string, string>;
  kind: "http" | "network" | "unknown" | "configuration";
}

export class ApiError extends Error {
  readonly status: number | null;
  readonly fieldErrors: Record<string, string>;
  readonly kind: ApiErrorDetails["kind"];

  constructor(details: ApiErrorDetails) {
    super(details.message);
    this.name = "ApiError";
    this.status = details.status;
    this.fieldErrors = details.fieldErrors;
    this.kind = details.kind;
  }
}
