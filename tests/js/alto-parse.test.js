import { describe, test, expect } from '@jest/globals';
import { parseAltoDoc } from '../../static/js/alto-parse.js';

// Minimal Document-like stub over a tiny hand-rolled tree (no DOM in node env).
function el(tag, attrs = {}, children = [], text = '') {
  return {
    tag, attrs, children, textContent: text,
    getAttribute(k) { return k in attrs ? attrs[k] : null; },
    getElementsByTagNameNS(_ns, t) {
      const out = [];
      const walk = n => n.children.forEach(c => { if (c.tag === t) out.push(c); walk(c); });
      walk(this);
      return out;
    },
  };
}
const line = (id, ...words) =>
  el('TextLine', { ID: id }, words.map(w => el('String', { CONTENT: w })));
const ref = (id, r) => el('ElementRef', { ID: id, REF: r });
const doc = (...kids) => el('alto', {}, kids);
const layout = el('Layout', {}, [el('TextBlock', {}, [line('l1', 'a'), line('l2', 'b'), line('l3', 'c')])]);
const ro = (...refs) => el('ReadingOrder', {}, [el('OrderedGroup', {}, refs)]);
const quiet = () => {};
const texts = r => r.lines.map(l => l.text);

describe('parseAltoDoc', () => {
  test('no ReadingOrder: document order', () => {
    expect(texts(parseAltoDoc(doc(layout), quiet))).toEqual(['a', 'b', 'c']);
  });
  test('ReadingOrder reorders', () => {
    const d = doc(ro(ref('r1', 'l3'), ref('r2', 'l1'), ref('r3', 'l2')), layout);
    const r = parseAltoDoc(d, quiet);
    expect(texts(r)).toEqual(['c', 'a', 'b']);
    expect(r.lines[0].alto_id).toBe('l3');
  });
  test('unknown and duplicate REF skipped, unreferenced appended', () => {
    const warns = [];
    const d = doc(ro(ref('r1', 'l2'), ref('r2', 'zzz'), ref('r3', 'l2')), layout);
    expect(texts(parseAltoDoc(d, m => warns.push(m)))).toEqual(['b', 'a', 'c']);
    expect(warns.length).toBe(3);
  });
  test('nested groups flattened, no crash', () => {
    const nested = el('ReadingOrder', {}, [el('OrderedGroup', {}, [
      el('UnorderedGroup', {}, [ref('r1', 'l2')]), ref('r2', 'l1')])]);
    expect(texts(parseAltoDoc(doc(nested, layout), quiet))).toEqual(['b', 'a', 'c']);
  });
  test('empty CONTENT lines skipped', () => {
    const l = el('Layout', {}, [line('l1', 'a'), el('TextLine', { ID: 'l2' }, [el('String', { CONTENT: '' })])]);
    expect(texts(parseAltoDoc(doc(l), quiet))).toEqual(['a']);
  });
});
