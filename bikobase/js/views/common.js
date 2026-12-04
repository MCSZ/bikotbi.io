/* Shared pieces for views (pure functions returning HTML strings). */
import { esc } from './messages.js';
import { CONFIG } from '../config.js';
import { NOT_CLASSIFIED, NOT_RECORDED, NOT_YET_RECORDED, CONFLICTING, labelOf } from '../kb-index.js';
import { termParam } from '../state.js';

export { esc, NOT_CLASSIFIED, NOT_RECORDED, NOT_YET_RECORDED, CONFLICTING };

/** Address of the study list for a term (FR-005). */
export const termHref = (iri) => `?view=results&term=${encodeURIComponent(termParam(iri))}`;

/** A term as a link to its studies; text defaults to its label (or IRI). */
export function termLink(index, iri, text) {
  return `<a href="${esc(termHref(iri))}">${esc(text ?? labelOf(index, iri))}</a>`;
}

/** "2 studies" / "1 study" */
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

const TAG = {
  [CONFIG.iri.closedHead]: 'closed', [CONFIG.iri.openHead]: 'open',
  [CONFIG.iri.focal]: 'focal', [CONFIG.iri.diffuse]: 'diffuse',
};

/**
 * An inferred field ({status, values}) as tags: each value (optionally a link), "not classified"
 * when nothing is entailed, and the conflicting-classification wording when both alternatives are.
 */
export function inferredTags(index, field, { values = field?.values ?? [], link = false } = {}) {
  if (!field || field.status === 'not classified' || !values.length) return `<span class="tag tag--none">${NOT_CLASSIFIED}</span>`;
  const conflict = field.status === 'conflicting';
  const tags = values.map((v) => {
    const cls = conflict ? 'conflict' : (TAG[v] ?? 'term');
    const text = esc(labelOf(index, v));
    return `<span class="tag tag--${cls}">${link ? `<a href="${esc(termHref(v))}">${text}</a>` : text}</span>`;
  }).join(' ');
  return conflict ? `${tags} <span class="conflict-note">(${CONFLICTING})</span>` : tags;
}

/** Plain text of an inferred field, as on screen (for CSV). */
export function inferredText(index, field, values = field?.values ?? []) {
  if (!field || field.status === 'not classified' || !values.length) return NOT_CLASSIFIED;
  const text = values.map((v) => labelOf(index, v)).join('; ');
  return field.status === 'conflicting' ? `${text} (${CONFLICTING})` : text;
}

/** The first known-difference entry at or below any of the paths, or null. */
export function differenceFor(differences, ...paths) {
  if (!differences) return null;
  for (const p of paths) {
    if (differences.has(p)) return differences.get(p);
    const below = differences.all().find((e) => e.path.startsWith(p + '.'));
    if (below) return below;
  }
  return null;
}

/** "differs from HermiT" marker linking to the reason on the About page (FR-022, research R16). */
export function marker(differences, ...paths) {
  const d = differenceFor(differences, ...paths);
  return d ? ` <a class="hermit-diff" href="?view=about#${esc(d.anchor)}" title="${esc(d.reason)}">differs from HermiT</a>` : '';
}
