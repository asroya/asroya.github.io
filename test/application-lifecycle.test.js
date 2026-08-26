import { describe, it, expect, vi, afterEach } from "vitest";
import { createApp, EXCLUSION_QUERY, INCLUSION_QUERY } from "./support/harness.js";

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	document.cookie = "showPageRefreshedNotification=; max-age=0; path=/";
});

describe("initialization", () => {
	it("collects the views, applies the preferences and marks itself initialized", () => {
		const { app } = createApp({
			views: [{ id: "Home", preferences: { "navigate-on-keypress": "true" } }],
			collect: false,
		});

		app.initialize();

		expect(app.viewIds).toEqual(["Home"]);
		expect(app.navigationOnKeypress).toBe(true);
		expect(app.initialized).toBe(true);
	});

	it("announces itself once the listeners are attached on the second pass", () => {
		const { app } = createApp({ views: [{ id: "Home" }], collect: false });
		const listener = vi.fn();
		window.addEventListener(app.APPLICATION_COMPLETE, listener);

		app.initialize();
		expect(listener).not.toHaveBeenCalled();

		app.initialize();
		window.removeEventListener(app.APPLICATION_COMPLETE, listener);

		expect(listener).toHaveBeenCalledTimes(1);
	});

	it("initializes when the page finishes loading", () => {
		const { app } = createApp({ views: [{ id: "Home" }], collect: false });

		app.onloadHandler(new window.Event("load"));

		expect(app.initialized).toBe(true);
	});

	it("scales the view to fit while initializing when the preference is set", () => {
		const { app, views } = createApp({
			views: [
				{
					id: "Home",
					width: 2048,
					height: 768,
					preferences: { "scale-to-fit": "true", "scale-to-fit-type": "width" },
				},
			],
			collect: false,
		});

		app.initialize();

		expect(views[0].style.transform).toBe("scale(0.5)");
	});

	it("rescales the visible view when the view change event is handled", () => {
		const { app, views } = createApp({ views: [{ id: "Home", width: 2048, height: 768 }] });
		app.scaleViewsToFit = true;
		app.scaleToFitType = "width";

		app.viewChangeHandler(new window.Event(app.NAVIGATION_CHANGE));

		expect(views[0].style.transform).toBe("scale(0.5)");
	});
});

describe("refresh for changes", () => {
	function stubRequest(app) {
		const request = {
			open: vi.fn(),
			send: vi.fn(),
			getResponseHeader: vi.fn().mockReturnValue("Wed, 21 Oct 2020 07:28:00 GMT"),
			getAllResponseHeaders: vi.fn().mockReturnValue(""),
			readyState: 4,
			status: 200,
			response: {},
		};
		app.refreshRequest = request;
		return request;
	}

	it("requests the last modified date when the refresh check starts", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const request = stubRequest(app);
		app.setupRefreshForChanges = null; // keep the stubbed request

		app.requestRefreshUpdate();

		expect(request.open).toHaveBeenCalledWith("HEAD", document.location.href, true);
		expect(request.send).toHaveBeenCalledWith(null);
		expect(request.onload).toBe(app.refreshOnLoadOnceHandler);
	});

	it("polls for changes once the first last modified date is known", () => {
		vi.useFakeTimers();
		const { app } = createApp({ views: [{ id: "Home" }] });
		stubRequest(app);
		const request = vi.spyOn(app, "requestRefreshUpdate");

		app.refreshOnLoadOnceHandler();

		expect(app.lastModifiedDate).toBe("Wed, 21 Oct 2020 07:28:00 GMT");
		expect(app.refreshInterval).not.toBeNull();

		vi.advanceTimersByTime(app.refreshDuration * 2);

		expect(request).toHaveBeenCalled();
		clearInterval(app.refreshInterval);
	});

	it("reports when the server does not return a last modified date", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const request = stubRequest(app);
		request.getResponseHeader.mockReturnValue(null);
		const log = vi.spyOn(console, "log").mockImplementation(() => {});

		app.refreshOnLoadOnceHandler();

		expect(app.refreshInterval).toBeNull();
		expect(log).toHaveBeenCalledWith("Could not get last modified date from the server");
	});

	it("reloads the page when the last modified date changed", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		stubRequest(app);
		app.lastModifiedDate = "Tue, 20 Oct 2020 07:28:00 GMT";
		const reload = vi.spyOn(app, "refreshUpdatedPage").mockImplementation(() => {});
		vi.spyOn(console, "log").mockImplementation(() => {});

		app.refreshHandler();

		expect(reload).toHaveBeenCalledTimes(1);
	});

	it("keeps the page when the last modified date is unchanged", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		stubRequest(app);
		app.lastModifiedDate = "Wed, 21 Oct 2020 07:28:00 GMT";
		const reload = vi.spyOn(app, "refreshUpdatedPage").mockImplementation(() => {});

		app.refreshHandler();

		expect(reload).not.toHaveBeenCalled();
	});

	it("stores the content length on the first size check and reloads when it changes", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const request = stubRequest(app);
		request.getAllResponseHeaders.mockReturnValue("Content-Length: 100\r\n");
		request.getResponseHeader.mockReturnValue("100");
		app.refreshCheckContentSize = true;
		const reload = vi.spyOn(app, "refreshUpdatedPage").mockImplementation(() => {});

		app.refreshHandler();

		expect(app.refreshContentSize).toBe("100");
		expect(reload).not.toHaveBeenCalled();

		request.getResponseHeader.mockReturnValue("120");
		app.refreshHandler();

		expect(reload).toHaveBeenCalledTimes(1);
	});

	it("reloads when the page content changed", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const request = stubRequest(app);
		request.responseText = "<html>new</html>";
		app.refreshCheckContent = true;
		app.refreshContent = "<html>old</html>";
		const reload = vi.spyOn(app, "refreshUpdatedPage").mockImplementation(() => {});

		app.refreshHandler();

		expect(reload).toHaveBeenCalledTimes(1);
	});

	it("reports a failed request", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const request = stubRequest(app);
		request.status = 500;
		const log = vi.spyOn(console, "log").mockImplementation(() => {});

		app.refreshHandler();

		expect(log).toHaveBeenCalledWith("There was a problem with the request.");
	});

	it("reports a request that could not be opened", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const log = vi.spyOn(console, "log").mockImplementation(() => {});
		app.refreshRequest = {
			open: () => {
				throw new Error("blocked");
			},
		};

		app.requestRefreshUpdate();

		expect(log).toHaveBeenCalledWith("Refresh failed for the following reason:");
	});
});

describe("update notification", () => {
	it("adds a notification and removes it after the duration", () => {
		vi.useFakeTimers();
		const { app } = createApp({ views: [{ id: "Home" }] });

		app.showNotification(1000);
		const notification = document.getElementById("showPageRefreshedNotificationID");

		expect(notification).not.toBeNull();
		expect(notification.textContent).toBe("PAGE UPDATED");

		vi.advanceTimersByTime(1000);
		expect(notification.style.opacity).toBe("0");

		vi.advanceTimersByTime(1000);
		expect(document.getElementById("showPageRefreshedNotificationID")).toBeNull();
	});

	it("does not add a second notification", () => {
		vi.useFakeTimers();
		const { app } = createApp({ views: [{ id: "Home" }] });

		app.showNotification();
		app.showNotification();

		expect(document.querySelectorAll(".PageRefreshedClass")).toHaveLength(1);
		vi.runOnlyPendingTimers();
	});

	it("labels how long ago the page was updated", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const label = document.createElement("div");
		label.id = "LastModifiedLabel";
		document.body.appendChild(label);

		app.updateLastModifiedLabel();

		expect(label.textContent).toMatch(/^Updated/);
	});
});

describe("animated transitions", () => {
	it("fades a view in and updates the location on animation end", () => {
		const { app, views, mediaRules } = createApp({
			views: [
				{ id: "Home" },
				{ id: "About", visible: false, preferences: { "enable-deep-linking": "true" } },
			],
		});

		app.fadeIn(views[1], true, "fade 1s");

		expect(mediaRules[1].media.mediaText).toBe(INCLUSION_QUERY);
		expect(views[1].style.animation).toBe("fade 1s");
		expect(window.location.hash).toBe("#About");

		views[1].dispatchEvent(new window.Event("animationend"));

		expect(app.currentView).toBe(views[1]);
	});

	it("hides a view once the fade out animation ends", () => {
		const { app, views, mediaRules } = createApp({ views: [{ id: "Home" }] });

		app.fadeOut(views[0], true, "fade 1s");

		expect(views[0].style.animationPlayState).toBe("running");

		views[0].dispatchEvent(new window.Event("animationend"));

		expect(mediaRules[0].media.mediaText).toBe(EXCLUSION_QUERY);
	});

	it("cross fades from the current view to the next one", () => {
		const { app, views, mediaRules } = createApp({
			views: [{ id: "Home" }, { id: "About", visible: false }],
		});
		app.currentView = views[0];

		app.crossFade(views[0], views[1], false, "fade 1s");

		expect(views[0].style.animation).toBe("fade 1s reverse");
		expect(mediaRules[1].media.mediaText).toBe(INCLUSION_QUERY);
	});

	it("fades out the current overlay as well", () => {
		const { app, views } = createApp({ views: [{ id: "Home" }, { id: "Dialog" }] });
		app.currentView = views[0];
		app.currentOverlay = views[1];

		app.fadeOutCurrentView("fade 1s reverse", false);

		expect(views[0].style.animation).toBe("fade 1s reverse");
		expect(views[1].style.animation).toBe("fade 1s reverse");
	});

	it("replays an animation in reverse and hides the target", () => {
		vi.useFakeTimers();
		const { app, views, mediaRules } = createApp({ views: [{ id: "Home" }] });
		views[0].style.animation = "fade 1s";

		app.reverseAnimation(views[0], true);
		vi.advanceTimersByTime(30);

		expect(views[0].style.animationDirection).toBe("reverse");
		expect(views[0].style.animationPlayState).toBe("running");

		views[0].dispatchEvent(new window.Event("animationend"));

		expect(mediaRules[0].media.mediaText).toBe(EXCLUSION_QUERY);
	});

	it("removes an animated overlay through its reversed animation", () => {
		vi.useFakeTimers();
		const { app, views } = createApp({ views: [{ id: "Home" }, { id: "Dialog" }] });
		views[1].style.animation = "fade 1s";
		app.currentOverlay = views[1];

		app.removeOverlay();
		vi.advanceTimersByTime(30);

		expect(views[1].style.animationDirection).toBe("reverse");
	});
});

describe("action targets", () => {
	it("shows only the view declared on the event target", () => {
		const { app, mediaRules } = createApp({
			views: [{ id: "Home" }, { id: "About", visible: false }],
		});
		const button = document.createElement("div");
		button.style.setProperty("--web-action-target", "About");
		document.body.appendChild(button);

		app.goToTargetView({ currentTarget: button });

		expect(mediaRules.map((rule) => rule.media.mediaText)).toEqual([
			EXCLUSION_QUERY,
			INCLUSION_QUERY,
		]);
	});

	it("reports a target that is not a known view", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const button = document.createElement("div");
		button.style.setProperty("--web-action-target", "Missing");
		document.body.appendChild(button);
		const listener = vi.fn();
		window.addEventListener(app.STATE_NOT_FOUND, listener);

		app.goToTargetView({ currentTarget: button });
		window.removeEventListener(app.STATE_NOT_FOUND, listener);

		expect(listener).toHaveBeenCalledTimes(1);
	});
});

describe("diagnostics", () => {
	it("returns the call stack as an array of frames", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });

		const stack = app.getStackArray();

		expect(Array.isArray(stack)).toBe(true);
		expect(stack[0]).not.toContain("getStackArray");
	});

	it("returns null for an error without a stack", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });

		expect(app.getStackArray({})).toBeNull();
	});

	it("logs through the console", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const log = vi.spyOn(console, "log").mockImplementation(() => {});

		app.log("hello");

		expect(log).toHaveBeenCalledWith("hello");
	});

	it("stops double clicks from propagating", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const event = { stopImmediatePropagation: vi.fn() };

		app.preventDoubleClick(event);

		expect(event.stopImmediatePropagation).toHaveBeenCalledTimes(1);
	});
});
