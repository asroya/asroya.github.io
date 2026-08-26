import { describe, it, expect } from "vitest";
import { createApp, EXCLUSION_QUERY, INCLUSION_QUERY } from "./support/harness.js";

describe("view discovery", () => {
	it("reads the view ids from the body custom property", () => {
		const { app } = createApp({ views: [{ id: "Home" }, { id: "About" }] });

		expect(app.getViewIds()).toEqual(["Home", "About"]);
		expect(app.viewIds).toEqual(["Home", "About"]);
		expect(app.getInitialViewId()).toBe("Home");
	});

	it("falls back to the single view id when no list is declared", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		document.body.style.setProperty("--web-view-ids", "");

		expect(app.getViewIds()).toEqual(["Home"]);
	});

	it("returns an empty list when the document declares no views", () => {
		const { app } = createApp({ views: [] });

		expect(app.getViewIds()).toEqual([]);
		expect(app.getVisibleView()).toBeNull();
	});

	it("collects every declared view element", () => {
		const { app, views } = createApp({ views: [{ id: "Home" }, { id: "About" }] });

		// collectViews() assigns viewIds last, so the element lookups of the first
		// pass resolve to false; a second pass fills in the view dictionary.
		expect(app.views).toEqual({ Home: false, About: false });
		app.collectViews();

		expect(app.views).toEqual({ Home: views[0], About: views[1] });
		expect(app.addedViews).toEqual(["Home", "About"]);
		expect(app.hasView("Home")).toBe(true);
		expect(app.hasView("Missing")).toBe(false);
	});

	it("looks up views by id and ignores a leading fragment marker", () => {
		const { app, views } = createApp({ views: [{ id: "Home" }, { id: "About" }] });

		expect(app.getViewById("About")).toBe(views[1]);
		expect(app.getViewById("#About")).toBe(views[1]);
		expect(app.getViewById("Unknown")).toBe(false);
		expect(app.getViewById(null)).toBe(false);
	});

	it("indexes views by their position in the declared list", () => {
		const { app, views } = createApp({ views: [{ id: "Home" }, { id: "About" }] });

		expect(app.getViewIndex(views[0])).toBe(0);
		expect(app.getViewIndex(views[1])).toBe(1);
		expect(app.getViewIndex(null)).toBe(-1);
	});

	it("returns the first view whose computed display is block", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", visible: false }, { id: "About" }],
		});

		expect(app.getVisibleView()).toBe(views[1]);
	});

	it("resolves the initial view element from the initial view id", () => {
		const { app, views } = createApp({ views: [{ id: "Home" }, { id: "About" }] });

		expect(app.getInitialView()).toBe(views[0]);
	});

	it("exposes the application stylesheet", () => {
		const { app, sheet } = createApp({ views: [{ id: "Home" }] });

		expect(app.getApplicationStylesheet()).toBe(sheet);
		expect(app.getStylesheetRules(sheet)).toBe(sheet.cssRules);
		expect(app.getStylesheetRules().length).toBe(sheet.cssRules.length);
	});

	it("counts the media rules that wrap the views", () => {
		const { app } = createApp({ views: [{ id: "Home" }, { id: "About" }, { id: "Contact" }] });

		expect(app.getNumberOfMediaRules()).toBe(3);
	});

	it("registers one media query per view", () => {
		const { app, mediaRules } = createApp({ views: [{ id: "Home" }, { id: "About" }] });

		expect(app.mediaQueryDictionary.Home).toBe(mediaRules[0]);
		expect(app.mediaQueryDictionary.About).toBe(mediaRules[1]);
		expect(app.viewsDictionary.About).toMatchObject({ id: "About", name: "About" });
	});
});

describe("media query toggling", () => {
	it("enables a view with the inclusion query", () => {
		const { app, mediaRules } = createApp({ views: [{ id: "Home", visible: false }] });

		app.enableMediaQuery(mediaRules[0]);

		expect(mediaRules[0].media.mediaText).toBe(INCLUSION_QUERY);
	});

	it("disables a view with the exclusion query", () => {
		const { app, mediaRules } = createApp({ views: [{ id: "Home" }] });

		app.disableMediaQuery(mediaRules[0]);

		expect(mediaRules[0].media.mediaText).toBe(EXCLUSION_QUERY);
	});

	it("hides a view through its registered media query", () => {
		const { app, views, mediaRules } = createApp({ views: [{ id: "Home" }] });

		app.hideView(views[0]);

		expect(mediaRules[0].media.mediaText).toBe(EXCLUSION_QUERY);
	});

	it("ignores hiding an unknown view", () => {
		const { app, mediaRules } = createApp({ views: [{ id: "Home" }] });

		app.hideView(null);
		app.hideView(document.createElement("div"));

		expect(mediaRules[0].media.mediaText).toBe(INCLUSION_QUERY);
	});
});
