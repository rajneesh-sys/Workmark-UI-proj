import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "./App";

describe("application startup", () => {
  it("renders the public sign-in page without a session", async () => {
    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Sign in to WorkMark" }),
    ).toBeInTheDocument();
  });
});
