import { describe, it, expect } from "vitest";
import { addNavigationControls, createApp } from "./support/harness.js";

// jsdom reports a 1024x768 viewport
const VIEWPORT_WIDTH = 1024;
const VIEWPORT_HEIGHT = 768;

describe("reading the current view transform", () => {
	it("takes the smaller of the two matrix scale values", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", transform: "matrix(0.5, 0, 0, 0.25, 0, 0)" }],
		});

		expect(app.getViewScaleValue(views[0])).toBe(0.25);
	});

	it("reads the vertical translation from the matrix", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", transform: "matrix(1, 0, 0, 1, 10, -40)" }],
		});

		expect(app.getViewTranslateYValue(views[0])).toBe(-40);
	});

	it("reads the top position of a view", () => {
		const { app, views } = createApp({ views: [{ id: "Home", top: 120 }] });

		expect(app.getViewTop(views[0])).toBe("120px");
	});
});

describe("fit to viewport scales", () => {
	it("shrinks a view that is larger than the viewport", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH * 2, height: VIEWPORT_HEIGHT * 4 }],
		});

		expect(app.getViewFitToViewportScale(views[0])).toBe(0.25);
		expect(app.getViewFitToViewportWidthScale(views[0])).toBe(0.5);
		expect(app.getViewFitToViewportHeightScale(views[0])).toBe(0.25);
	});

	it("leaves a view that fits at scale 1 unless scaling up is enabled", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH / 2, height: VIEWPORT_HEIGHT / 2 }],
		});

		expect(app.getViewFitToViewportScale(views[0])).toBe(1);
		expect(app.getViewFitToViewportWidthScale(views[0])).toBe(1);
		expect(app.getViewFitToViewportHeightScale(views[0])).toBe(1);

		expect(app.getViewFitToViewportScale(views[0], true)).toBe(2);
		expect(app.getViewFitToViewportWidthScale(views[0], true)).toBe(2);
		expect(app.getViewFitToViewportHeightScale(views[0], true)).toBe(2);
	});

	it("subtracts the configured padding from the available space", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH, height: VIEWPORT_HEIGHT }],
		});

		app.horizontalPadding = VIEWPORT_WIDTH / 2;
		app.verticalPadding = VIEWPORT_HEIGHT / 2;

		expect(app.getViewFitToViewportWidthScale(views[0])).toBe(0.5);
		expect(app.getViewFitToViewportHeightScale(views[0])).toBe(0.5);
	});
});

describe("applying a scale to a view", () => {
	it("scales a wide view to the viewport width and centers it horizontally", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH * 2, height: VIEWPORT_HEIGHT }],
		});

		app.scaleToFitType = "width";
		app.centerHorizontally = true;

		const scale = app.scaleViewToFit(views[0]);

		expect(scale).toBe(0.5);
		expect(views[0].style.transform).toBe("scale(0.5)");
		expect(views[0].style.transformOrigin).toBe("0 0");
		expect(views[0].style.left).toBe("0px");
		expect(app.viewScale).toBe(0.5);
	});

	it("keeps a narrow view at actual size and centers it", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH / 2, height: VIEWPORT_HEIGHT / 2 }],
		});

		app.scaleToFitType = "width";
		app.centerHorizontally = true;
		app.enableScaleUp = false;

		const scale = app.scaleViewToFit(views[0]);

		expect(scale).toBe(1);
		expect(views[0].style.transform).toBe("scale(1) translateX(-50%)");
		expect(views[0].style.left).toBe("50%");
	});

	it("honours the minimum scale preference", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH * 4, height: VIEWPORT_HEIGHT }],
		});

		app.scaleToFitType = "width";
		app.minimumScale = "0.5";

		expect(app.scaleViewToFit(views[0])).toBe(0.5);
		expect(views[0].style.transform).toBe("scale(0.5)");
	});

	it("scales a tall view to the viewport height and centers it vertically", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH, height: VIEWPORT_HEIGHT * 2 }],
		});

		app.scaleToFitType = "height";
		app.centerVertically = true;

		expect(app.scaleViewToFit(views[0])).toBe(0.5);
		expect(views[0].style.transform).toBe("scale(0.5)");
		expect(views[0].style.top).toBe("0px");
	});

	it("fits both dimensions when the scale to fit type is fit", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH * 2, height: VIEWPORT_HEIGHT * 4 }],
		});

		app.scaleToFitType = "fit";

		expect(app.scaleViewToFit(views[0])).toBe(0.25);
		expect(views[0].style.transform).toBe("scale(0.25)");
	});

	it("restores the actual size of a view", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH * 2, height: VIEWPORT_HEIGHT }],
		});

		app.scaleToFitType = "fit";
		app.scaleViewToActualSize(views[0]);

		expect(views[0].style.transform).toBe("scale(1)");
		expect(app.viewScale).toBe(1);
	});
});

describe("scale slider", () => {
	it("mirrors the view scale as a percentage on the slider", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const { slider } = addNavigationControls();

		app.updateSliderValue(0.42);

		expect(slider.value).toBe("42");
		expect(slider.title).toBe("42%");
	});

	it("hides the slider when the browser has no range input", () => {
		const { app } = createApp({ views: [{ id: "Home" }] });
		const { slider } = addNavigationControls();
		slider.setAttribute("type", "text");

		app.updateSliderValue(1);

		expect(slider.style.display).toBe("none");
	});

	it("applies a slider change to the visible view", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH, height: VIEWPORT_HEIGHT }],
		});
		const { slider } = addNavigationControls();
		slider.value = "75";
		app.scaleToFitType = "fit";

		app.sliderChangeHandler({ currentTarget: slider });

		expect(views[0].style.transform).toBe("scale(0.75)");
		expect(app.viewScale).toBe(0.75);
	});
});

describe("double click handling", () => {
	it("scales to fit on double click", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH * 2, height: VIEWPORT_HEIGHT }],
		});

		app.scaleToFitType = "fit";
		app.scaleToFitOnDoubleClick = true;
		app.doubleClickHandler(new window.Event("dblclick"));

		expect(views[0].style.transform).toBe("scale(0.5)");
	});

	it("switches between fit and actual size when both options are enabled", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH * 2, height: VIEWPORT_HEIGHT }],
		});

		app.scaleToFitType = "fit";
		app.scaleToFitOnDoubleClick = true;
		app.actualSizeOnDoubleClick = true;

		app.doubleClickHandler(new window.Event("dblclick"));

		expect(views[0].getAttribute("data-is-view-scaled")).toBe("true");
		expect(views[0].style.transform).toBe("scale(0.5)");

		app.doubleClickHandler(new window.Event("dblclick"));

		expect(views[0].getAttribute("data-is-view-scaled")).toBe("false");
		expect(views[0].style.transform).toBe("scale(1)");
	});

	it("does nothing when neither double click option is enabled", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH * 2, height: VIEWPORT_HEIGHT }],
		});

		app.doubleClickHandler(new window.Event("dblclick"));

		expect(views[0].style.transform).toBe("matrix(1, 0, 0, 1, 0, 0)");
	});
});

describe("resizing", () => {
	it("rescales the visible view on resize when enabled", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH * 2, height: VIEWPORT_HEIGHT }],
		});

		app.scaleToFitType = "fit";
		app.scaleViewsOnResize = true;
		app.resizeHandler(new window.Event("resize"));

		expect(views[0].style.transform).toBe("scale(0.5)");
	});

	it("leaves the view alone on resize when disabled", () => {
		const { app, views } = createApp({
			views: [{ id: "Home", width: VIEWPORT_WIDTH * 2, height: VIEWPORT_HEIGHT }],
		});

		app.scaleViewsOnResize = false;
		app.resizeHandler(new window.Event("resize"));

		expect(views[0].style.transform).toBe("matrix(1, 0, 0, 1, 0, 0)");
	});
});
