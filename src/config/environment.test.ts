import { describe, expect, it } from "vitest";
import { validateApiBaseUrl } from "./environment";

describe("API base URL configuration", () => {
  it("allows an unset URL only in development", () => {
    expect(validateApiBaseUrl(undefined, true)).toEqual({
      apiBaseUrl: "",
      error: null,
    });
    expect(validateApiBaseUrl("", false)).toMatchObject({
      apiBaseUrl: "",
      error: expect.any(String),
    });
  });

  it("normalizes a valid HTTPS production URL", () => {
    expect(
      validateApiBaseUrl(" https://api.example.test/api/v1/ ", false),
    ).toEqual({
      apiBaseUrl: "https://api.example.test/api/v1",
      error: null,
    });
  });

  it("allows local HTTP development URLs", () => {
    expect(validateApiBaseUrl("http://localhost:8080/api/v1", true)).toEqual({
      apiBaseUrl: "http://localhost:8080/api/v1",
      error: null,
    });
  });

  it.each([
    "http://api.example.test/api/v1",
    "javascript:alert(1)",
    "https://user:password@api.example.test/api/v1",
    "https://api.example.test/api/v1?token=secret",
    "not a URL",
  ])("rejects unsafe or invalid production URL %s", (value) => {
    expect(validateApiBaseUrl(value, false)).toMatchObject({
      apiBaseUrl: "",
      error: expect.any(String),
    });
  });
});
