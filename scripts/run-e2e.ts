/**
 * L3: API E2E test runner with full server lifecycle.
 *
 * Steps:
 *   1. Apply e2e/schema.sql to local test D1 via `cf d1 raw --local --mode test`
 *   2. Spawn `cf dev --mode test` on port 7017
 *   3. Wait for server ready (poll /api/live)
 *   4. Run `bun test e2e/api/`
 *   5. Kill server
 *   6. Exit with test exit code
 *
 * The test mode uses E2E_SKIP_AUTH=true (in cloudflare.config.ts mode "test")
 * which synthesizes a stable test user, and a separate test D1 database.
 *
 * Usage:
 *   bun run scripts/run-e2e.ts
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import type { Subprocess } from "bun";

const ROOT = resolve(import.meta.dirname, "..");
const WORKER_DIR = resolve(ROOT, "apps/api");
const TEST_D1_ID = "99e130cd-a2ac-4150-a26d-077b6690496f";
const E2E_PORT = 7017;
const POLL_INTERVAL_MS = 500;
const MAX_WAIT_MS = 60_000;

// ---------------------------------------------------------------------------
// Step 0: Ensure static assets exist (worktree-friendly)
// ---------------------------------------------------------------------------

async function ensureStaticAssets(): Promise<void> {
	const staticDir = resolve(WORKER_DIR, "static");
	if (existsSync(staticDir)) return;

	console.log("Step 0: static/ missing (worktree?) — running web:build...");
	const proc = Bun.spawn(["bun", "run", "web:build"], {
		cwd: ROOT,
		stdout: "inherit",
		stderr: "inherit",
	});
	const exitCode = await proc.exited;
	if (exitCode !== 0) {
		console.error("FATAL: web:build failed");
		process.exit(1);
	}
	console.log("  Build complete.");
}

// ---------------------------------------------------------------------------
// Step 1: Apply D1 schema to local database
// ---------------------------------------------------------------------------

async function applySchema(): Promise<void> {
	const schemaPath = resolve(ROOT, "e2e/schema.sql");
	const schemaSql = readFileSync(schemaPath, "utf8");
	console.log("Step 1: Applying D1 schema to local database...");

	const proc = Bun.spawn(
		["bunx", "cf", "d1", "raw", TEST_D1_ID, "--local", "--mode", "test", `--sql=${schemaSql}`],
		{
			cwd: WORKER_DIR,
			stdout: "inherit",
			stderr: "inherit",
		},
	);

	const exitCode = await proc.exited;
	if (exitCode !== 0) {
		console.error("FATAL: Failed to apply D1 schema");
		process.exit(1);
	}
	console.log("  Schema applied.");
}

// ---------------------------------------------------------------------------
// Step 2: Spawn dev server
// ---------------------------------------------------------------------------

function spawnDevServer(): Subprocess {
	console.log(`Step 2: Starting cf dev --mode test on port ${E2E_PORT}...`);

	const proc = Bun.spawn(
		[
			"bunx",
			"cf",
			"dev",
			"--mode",
			"test",
			"--",
			"--host",
			"127.0.0.1",
			"--port",
			String(E2E_PORT),
			"--strictPort",
		],
		{
			cwd: WORKER_DIR,
			stdout: "inherit",
			stderr: "inherit",
		},
	);

	return proc;
}

// ---------------------------------------------------------------------------
// Step 3: Wait for server ready
// ---------------------------------------------------------------------------

async function waitForServer(): Promise<void> {
	const url = `http://127.0.0.1:${E2E_PORT}/api/live`;
	const start = Date.now();

	console.log(`Step 3: Waiting for server at ${url}...`);

	while (Date.now() - start < MAX_WAIT_MS) {
		try {
			const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
			if (response.ok) {
				const body = (await response.json()) as { status: string };
				if (body.status === "ok") {
					console.log(`  Server ready (${Date.now() - start}ms)`);
					return;
				}
			}
		} catch {
			// Server not up yet
		}
		await Bun.sleep(POLL_INTERVAL_MS);
	}

	console.error(`FATAL: Server did not start within ${MAX_WAIT_MS}ms`);
	process.exit(1);
}

// ---------------------------------------------------------------------------
// Step 4: Run tests
// ---------------------------------------------------------------------------

async function runTests(): Promise<number> {
	console.log("\nStep 4: Running E2E tests...\n");

	const proc = Bun.spawn(["bun", "test", "--config=/dev/null", "--timeout", "15000", "e2e/api/"], {
		cwd: ROOT,
		stdout: "inherit",
		stderr: "inherit",
	});

	return proc.exited;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
	console.log("=== L3: API E2E Test Runner ===\n");

	await ensureStaticAssets();
	await applySchema();
	const server = spawnDevServer();
	let testExitCode: number;

	try {
		await waitForServer();
		testExitCode = await runTests();
	} finally {
		console.log("\nStep 5: Stopping dev server...");
		server.kill();
		await server.exited;
		console.log("  Server stopped.");
	}

	if (testExitCode !== 0) {
		console.error("\n=== E2E tests FAILED ===\n");
		process.exit(1);
	}

	console.log("\n=== E2E tests PASSED ===\n");
}

void main();
