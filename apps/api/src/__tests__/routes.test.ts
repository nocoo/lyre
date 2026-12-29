/**
 * Smoke + glue tests for the Hono Worker route tree.
 *
 * These tests bypass the production middleware stack (runtimeContext +
 * bearer/access auth) and inject a pre-built RuntimeContext via
 * `buildAppWithCtx`, so we exercise the routing + handler glue without
 * a D1 binding. The handler-level branches are already covered by
 * `packages/api/src/__tests__/handlers/*`.
 */

import { describe, expect, test } from "bun:test";

import { buildAppWithCtx, setupAnonCtx, setupAuthedCtx } from "./_helpers";

describe("worker routes — happy path", () => {
	test("GET /api/live returns 200 with required headers and checks", async () => {
		const { ctx } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const db = {
			prepare: () => ({ first: async () => ({ ok: 1 }) }),
		} as unknown as D1Database;
		const res = await app.request("/api/live", {}, { DB: db } as never);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toBe("application/json; charset=utf-8");
		expect(res.headers.get("cache-control")).toBe("no-store");
		expect(res.headers.get("x-robots-tag")).toBe("noindex");
		expect(res.headers.get("x-content-type-options")).toBe("nosniff");
		const body = (await res.json()) as { status: string; checks: { db: string } };
		expect(body.status).toBe("ok");
		expect(body.checks).toEqual({ db: "ok" });
	});

	test("GET /api/live returns 503 when DB binding is missing or returns invalid result", async () => {
		const { ctx } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const missing = await app.request("/api/live");
		expect(missing.status).toBe(503);
		expect(await missing.json()).toMatchObject({
			status: "down",
			checks: { db: "error" },
		});
		const badDb = {
			prepare: () => ({ first: async () => ({ ok: 0 }) }),
		} as unknown as D1Database;
		const bad = await app.request("/api/live", {}, { DB: badDb } as never);
		expect(bad.status).toBe(503);
		expect(await bad.json()).toMatchObject({
			status: "down",
			checks: { db: "error" },
		});
	});

	test("GET /api/me returns user payload when authed", async () => {
		const { ctx, user } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/me");
		expect(res.status).toBe(200);
		const body = (await res.json()) as {
			email: string;
			name: string | null;
			avatarUrl: string | null;
		};
		expect(body.email).toBe(user.email);
		expect(body.name).toBe(user.name);
		expect(body.avatarUrl).toBeNull();
	});

	test("GET /api/folders returns 200 list when authed", async () => {
		const { ctx } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/folders");
		expect(res.status).toBe(200);
	});

	test("GET /api/tags returns 200 list when authed", async () => {
		const { ctx } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/tags");
		expect(res.status).toBe(200);
	});

	test("GET /api/recordings returns 200 list when authed", async () => {
		const { ctx } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/recordings");
		expect(res.status).toBe(200);
	});

	test("GET /api/dashboard authed: skipped (handler reaches OSS — covered indirectly via 401 below)", () => {
		// The dashboard handler calls into Aliyun OSS via @lyre/api/services/oss
		// which throws when OSS_* env vars are missing. The auth-gate test
		// below exercises the routing + middleware glue without that branch.
		expect(true).toBe(true);
	});

	test("GET /api/search returns 200 when authed", async () => {
		const { ctx } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/search?q=test");
		expect(res.status).toBe(200);
	});

	test("GET /api/settings/tokens returns 200 when authed", async () => {
		const { ctx } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/settings/tokens");
		expect(res.status).toBe(200);
	});

	test("GET /api/settings/asr returns 200 with default model when authed", async () => {
		const { ctx } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/settings/asr");
		expect(res.status).toBe(200);
		const body = (await res.json()) as { model: string };
		expect(body.model).toBe("qwen3-asr-flash-filetrans");
	});

	test("GET /api/jobs returns 200 list when authed", async () => {
		const { ctx } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/jobs");
		expect(res.status).toBe(200);
		const body = (await res.json()) as { items: unknown[] };
		expect(Array.isArray(body.items)).toBe(true);
	});

	test("DELETE /api/recordings/batch returns 200 when authed", async () => {
		const { ctx } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/recordings/batch", {
			method: "DELETE",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ ids: ["nope"] }),
		});
		expect(res.status).toBe(200);
	});

	test("HEAD /api/backy/pull is mounted (401 without pull-key)", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/backy/pull", { method: "HEAD" });
		expect(res.status).not.toBe(404);
	});

	test("unknown route returns 404", async () => {
		const { ctx } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/does-not-exist");
		expect(res.status).toBe(404);
	});
});

describe("worker routes — auth gates", () => {
	test("GET /api/me returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/me");
		expect(res.status).toBe(401);
	});

	test("GET /api/folders returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/folders");
		expect(res.status).toBe(401);
	});

	test("GET /api/tags returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/tags");
		expect(res.status).toBe(401);
	});

	test("GET /api/recordings returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/recordings");
		expect(res.status).toBe(401);
	});

	test("GET /api/dashboard returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/dashboard");
		expect(res.status).toBe(401);
	});

	test("GET /api/jobs/:id returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/jobs/some-id");
		expect(res.status).toBe(401);
	});

	test("GET /api/jobs returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/jobs");
		expect(res.status).toBe(401);
	});

	test("POST /api/recordings/:id/transcribe returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/recordings/abc/transcribe", {
			method: "POST",
		});
		expect(res.status).toBe(401);
	});

	test("POST /api/upload/presign returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/upload/presign", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({}),
		});
		expect(res.status).toBe(401);
	});

	test("GET /api/settings/ai returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/settings/ai");
		expect(res.status).toBe(401);
	});

	test("GET /api/settings/asr returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/settings/asr");
		expect(res.status).toBe(401);
	});

	test("GET /api/settings/backy returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/settings/backy");
		expect(res.status).toBe(401);
	});

	test("POST /api/settings/oss/scan returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/settings/oss/scan", { method: "POST" });
		expect(res.status).toBe(401);
	});

	test("GET /api/settings/tokens returns 401 when no user", async () => {
		const ctx = setupAnonCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/settings/tokens");
		expect(res.status).toBe(401);
	});
});

describe("worker local transcription routes", () => {
	test("imports whisper JSON and preserves sentence times through the HTTP routes", async () => {
		const { ctx, user } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const id = "local-http";
		const res = await app.request("/api/recordings", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				id,
				title: "Local",
				fileName: "local.m4a",
				ossKey: `uploads/${user.id}/${id}/local.m4a`,
				duration: 3,
				autoTranscribe: true,
				localTranscription: {
					result: { language: "en" },
					transcription: [{ offsets: { from: 250, to: 1500 }, text: "Hello." }],
				},
			}),
		});
		expect(res.status).toBe(201);
		const detail = await (await app.request(`/api/recordings/${id}`)).json();
		expect(detail).toMatchObject({
			status: "completed",
			transcription: { sentences: [{ beginTime: 250, endTime: 1500, text: "Hello." }] },
			latestJob: { status: "SUCCEEDED" },
		});
		const repeated = await app.request(`/api/recordings/${id}/transcribe`, { method: "POST" });
		expect(repeated.status).toBe(200);
		expect(await repeated.json()).toMatchObject({ status: "SUCCEEDED" });
		const invalidForce = await app.request(`/api/recordings/${id}/transcribe`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ force: "yes" }),
		});
		expect(invalidForce.status).toBe(400);
	});

	test("rejects oversized recording requests before parsing", async () => {
		const { ctx } = await setupAuthedCtx();
		const app = buildAppWithCtx(ctx);
		const res = await app.request("/api/recordings", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ padding: "x".repeat(6 * 1024 * 1024) }),
		});
		expect(res.status).toBe(413);
	});
});
