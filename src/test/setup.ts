import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { setAccessToken } from "../services/api/access-token";

afterEach(() => {
  cleanup();
  setAccessToken(null);
});
