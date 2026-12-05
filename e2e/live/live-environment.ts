import { parseLiveTestEnvironment } from "../../src/config/live-test-environment";

export const liveEnvironment = parseLiveTestEnvironment(process.env);
