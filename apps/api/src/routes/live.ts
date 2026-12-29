import { liveHandler } from "@lyre/api/handlers/live";
import { Hono } from "hono";

import type { Bindings, Variables } from "../bindings";

export const live = new Hono<{ Bindings: Bindings; Variables: Variables }>();

live.get("/", async (c) => {
	const db = c.env?.DB;
	const result = await liveHandler(
		db
			? async () => {
					const row = await db.prepare("SELECT 1 AS ok").first<{ ok: number }>();
					if (row?.ok !== 1) throw new Error("unexpected_result");
				}
			: undefined,
	);
	return new Response(JSON.stringify(result.kind === "json" ? result.body : null), {
		status: result.status,
		headers: result.headers,
	});
});
