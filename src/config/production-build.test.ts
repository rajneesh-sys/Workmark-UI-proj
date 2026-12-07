import { describe, expect, it } from "vitest";
import { productionApiOrigin } from "./production-build";

describe("production API configuration", () => {
  const origin = "https://api.example.test";

  it("accepts only the expected HTTPS API origin and path", () => {
    expect(productionApiOrigin(`${origin}/api/v1`, origin)).toBe(origin);
  });

  it.each([
    [undefined, origin],
    [`${origin}/api/v1`, undefined],
    ["not a URL", origin],
    ["http://api.example.test/api/v1", origin],
    ["https://other.example.test/api/v1", origin],
    ["https://*.example.test/api/v1", "https://*.example.test"],
    [`${origin}/api/v1/api/v1`, origin],
    [`${origin}/api/v1/`, origin],
    [`${origin}/api/v1?token=secret`, origin],
    ["https://user:secret@api.example.test/api/v1", origin],
    [`${origin}/api/v1`, `${origin}/path`],
    [`${origin}/api/v1`, "http://api.example.test"],
  ])(
    "rejects invalid configuration without exposing values",
    (api, expected) => {
      expect(() => productionApiOrigin(api, expected)).toThrow(
        "Production API configuration is invalid. Check VITE_API_BASE_URL and EXPECTED_API_ORIGIN.",
      );
    },
  );
});
