/* Study panel (T056, FR-013). studyPanel() lists every field the panel shows; each value carries
 * its source triple (recorded values) or its explanation (inferred values), so the provenance
 * test can check every displayed value (SC-002). renderStudyPanel() turns it into HTML. */
import { CONFIG } from '../config.js';
import { RDF } from '../reasoner.js';
import { labelOf, NOT_RECORDED, NOT_CLASSIFIED } from '../kb-index.js';
import { esc, marker, termHref } from './common.js';

const I = CONFIG.iri;

export const pubmedUrl = (pmid) => { const d = String(pmid).replace(/\D/g, ''); return d ? `https://pubmed.ncbi.nlm.nih.gov/${d}/` : null; };
export function doiUrl(doi) {
  const v = String(doi).trim();
  if (/^https?:\/\//i.test(v)) return v;
  const bare = v.replace(/^doi:\s*/i, '');
  return /^10\.\S+\/\S+/.test(bare) ? `https://doi.org/${bare}` : null;
}
const httpUrl = (v) => (/^https?:\/\//i.test(String(v).trim()) ? String(v).trim() : null);

/** The panel's content as data: { id, iri, title, sections: [{ title, fields: [field] }] }. */
export function studyPanel(study, data) {
  const { index } = data;
  const s = study;
  const L = (iri) => labelOf(index, iri);
  const recorded = (key, label, p, values, extra = {}) => ({
    key, label, kind: 'asserted', empty: NOT_RECORDED,
    values: values.map((o) => ({ text: String(o), source: { s: extra.subject ?? s.iri, p, o }, ...(extra.value ? extra.value(o) : {}) })),
  });
  const recordedTerms = (key, label, p, iris) => recorded(key, label, p, iris, { value: (o) => ({ text: L(o), term: o }) });
  const inferred = (key, label, field, explanations, path) => ({
    key, label, kind: 'inferred', empty: NOT_CLASSIFIED, conflicting: field?.status === 'conflicting',
    values: (field?.values ?? []).map((v) => ({ text: L(v), term: v, explanation: explanations[v], marker: path })),
  });

  const identification = [
    { key: 'iri', label: 'Study IRI', kind: 'asserted', empty: NOT_RECORDED, values: [{ text: s.iri, source: { s: s.iri, p: RDF + 'type', o: I.study } }] },
    recorded('inTextCitation', 'In-text citation', I.inTextCitation, s.inTextCitation),
    recorded('citation', 'Citation', I.citation, s.citation),
    recorded('pmid', 'PMID', I.pmid, s.pmid, { value: (o) => ({ href: pubmedUrl(o), linkText: 'PubMed' }) }),
    recorded('doi', 'DOI', I.doi, s.doi, { value: (o) => ({ href: doiUrl(o) }) }),
    recorded('articleUrl', 'Article', I.articleUrl, s.articleUrl, { value: (o) => ({ href: httpUrl(o) }) }),
    recorded('modelCatalogId', 'Model Catalog ID', I.modelCatalogId, s.modelCatalogId, { value: () => ({ catalog: true }) }),
  ];
  const design = [
    recordedTerms('reportedModel', 'Reported model', I.reportedModel, s.reportedModel.terms),
    recorded('reportedModelText', 'Model as reported in the article', I.reportedModelText, s.reportedModel.text),
    recordedTerms('species', 'Species', I.species, s.species),
    recordedTerms('sex', 'Sex', I.sex, s.sex),
    recorded('strain', 'Strain', I.strain, s.strain.map((x) => x.recorded), {
      value: (o) => { const t = s.strain.find((x) => x.recorded === o)?.term; return t ? { note: L(t), term: t } : {}; },
    }),
    recordedTerms('tests', 'Assessments', I.hasAssessment, s.assessments.tests),
    {
      key: 'assessmentRecords', label: 'Assessment records', kind: 'asserted', empty: NOT_RECORDED,
      values: s.assessments.individuals.map((a) => ({ text: a.types.length ? a.types.map(L).join(', ') : L(a.iri), source: { s: s.iri, p: I.isAboutAssessment, o: a.iri } })),
    },
  ];
  const params = index.injuryParameters.filter((p) => s.injuryParameters[p.iri]?.length)
    .map((p) => recorded('p:' + p.iri, p.label, p.iri, s.injuryParameters[p.iri], { subject: s.injury }));
  const inference = [
    inferred('skull', 'Skull integrity', s.skullIntegrity, s.skullIntegrity.explanations, `studies.${s.id}.skull`),
    inferred('pattern', 'Damage pattern', s.damagePattern, s.damagePattern.explanations, `studies.${s.id}.pattern`),
    inferred('models', 'Models', { status: s.models.length ? 'classified' : 'not classified', values: s.models }, s.modelExplanations, null),
    inferred('functions', 'Functions measured', s.functionsMeasured, s.functionsMeasured.explanations, `studies.${s.id}.functions`),
  ];
  const byProperty = new Map();
  for (const m of s.otherMetadata) {
    if (!byProperty.has(m.property)) byProperty.set(m.property, { key: 'meta:' + m.property, label: m.label, kind: 'asserted', empty: NOT_RECORDED, values: [] });
    byProperty.get(m.property).values.push({ text: m.value, source: { s: m.subject, p: m.property, o: m.value } });
  }
  return {
    id: s.id, iri: s.iri,
    title: s.inTextCitation[0] ?? s.id,
    sections: [
      { title: 'Study', fields: identification },
      { title: 'Recorded design', fields: design },
      { title: 'Injury parameters', fields: params.length ? params : [{ key: 'params', label: 'Injury parameters', kind: 'asserted', empty: NOT_RECORDED, values: [] }] },
      { title: 'Inferred by the BIKO reasoner', fields: inference, note: 'Each value is entailed by BIKO axioms from the recorded data. Select "Why" to see the reasoning and the axioms used.' },
      { title: 'Other recorded metadata', fields: [...byProperty.values()] },
    ],
  };
}

function explanationHtml(e) {
  if (!e) return '';
  const axioms = e.axioms.length ? `<p class="axioms-title">Axioms and assertions used</p><ul class="axioms">${e.axioms.map((a) => `<li><code>${esc(a.text)}</code></li>`).join('')}</ul>` : '';
  return `<details class="why"><summary>Why</summary><ol>${e.steps.map((st) => `<li>${esc(st.text)}</li>`).join('')}</ol>${axioms}</details>`;
}

function valueHtml(v, field, data) {
  let html = v.href ? `<a href="${esc(v.href)}" rel="noopener">${esc(v.text)}</a>` : (v.term ? `<a href="${esc(termHref(v.term))}">${esc(v.text)}</a>` : esc(v.text));
  if (v.href && v.linkText) html = `${esc(v.text)} (<a href="${esc(v.href)}" rel="noopener">${esc(v.linkText)}</a>)`;
  if (v.note) html += ` <span class="note-inline">(${esc(v.note)})</span>`;
  if (v.catalog) {
    html += ` <span class="note-inline">in the <a href="${esc(CONFIG.modelCatalog.url)}" rel="noopener">Preclinical TBI Model Catalog</a> (${esc(CONFIG.modelCatalog.rrid)})</span>`;
  }
  if (v.marker) html += marker(data.differences, v.marker);
  return html + explanationHtml(v.explanation);
}

/** The panel as HTML. closeHref is the address without study=. */
export function renderStudyPanel(study, data, closeHref) {
  const p = studyPanel(study, data);
  let html = `<aside class="study-panel" role="dialog" aria-labelledby="study-title" tabindex="-1" data-study-panel="${esc(p.id)}">` +
    `<div class="panel-head"><h2 id="study-title">${esc(p.title)}</h2><a class="panel-close button button--secondary" href="${esc(closeHref)}">Close</a></div>`;
  for (const sec of p.sections) {
    if (!sec.fields.length) continue;
    html += `<section class="panel-section"><h3>${esc(sec.title)}</h3>${sec.note ? `<p class="note">${esc(sec.note)}</p>` : ''}<dl>`;
    for (const f of sec.fields) {
      html += `<dt>${esc(f.label)}</dt>`;
      if (!f.values.length) { html += `<dd><span class="none">${f.empty}</span></dd>`; continue; }
      html += f.values.map((v) => `<dd>${valueHtml(v, f, data)}</dd>`).join('');
      if (f.conflicting) html += '<dd class="conflict-note">(conflicting classification)</dd>';
    }
    html += '</dl></section>';
  }
  return html + '</aside>';
}
