// The generated script calls getComputedStyle(view, "style"). jsdom does not
// implement the pseudo element argument and logs an unhandled error for it, so
// the argument is dropped - it has no effect on the values being read.
const getComputedStyle = window.getComputedStyle.bind(window);

window.getComputedStyle = (element) => getComputedStyle(element);
globalThis.getComputedStyle = window.getComputedStyle;
