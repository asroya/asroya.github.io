#!/usr/bin/env python3
"""Drop byte-identical top-level blocks from the exported page.

The design-tool export repeats whole artboard groups verbatim, duplicate ids
included. Repeated copies use the same classes and ids as the first copy, so
they are absolutely positioned on top of it and contribute nothing but bytes
(and invalid duplicate ids). Only exact byte-for-byte duplicates are removed,
so no styling or ordering can change.

Usage: python3 tools/dedupe_html.py [index.html]
"""

import re
import sys

ROOT = "<div id=\"index\">"
OPEN_TAG = re.compile(r"\t<(\w+)")


def top_level_blocks(lines):
    """Yield (start, end) line ranges of the direct children of #index."""
    start = lines.index(ROOT) + 1
    i = start
    while lines[i] != "</div>":
        match = OPEN_TAG.match(lines[i])
        if match is None:
            raise SystemExit("unexpected line %d: %r" % (i + 1, lines[i]))
        tag = match.group(1)
        end = i
        if not (lines[i].endswith("/>") or ("</%s>" % tag) in lines[i]):
            close = "\t</%s>" % tag
            while lines[end] != close:
                end += 1
        yield i, end
        i = end + 1


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "index.html"
    lines = open(path).read().split("\n")

    seen = set()
    drop = []
    for start, end in top_level_blocks(lines):
        block = "\n".join(lines[start:end + 1])
        if block in seen:
            drop.append((start, end))
        else:
            seen.add(block)

    for start, end in reversed(drop):
        del lines[start:end + 1]

    out = "\n".join(lines)
    open(path, "w").write(out)
    print(
        "%s: removed %d duplicated block(s), %d lines -> %d lines"
        % (path, len(drop), len(lines) + sum(e - s + 1 for s, e in drop), len(lines))
    )


if __name__ == "__main__":
    main()
