/* BIKObase Turtle parser (ES module, browser and Node).
 * Adapted from the approved prototype (private/prototype/js/biko-turtle.js); dependency-free.
 * Handles: @prefix/@base (and SPARQL-style PREFIX/BASE), IRIs, prefixed names,
 * literals ("", '', """""", '''''') with language tags or datatypes, numbers, booleans,
 * blank nodes (_:x and [ ... ]), collections ( ... ), the 'a' keyword, ';' and ',' lists.
 * Output: { triples, prefixes, base }. Each triple is {s, p, o} where terms are:
 *   IRI      -> "http://..."
 *   bnode    -> "_:b123"
 *   literal  -> {v: "text", lang?: "en", dt?: "http://...#string"}
 */
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const XSD = 'http://www.w3.org/2001/XMLSchema#';

export function parseTurtle(text, opts) {
  opts = opts || {};
  let base = opts.base || '';
  const prefixes = {};
  const triples = [];
  let i = 0;
  const n = text.length;
  let bn = 0;
  const bp = opts.bnodePrefix || 'b';
  const newBNode = () => '_:' + bp + (bn++);

  function err(msg) {
    const line = text.slice(0, i).split('\n').length;
    throw new Error('Turtle parse error (line ' + line + '): ' + msg);
  }
  function ws() {
    while (i < n) {
      const c = text.charCodeAt(i);
      if (c === 35) { // '#'
        while (i < n && text[i] !== '\n') i++;
      } else if (c === 32 || c === 9 || c === 10 || c === 13) {
        i++;
      } else break;
    }
  }
  function resolve(iri) {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(iri)) return iri;
    if (!base) return iri;
    if (iri === '') return base;
    if (iri[0] === '#') return base.replace(/#.*$/, '') + iri;
    if (iri[0] === '/') { const m = base.match(/^[a-z]+:\/\/[^/]*/i); return (m ? m[0] : '') + iri; }
    return base.replace(/[^/#]*([#].*)?$/, '') + iri;
  }
  function unescapeStr(s) {
    return s.replace(/\\(u[0-9a-fA-F]{4}|U[0-9a-fA-F]{8}|.)/g, (m, e) => {
      switch (e[0]) {
        case 't': return '\t'; case 'n': return '\n'; case 'r': return '\r';
        case 'b': return '\b'; case 'f': return '\f';
        case 'u': case 'U': return String.fromCodePoint(parseInt(e.slice(1), 16));
        default: return e;
      }
    });
  }
  function readIRI() {
    i++; // <
    const start = i;
    while (i < n && text[i] !== '>') i++;
    const raw = text.slice(start, i);
    i++;
    return resolve(unescapeStr(raw));
  }
  const PN = /[A-Za-z0-9_\-.·À-￿%\\:]/;
  function readPName() {
    const start = i;
    while (i < n && PN.test(text[i])) {
      if (text[i] === '\\') i++;
      i++;
    }
    // trailing '.' is not part of name
    while (i > start && text[i - 1] === '.') i--;
    const tok = text.slice(start, i);
    if (tok === 'a') return RDF + 'type';
    if (tok === 'true' || tok === 'false') return { v: tok, dt: XSD + 'boolean' };
    const c = tok.indexOf(':');
    if (c < 0) err('unexpected token "' + tok + '"');
    const pfx = tok.slice(0, c);
    if (!(pfx in prefixes)) err('unknown prefix "' + pfx + '"');
    return prefixes[pfx] + tok.slice(c + 1).replace(/\\(.)/g, '$1');
  }
  function readString() {
    const q = text[i];
    let long = text.substr(i, 3) === q + q + q;
    let s;
    if (long) {
      i += 3;
      const start = i;
      while (i < n) {
        if (text[i] === '\\') { i += 2; continue; }
        if (text.substr(i, 3) === q + q + q) break;
        i++;
      }
      s = text.slice(start, i); i += 3;
    } else {
      i++;
      const start = i;
      while (i < n && text[i] !== q) { if (text[i] === '\\') i++; i++; }
      s = text.slice(start, i); i++;
    }
    const lit = { v: unescapeStr(s) };
    if (text[i] === '@') {
      i++; const st = i;
      while (i < n && /[A-Za-z0-9-]/.test(text[i])) i++;
      lit.lang = text.slice(st, i).toLowerCase();
    } else if (text.substr(i, 2) === '^^') {
      i += 2;
      lit.dt = text[i] === '<' ? readIRI() : readPName();
    }
    return lit;
  }
  function readNumber() {
    const m = /^[+-]?(\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?)/.exec(text.slice(i, i + 64));
    let tok = m[0];
    if (tok.endsWith('.') ) tok = tok.slice(0, -1);
    i += tok.length;
    const dt = /[eE]/.test(tok) ? 'double' : (tok.includes('.') ? 'decimal' : 'integer');
    return { v: tok, dt: XSD + dt };
  }
  function readObject() {
    ws();
    const c = text[i];
    if (c === '<') return readIRI();
    if (c === '"' || c === "'") return readString();
    if (c === '[') return readBNodePropList();
    if (c === '(') return readCollection();
    if (c === '_' && text[i + 1] === ':') {
      i += 2; const st = i;
      while (i < n && /[A-Za-z0-9_\-.]/.test(text[i])) i++;
      while (text[i - 1] === '.') i--;
      return '_:' + bp + 'L' + text.slice(st, i);
    }
    if (/[0-9+\-.]/.test(c) && /[0-9.]/.test(text[i + 1] || '') || /[0-9]/.test(c)) return readNumber();
    return readPName();
  }
  function readBNodePropList() {
    i++; // [
    const b = newBNode();
    ws();
    if (text[i] === ']') { i++; return b; }
    readPredObjList(b);
    ws();
    if (text[i] !== ']') err('expected ]');
    i++;
    return b;
  }
  function readCollection() {
    i++; // (
    const items = [];
    ws();
    while (text[i] !== ')') { items.push(readObject()); ws(); }
    i++;
    if (!items.length) return RDF + 'nil';
    const head = newBNode();
    let cur = head;
    items.forEach((it, k) => {
      triples.push({ s: cur, p: RDF + 'first', o: it });
      const next = k === items.length - 1 ? RDF + 'nil' : newBNode();
      triples.push({ s: cur, p: RDF + 'rest', o: next });
      cur = next;
    });
    return head;
  }
  function readPredObjList(subj) {
    for (;;) {
      ws();
      const c = text[i];
      if (c === '.' || c === ']' || i >= n) return;
      if (c === ';') { i++; continue; }
      const pred = c === '<' ? readIRI() : readPName();
      for (;;) {
        const o = readObject();
        triples.push({ s: subj, p: pred, o });
        ws();
        if (text[i] === ',') { i++; continue; }
        break;
      }
      ws();
      if (text[i] === ';') { i++; continue; }
      return;
    }
  }
  function directive() {
    // returns true if handled
    if (text[i] === '@') {
      const m = /^@(prefix|base)/.exec(text.slice(i, i + 8));
      if (!m) err('bad directive');
      i += m[0].length; ws();
      if (m[1] === 'prefix') {
        const st = i; while (text[i] !== ':') i++;
        const p = text.slice(st, i).trim(); i++; ws();
        prefixes[p] = readIRI();
      } else { base = readIRI(); }
      ws(); if (text[i] === '.') i++;
      return true;
    }
    const m = /^(PREFIX|BASE)\s/i.exec(text.slice(i, i + 7));
    if (m) {
      i += m[1].length; ws();
      if (m[1].toUpperCase() === 'PREFIX') {
        const st = i; while (text[i] !== ':') i++;
        const p = text.slice(st, i).trim(); i++; ws();
        prefixes[p] = readIRI();
      } else base = readIRI();
      return true;
    }
    return false;
  }

  while (true) {
    ws();
    if (i >= n) break;
    if (directive()) continue;
    let subj;
    const c = text[i];
    if (c === '[') {
      subj = readBNodePropList();
      ws();
      if (text[i] === '.') { i++; continue; }
    } else if (c === '(') {
      subj = readCollection();
    } else {
      subj = readObject();
    }
    readPredObjList(subj);
    ws();
    if (text[i] !== '.') err('expected "." got "' + text.substr(i, 20) + '"');
    i++;
  }
  return { triples, prefixes, base };
}
