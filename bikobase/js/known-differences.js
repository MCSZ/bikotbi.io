/* Known differences between the site's reasoner and HermiT (ES module; research R16).
 * Entries live in bikobase/data/known-differences.json so they travel with the data:
 *   [{ "path": "studies.BIKOkb_000123.pattern", "site": [...], "hermit": [...], "reason": "…" }]
 * Paths: studies.<id>.<skull|pattern|functions>, models.<id>.<skull|pattern|mechanism>,
 * queries.<id>[.<key>]. The page shows a "differs from HermiT" marker on any listed value,
 * linking to the reason on the About page. */

export function createKnownDifferences(entries = []) {
  if (!Array.isArray(entries)) throw new Error('known-differences.json must contain a JSON array');
  const byPath = new Map();
  entries.forEach((e, k) => {
    if (!e || typeof e.path !== 'string' || typeof e.reason !== 'string' || !e.reason.trim()) {
      throw new Error(`known-differences.json entry ${k + 1} needs a "path" and a "reason"`);
    }
    byPath.set(e.path, { ...e, anchor: 'difference-' + (k + 1) });
  });
  return {
    all: () => [...byPath.values()],
    has: (path) => byPath.has(path),
    get: (path) => byPath.get(path),
    /** True if the path or any path below it is listed (e.g. "queries.cq3" covers "queries.cq3.X"). */
    affects: (prefix) => [...byPath.keys()].some((p) => p === prefix || p.startsWith(prefix + '.')),
  };
}

export async function loadKnownDifferences(url, fetchFn = fetch) {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return createKnownDifferences(await res.json());
}
