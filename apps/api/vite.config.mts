import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
	publicDir: "static",
	server: {
		port: 7017,
	},
	plugins: [
		cloudflare({
			persistState: { path: ".cloudflare/state" },
		}),
	],
});
