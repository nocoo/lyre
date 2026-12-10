import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig((ctx) => {
	switch (ctx.mode) {
		case "test": {
			return {
				worker: {
					name: "lyre-test",
					compatibilityDate: "2025-04-01",
					compatibilityFlags: ["nodejs_compat"],
					entrypoint: "src/index.ts",
					workersDev: false,
					previewUrls: false,
					assets: {
						notFoundHandling: "single-page-application",
						runWorkerFirst: ["/api/*"],
					},
					triggers: [
						triggers.scheduled({
							schedule: "* * * * *",
						}),
					],
					env: {
						NODE_ENV: bindings.text("development"),
						OSS_BUCKET: bindings.text("lyre"),
						E2E_SKIP_AUTH: bindings.text("true"),
						DB: bindings.d1({
							name: "lyre-db-test",
							id: "99e130cd-a2ac-4150-a26d-077b6690496f",
						}),
						ASSETS: bindings.assets(),
					},
				},
			};
		}
		default: {
			return {
				worker: {
					name: "lyre",
					compatibilityDate: "2025-04-01",
					compatibilityFlags: ["nodejs_compat"],
					entrypoint: "src/index.ts",
					workersDev: false,
					previewUrls: false,
					assets: {
						notFoundHandling: "single-page-application",
						runWorkerFirst: ["/api/*"],
					},
					domains: ["lyre.hexly.ai"],
					triggers: [
						triggers.scheduled({
							schedule: "* * * * *",
						}),
					],
					env: {
						NODE_ENV: bindings.text("production"),
						OSS_BUCKET: bindings.text("lyre"),
						DB: bindings.d1({
							name: "lyre-db",
							id: "442d7cfb-e68d-4746-a83f-9eba16dd308c",
						}),
						ASSETS: bindings.assets(),
					},
				},
			};
		}
	}
});
