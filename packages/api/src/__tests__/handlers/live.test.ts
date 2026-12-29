/**
 * Tests for `handlers/live.ts`.
 */

import { describe, expect, it, spyOn } from "bun:test";

import { liveHandler } from "../../handlers/live";

describe("liveHandler", () => {
	it("returns 200 with required headers and no success logs when probe succeeds", async () => {
		const logSpy = spyOn(console, "log").mockImplementation(() => {});
		const infoSpy = spyOn(console, "info").mockImplementation(() => {});
		try {
			const res = await liveHandler(async () => {});
			expect(res.status).toBe(200);
			if (res.kind !== "json") throw new Error();
			expect(res.headers).toEqual({
				"content-type": "application/json; charset=utf-8",
				"cache-control": "no-store",
				"x-content-type-options": "nosniff",
				"x-robots-tag": "noindex",
			});
			const body = res.body as {
				status: string;
				component: string;
				database: { connected: boolean };
				checks: { db: string };
			};
			expect(body.status).toBe("ok");
			expect(body.component).toBe("lyre");
			expect(body.database).toEqual({ connected: true });
			expect(body.checks).toEqual({ db: "ok" });
			expect(logSpy).not.toHaveBeenCalled();
			expect(infoSpy).not.toHaveBeenCalled();
		} finally {
			logSpy.mockRestore();
			infoSpy.mockRestore();
		}
	});

	it("returns 503 down without leaking raw error when probe throws", async () => {
		const errSpy = spyOn(console, "error").mockImplementation(() => {});
		try {
			const res = await liveHandler(() => {
				throw new Error("DB down secret detail");
			});
			expect(res.status).toBe(503);
			if (res.kind !== "json") throw new Error();
			const body = res.body as {
				status: string;
				database: { connected: boolean; error?: string };
				checks: { db: string };
			};
			expect(body.status).toBe("down");
			expect(body.database).toEqual({ connected: false });
			expect(body.checks).toEqual({ db: "error" });
			expect(JSON.stringify(body)).not.toContain("DB down secret detail");
			expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "DB down secret detail");
		} finally {
			errSpy.mockRestore();
		}
	});

	it("returns 503 when probe is missing (missing DB binding)", async () => {
		const errSpy = spyOn(console, "error").mockImplementation(() => {});
		try {
			const res = await liveHandler(undefined);
			expect(res.status).toBe(503);
			if (res.kind !== "json") throw new Error();
			expect(res.body).toMatchObject({
				status: "down",
				database: { connected: false },
				checks: { db: "error" },
			});
			expect(errSpy).toHaveBeenCalledWith("live_check_missing_binding", "DB");
		} finally {
			errSpy.mockRestore();
		}
	});

	it("returns 503 when probe throws a non-Error value", async () => {
		const errSpy = spyOn(console, "error").mockImplementation(() => {});
		try {
			const res = await liveHandler(() => {
				throw "boom";
			});
			expect(res.status).toBe(503);
			if (res.kind !== "json") throw new Error();
			expect(res.body).toMatchObject({
				status: "down",
				database: { connected: false },
				checks: { db: "error" },
			});
			expect(JSON.stringify(res.body)).not.toContain("boom");
			expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "boom");
		} finally {
			errSpy.mockRestore();
		}
	});

	it("returns 503 when probe exceeds shared deadline", async () => {
		const errSpy = spyOn(console, "error").mockImplementation(() => {});
		try {
			const res = await liveHandler(() => new Promise(() => {}), 20);
			expect(res.status).toBe(503);
			expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "live_timeout");
			const zero = await liveHandler(() => {}, 0);
			expect(zero.status).toBe(503);
		} finally {
			errSpy.mockRestore();
		}
	});

	it("uptime defaults to 0 when process.uptime is unavailable", async () => {
		const g = globalThis as Record<string, unknown>;
		const orig = g.process;
		g.process = undefined;
		try {
			const res = await liveHandler(() => {});
			if (res.kind !== "json") throw new Error();
			expect((res.body as { uptime: number }).uptime).toBe(0);
		} finally {
			g.process = orig;
		}
	});
});
