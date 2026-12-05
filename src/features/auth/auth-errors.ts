import { ApiError } from "../../services/api/ApiError";

export function getAuthErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  return "We couldn’t complete that request. Please try again.";
}
