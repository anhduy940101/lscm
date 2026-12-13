/* LSCM syllabus change-request engine
 * Parses two HSU BM17 course outlines (.docx), compares them, decides the form
 * required by QT-CNCT08/25/HSU ver3 (BM10 update / BM11 adjustment / none) and
 * fills the official BM10/BM11 template. Runs in the browser (JSZip + DOMParser)
 * and in Node (jszip + @xmldom/xmldom) for testing.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SyllabusEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const XMLNS = 'http://www.w3.org/XML/1998/namespace';

  // ---------- low-level XML helpers ----------
  const kids = (el, name) => {
    const out = [];
    for (let n = el.firstChild; n; n = n.nextSibling)
      if (n.nodeType === 1 && n.localName === name) out.push(n);
    return out;
  };
  const all = (el, name) => Array.from(el.getElementsByTagNameNS(W, name));

  function paraText(p) {
    let s = '';
    const walk = (n) => {
      for (let c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType !== 1) continue;
        const ln = c.localName;
        if (ln === 't') s += c.textContent;
        else if (ln === 'tab') s += '\t';
        else if (ln === 'br' || ln === 'cr') s += '\n';
        else if (ln === 'delText' || ln === 'instrText') continue;
        else if (ln === 'tbl') continue;
        else walk(c);
      }
    };
    walk(p);
    return s;
  }
  function cellText(tc) {
    return kids(tc, 'p').map(paraText).join('\n').trim();
  }
  function tableRows(tbl) {
    return kids(tbl, 'tr').map((tr) => kids(tr, 'tc').map(cellText));
  }
  function blocksOf(body) {
    const out = [];
    const visit = (el) => {
      for (let n = el.firstChild; n; n = n.nextSibling) {
        if (n.nodeType !== 1) continue;
        if (n.localName === 'p') out.push({ type: 'p', text: paraText(n).trim() });
        else if (n.localName === 'tbl') out.push({ type: 't', rows: tableRows(n) });
        else if (n.localName === 'sdt') {
          const c = kids(n, 'sdtContent')[0];
          if (c) visit(c);
        }
      }
    };
    visit(body);
    return out;
  }

  // ---------- text helpers ----------
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const norm = (s) =>
    clean(s).toLowerCase().replace(/[“”"‘’'`]/g, '').replace(/\s*([,.;:()\[\]\/–-])\s*/g, '$1');
  const tokens = (s) =>
    new Set(
      norm(s)
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 1)
    );
  function jaccard(a, b) {
    const A = tokens(a), B = tokens(b);
    if (!A.size && !B.size) return 1;
    let i = 0;
    A.forEach((x) => B.has(x) && i++);
    return i / (A.size + B.size - i);
  }
  const isNum = (s) => /^\s*\d+(?:[.,]\d+)?\s*$/.test(s || '');

  // "C O 1", "C01", "CLO l" (OCR) -> "CO1", "CLO1"
  const ocrId = (raw) => raw.toUpperCase().replace(/\s/g, '').replace(/^C0/, 'CO').replace(/^CL0/, 'CLO').replace(/(?<=\D)[LI](?=$)/, '1').replace(/(?<=\d)[LI]/g, '1');
  // ---------- parse BM17 ----------
  const HEADING = /^\s*([A-K])\s*[.)]\s*[\p{L}]/u;
  const HEADING_PREFIX = /^\s*[A-K]\s*[.)]\s*/;
  const TITLES = [
    ['A', /^(quy cách học phần|course specifications?)/i],
    ['B', /^(liên hệ với học phần khác|other related subjects?|related courses?)/i],
    ['C', /^(tóm tắt nội dung|course description)/i],
    ['D', /^(mục tiêu (của )?học phần|course objectives?)/i],
    ['E', /^(chuẩn đầu ra (của )?học phần|course learning outcomes?)/i],
    ['F', /^(phương thức tiến hành|instructional modes?|modes? of instruction|teaching (and learning )?methods?)/i],
    ['G', /^(tài liệu học tập|giáo trình|learning (materials|resources)|course materials|textbooks?( and)?)/i],
    ['H', /^(đánh giá kết quả học tập|(student |course )?assessment)/i],
    ['I', /^(tính chính trực|academic integrity)/i],
    ['J', /^(phân công giảng dạy|teaching staff|lecturers?|instructors?)/i],
    ['K', /^(kế hoạch giảng dạy|learning schedule|teaching (plan|schedule)|course schedule|outline of topics)/i],
  ];
  // OCR'd scans often drop letters with descenders (g, j, q, y) or leave a gap in their place
  // ("Course ob ectives", "Prere uisites"), so headings are also matched with those letters and spaces removed.
  const loose = (t) => (t || '').toLowerCase().replace(/[gjqy\s]/g, '');
  const LOOSE_TITLES = [
    ['D', ['courseobectives', 'courseobective', 'muctieuhocphan', 'muctieucuahocphan']],
    ['E', ['courselearninoutcomes', 'courselearninoutcome', 'chuandaurahocphan', 'chuandauracuahocphan']],
    ['F', ['instructionalmodes', 'instructionalmode', 'modesofinstruction', 'teachinmethods', 'teachinandlearninmethods']],
    ['G', ['learninmaterials', 'learninresources', 'coursematerials', 'textbooks']],
    ['H', ['studentassessment', 'courseassessment', 'assessment']],
    ['K', ['learninschedule', 'teachinplan', 'teachinschedule', 'courseschedule']],
  ];
  const deaccent = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
  function titleLetter(t) {
    const x = clean(t).replace(/^[A-K]\s*[.)]\s*/, '');
    if (x.length > 90) return null;
    for (const [L, re] of TITLES) if (re.test(x)) return L;
    const lx = loose(deaccent(x));
    for (const [L, keys] of LOOSE_TITLES) if (keys.some((k) => lx.startsWith(k))) return L;
    return null;
  }
  const END_MARK = /^\s*(rubric|phụ lục|appendix|annex)\b/i;
  const SIGN_MARK = /(người viết|writer|prepared by|giám đốc chương trình|program(me)? director|trưởng khoa|dean)/i;

  async function parseDocx(data, env) {
    const zip = await env.JSZip.loadAsync(data);
    const f = zip.file('word/document.xml');
    if (!f) throw new Error('Not a Word .docx file (word/document.xml missing).');
    const xml = await f.async('string');
    const doc = new env.DOMParser().parseFromString(xml, 'application/xml');
    const body = doc.getElementsByTagNameNS(W, 'body')[0];
    if (!body) throw new Error('Cannot read the document body.');
    const blocks = blocksOf(body);

    const sec = { HDR: [] };
    let cur = 'HDR';
    let seenK = false;
    for (const b of blocks) {
      if (b.type === 'p') {
        const m = b.text.match(HEADING);
        const L0 = b.text.length < 160 && cur !== 'Z' ? (m ? m[1] : titleLetter(b.text)) : null;
        if (L0) {
          const L = m && titleLetter(b.text.replace(HEADING_PREFIX, '')) ? titleLetter(b.text.replace(HEADING_PREFIX, '')) : L0;
          // accept headings only in forward order (avoid list items "a. …")
          const order = 'HDR' === cur ? -1 : 'ABCDEFGHIJK'.indexOf(cur);
          if ('ABCDEFGHIJK'.indexOf(L) > order) {
            cur = L;
            if (L === 'K') seenK = true;
            sec[cur] = sec[cur] || [];
            sec[cur].push({ type: 'h', text: b.text });
            continue;
          }
        }
        if (seenK && END_MARK.test(b.text)) cur = 'Z';
      } else if (seenK && b.rows.length && SIGN_MARK.test(b.rows[0].join(' ')) && b.rows.length <= 4) {
        cur = 'Z';
      }
      (sec[cur] = sec[cur] || []).push(b);
    }
    const tablesIn = (L) => (sec[L] || []).filter((b) => b.type === 't');
    const parasIn = (L) => (sec[L] || []).filter((b) => b.type === 'p' && b.text).map((b) => b.text);
    const linesIn = (L, skipHeader) => {
      const out = [];
      for (const b of sec[L] || []) {
        if (b.type === 'p' && b.text) out.push(b.text);
        if (b.type === 't')
          b.rows.forEach((r, i) => {
            if (skipHeader && i === 0) return;
            const t = r.filter((c, j) => c && r.indexOf(c) === j).join(' | ');
            if (clean(t)) out.push(t);
          });
      }
      return out.map(clean).filter(Boolean);
    };

    const s = { sections: Object.keys(sec) };
    // header: code / title / credits
    for (const b of sec.HDR) {
      if (b.type !== 't' || s.code) continue;
      for (let i = 0; i < b.rows.length - 1; i++) {
        const h = b.rows[i].join(' ');
        if (/(MSHP|Course ID|Mã học phần|Mã số học phần|Course code)/i.test(h)) {
          const v = b.rows[i + 1];
          s.code = clean(v[0]);
          s.title = clean(v[1] || '');
          s.credits = clean(v[v.length - 1] || '');
        }
      }
    }
    for (const t of parasIn('HDR')) {
      const m = t.match(/(?:Semester|[Hh]ọc kỳ)\s*:\s*([^,]*)/);
      if (m) s.semester = clean(m[1]).replace(/[.…\s]+$/, '');
      const y = t.match(/(?:Academic year|Năm học)\s*:\s*([^,]*)/);
      if (y) s.year = clean(y[1]).replace(/[.…,\s]+$/, '');
    }
    // A periods
    const ta = tablesIn('A')[0];
    if (ta) {
      const numRows = ta.rows.filter((r) => r.filter(isNum).length >= 3 && !r.every((c) => /^\(\d\)$/.test(c)));
      const r = numRows[numRows.length - 1];
      if (r) s.periods = r.map(clean);
    }
    s.prereq = linesIn('B', true);
    s.description = parasIn('C').map(clean);
    // D objectives
    s.co = [];
    for (const t of tablesIn('D'))
      for (const r of t.rows) {
        const i = r.findIndex((c) => /^CO\s*\d+/i.test(clean(c)));
        if (i >= 0) {
          const text = r.slice(i + 1).filter(Boolean).join(' ').trim() || r[i].replace(/^CO\s*\d+\s*[:.-]?/i, '');
          s.co.push({ id: clean(r[i]).match(/^CO\s*\d+/i)[0].replace(/\s/g, '').toUpperCase(), text: clean(text) });
        }
      }
    if (!s.co.length)
      parasIn('D').forEach((t) => {
        const m = t.match(/^(C[O0]\s*[\dlI]+|O\d+)\s*[:.\-–]?\s*(.+)/i);
        if (m) s.co.push({ id: ocrId(m[1]), text: clean(m[2]) });
      });
    // E CLOs
    s.clo = [];
    for (const t of tablesIn('E'))
      for (const r of t.rows) {
        const i = r.findIndex((c) => /^CLO\s*\d+$/i.test(clean(c)) || /^CLO\s*\d+\s*[:.]/i.test(clean(c)));
        if (i < 0) continue;
        const id = clean(r[i]).match(/^CLO\s*\d+/i)[0].replace(/\s/g, '').toUpperCase();
        const rest = r.slice(i + 1).map(clean);
        let plo = '';
        if (rest.length > 1 && /PLO/i.test(rest[rest.length - 1]) && rest[rest.length - 1].length < 80) plo = rest.pop();
        const text = rest.filter(Boolean).join(' ') || clean(r[i]).replace(/^CLO\s*\d+\s*[:.]?/i, '');
        if (!s.clo.find((x) => x.id === id)) s.clo.push({ id, text: clean(text), plo: clean(plo) });
      }
    // OCR'd files: CLO table may come out as paragraphs or as rows with "C LO1" / "CL01"
    if (!s.clo.length) {
      for (const t of tablesIn('E'))
        for (const r of t.rows) {
          const i = r.findIndex((c) => /^C\s*L\s*[O0]\s*[\dlI]+\b/i.test(clean(c)));
          if (i < 0) continue;
          const id = ocrId(clean(r[i]).match(/^C\s*L\s*[O0]\s*[\dlI]+/i)[0]);
          const rest = r.slice(i + 1).map(clean);
          let plo = '';
          if (rest.length > 1 && /PLO/i.test(rest[rest.length - 1]) && rest[rest.length - 1].length < 80) plo = rest.pop();
          const text = rest.filter(Boolean).join(' ') || clean(r[i]).replace(/^C\s*L\s*[O0]\s*[\dlI]+\s*[:.]?/i, '');
          if (!s.clo.find((x) => x.id === id)) s.clo.push({ id, text: clean(text), plo: clean(plo) });
        }
      parasIn('E').forEach((t) => {
        const m = t.match(/^(C\s*L\s*[O0]\s*[\dlI]+)\s*[:.\-–]?\s*(.+)/i);
        if (m && !s.clo.find((x) => x.id === ocrId(m[1]))) s.clo.push({ id: ocrId(m[1]), text: clean(m[2]), plo: '' });
      });
    }
    // F, G
    s.modes = linesIn('F', false);
    s.materials = linesIn('G', false).filter((l) => !HEADING.test(l));
    // H assessment
    s.assess = [];
    let sumTbl = null;
    for (const t of tablesIn('H')) {
      const hi = t.rows.findIndex((r) => { const j = r.join(' '); return /(thành phần|component)/i.test(j) && (/(trọng số|weight|tỷ lệ|tỉ lệ|percentage)/i.test(j) || r.some((c) => clean(c) === '%')); });
      if (hi >= 0) { sumTbl = t; s._sumHeader = hi; break; }
    }
    if (sumTbl) {
      const hdr = sumTbl.rows[s._sumHeader].map((c) => c.toLowerCase());
      const col = (re, d) => { const i = hdr.findIndex((c) => re.test(c)); return i >= 0 ? i : d; };
      const iW = col(/(trọng số|weight|tỷ lệ|tỉ lệ|percentage|^%$)/, 3);
      const iM = col(/(biện pháp|method|hình thức|assessment form|forms|summary|tóm tắt)/, 2);
      const iC = col(/(clo|cđr|chuẩn đầu ra)/, hdr.length - 1);
      const iT = col(/(thời điểm|time|week|schedule)/, -1);
      for (const r of sumTbl.rows.slice(s._sumHeader + 1)) {
        const name = clean(r[0]);
        if (!name || /^(tổng|total)/i.test(name)) continue;
        s.assess.push({ name, method: clean(r[iM] || ''), weight: clean(r[iW] || ''), clos: clean(r[iC] || ''), time: iT >= 0 ? clean(r[iT] || '') : '' });
      }
    }
    s.assessExplain = [];
    for (const b of sec.H || []) {
      if (b === sumTbl) continue;
      if (b.type === 'p' && b.text && !HEADING.test(b.text)) s.assessExplain.push(clean(b.text));
      if (b.type === 't') b.rows.forEach((r) => { const t = clean(r.join(' | ')); if (t) s.assessExplain.push(t); });
    }
    s.integrity = linesIn('I', false);
    s.staff = linesIn('J', true);
    s.schedule = linesIn('K', true).filter((l) => !HEADING.test(l));
    s.allText = blocks.map((b) => (b.type === 'p' ? b.text : b.rows.map((r) => r.join(' ')).join(' '))).join('\n');
    return s;
  }

  // ---------- compare ----------
  // Pair items by id (CLO1↔CLO1) when ids match, otherwise by text similarity.
  // An item counts as changed when its wording (beyond spacing/case/punctuation)
  // or its PLO mapping changes, or when it is added or removed.
  function matchItems(oldL, newL) {
    const pairs = [], usedN = new Set(), usedO = new Set();
    oldL.forEach((o, i) => {
      const j = newL.findIndex((n, jj) => !usedN.has(jj) && n.id && n.id === o.id);
      if (j >= 0) { usedN.add(j); usedO.add(i); pairs.push({ o: i, n: j, sim: jaccard(o.text, newL[j].text) }); }
    });
    oldL.forEach((o, i) => {
      if (usedO.has(i)) return;
      let best = -1, bs = 0;
      newL.forEach((n, j) => { if (usedN.has(j)) return; const sc = jaccard(o.text, n.text); if (sc > bs) { bs = sc; best = j; } });
      if (best >= 0 && bs >= 0.5) { usedN.add(best); usedO.add(i); pairs.push({ o: i, n: best, sim: bs }); }
    });
    const denom = Math.max(oldL.length, newL.length) || 1;
    const samePlo = (p) => norm(oldL[p.o].plo || '').replace(/\s/g, '') === norm(newL[p.n].plo || '').replace(/\s/g, '');
    const same = pairs.filter((p) => samePlo(p) && (norm(oldL[p.o].text) === norm(newL[p.n].text) || p.sim >= 0.9));
    const changedCount = denom - same.length;
    const items = pairs.map((p) => ({ old: oldL[p.o], new: newL[p.n], sim: p.sim, changed: same.indexOf(p) < 0, minor: same.indexOf(p) >= 0 && norm(oldL[p.o].text) !== norm(newL[p.n].text) }));
    oldL.forEach((o, i) => { if (!usedO.has(i)) items.push({ old: o, new: null, sim: 0, changed: true }); });
    newL.forEach((n, j) => { if (!usedN.has(j)) items.push({ old: null, new: n, sim: 0, changed: true }); });
    return { share: oldL.length || newL.length ? changedCount / denom : 0, items, anyText: changedCount > 0, changedCount, total: denom };
  }
  // Strip list numbering / section labels so "Section 1:" vs "Part 1:" or "1." vs "1 |" do not count.
  // Remove assessment label references ("Mini-test 1", "Component 2", "A3", "CPN1") that are often renamed without changing content.
  const canon = (l) => clean(l).replace(/\b(component|mini-?test|thành phần|cpn|mid-?term test|final exam(ination)?|final test)\s*\d*\b/gi, ' ').replace(/\(?\bA\d\b\)?/g, ' ').replace(/\(\s*\)/g, ' ');
  const stripLead = (l) => clean(l).replace(/^(\(?\d+[.)]?\s*[|:.\-–]?\s*|(section|part|phần|chương|chapter|week|tuần)\s*\d+\s*[:.\-–]?\s*)/i, '');
  // Line diff with fuzzy pairing: lines that only changed a little (similarity ≥ minor) are reported as minor edits, not changes.
  function lineDiff(a, b, cap, minor) {
    cap = cap || 14; minor = minor == null ? 0.8 : minor;
    const A = new Map(), B = new Map();
    a.forEach((l) => A.set(norm(canon(stripLead(l))), l));
    b.forEach((l) => B.set(norm(canon(stripLead(l))), l));
    let removed = [], added = [];
    A.forEach((v, k) => { if (!B.has(k)) removed.push(v); });
    B.forEach((v, k) => { if (!A.has(k)) added.push(v); });
    const minorPairs = [], usedA = new Set();
    removed.forEach((r, i) => {
      let best = -1, bs = 0;
      added.forEach((x, j) => { if (usedA.has(j)) return; const sc = jaccard(canon(stripLead(r)), canon(stripLead(x))); if (sc > bs) { bs = sc; best = j; } });
      if (best >= 0 && bs >= minor) { usedA.add(best); minorPairs.push({ old: r, new: added[best], sim: bs, ri: i }); }
    });
    const minorR = new Set(minorPairs.map((p) => p.ri));
    removed = removed.filter((_, i) => !minorR.has(i));
    added = added.filter((_, j) => !usedA.has(j));
    const trim = (x) => (x.length > cap ? x.slice(0, cap).concat([`… (+${x.length - cap} dòng khác)`]) : x);
    return { changed: removed.length + added.length > 0, old: trim(removed), new: trim(added), nRemoved: removed.length, nAdded: added.length, minor: minorPairs };
  }
  const listItems = (L) => L.map((x) => `${x.id}: ${x.text}${x.plo ? ' (' + x.plo + ')' : ''}`);

  const AREAS = {
    name: 'Tên học phần (HP)', ctql: 'Chương trình quản lý', level: 'Cấp độ HP', bachoc: 'Bậc học của mã số HP',
    credits: 'Số tín chỉ của HP', total: 'Tổng số tiết HP', comp: 'Số tiết thành phần, số tiết sử dụng phòng học',
    prereq: 'Học phần tiên quyết, học trước', coclo: 'Mục tiêu HP và chuẩn đầu ra HP',
    materials: 'Tài liệu bắt buộc / không bắt buộc', weights: 'Số lần, trọng số đánh giá', form: 'Hình thức đánh giá',
    explain: 'Thuyết minh về cách đánh giá học phần', schedule: 'Kế hoạch giảng dạy', typo: 'Sửa lỗi chính tả', code: 'Mã số học phần',
  };

  // English labels for the web interface (the forms and BM25 keep the Vietnamese ones above).
  const AREAS_EN = {
    name: 'Course title', ctql: 'Managing programme', level: 'Course level', bachoc: 'Degree level of course code',
    credits: 'Credits', total: 'Total periods', comp: 'Component periods / classroom use',
    prereq: 'Prerequisites / prior courses', coclo: 'Course objectives and learning outcomes',
    materials: 'Required / optional materials', weights: 'Number and weights of assessments', form: 'Assessment methods',
    explain: 'Assessment description', schedule: 'Teaching schedule', typo: 'Typo corrections', code: 'Course code',
  };

  function compare(o, n) {
    const a = {};
    const simple = (k, ov, nv) => { a[k] = { changed: norm(ov) !== norm(nv), old: ov ? [ov] : [], new: nv ? [nv] : [] }; };
    simple('name', o.title, n.title);
    simple('code', o.code, n.code);
    const lv = (c) => ((c || '').match(/[A-Z]+(\d)/) || [])[1] || '';
    a.level = { changed: lv(o.code) !== lv(n.code), old: [lv(o.code)], new: [lv(n.code)] };
    a.bachoc = { changed: false, old: [], new: [] };
    a.ctql = { changed: false, old: [], new: [] };
    simple('credits', o.credits, n.credits);
    const P = (s) => s.periods || [];
    simple('total', P(o)[0] || '', P(n)[0] || '');
    const labels = ['Tổng', 'LT', 'TH', 'Tự học', 'P.LT', 'P.TH', 'Thực tế'];
    const fmtP = (p) => p.slice(1).map((v, i) => `${labels[i + 1] || 'Cột ' + (i + 2)}: ${v}`).join('; ');
    a.comp = { changed: P(o).slice(1).join('|') !== P(n).slice(1).join('|'), old: P(o).length ? [fmtP(P(o))] : [], new: P(n).length ? [fmtP(P(n))] : [] };
    const mco = matchItems(o.co, n.co), mclo = matchItems(o.clo, n.clo);
    // If one file's list could not be read, the share is unknown, not 100%.
    const coOK = o.co.length > 0 && n.co.length > 0, cloOK = o.clo.length > 0 && n.clo.length > 0;
    if (!coOK) { mco.share = 0; mco.unknown = true; }
    if (!cloOK) { mclo.share = 0; mclo.unknown = true; }
    a.co = { changed: mco.anyText, old: listItems(o.co), new: listItems(n.co), share: mco.share, detail: mco };
    a.clo = { changed: mclo.anyText, old: listItems(o.clo), new: listItems(n.clo), share: mclo.share, detail: mclo };
    const MISSING = '(Không đọc được từ ĐCHP cũ – vui lòng nhập tay)';
    if (!o.co.length && n.co.length) a.co.old = [MISSING];
    if (!o.clo.length && n.clo.length) a.clo.old = [MISSING];
    a.coclo = { changed: mco.anyText || mclo.anyText, old: [...(mco.anyText ? listItems(o.co) : []), ...(mclo.anyText ? listItems(o.clo) : [])], new: [...(mco.anyText ? listItems(n.co) : []), ...(mclo.anyText ? listItems(n.clo) : [])] };
    const wmap = (L) => L.map((x) => `${x.name}: ${x.weight}`);
    const wnum = (L) => L.map((x) => ((x.weight || '').match(/\d+(?:[.,]\d+)?/) || [''])[0].replace(',', '.'));
    const wo = wmap(o.assess), wn = wmap(n.assess);
    a.weights = { changed: wnum(o.assess).join('|') !== wnum(n.assess).join('|'), old: wo, new: wn };
    const stripLab = (t) => clean(t).replace(/^(a\d+|component\s*\d+|thành phần\s*\d+|cpn\s*\d+|mini-test)\s*[.:)\-–]?\s*/i, '');
    const fo = o.assess.map((x) => stripLab(x.method)), fn = n.assess.map((x) => stripLab(x.method));
    const formChanged = fo.length !== fn.length || fo.some((m, i) => jaccard(m, fn[i]) < 0.8);
    a.form = { changed: formChanged, old: formChanged ? o.assess.map((x) => `${x.name}: ${x.method}`) : [], new: formChanged ? n.assess.map((x) => `${x.name}: ${x.method}`) : [] };
    const refs = (L) => { const r = L.filter((l) => /^\s*\[\d+\]/.test(l) || /\(\d{4}[a-z]?\)/.test(l)); return r.length ? r : L.filter((l) => !/(teaching aids|phương tiện|software|phần mềm)/i.test(l)); };
    a.materials = lineDiff(refs(o.materials), refs(n.materials));
    a.explain = lineDiff(o.assessExplain.map(stripLab), n.assessExplain.map(stripLab));
    a.schedule = lineDiff(o.schedule, n.schedule);
    a.prereq = lineDiff(o.prereq.filter((l) => !/^(requisites?|pre-?requisites?|học phần (học trước|tiên quyết))\s*:?\s*$/i.test(l)), n.prereq.filter((l) => !/^(requisites?|pre-?requisites?|học phần (học trước|tiên quyết))\s*:?\s*$/i.test(l)));
    // other sections not in the forms
    const other = {};
    [['description', 'C. Course description'], ['modes', 'F. Teaching and learning methods'], ['integrity', 'I. Academic integrity'], ['staff', 'J. Teaching staff']].forEach(([k, lab]) => {
      const d = lineDiff([].concat(o[k] || []), [].concat(n[k] || []));
      if (d.changed) other[k] = Object.assign({ label: lab }, d);
    });
    // minor wording edits across the form areas -> optional "Sửa lỗi chính tả" row
    const minorAll = ['prereq', 'materials', 'explain', 'schedule'].flatMap((k) => (a[k].minor || []).map((p) => ({ area: k, old: p.old, new: p.new })))
      .concat((mco.items || []).concat(mclo.items || []).filter((it) => it.minor).map((it) => ({ area: 'coclo', old: it.old.id + ': ' + it.old.text, new: it.new.id + ': ' + it.new.text })));
    a.typo = { changed: minorAll.length > 0, optional: true, count: minorAll.length, old: minorAll.slice(0, 6).map((x) => x.old), new: minorAll.slice(0, 6).map((x) => x.new) };
    const lang = (c) => ((c || '').match(/^[A-Z]+\d+([A-Z]{2})/) || [])[1] || '';
    const warnings = [];
    if (lang(o.code) && lang(n.code) && (lang(o.code) === 'DV') !== (lang(n.code) === 'DV'))
      warnings.push(`The two versions are in different languages (${lang(o.code)} ↔ ${lang(n.code)}): comparing a translation gives wrong results. Compare versions in the same language.`);
    const which = (ol, nl) => (!ol.length && !nl.length ? 'either file' : !ol.length ? 'the signed (old) file' : 'the revised (new) file');
    const scanHint = /[a-z]{2,} (uisites|uirements|ectives|lish|ration)\b/i.test(o.allText || '') ? ' It looks like an OCR scan with missing letters: check its text, or use the original Word file.' : '';
    if (!coOK) warnings.push(`Could not read the course objectives (section D) in ${which(o.co, n.co)}, so they were not used to choose BM10/BM11 – please check the objectives by hand.${!o.co.length ? scanHint : ''}`);
    if (!cloOK) warnings.push(`Could not read the learning outcomes (section E) in ${which(o.clo, n.clo)}, so they were not used to choose BM10/BM11 – please check the outcomes by hand.${!o.clo.length ? scanHint : ''}`);
    const substantive = ['name', 'code', 'level', 'credits', 'total', 'comp', 'prereq', 'coclo', 'materials', 'weights', 'form', 'explain', 'schedule'];
    const changedAreas = substantive.filter((k) => a[k].changed);
    let decision, reason;
    const pct = (x) => Math.round(x * 100) + '%';
    if (mco.share >= 0.5 || mclo.share >= 0.5) {
      decision = 'BM10';
      const part = (m, lab) => (m.unknown ? `${lab} could not be compared` : `${lab} changed ${m.changedCount}/${m.total} (${pct(m.share)})`);
      reason = `${part(mco, 'Course objectives')}, ${part(mclo, 'learning outcomes')}; 50% or more → course update request (BM10).`;
    } else if (changedAreas.length) {
      decision = 'BM11';
      reason = `${changedAreas.length} item(s) changed (${changedAreas.map((k) => AREAS_EN[k]).join('; ')}); objectives/outcomes changed by less than 50% (CO ${mco.unknown ? 'not compared' : pct(mco.share)}, CLO ${mclo.unknown ? 'not compared' : pct(mclo.share)}) → course adjustment request (BM11).`;
    } else if (a.typo.changed) {
      decision = 'NONE';
      reason = `Only minor wording edits (${a.typo.count}) → usually no form needed; if the QA office asks for one, use BM11 row 15 "Sửa lỗi chính tả" (typo corrections).`;
    } else if (norm(o.allText) !== norm(n.allText) || o.allText !== n.allText) {
      decision = 'NONE';
      reason = Object.keys(other).length
        ? 'Changes only in sections not covered by the forms (' + Object.values(other).map((x) => x.label).join(', ') + ') or formatting → no BM10/BM11 needed.'
        : 'Formatting changes only → no BM10/BM11 needed.';
    } else {
      decision = 'NONE';
      reason = 'The two versions have the same content (formatting may differ) → no BM10/BM11 needed.';
    }
    return { areas: a, other, changedAreas, coShare: mco.share, cloShare: mclo.share, decision, reason, warnings };
  }

  // ---------- helpers for form values ----------
  function academicYear(sem) {
    const m = (sem || '').match(/(\d{2})\.(\d)/);
    if (!m) return '';
    const y = 2000 + parseInt(m[1], 10);
    return `${y}-${y + 1}`;
  }
  function today() {
    const d = new Date();
    return `ngày ${String(d.getDate()).padStart(2, '0')} tháng ${String(d.getMonth() + 1).padStart(2, '0')} năm ${d.getFullYear()}`;
  }
  function draftReason(cmp, newS, form) {
    const parts = cmp.changedAreas.filter((k) => k !== 'typo').map((k) => AREAS[k].toLowerCase());
    const base = `Rà soát, ${form === 'BM10' ? 'cập nhật' : 'điều chỉnh'} đề cương học phần ${newS.code || ''} theo Kế hoạch rà soát ĐCHP năm 2026 (KH 3328/KH-ĐHHS), hướng dẫn viết ĐCHP của P.KT-ĐBCL và yêu cầu chuẩn đầu ra tại Thông tư 54/2026/TT-BGDĐT`;
    return parts.length ? `${base}; nội dung thay đổi: ${parts.join(', ')}.` : base + '.';
  }
  function draftImpact(cmp) {
    const a = cmp.areas;
    if (!a.credits.changed && !a.total.changed && !a.comp.changed)
      return 'Không thay đổi số tín chỉ, tổng số tiết và số tiết sử dụng phòng học nên không phát sinh chi phí tổ chức giảng dạy. Tài liệu bắt buộc đã được kiểm tra với Thư viện. Áp dụng từ học kỳ ghi trên cho các lớp mở mới.';
    return 'Có thay đổi về tín chỉ/số tiết: cần Phòng Đào tạo Đại học và Phòng Tài chính – Kế toán xem xét kế hoạch và chi phí tổ chức giảng dạy.';
  }
  function bm25Row(cmp, oldS, newS, form, stt) {
    const changes = cmp.changedAreas.map((k) => AREAS[k]).join('; ');
    const p = newS.periods || [];
    return {
      STT: stt || 1, MSHP: oldS.code || newS.code, 'Tên học phần (tiếng Việt)': '', 'Tên học phần (tiếng Anh)': newS.title || '',
      'Tổng tiết': p[0] || '', 'Số tín chỉ': newS.credits || '', 'MSHP cập nhật': oldS.code !== newS.code ? newS.code : '',
      'Điều chỉnh': form === 'BM11' ? 'x' : '', 'Cập nhật': form === 'BM10' ? 'x' : '', 'Nội dung điều chỉnh/ cập nhật': changes,
      'Học kỳ áp dụng': newS.semester || '',
    };
  }

  // Rows for the chosen form from a comparison (only changed areas).
  function buildRows(cmp, form, opts) {
    opts = opts || {};
    const a = cmp.areas, rows = {};
    const idRange = (L) => (L.length ? `${L[0].split(':')[0]}–${L[L.length - 1].split(':')[0]}` : '');
    const keys11 = ['name', 'level', 'credits', 'total', 'comp', 'prereq', 'coclo', 'materials', 'weights', 'form', 'explain', 'schedule', 'code'].concat(opts.typo ? ['typo'] : []);
    if (form === 'BM10') {
      ['co', 'clo'].forEach((k) => {
        rows[k] = a[k].changed ? { old: a[k].old, new: a[k].new } : { old: [idRange(a[k].old) + ': giữ nguyên'], new: ['Không thay đổi'] };
      });
      keys11.filter((k) => k !== 'coclo' && a[k].changed).forEach((k) => (rows[k] = { old: a[k].old, new: a[k].new }));
    } else {
      keys11.filter((k) => a[k].changed).forEach((k) => (rows[k] = { old: a[k].old, new: a[k].new }));
    }
    // Table rows were read as "a | b | c": make them readable in the form.
    const pretty = (l) => String(l).replace(/^\s*\d+\.?\s*\|\s*/, '').replace(/\s*\|\s*/g, ' – ');
    Object.values(rows).forEach((r) => { r.old = r.old.map(pretty); r.new = r.new.map(pretty); });
    return rows;
  }

  // ---------- fill template ----------
  function setTextPreserve(t, value) {
    t.textContent = value;
    t.setAttributeNS(XMLNS, 'xml:space', 'preserve');
  }
  function plainPara(p) {
    if (!p) return;
    const doc = p.ownerDocument;
    let pPr = kids(p, 'pPr')[0];
    if (!pPr) { pPr = doc.createElementNS(W, 'w:pPr'); p.insertBefore(pPr, p.firstChild); }
    kids(pPr, 'jc').forEach((j) => pPr.removeChild(j));
    const jc = doc.createElementNS(W, 'w:jc'); jc.setAttributeNS(W, 'w:val', 'left');
    // jc must come late in pPr; append before rPr if present
    const rPrP = kids(pPr, 'rPr')[0];
    if (rPrP) pPr.insertBefore(jc, rPrP); else pPr.appendChild(jc);
    all(p, 'rPr').forEach((rPr) => { ['b', 'bCs'].forEach((n) => kids(rPr, n).forEach((x) => rPr.removeChild(x))); });
  }
  function replaceToken(doc, token, value, plain) {
    const ts = all(doc, 't').filter((t) => t.textContent.indexOf(token) >= 0);
    ts.forEach((t) => {
      if (plain) plainPara(closest(t, 'p'));
      const lines = String(value == null ? '' : value).split('\n');
      if (lines.length === 1) { setTextPreserve(t, t.textContent.split(token).join(lines[0])); return; }
      let p = t; while (p && p.localName !== 'p') p = p.parentNode;
      if (!p) { setTextPreserve(t, t.textContent.split(token).join(lines.join(' '))); return; }
      // clone paragraph per line
      const tpl = p.cloneNode(true);
      setTextPreserve(t, t.textContent.split(token).join(lines[0]));
      let last = p;
      for (let i = 1; i < lines.length; i++) {
        const c = tpl.cloneNode(true);
        all(c, 't').forEach((tt) => { if (tt.textContent.indexOf(token) >= 0) setTextPreserve(tt, tt.textContent.split(token).join(lines[i])); });
        last.parentNode.insertBefore(c, last.nextSibling);
        last = c;
      }
    });
  }
  function closest(el, name) { while (el && el.localName !== name) el = el.parentNode; return el; }

  async function fillForm(templateData, form, v, env) {
    const zip = await env.JSZip.loadAsync(templateData);
    const xml = await zip.file('word/document.xml').async('string');
    const doc = new env.DOMParser().parseFromString(xml, 'application/xml');
    const rowKeys = Object.keys(v.rows || {});
    // table rows: keep selected, remove others
    const tables13 = new Set();
    all(doc, 't').filter((t) => /\{\{O:([a-z]+)\}\}/.test(t.textContent)).forEach((t) => {
      const key = t.textContent.match(/\{\{O:([a-z]+)\}\}/)[1];
      const tr = closest(t, 'tr');
      if (!tr || !tr.parentNode) return;
      const keep = v.keepAll || rowKeys.indexOf(key) >= 0 || (form === 'BM10' && (key === 'co' || key === 'clo'));
      if (!keep) { const tbl = tr.parentNode; tbl.removeChild(tr); if (key !== 'co' && key !== 'clo') tables13.add(tbl); }
      else if (key !== 'co' && key !== 'clo') tables13.add(tr.parentNode);
    });
    // BM10: drop 1.3 table if it has only its two header rows left
    let note13 = '';
    if (form === 'BM10' && !v.keepAll) {
      tables13.forEach((tbl) => { if (kids(tbl, 'tr').length <= 2 && tbl.parentNode) { tbl.parentNode.removeChild(tbl); note13 = ' Không.'; } });
    }
    const R = v.rows || {};
    let keys = form === 'BM10' ? ['co', 'clo'].concat(rowKeys) : rowKeys;
    if (v.keepAll) all(doc, 't').forEach((t) => { const m = t.textContent.match(/\{\{O:([a-z]+)\}\}/); if (m && keys.indexOf(m[1]) < 0) keys.push(m[1]); });
    keys.forEach((k) => {
      const r = R[k] || { old: [], new: [] };
      const empty = v.keepAll ? '' : '—';
      replaceToken(doc, `{{O:${k}}}`, (r.old || []).join('\n') || empty, true);
      replaceToken(doc, `{{N:${k}}}`, (r.new || []).join('\n') || empty, true);
    });
    const simple = { TEN_HP: v.tenHP, MSHP: v.mshp, CTQL: v.ctql, HK: v.hk, NAMHOC: v.namhoc, KINH_GUI: v.kinhGui, LY_DO: v.lyDo, TAC_DONG: v.tacDong, NGAY: v.ngay, NGUOI_DE_NGHI: v.nguoiDeNghi, P13_NOTE: note13 };
    Object.keys(simple).forEach((k) => replaceToken(doc, `{{${k}}}`, simple[k] || ''));
    const out = new env.XMLSerializer().serializeToString(doc);
    zip.file('word/document.xml', out);
    return zip.generateAsync({ type: env.outputType || 'uint8array', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  return { parseDocx, compare, fillForm, buildRows, academicYear, today, draftReason, draftImpact, bm25Row, AREAS, AREAS_EN, jaccard, norm };
});
