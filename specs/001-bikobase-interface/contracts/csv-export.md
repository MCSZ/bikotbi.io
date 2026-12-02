# Contract: CSV export

Applies to the results table, the CQ3 table and the CQ1/CQ2 answers.

## Format

- UTF-8 with byte-order mark; comma separator; CRLF line endings; RFC 4180 quoting (fields
  containing comma, quote or newline are quoted; quotes doubled).
- First row: column headers, same wording as on screen.
- One row per displayed row, in displayed order, after filters.
- Multiple values in a cell joined with `; ` (semicolon + space).
- Missing or undetermined values: `not recorded` / `not classified`, exactly as on screen.
- Conflicting classifications: both values joined with `; ` followed by
  ` (conflicting classification)`.
- No comment lines or metadata rows inside the file.

## Study table columns

| Column | Content |
|---|---|
| Study ID | local name (e.g. `BIKOkb_000001`) |
| Study IRI | full IRI |
| Citation | in-text citation |
| PMID | as recorded |
| DOI | as recorded |
| Model | most specific model class labels |
| Skull integrity | inferred value |
| Damage pattern | inferred value |
| Species | labels |
| Functions measured | labels |
| Match | `asserted`, `inferred`, `text match` (search results only) |
| *one column per active injury-parameter filter* | the recorded value(s), headed by the property label (or IRI); `not recorded` if none |
| HermiT difference | `yes` if any value in the row is listed in `bikobase/data/known-differences.json`, else empty |

## File name

`bikobase_<view>_BIKO-<version>_<YYYY-MM-DD>.csv`, for example
`bikobase_results_BIKO-1.5_2026-12-02.csv`. The view's shareable address is not in the
file; the results page shows it next to the export button.
