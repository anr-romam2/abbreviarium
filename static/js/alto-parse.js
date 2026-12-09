// ALTO parsing with ReadingOrder support. Works on an already-parsed XML Document.
const ALTO_NS = 'http://www.loc.gov/standards/alto/ns-v4#';

function byTag(root, tag) {
  // Namespace-agnostic: matches ALTO v2/v3/v4 and un-namespaced files.
  return Array.from(root.getElementsByTagNameNS('*', tag));
}

function lineText(tl) {
  return byTag(tl, 'String').map(s => s.getAttribute('CONTENT') || '').join(' ').trim();
}

export function parseAltoDoc(doc, warn = console.warn) {
  const fileNameEl = byTag(doc, 'fileName')[0];
  const label = fileNameEl ? fileNameEl.textContent.trim().replace(/\.[^.]+$/, '') : '';

  const textLines = byTag(doc, 'TextLine');
  const byId = new Map();
  textLines.forEach(tl => {
    const id = tl.getAttribute('ID') || tl.getAttribute('id');
    if (id && !byId.has(id)) byId.set(id, tl);
  });

  let ordered = textLines;
  const readingOrders = byTag(doc, 'ReadingOrder');
  if (readingOrders.length) {
    if (readingOrders.length > 1) warn('ALTO: several ReadingOrder elements, using the first');
    const refEls = byTag(readingOrders[0], 'ElementRef');
    const seenRefs = new Set();
    const seenIds = new Set();
    ordered = [];
    for (const el of refEls) {
      const elId = el.getAttribute('ID');
      if (elId) {
        if (seenIds.has(elId)) warn(`ALTO: duplicate ElementRef ID ${elId}`);
        seenIds.add(elId);
      }
      const ref = el.getAttribute('REF');
      if (seenRefs.has(ref)) { warn(`ALTO: duplicate REF ${ref}, ignored`); continue; }
      seenRefs.add(ref);
      const tl = byId.get(ref);
      if (!tl) { warn(`ALTO: unknown REF ${ref}, skipped`); continue; }
      ordered.push(tl);
    }
    // Lines missing from the reading order are kept, at the end, in document order.
    const missing = textLines.filter(tl => !ordered.includes(tl));
    if (missing.length) {
      warn(`ALTO: ${missing.length} TextLine(s) absent from ReadingOrder, appended`);
      ordered.push(...missing);
    }
  }

  const lines = [];
  for (const tl of ordered) {
    const alto_id = tl.getAttribute('ID') || tl.getAttribute('id') || null;
    const text = lineText(tl);
    if (text) lines.push({ text, alto_id });
  }
  return { lines, label };
}

export { ALTO_NS };
