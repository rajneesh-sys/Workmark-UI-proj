import { expect, test } from "@playwright/test";
import { liveEnvironment } from "./live-environment";

test("the documented backend health endpoint is available", async ({
  request,
}) => {
  const healthUrl = new URL("/actuator/health", liveEnvironment.apiBaseUrl);
  const response = await request.get(healthUrl.href, { timeout: 15_000 });

  expect(response.status()).toBe(200);
});
