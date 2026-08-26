import { describe, it, expect, vi } from "vitest";
import { createApp, PREFIX } from "./support/harness.js";

describe("view preferences", () => {
	it("reads a quoted custom property without the surrounding quotes", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", preferences: { "view-name": '"Home Page"' } }],
		});

		expect(app.getViewPreferenceValue(views[0], PREFIX + "view-name")).toBe("Home Page");
	});

	it("trims whitespace around a custom property value", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", preferences: { "scale-to-fit-type": "  width  " } }],
		});

		expect(app.getViewPreferenceValue(views[0], PREFIX + "scale-to-fit-type")).toBe("width");
	});

	it("returns an empty string for a property that is not declared", () => {
		const { app, views } = createApp({ views: [{ id: "Home" }] });

		expect(app.getViewPreferenceValue(views[0], PREFIX + "missing", "fallback")).toBe("");
	});

	it("reads booleans from custom properties", () => {
		const { app, views } = createApp({
			views: [
				{
					id: "Home",
					preferences: {
						"scale-to-fit": "true",
						"scale-on-resize": "false",
						"center-horizontally": '"true"',
					},
				},
			],
		});

		expect(app.getViewPreferenceBoolean(views[0], PREFIX + "scale-to-fit")).toBe(true);
		expect(app.getViewPreferenceBoolean(views[0], PREFIX + "center-horizontally")).toBe(true);
		expect(app.getViewPreferenceBoolean(views[0], PREFIX + "scale-on-resize")).toBe(false);
		expect(app.getViewPreferenceBoolean(views[0], PREFIX + "missing")).toBe(false);
	});

	it("reads values off a css rule", () => {
		const { app, styleRules } = createApp({
			views: [{ id: "Home" }],
			extraCss: `#Home { ${PREFIX}view-name: " Home "; }`,
		});

		expect(app.getStyleRuleValue(styleRules[0], PREFIX + "view-name")).toBe("Home");
		expect(app.getStyleRuleValue(styleRules[0], PREFIX + "missing")).toBe("");
		// the null guard only covers an undefined value, not a missing rule
		expect(() => app.getStyleRuleValue(null, PREFIX + "view-name")).toThrow(TypeError);
	});

	it("finds a css property for an element by id or generated class selector", () => {
		const { app } = createApp({
			views: [{ id: "Home" }],
			extraCss: `#Home { width: 320px; }\n.Panel_Class { width: 640px; }`,
		});

		expect(app.getCSSPropertyValueForElement("Home", "width")).toBe("320px");
		expect(app.getCSSPropertyValueForElement("Panel", "width")).toBe("640px");
		expect(app.getCSSPropertyValueForElement("Unknown", "width")).toBeUndefined();
	});

	it("applies the declared preferences to the application when a view is shown", () => {
		const { app, views } = createApp({
			views: [
				{
					id: "Home",
					preferences: {
						"minimum-scale": "0.5",
						"scale-to-fit-type": "width",
						"scale-on-double-click": "true",
						"navigate-on-keypress": "true",
						"show-view-name": "true",
						"enable-deep-linking": "true",
						"refresh-interval": "500",
					},
				},
			],
		});

		app.setViewOptions(views[0]);

		expect(app.minimumScale).toBe("0.5");
		expect(app.scaleToFitType).toBe("width");
		expect(app.scaleToFitOnDoubleClick).toBe(true);
		expect(app.actualSizeOnDoubleClick).toBe(false);
		expect(app.navigationOnKeypress).toBe(true);
		expect(app.showViewName).toBe(true);
		expect(app.enableDeepLinking).toBe(true);
		expect(app.refreshDuration).toBe(500);
	});

	it("leaves the application untouched when there is no view", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });

		app.setViewOptions(null);

		expect(app.scaleToFitType).toBeUndefined();
		expect(app.refreshDuration).toBe(250);
	});
});

describe("helpers", () => {
	it("shortens strings and strips newlines", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });

		expect(app.getShortString("abcdef", 3)).toBe("abc");
		expect(app.getShortString("ab\ncd")).toBe("abcd");
		expect(app.getShortString("a".repeat(40))).toHaveLength(30);
		expect(app.getShortString(null)).toBe("[String is null]");
	});

	it("rounds numbers to a number of places", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });

		expect(app.getShortNumber(0.123456, 2)).toBe(0.12);
		expect(app.getShortNumber(0.123456)).toBe(0.1235);
		expect(app.getShortNumber(0.123456, 0)).toBe(0.1235);
		expect(app.getShortNumber(2)).toBe(2);
	});

	it("appends the reverse keyword to an animation only once", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });

		expect(app.getReverseAnimation("fade 1s")).toBe("fade 1s reverse");
		expect(app.getReverseAnimation("fade 1s reverse")).toBe("fade 1s reverse");
		expect(app.getReverseAnimation(null)).toBeNull();
	});

	it("resolves elements by trimmed id", () => {
		const { app, views } = createApp({ views: [{ id: "Home" }] });

		expect(app.getElement("  Home  ")).toBe(views[0]);
		expect(app.getElement("Missing")).toBeNull();
		expect(app.getElement(null)).toBeNull();
	});

	it("sets a tooltip on an element", () => {
		const { app, views } = createApp({ views: [{ id: "Home" }] });

		app.setTooltip(views[0], "1 of 2");

		expect(views[0].title).toBe("1 of 2");
	});

	it("reads the last modified date from a response or from the headers", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const headerRequest = { getResponseHeader: vi.fn().mockReturnValue("Wed, 21 Oct 2020 07:28:00 GMT") };

		expect(app.getLastModified({ response: { lastModified: "file-date" } })).toBe("file-date");
		expect(app.getLastModified(headerRequest)).toBe("Wed, 21 Oct 2020 07:28:00 GMT");
		expect(headerRequest.getResponseHeader).toHaveBeenCalledWith("Last-Modified");
	});

	it("tracks the current and previous view", () => {
		const { app, views } = createApp({ views: [{ id: "Home" }, { id: "About" }] });

		app.setViewVariables(views[0]);
		app.setViewVariables(views[1]);

		expect(app.lastView).toBe(views[0]);
		expect(app.currentView).toBe(views[1]);
	});

	it("tracks the current and previous overlay", () => {
		const { app, views } = createApp({ views: [{ id: "Home" }, { id: "About" }] });

		app.setViewVariables(null, views[0]);
		app.setViewVariables(null, views[1]);

		expect(app.lastOverlay).toBe(views[0]);
		expect(app.currentOverlay).toBe(views[1]);
	});
});
