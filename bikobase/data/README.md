# BIKObase data

This folder holds the data the BIKObase website loads. Replacing these files is all it takes to
update the site: no code changes and no build step (constitution Principle I).

| File | What it is |
|---|---|
| `bikobase.ttl` | BIKO-TBI ontology and BIKObase knowledgebase in one Turtle file, exported from Protégé. The site reads the BIKO version from the ontology header (`owl:versionInfo`, `owl:versionIRI`). |
| `known-differences.json` | Reviewed differences between the site's reasoner and HermiT for this data (`[]` if there are none). Shown on the About page and next to each affected result. |
| `LICENSE` | CC BY 4.0 licence for the data and content. |

## Replacing the data

1. Export the new release from Protégé as Turtle and save it here as `bikobase.ttl`.
2. Open a pull request. The `hermit` check compares the site's results with HermiT on the new
   file.
3. If the check reports a difference that is expected (for example, a construct the site's
   reasoner does not support), add it to `known-differences.json` with its reason. The project
   lead reviews every entry.
4. If the automated tests should follow the new data, run **Actions → bikobase-snapshot → Run
   workflow** with `refresh_snapshot` set to `true`. It opens a pull request with the new test
   snapshot and HermiT's expected results; close and reopen that pull request to start its
   checks, then review and merge it.

## Licence

Data and content: CC BY 4.0 (see `LICENSE`). Website code: MIT (see `../LICENSE`).
