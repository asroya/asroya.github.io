import { describe, it, expect, vi, beforeEach } from "vitest";
import { addNavigationControls, createApp, EXCLUSION_QUERY, INCLUSION_QUERY } from "./support/harness.js";

function mediaTexts(mediaRules) {
	return mediaRules.map((rule) => rule.media.mediaText);
}

beforeEach(() => {
	window.location.hash = "";
});

describe("single page navigation", () => {
	it("shows only the selected view", () => {
		const { app, mediaRules } = createApp({
			views: [{ id: "Home" }, { id: "About" }, { id: "Contact" }],
		});

		app.hideViews(1);

		expect(mediaTexts(mediaRules)).toEqual([EXCLUSION_QUERY, INCLUSION_QUERY, EXCLUSION_QUERY]);
		expect(app.numberOfViews).toBe(3);
		expect(app.currentQuery.index).toBe(1);
		expect(app.currentQuery.rule).toBe(mediaRules[1]);
	});

	it("hides every view when no index is selected", () => {
		const { app, mediaRules } = createApp({ views: [{ id: "Home" }, { id: "About" }] });

		app.hideViews();

		expect(mediaTexts(mediaRules)).toEqual([EXCLUSION_QUERY, EXCLUSION_QUERY]);
	});

	it("dispatches a view change event when views are hidden", () => {
		const { app } = createApp({ views: [{ id: "Home" }, { id: "About" }] });
		const listener = vi.fn();
		window.addEventListener(app.NAVIGATION_CHANGE, listener);

		app.hideViews(0);
		window.removeEventListener(app.NAVIGATION_CHANGE, listener);

		expect(listener).toHaveBeenCalledTimes(1);
	});

	it("advances to the next view and stops at the last one", () => {
		const { app, mediaRules } = createApp({
			views: [{ id: "Home" }, { id: "About", visible: false }],
		});

		app.nextView();

		expect(mediaTexts(mediaRules)).toEqual([EXCLUSION_QUERY, INCLUSION_QUERY]);
		expect(app.currentQuery.index).toBe(1);

		app.nextView();

		expect(app.currentQuery.index).toBe(1);
	});

	it("goes back to the previous view and stops at the first one", () => {
		const { app, mediaRules } = createApp({
			views: [{ id: "Home", visible: false }, { id: "About" }],
		});

		app.previousView();

		expect(mediaTexts(mediaRules)).toEqual([INCLUSION_QUERY, EXCLUSION_QUERY]);
		expect(app.currentQuery.index).toBe(0);

		app.previousView();

		expect(app.currentQuery.index).toBe(0);
	});

	it("stops the event from reaching other handlers while navigating", () => {
		const { app } = createApp({ views: [{ id: "Home" }, { id: "About" }] });
		const event = { stopImmediatePropagation: vi.fn() };

		app.nextView(event);
		app.previousView(event);

		expect(event.stopImmediatePropagation).toHaveBeenCalledTimes(2);
	});

	it("goes to a view by name through its media query", () => {
		const { app, mediaRules } = createApp({
			views: [{ id: "Home" }, { id: "About", visible: false }],
		});

		app.goToView("About");

		expect(mediaTexts(mediaRules)).toEqual([EXCLUSION_QUERY, INCLUSION_QUERY]);
	});

	it("reports an unknown view name", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const listener = vi.fn();
		window.addEventListener(app.STATE_NOT_FOUND, listener);

		app.goToView("Missing");
		window.removeEventListener(app.STATE_NOT_FOUND, listener);

		expect(listener).toHaveBeenCalledTimes(1);
		expect(app.stateName).toBe("Missing");
	});

	it("shows a view by id and remembers the previous one", () => {
		const { app, views, mediaRules } = createApp({
			views: [{ id: "Home" }, { id: "About", visible: false }],
		});

		app.showViewById("Home");
		app.showViewById("About");

		expect(mediaTexts(mediaRules)).toEqual([INCLUSION_QUERY, INCLUSION_QUERY]);
		expect(app.lastView).toBe(views[0]);
		expect(app.currentView).toBe(views[1]);
	});

	it("logs when showing an unknown view id", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const log = vi.spyOn(console, "log").mockImplementation(() => {});

		app.showViewById("Missing");

		expect(log).toHaveBeenCalledWith("View not found 'Missing'");
		log.mockRestore();
	});

	it("applies the view options when showing a view by media query", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", preferences: { "show-view-name": "true" } }],
		});

		app.showViewByMediaQuery(views[0]);

		expect(app.showViewName).toBe(true);
	});

	it("skips the view options when asked to", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", preferences: { "show-view-name": "true" } }],
		});

		app.showViewByMediaQuery(views[0], false);

		expect(app.showViewName).toBe(false);
	});
});

describe("deep linking", () => {
	it("writes the visible view id into the location fragment", () => {
		const { app } = createApp({ views: [{ id: "Home" }, { id: "About", visible: false }] });

		app.updateURL();

		expect(window.location.hash).toBe("#Home");
	});

	it("does not touch the fragment when deep linking is disabled", () => {
		const { app } = createApp({ views: [{ id: "Home" }, { id: "About", visible: false }] });
		app.enableDeepLinking = false;

		app.updateURL();

		expect(window.location.hash).toBe("");
	});

	it("does not touch the fragment for a single view document", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });

		app.updateURL();

		expect(window.location.hash).toBe("");
	});

	it("sets the fragment for an explicit view", () => {
		const { app, views } = createApp({ views: [{ id: "Home" }, { id: "About" }] });

		app.updateURL(views[1]);

		expect(window.location.hash).toBe("#About");
	});

	it("shows the view referenced by the fragment on synchronize", () => {
		const { app, views, mediaRules } = createApp({
			views: [{ id: "Home" }, { id: "About", visible: false }],
		});
		window.location.hash = "#About";

		const view = app.syncronizeViewToURL();

		expect(view).toBe(views[1]);
		expect(mediaTexts(mediaRules)).toEqual([EXCLUSION_QUERY, INCLUSION_QUERY]);
		expect(app.currentView).toBe(views[1]);
	});

	it("falls back to the first view when the fragment is unknown", () => {
		const { app, mediaRules } = createApp({
			views: [{ id: "Home", visible: false }, { id: "About" }],
		});
		window.location.hash = "#Missing";

		app.syncronizeViewToURL();

		expect(mediaTexts(mediaRules)).toEqual([INCLUSION_QUERY, EXCLUSION_QUERY]);
	});

	it("shows the view for the new fragment on hash change", () => {
		const { app, views, mediaRules } = createApp({
			views: [{ id: "Home" }, { id: "About", visible: false }],
		});
		window.location.hash = "#About";

		app.hashChangeHandler(new window.Event("hashchange"));

		expect(mediaTexts(mediaRules)).toEqual([EXCLUSION_QUERY, INCLUSION_QUERY]);
		expect(app.currentView).toBe(views[1]);
	});

	it("reports an unknown fragment on hash change", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const listener = vi.fn();
		window.addEventListener(app.VIEW_NOT_FOUND, listener);
		window.location.hash = "#Missing";

		app.hashChangeHandler(new window.Event("hashchange"));
		window.removeEventListener(app.VIEW_NOT_FOUND, listener);

		expect(listener).toHaveBeenCalledTimes(1);
	});

	it("shows the view named in the popped history state", () => {
		const { app, views } = createApp({ views: [{ id: "Home" }, { id: "About", visible: false }] });

		app.popStateHandler({ state: { name: "About" } });

		expect(app.currentView).toBe(views[1]);
	});
});

describe("keyboard navigation", () => {
	const RIGHT = 39;
	const LEFT = 37;

	it("moves between views with the arrow keys", () => {
		const { app, views, mediaRules } = createApp({
			views: [{ id: "Home" }, { id: "About", visible: false }],
		});
		app.navigationOnKeypress = true;

		app.keypressHandler({ type: "keyup", keyCode: RIGHT });

		expect(mediaTexts(mediaRules)).toEqual([EXCLUSION_QUERY, INCLUSION_QUERY]);

		// jsdom does not evaluate media queries, so mirror what the enabled query
		// would do to the rendered views before navigating back
		views[0].style.display = "none";
		views[1].style.display = "block";

		app.keypressHandler({ type: "keyup", keyCode: LEFT });

		expect(mediaTexts(mediaRules)).toEqual([INCLUSION_QUERY, EXCLUSION_QUERY]);
		expect(app.currentQuery.index).toBe(0);
	});

	it("ignores the arrow keys when keypress navigation is off", () => {
		const { app, mediaRules } = createApp({
			views: [{ id: "Home" }, { id: "About", visible: false }],
		});

		app.keypressHandler({ type: "keypress", keyCode: RIGHT });

		expect(mediaTexts(mediaRules)).toEqual([INCLUSION_QUERY, EXCLUSION_QUERY]);
	});
});

describe("navigation label", () => {
	it("shows the position of the visible view", () => {
		const { app } = createApp({ views: [{ id: "Home" }, { id: "About", visible: false }] });
		const { label } = addNavigationControls();

		app.hideViews(0);

		expect(label.textContent).toBe("1 of 2");
	});

	it("shows the view name when the preference is set", () => {
		const { app } = createApp({
			views: [
				{ id: "Home", preferences: { "view-name": "Home Page" } },
				{ id: "About", visible: false },
			],
		});
		const { label } = addNavigationControls();
		app.showViewName = true;

		app.updateViewLabel();

		expect(label.textContent).toBe("Home Page");
		expect(label.title).toBe("1 of 0");
	});
});

describe("overlays", () => {
	it("positions an overlay at the requested coordinates", () => {
		const { app, views } = createApp({ views: [{ id: "Home" }, { id: "Dialog" }] });

		app.showOverlay("Dialog", 40, 80);

		expect(views[1].style.left).toBe("40px");
		expect(views[1].style.top).toBe("80px");
		expect(app.currentOverlay).toBe(views[1]);
	});

	it("centers an overlay instead of positioning it", () => {
		const { app, views } = createApp({
			views: [
				{ id: "Home" },
				{
					id: "Dialog",
					top: 10,
					preferences: { "center-horizontally": "true", "center-vertically": "true" },
				},
			],
		});

		app.showOverlay("Dialog", 40, 80);

		expect(views[1].style.left).toBe("");
		expect(views[1].style.top).toBe("10px");
	});

	it("hides the overlay again when going back", () => {
		const { app, views, mediaRules } = createApp({ views: [{ id: "Home" }, { id: "Dialog" }] });

		app.showOverlay("Dialog", 0, 0);
		app.goBack();

		expect(mediaTexts(mediaRules)).toEqual([INCLUSION_QUERY, EXCLUSION_QUERY]);
		expect(app.lastOverlay).toBe(views[1]);
	});

	it("returns to the last view when there is no overlay", () => {
		const { app, views, mediaRules } = createApp({
			views: [{ id: "Home" }, { id: "About", visible: false }],
		});

		app.lastView = views[0];
		app.goBack();

		expect(mediaTexts(mediaRules)).toEqual([INCLUSION_QUERY, EXCLUSION_QUERY]);
	});
});
