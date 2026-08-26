import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..", "..");
const source = path.join(root, "index.html");
const target = path.join(root, "test", "generated", "application.js");

const OPEN_TAG = '<script id="applicationScript">';
const CLOSE_TAG = "</script>";

// The inlined script runs in sloppy mode in the browser and unregisters its
// animation listeners through arguments.callee, which throws inside an ES
// module. Naming those listeners keeps the behaviour and works in strict mode.
const STRICT_MODE_PATCHES = [
	{
		from: 'addEventListener("animationend", function(event) {',
		to: 'addEventListener("animationend", function animationEndHandler(event) {',
	},
	{ from: "arguments.callee", to: "animationEndHandler" },
];

function applyStrictModePatches(script) {
	return STRICT_MODE_PATCHES.reduce((patched, { from, to }) => {
		if (!patched.includes(from)) {
			throw new Error(`Expected to find ${from} in the extracted script`);
		}
		return patched.split(from).join(to);
	}, script);
}

/**
 * The site is a single generated index.html with the whole Application script
 * inlined. Tests cannot import that, so the script is extracted into an ES
 * module and a factory is appended so each test can build a fresh instance.
 */
export function extractApplicationModule() {
	const html = fs.readFileSync(source, "utf8");
	const start = html.indexOf(OPEN_TAG);

	if (start === -1) {
		throw new Error(`Could not find ${OPEN_TAG} in ${source}`);
	}

	const scriptStart = start + OPEN_TAG.length;
	const scriptEnd = html.indexOf(CLOSE_TAG, scriptStart);

	if (scriptEnd === -1) {
		throw new Error(`Unterminated ${OPEN_TAG} in ${source}`);
	}

	const script = applyStrictModePatches(html.slice(scriptStart, scriptEnd));
	const module = [
		"// Generated from index.html by test/setup/extract-application.js - do not edit.",
		script,
		"export function createApplication() { return new Application(); }",
		"",
	].join("\n");

	fs.mkdirSync(path.dirname(target), { recursive: true });
	fs.writeFileSync(target, module, "utf8");

	return target;
}

export default function setup() {
	extractApplicationModule();
}
