import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";

// Runs the real app against local mock Supabase/Anthropic servers (e2e/mock-server.mjs).
const preinstalled = "/opt/pw-browsers/chromium";

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3100",
    ...devices["iPhone 13"],
    browserName: "chromium",
    launchOptions: existsSync(preinstalled) ? { executablePath: preinstalled } : {},
  },
  webServer: {
    command: "npx next dev -p 3100 -H 127.0.0.1",
    url: "http://127.0.0.1:3100/login",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "mock-anon-key",
      ANTHROPIC_API_KEY: "mock-key",
      ANTHROPIC_BASE_URL: "http://127.0.0.1:54322",
      ALLOWED_EMAIL: "me@example.com",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
