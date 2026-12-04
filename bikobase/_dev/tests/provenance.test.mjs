// T049 — SC-002: every value the study panel and the study table display has a source triple in
// the data or a derivation from told axioms, or reads "not recorded" / "not classified".
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSnapshotPipeline, importSite } from './helpers.mjs';

const { definitions, index, answers, graph } = await buildSnapshotPipeline();
const { parseState } = await importSite('state.js');
const { createKnownDifferences } = await importSite('known-differences.js');
const { studyPanel } = await importSite('views/study.js');
const { studyTable } = await importSite('table.js');
const { NOT_RECORDED, NOT_CLASSIFIED } = await importSite('kb-index.js');

const data = { index, answers, definitions, differences: createKnownDifferences([]) };
const hasTripleRaw = (t) => graph.objs(t.s, t.p).some((x) => (typeof x === 'object' ? x.v : x) === (typeof t.o === 'object' ? t.o.v : t.o));
const hasTriple = ({ s, p, o }) => [].concat(s).some((subj) => graph.objs(subj, p).some((x) => (typeof x === 'object' ? x.v : x) === o));

test('every study panel value has a source triple or a derivation', () => {
  let checked = 0;
  for (const study of index.studies) {
    for (const field of studyPanel(study, data).sections.flatMap((x) => x.fields)) {
      if (!field.values.length) { assert.ok([NOT_RECORDED, NOT_CLASSIFIED].includes(field.empty), `${study.id} ${field.label}`); continue; }
      for (const v of field.values) {
        checked++;
        if (field.kind === 'asserted') {
          assert.ok(v.source && hasTriple(v.source), `${study.id} ${field.label} "${v.text}" has no source triple`);
        } else {
          assert.ok(v.explanation?.steps.length, `${study.id} ${field.label} "${v.text}" has no explanation`);
          for (const a of v.explanation.axioms) assert.ok(a.triples.length, `${study.id} ${field.label}: axiom ${a.id} has no triples`);
          for (const a of v.explanation.axioms) for (const t of a.triples) assert.ok(hasTripleRaw(t), `${study.id} ${field.label}: axiom triple not in the data`);
        }
      }
    }
  }
  assert.ok(checked > 5000, `checked ${checked} values`);
});

test('every table cell is "not recorded" / "not classified" or made of values the panel shows with a source', () => {
  const t = studyTable(parseState('?view=results&uc=uc2'), data);
  for (const r of t.rows) {
    const panelTexts = new Set(studyPanel(r.study, data).sections.flatMap((x) => x.fields).flatMap((f) => f.values.map((v) => v.text)));
    for (const c of t.columns) {
      const text = r.cells[c.key];
      if (text === NOT_RECORDED || text === NOT_CLASSIFIED) continue;
      for (const part of text.split('; ')) {
        const value = part.replace(/^inferred: /, '');
        assert.ok(panelTexts.has(value), `${r.study.id} ${c.header}: "${value}" is not in the panel`);
      }
    }
  }
});
