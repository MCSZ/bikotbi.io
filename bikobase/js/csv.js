/* CSV export (ES module), per contracts/csv-export.md: UTF-8 with BOM, comma separator, CRLF,
 * RFC 4180 quoting, multiple values joined with "; ". Phase 3 uses it for the CQ answers; the
 * study table's columns are added with User Story 2. */

const cell = (v) => (Array.isArray(v) ? v.join('; ') : String(v ?? ''));
const quote = (s) => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** CSV text for a header row and data rows (cells may be strings, numbers or arrays). */
export function toCsv(header, rows) {
  return '﻿' + [header, ...rows].map((r) => r.map((c) => quote(cell(c))).join(',')).join('\r\n') + '\r\n';
}

/** bikobase_<view>_BIKO-<version>_<YYYY-MM-DD>.csv */
export function csvFileName(view, version, date = new Date()) {
  const v = String(version).trim().replace(/\s+/g, '-');
  return `bikobase_${view}_BIKO-${v}_${date.toISOString().slice(0, 10)}.csv`;
}

/** Offer CSV text as a file download (browser only). */
export function downloadCsv(fileName, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
