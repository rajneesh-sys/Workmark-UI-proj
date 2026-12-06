import { expect, guardNetwork, test } from "./fixtures";

test("blocks unmocked local API and external requests", async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  try {
    const unexpected = await guardNetwork(context);
    const page = await context.newPage();
    await page.route("https://example.invalid/mock", (route) =>
      route.fulfill({ status: 200, body: "mocked" }),
    );
    await page.goto("http://127.0.0.1:4173/login");
    const results = await page.evaluate(async () =>
      Promise.all(
        [
          "/api/v1/unmocked",
          "https://example.invalid/unmocked",
          "https://example.invalid/mock",
        ].map((url) =>
          fetch(url, { mode: "no-cors" }).then(
            () => "fulfilled",
            () => "blocked",
          ),
        ),
      ),
    );
    expect(results).toEqual(["blocked", "blocked", "fulfilled"]);
    expect(unexpected.sort()).toEqual([
      "GET external /mock",
      "GET external /unmocked",
      "GET local /api/v1/unmocked",
    ]);
  } finally {
    await context.close();
  }
});
