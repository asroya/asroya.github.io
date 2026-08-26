# Keeping It Moving

Design case study for **Keeping It Moving**, a virtual reality experience exploring the emotions
that connect us when we move — and how we keep moving even when the world stands still. The project
identifies common pain-points that commuters face on public transit (over-crowding, delays,
sanitation) and proposes a VR installation, housed in a fabricated mock bus shelter, that puts
visitors inside those situations.

Live site: <https://asroya.github.io/>

## Contents

| Path | Purpose |
| --- | --- |
| `index.html` | The whole single-page site: markup plus the exporter's runtime script |
| `styles.css` | All styling, keyed to the `.mediaViewInfo` / `#index` view preferences at the top |
| `*.png` | Image assets, referenced from SVG `<pattern>` fills in `index.html` |

## Local development

The site is fully static — no build step and no dependencies. Serve the directory over HTTP so the
runtime script's same-origin requests behave the same way they do on GitHub Pages:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` directly via `file://` mostly works but exercises different code paths in the
exporter's script.

## Deployment

GitHub Pages serves the `master` branch from the repository root, so merging to `master` publishes.

## Re-exporting from the design tool

`index.html` and `styles.css` are generated output. When replacing them with a fresh export, redo
these hand-edits, which the exporter does not produce:

1. **Font fallbacks.** The export emits bare `font-family: Neue Montreal` / `Monument Extended` with
   no `@font-face` and no fallback, so visitors without those commercial fonts installed get the
   browser default in an absolutely-positioned layout. Keep the fallback stacks in `styles.css`.
2. **Scale controls off.** Set `--web-show-scale-controls: false` and drop the `#ViewScaleSliderInput`
   range element — otherwise a zoom slider is pinned to the top-right corner of the live site.
3. **Head metadata.** Re-add `lang`, `<meta name="description">` and the Open Graph / Twitter tags.
4. **Delete superseded assets.** Each export renames every asset (`…_Group_15322_…` →
   `…_Group_20700_…`), so the previous PNGs linger as orphans. Cross-check the files on disk against
   the references in `index.html` and `styles.css` and remove whatever is unreferenced.
