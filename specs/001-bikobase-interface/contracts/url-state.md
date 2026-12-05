# Contract: Shareable addresses (URL state)

Every view is fully described by its query string on `bikobase/index.html` (or `bikobase/`).
Opening the address in a fresh browser reproduces the view (FR-023, SC-005).

## Term identifiers in addresses

A BIKO term is written by its local name (`BIKO_00783`). A term from another namespace is
written as its full IRI, percent-encoded. Multiple values are comma-separated.

## Views (Release 1)

| View | Address | Notes |
|---|---|---|
| Home | `index.html` (no parameters) | |
| Home with a CQ open | `?cq=1` (1–3) | expands that question |
| Results: search | `?view=results&q=<text>` | `q` is the text as typed |
| Results: use case | `?view=results&uc=uc1` | id from `queries/definitions.json` |
| Results: studies for a term | `?view=results&term=BIKO_00783` | asserted + inferred under the term |
| Results: filters | add any of `skull=closed\|open\|nc`, `pattern=focal\|diffuse\|nc`, `model=`, `fn=`, `test=`, `species=`, `strain=`, `sex=` | `nc` = not classified; term-valued filters take term ids |
| Results: injury-parameter filters (UC2) | add `p.<property id>=<min>..<max>` for numbers (either side may be empty) or `p.<property id>=<value>` for text, e.g. `p.BIKO_00792=2..5` | property ids are hasTBIparameter sub-properties; values compared as recorded |
| Results: UC2 entry | `?view=results&uc=uc2&refine=1` | opens all studies with Refine open |
| Results: Refine panel open | add `refine=1` | |
| Results: study panel open | add `study=BIKOkb_000001` | |
| Term page | `?view=term&id=BIKO_00783` | |
| About | `?view=about` | |
| How to cite | `?view=cite` | |
| Contact | `?view=contact` | |

Parameter order does not matter; unknown parameters are ignored. The page writes parameters
in a fixed order so that the same state always gives the same address.

## Legacy addresses

| Old address | Becomes |
|---|---|
| `search.html?q=<text>` | `index.html?view=results&q=<text>` |
| `search.html` (no `q`) | `index.html` |
| `about.html` | `index.html?view=about` |

Redirect pages use `location.replace` (no extra history entry) and contain a plain link for
browsers with JavaScript disabled.

## Stale or invalid addresses

If a parameter names a term, study, use case or value that is not in the current data, the
view opens with everything else applied and a message naming what is no longer available
(spec edge case). It never silently drops a filter.

## Reserved for Release 2

`view=network` (with `focus=<term id>`) and `view=dl&expr=<Manchester expression>`. Release 1
treats them as unknown views and shows the normal home view, with no message (spec FR-035). No
links to them exist in Release 1.
