import { describe, expect, it } from "vitest";
import { ApiError } from "../api/ApiError";
import { queryClient } from "./query-client";

describe("query retry defaults", () => {
  it("does not retry HTTP or API-configuration errors", () => {
    const retry = queryClient.getDefaultOptions().queries?.retry;
    if (typeof retry !== "function") {
      throw new Error("Expected the configured query retry function.");
    }

    expect(
      retry(
        0,
        new ApiError({
          status: 403,
          message: "Forbidden",
          fieldErrors: {},
          kind: "http",
        }),
      ),
    ).toBe(false);
    expect(
      retry(
        0,
        new ApiError({
          status: null,
          message: "Misconfigured API",
          fieldErrors: {},
          kind: "configuration",
        }),
      ),
    ).toBe(false);
  });

  it("keeps the existing bounded retry for network errors", () => {
    const retry = queryClient.getDefaultOptions().queries?.retry;
    if (typeof retry !== "function") {
      throw new Error("Expected the configured query retry function.");
    }

    expect(
      retry(
        0,
        new ApiError({
          status: null,
          message: "Network unavailable",
          fieldErrors: {},
          kind: "network",
        }),
      ),
    ).toBe(true);
    expect(
      retry(
        1,
        new ApiError({
          status: null,
          message: "Network unavailable",
          fieldErrors: {},
          kind: "network",
        }),
      ),
    ).toBe(false);
  });
});
