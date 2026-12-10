import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: "./e2e/bdd",
	outputDir: "./test-results/bdd",
	globalSetup: "./e2e/bdd/global-setup.ts",
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	workers: process.env.CI ? 1 : 2,
	reporter: "html",
	use: {
		baseURL: "http://localhost:27016",
		trace: "on-first-retry",
		headless: true,
	},
	webServer: {
		command: [
			'bunx cf d1 raw 99e130cd-a2ac-4150-a26d-077b6690496f --local --mode test --sql="$(cat ../../e2e/schema.sql)"',
			"&&",
			// Run vite directly instead of `cf dev`: cf dev spawns vite with detached: true,
			// so Playwright's SIGKILL to the webServer process group leaves vite/workerd alive holding stdio pipes open.
			"exec bunx vite dev --mode test --host 127.0.0.1 --port 27016 --strictPort",
		].join(" "),
		cwd: "apps/api",
		port: 27016,
		reuseExistingServer: !process.env.CI,
		timeout: 60_000,
		gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
	},
});
