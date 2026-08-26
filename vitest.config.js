import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		environment: "jsdom",
		include: ["test/**/*.test.js"],
		globalSetup: ["test/setup/extract-application.js"],
		setupFiles: ["test/setup/jsdom-shims.js"],
		coverage: {
			provider: "v8",
			include: ["test/generated/application.js"],
			// the default excludes drop everything under test/, where the script
			// extracted from index.html lands
			exclude: [],
			reporter: ["text", "html"],
		},
	},
});
