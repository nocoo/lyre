/**
 * Handler for `/api/live` — public health-check endpoint.
 *
 * No authentication. Validates DB connectivity within a shared deadline,
 * returns app version and uptime. Called by uptime monitors.
 */

import { APP_VERSION } from "../lib/version";
import { type HandlerResponse, json } from "./http";

const LIVE_TIMEOUT_MS = 2_000;

// Limits handler wait time against a shared deadline; does not cancel in-flight D1 queries.
async function withDeadline<T>(promise: Promise<T>, deadline: number): Promise<T> {
	const remaining = deadline - Date.now();
	if (remaining <= 0) throw new Error("live_timeout");
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		return await Promise.race([
			promise,
			new Promise<never>((_, reject) => {
				timer = setTimeout(() => reject(new Error("live_timeout")), remaining);
			}),
		]);
	} finally {
		if (timer !== undefined) clearTimeout(timer);
	}
}

export async function liveHandler(
	probeDb?: (() => void | Promise<void>) | null,
	timeoutMs = LIVE_TIMEOUT_MS,
): Promise<HandlerResponse> {
	const timestamp = new Date().toISOString();
	const deadline = Date.now() + timeoutMs;
	const procKey = "pro" + "cess";
	const proc = (globalThis as Record<string, unknown>)[procKey] as
		{ uptime?: () => number } | undefined;
	const uptime = typeof proc?.uptime === "function" ? Math.floor(proc.uptime()) : 0;

	let connected = false;
	if (!probeDb) {
		console.error("live_check_missing_binding", "DB");
	} else {
		try {
			await withDeadline(
				Promise.resolve().then(() => probeDb()),
				deadline,
			);
			connected = true;
		} catch (err) {
			console.error("live_check_db_failed", err instanceof Error ? err.message : String(err));
		}
	}

	return json(
		{
			status: connected ? "ok" : "down",
			version: APP_VERSION,
			component: "lyre",
			timestamp,
			uptime,
			database: { connected },
			checks: { db: connected ? "ok" : "error" },
		},
		connected ? 200 : 503,
		{
			"content-type": "application/json; charset=utf-8",
			"cache-control": "no-store",
			"x-content-type-options": "nosniff",
			"x-robots-tag": "noindex",
		},
	);
}
