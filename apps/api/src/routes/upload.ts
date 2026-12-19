import { presignUploadHandler } from "@lyre/api/handlers/upload";
import { Hono } from "hono";

import type { Bindings, Variables } from "../bindings";
import { toResponse } from "../lib/to-response";

export const upload = new Hono<{ Bindings: Bindings; Variables: Variables }>();

upload.post("/presign", async (c) => {
	const body = await c.req.json().catch(() => ({}));
	return toResponse(c, await presignUploadHandler(c.get("runtime"), body));
});
