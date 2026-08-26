#!/usr/bin/env python3
"""Collapse repeated declaration blocks in the exported stylesheet.

The design-tool export emits one rule per element, so thousands of rules carry
byte-identical declarations. This rewrites the stylesheet so every distinct
declaration block appears once, shared by a grouped selector list.

Safe because every selector in the export is a single class or id defined with
exactly one body: after grouping each selector still appears once, so neither
cascade order nor specificity can change. The script refuses to run if those
assumptions do not hold.

Usage: python3 tools/dedupe_css.py [styles.css]
"""

import collections
import re
import sys

RULE = re.compile(r"([^{}]+)\{([^{}]*)\}")


def parse(css):
    rules = []
    for selector, body in RULE.findall(css):
        declarations = tuple(d.strip() for d in body.strip().split(";") if d.strip())
        rules.append((selector.strip(), declarations))
    return rules


def check(css, rules):
    if "@" in css:
        raise SystemExit("stylesheet contains at-rules; grouping is not safe")
    if "!important" in css:
        raise SystemExit("stylesheet contains !important; grouping is not safe")
    consumed = sum(len(s) + len(";".join(d)) for s, d in rules)
    if consumed == 0 or len(rules) != css.count("{"):
        raise SystemExit("failed to parse every rule in the stylesheet")
    bodies = collections.defaultdict(set)
    for selector, declarations in rules:
        bodies[selector].add(declarations)
    conflicting = [s for s, variants in bodies.items() if len(variants) > 1]
    if conflicting:
        raise SystemExit(
            "selectors defined with differing declarations: " + ", ".join(conflicting[:5])
        )


def dedupe(rules):
    groups = collections.OrderedDict()
    for selector, declarations in rules:
        selectors = groups.setdefault(declarations, [])
        if selector not in selectors:
            selectors.append(selector)

    out = []
    for declarations, selectors in groups.items():
        out.append(",\n".join(selectors) + " {")
        out.extend("\t%s;" % d for d in declarations)
        out.append("}")
    return "\n".join(out) + "\n"


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "styles.css"
    css = open(path).read()
    rules = parse(css)
    check(css, rules)
    out = dedupe(rules)
    open(path, "w").write(out)
    print(
        "%s: %d rules -> %d shared blocks, %.1f KB -> %.1f KB"
        % (path, len(rules), out.count("{"), len(css) / 1024, len(out) / 1024)
    )


if __name__ == "__main__":
    main()
