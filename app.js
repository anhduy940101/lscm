/* UI for the BM10/BM11 working session: batch and single mode */
(function () {
  'use strict';
  const E = window.SyllabusEngine;
  const env = { JSZip: window.JSZip, DOMParser: window.DOMParser, XMLSerializer: window.XMLSerializer, outputType: 'blob' };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const AREAS = E.AREAS_EN;
  const BM10_LABELS = { co: '1.1. Mục tiêu HP', clo: '1.2. Chuẩn đầu ra HP' };
  const state = { oldFile: null, newFile: null, oldS: null, newS: null, cmp: null, batch: [], current: -1 };

  // ---------- helpers ----------
  function showErr(msg) { const e = $('err'); e.textContent = msg; e.style.display = msg ? 'block' : 'none'; }
  function loadTemplate(form) {
    const b64 = (window.FORM_TEMPLATES || {})[form];
    if (!b64) throw new Error('missing template ' + form);
    const bin = atob(b64), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }
  // Save a generated file: Claude artifact "downloads" capability when available, else a normal browser download.
  async function saveFile(name, blob) {
    let dl = null;
    if (window.claude && typeof window.claude.use === 'function') { try { dl = await window.claude.use('downloads'); } catch (e) { dl = null; } }
    if (dl) {
      try { await dl.save({ filename: name, data: blob }); return true; }
      catch (e) { if (e && e.code !== 'declined') showErr('Could not save the file (' + (e.code || e.message) + ').'); return false; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    return true;
  }
  const codeFromName = (name) => ((name || '').toUpperCase().match(/[A-Z]{2}\d{3}[A-Z]{2}\d{2}/) || [''])[0];
  const baseCode = (c) => ((c || '').match(/^[A-Z]+\d+/) || [''])[0];
  // Semester like "22.1A" or "26.2"; when the text in the file is unreadable (OCR), use the one in the file name.
  const semFromName = (name) => (((name || '').replace(/\.docx$/i, '').match(/(?:^|[^\d.])(\d{2}\.\d[A-Z]?)(?![\d])/i) || [])[1] || '');
  function fixMeta(s, file) {
    s.code = s.code || codeFromName(file.name);
    const fs = semFromName(file.name);
    if (fs && !/^\d{2}\.\d/.test(s.semester || '')) s.semester = fs;
    return s;
  }
  const decisionLabel = (d) => (d === 'BM10' ? 'BM10 · Update' : d === 'BM11' ? 'BM11 · Adjustment' : 'No form needed');
  const formFileName = (code, form, hk) => `${code ? code.replace(/[^\w.-]/g, '') + '_' : ''}${form}_${form === 'BM10' ? 'De nghi cap nhat' : 'De nghi dieu chinh'}${hk ? '_' + hk : ''}.docx`;
  const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  // Blank form = the same template with every field left empty (as in the official blank form).
  const BLANK = { tenHP: '', mshp: '', ctql: '', hk: '……..', namhoc: '20. . . - 20 . . .', kinhGui: '< Giám đốc chương trình (GĐCT) đang quản lý học phần, hoặc P.KT-ĐBCL nếu người đề nghị là GĐCT >', lyDo: '', tacDong: '', ngay: 'ngày . . . . tháng . . . . năm . . . .', nguoiDeNghi: '', rows: {} };
  const blankForm = async (form) => E.fillForm(loadTemplate(form), form, Object.assign({}, BLANK, { keepAll: true }), env);
  const P = window.FormPreview;
  { const st = document.createElement('style'); st.textContent = P.CSS; document.head.appendChild(st); }
  const kinhGui = (isGDCT) => (isGDCT ? 'Phòng Khảo thí – Đảm bảo chất lượng' : 'Giám đốc chương trình Logistics và Quản lý chuỗi cung ứng');
  // Values for a form from a comparison (what the preview starts with).
  function defaults(cmp, oldS, newS, form, isGDCT, keep) {
    keep = keep || {};
    return {
      tenHP: keep.tenHP || newS.title || oldS.title || '', mshp: keep.mshp || newS.code || oldS.code || '',
      ctql: keep.ctql || 'Logistics và Quản lý chuỗi cung ứng', hk: keep.hk || newS.semester || '',
      namhoc: keep.namhoc || E.academicYear(newS.semester) || newS.year || '', kinhGui: kinhGui(isGDCT),
      lyDo: E.draftReason(cmp, newS, form), tacDong: E.draftImpact(cmp), ngay: E.today(),
      nguoiDeNghi: keep.nguoiDeNghi || 'Đặng Huỳnh Anh Duy', rows: E.buildRows(cmp, form),
    };
  }
  async function filledDocx(form, v) {
    return E.fillForm(loadTemplate(form), form, Object.assign({}, v, { keepAll: true }), env);
  }

  function setupDrop(dropId, inputId, onFiles) {
    const drop = $(dropId), input = $(inputId);
    drop.addEventListener('click', () => input.click());
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); onFiles(Array.from(e.dataTransfer.files || [])); });
    input.addEventListener('change', () => { onFiles(Array.from(input.files || [])); input.value = ''; });
  }
  function filterDocx(files) {
    const ok = files.filter((f) => /\.docx$/i.test(f.name) && !/^~\$/.test(f.name) && f.size <= 15 * 1024 * 1024);
    const bad = files.filter((f) => ok.indexOf(f) < 0).map((f) => f.name);
    if (bad.length) showErr('Skipped (not .docx or too large): ' + bad.join(', ') + (bad.some((n) => /\.pdf$/i.test(n)) ? '. Scanned PDFs cannot be read yet: use the Word file that was signed.' : ''));
    else showErr('');
    return ok;
  }

  // File list inside a drop zone, each file with a ✕ to remove it (clicks do not open the file picker).
  function renderFiles(elId, dropId, files, onRemove) {
    const el = $(elId);
    $(dropId).classList.toggle('done', files.length > 0);
    if (!files.length) { el.innerHTML = ''; return; }
    el.innerHTML = `<div>${files.length} file(s)</div><ul class="flist">${files.map((f, i) => `<li><span>${esc(f.name)}</span><button type="button" class="xbtn" data-i="${i}" title="Remove this file" aria-label="Remove ${esc(f.name)}">✕</button></li>`).join('')}</ul>${files.length > 1 ? '<button type="button" class="clearall">Remove all</button>' : ''}`;
    el.querySelectorAll('.xbtn').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); onRemove(+b.dataset.i); }));
    const ca = el.querySelector('.clearall');
    if (ca) ca.addEventListener('click', (e) => { e.stopPropagation(); onRemove(-1); });
  }
  // Adding files keeps the ones already there; a file with the same name replaces the old one.
  const mergeFiles = (cur, add) => cur.filter((f) => !add.some((a) => a.name === f.name)).concat(add);
  // ---------- batch ----------
  const B = { oldFiles: [], newFiles: [] };
  async function parseAll(files, label) {
    const out = [];
    for (let i = 0; i < files.length; i++) {
      $('batchStatus').textContent = `Reading ${label} ${i + 1}/${files.length}: ${files[i].name}…`;
      try { const s = fixMeta(await E.parseDocx(await files[i].arrayBuffer(), env), files[i]); out.push({ file: files[i], s }); }
      catch (e) { out.push({ file: files[i], err: e.message, s: { code: codeFromName(files[i].name) } }); }
    }
    return out;
  }
  // Pair by exact course code first, then by base code (LG316DE01 ↔ LG316DI01), preferring the same language (DV vs DE/DI).
  const langGroup = (c) => (/DV\d*$/.test(c || '') ? 'VN' : 'EN');
  function pair(olds, news) {
    const usedO = new Set(), match = new Map();
    news.forEach((n, j) => { const i = olds.findIndex((x, k) => !usedO.has(k) && x.s.code && x.s.code === n.s.code); if (i >= 0) { usedO.add(i); match.set(j, { i }); } });
    news.forEach((n, j) => {
      if (match.has(j)) return;
      let c = olds.map((x, k) => k).filter((k) => !usedO.has(k) && baseCode(olds[k].s.code) && baseCode(olds[k].s.code) === baseCode(n.s.code));
      const same = c.filter((k) => langGroup(olds[k].s.code) === langGroup(n.s.code));
      if (same.length) c = same;
      if (!c.length) return;
      const note = c.length > 1 ? `${c.length} old versions share this code; ${olds[c[0]].file.name} was used. Please check.` : '';
      usedO.add(c[0]); match.set(j, { i: c[0], note });
    });
    const rows = news.map((n, j) => (match.has(j) ? { o: olds[match.get(j).i], n, note: match.get(j).note } : { o: null, n }));
    olds.forEach((o, i) => { if (!usedO.has(i)) rows.push({ o, n: null }); });
    return rows;
  }
  function clearResult() {
    state.current = -1; state.cmp = null;
    $('result').classList.add('hidden'); $('previewBox').innerHTML = '';
  }
  async function runBatch() {
    if (!B.oldFiles.length || !B.newFiles.length) {
      state.batch = []; clearResult(); renderBatch();
      $('batchStatus').textContent = B.oldFiles.length || B.newFiles.length ? 'Add files on both sides to compare.' : '';
      return;
    }
    clearResult();
    const olds = await parseAll(B.oldFiles, 'old version'), news = await parseAll(B.newFiles, 'new version');
    state.batch = pair(olds, news).map((r) => {
      if (!r.o || !r.n) return Object.assign(r, { status: !r.n ? 'No revised version' : 'No signed version' });
      if (r.o.err || r.n.err) return Object.assign(r, { status: 'Could not read file: ' + (r.o.err || r.n.err) });
      const cmp = E.compare(r.o.s, r.n.s);
      if (r.note) cmp.warnings = [r.note].concat(cmp.warnings || []);
      return Object.assign(r, { cmp, form: cmp.decision === 'NONE' ? null : cmp.decision });
    });
    state.batch.sort((a, b) => (!!b.cmp - !!a.cmp) || String((a.n || a.o).s.code).localeCompare(String((b.n || b.o).s.code)));
    const nCmp = state.batch.filter((r) => r.cmp).length;
    $('batchStatus').textContent = `Compared ${nCmp} pair(s).` + (nCmp ? ' The form for the first course is shown below; click "Preview / edit" on any row to see its form before downloading.' : '');
    renderBatch();
    // Show the first comparable course's form on the page straight away.
    const first = state.batch.findIndex((r) => r.cmp);
    if (first >= 0) openRow(first, true);
  }
  function renderBatch() {
    const rows = state.batch;
    const count = (d) => rows.filter((r) => r.cmp && r.cmp.decision === d).length;
    $('batchBox').innerHTML = rows.length ? `<p style="margin:10px 0 6px"><span class="badge BM10">BM10: ${count('BM10')}</span> <span class="badge BM11">BM11: ${count('BM11')}</span> <span class="badge NONE">No form: ${count('NONE')}</span></p>
      <div class="scroll"><table><tr><th>Course code</th><th>Course title</th><th>Result</th><th>CO</th><th>CLO</th><th>Changed items</th><th></th></tr>${rows
        .map((r, i) => {
          const s = (r.n || r.o).s, c = r.cmp;
          if (!c) return `<tr><td>${esc(s.code)}</td><td>${esc(s.title || (r.n || r.o).file.name)}</td><td colspan="5"><span class="badge ERR">!</span> ${esc(r.status)}</td></tr>`;
          const pct = (d) => `${d.changedCount}/${d.total}`;
          const warn = (c.warnings || []).map((w) => `<div class="warn">⚠ ${esc(w)}</div>`).join('');
          return `<tr data-i="${i}" class="${i === state.current ? 'sel' : ''}"><td class="small">${esc(r.o.s.code)}${r.o.s.code !== r.n.s.code ? ' → ' + esc(r.n.s.code) : ''}</td><td>${esc(r.n.s.title)}<div class="hint">${esc(r.o.s.semester || '?')} → ${esc(r.n.s.semester || '?')}</div></td><td><span class="badge ${c.decision}">${esc(decisionLabel(c.decision))}</span>${warn}</td><td class="small">${pct(c.areas.co.detail)}</td><td class="small">${pct(c.areas.clo.detail)}</td><td>${esc(c.changedAreas.map((k) => AREAS[k]).join('; ') || (c.areas.typo.changed ? 'Minor wording edits (' + c.areas.typo.count + ')' : '—'))}</td><td class="small"><button class="sec open" data-i="${i}">👁 Preview / edit</button> ${c.decision !== 'NONE' ? `<button class="sec one" data-i="${i}">⬇</button>` : ''}</td></tr>`;
        })
        .join('')}</table></div>` : '';
    $('batchBtns').classList.toggle('hidden', !rows.some((r) => r.cmp));
    $('batchBox').querySelectorAll('button.open').forEach((b) => b.addEventListener('click', () => openRow(+b.dataset.i)));
    $('batchBox').querySelectorAll('button.one').forEach((b) => b.addEventListener('click', () => downloadRow(+b.dataset.i)));
  }
  async function buildRowForm(r) {
    const form = r.form || r.cmp.decision;
    const v = r.values && r.valuesForm === form ? r.values : defaults(r.cmp, r.o.s, r.n.s, form, $('isGDCT').checked);
    return { blob: await filledDocx(form, v), name: formFileName(v.mshp || r.n.s.code, form, v.hk || r.n.s.semester) };
  }
  async function downloadRow(i) {
    try { const f = await buildRowForm(state.batch[i]); await saveFile(f.name, f.blob); } catch (e) { showErr('Could not create the form: ' + e.message); }
  }
  function bm25Rows() {
    return state.batch.filter((r) => r.cmp && (r.form || r.cmp.decision) !== 'NONE').map((r, i) => E.bm25Row(r.cmp, r.o.s, r.n.s, r.form || r.cmp.decision, i + 1));
  }
  function toCSV(rows) {
    if (!rows.length) return '';
    const head = Object.keys(rows[0]);
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    return '﻿' + [head.map(q).join(',')].concat(rows.map((r) => head.map((h) => q(r[h])).join(','))).join('\r\n');
  }
  function summaryRows() {
    return state.batch.map((r, i) => {
      const s = (r.n || r.o).s, c = r.cmp;
      return { No: i + 1, 'Old code': r.o ? r.o.s.code : '', 'New code': r.n ? r.n.s.code : '', 'Course title': s.title || '', 'Old file': r.o ? r.o.file.name : '', 'New file': r.n ? r.n.file.name : '',
        'Result': c ? (r.form || c.decision) : r.status, 'CO changed': c ? `${c.areas.co.detail.changedCount}/${c.areas.co.detail.total}` : '', 'CLO changed': c ? `${c.areas.clo.detail.changedCount}/${c.areas.clo.detail.total}` : '',
        'Changed items': c ? c.changedAreas.map((k) => AREAS[k]).join('; ') : '', 'Warnings': c ? (c.warnings || []).join(' ') : '', 'Reason': c ? c.reason : '' };
    });
  }
  async function downloadZip() {
    try {
      const zip = new window.JSZip();
      let n = 0;
      for (const r of state.batch) {
        if (!r.cmp || (r.form || r.cmp.decision) === 'NONE') continue;
        const f = await buildRowForm(r); zip.file(f.name, f.blob); n++;
      }
      const bm = bm25Rows();
      if (bm.length) zip.file('BM25_DS DCHP dieu chinh cap nhat.csv', toCSV(bm));
      zip.file('Tong hop so sanh DCHP.csv', toCSV(summaryRows()));
      const blob = await zip.generateAsync({ type: 'blob' });
      const ok = await saveFile(`BM10-BM11_${new Date().toISOString().slice(0, 10)}.zip`, blob);
      if (ok) $('batchStatus').textContent = `Created ${n} form(s) + BM25 + summary.`;
    } catch (e) { showErr('Could not create the zip file: ' + e.message); }
  }

  // ---------- single editor (also used for "Xem / sửa" of a batch row) ----------
  async function runSingle() {
    if (!state.oldFile || !state.newFile) return;
    try {
      const [ob, nb] = await Promise.all([state.oldFile.arrayBuffer(), state.newFile.arrayBuffer()]);
      state.oldS = await E.parseDocx(ob, env); state.newS = await E.parseDocx(nb, env);
      fixMeta(state.oldS, state.oldFile); fixMeta(state.newS, state.newFile);
      state.cmp = E.compare(state.oldS, state.newS); state.current = -1;
      renderDetail();
    } catch (e) { console.error(e); showErr('Could not read the file: ' + e.message); }
  }
  function openRow(i, noScroll) {
    const r = state.batch[i];
    state.current = i; state.oldS = r.o.s; state.newS = r.n.s; state.cmp = r.cmp;
    renderBatch();
    renderDetail(r.form || (r.cmp.decision === 'NONE' ? 'BM11' : r.cmp.decision));
    if (!noScroll) $('formCard').scrollIntoView({ behavior: 'smooth' });
  }
  function renderDetail(formOverride) {
    const c = state.cmp, n = state.newS, o = state.oldS;
    $('result').classList.remove('hidden');
    $('banner').className = 'banner ' + c.decision;
    $('decision').textContent = decisionLabel(c.decision);
    $('reason').innerHTML = esc(c.reason) + `<br><span style="opacity:.85;font-size:13px">${esc(o.code || '')} (${esc(o.semester || '?')}) → ${esc(n.code || '')} (${esc(n.semester || '?')})</span>`;
    $('warnBox').innerHTML = (c.warnings || []).map((w) => `<div class="err" style="display:block;margin-top:8px">⚠ ${esc(w)}</div>`).join('');
    const itemTable = (title, d) => {
      if (!d.detail || !d.detail.items.length) return '';
      const rows = d.detail.items.map((it) => `<tr><td class="small">${esc((it.old || it.new).id)}</td><td>${esc(it.old ? it.old.text + (it.old.plo ? ' (' + it.old.plo + ')' : '') : '—')}</td><td>${esc(it.new ? it.new.text + (it.new.plo ? ' (' + it.new.plo + ')' : '') : '—')}</td><td class="small">${it.changed ? '<span class="pill ch">changed</span>' : it.minor ? '<span class="pill same">minor edit</span>' : '<span class="pill same">unchanged</span>'}</td></tr>`).join('');
      return `<h3 style="font-size:14px;margin:6px 0 8px">${title}: ${d.detail.changedCount}/${d.detail.total} changed (${Math.round(d.share * 100)}%)</h3><div class="scroll"><table><tr><th>ID</th><th>Old</th><th>New</th><th></th></tr>${rows}</table></div>`;
    };
    $('cloBox').innerHTML = itemTable('Course objectives (CO)', c.areas.co) + itemTable('Course learning outcomes (CLO)', c.areas.clo);
    const keys = Object.keys(AREAS).filter((k) => c.areas[k] && c.areas[k].changed && k !== 'coclo' && k !== 'typo');
    $('areasBox').innerHTML = keys.length
      ? `<div class="scroll"><table><tr><th>Item</th><th>Old</th><th>New</th></tr>${keys.map((k) => `<tr><td>${esc(AREAS[k])}</td><td>${c.areas[k].old.map(esc).join('<br>') || '—'}</td><td>${c.areas[k].new.map(esc).join('<br>') || '—'}</td></tr>`).join('')}</table></div>`
      : '<p class="hint">No other changes besides objectives/outcomes.</p>';
    const others = Object.values(c.other);
    $('otherBox').innerHTML = (c.areas.typo.changed ? `<p class="hint">Minor wording edits: ${c.areas.typo.count} (not counted as changes; if needed, record them in BM11 row 15 "Sửa lỗi chính tả").</p>` : '') +
      (others.length ? `<h3 style="font-size:14px;margin:16px 0 8px">Changes in sections not covered by the forms <span class="hint">(mention them under Lý do if needed)</span></h3><ul class="hint">${others.map((x) => `<li><b>${esc(x.label)}</b>: ${x.nRemoved} line(s) removed, ${x.nAdded} added</li>`).join('')}</ul>` : '');
    $('form').value = formOverride || (c.decision === 'NONE' ? 'BM11' : c.decision);
    const r = state.current >= 0 ? state.batch[state.current] : null;
    renderPreview(r && r.values && r.valuesForm === $('form').value ? r.values : null);
    renderBM25();
  }
  function renderPreview(values, keepInfo) {
    const form = $('form').value;
    const v = values || defaults(state.cmp, state.oldS, state.newS, form, $('isGDCT').checked, keepInfo);
    $('previewBox').innerHTML = P.render(form, v);
    saveEdits();
  }
  function saveEdits() {
    if (state.current < 0) return;
    const r = state.batch[state.current];
    r.form = $('form').value; r.valuesForm = r.form; r.values = P.collect($('previewBox'));
  }
  async function downloadCurrent() {
    const form = $('form').value, v = P.collect($('previewBox'));
    try {
      const name = formFileName(v.mshp, form, v.hk);
      if (await saveFile(name, await filledDocx(form, v))) $('copied').textContent = 'Created ' + name;
    } catch (e) { console.error(e); showErr('Could not create the form: ' + e.message); }
  }
  function printPreview() {
    if (!$('previewBox').innerHTML) return;
    const area = $('printArea');
    area.innerHTML = $('previewBox').innerHTML;
    area.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));
    try { window.print(); }
    catch (e) { printFile(); }
    $('copied').textContent = 'If the print dialog does not appear, click "Print file (.html)", open the file and print it.';
  }
  function printFile() {
    const v = P.collect($('previewBox')), form = $('form').value;
    const name = formFileName(v.mshp, form, v.hk).replace(/\.docx$/, '.html');
    saveFile(name, new Blob([P.printableHTML($('previewBox'), name)], { type: 'text/html' }));
  }
  function summaryText() {
    const c = state.cmp, form = $('form').value;
    const label = c.decision === 'NONE' ? 'No form – format only' : form === 'BM10' ? 'BM10 – Update (CO/CLO ≥50%)' : 'BM11 – Adjustment';
    return `${label}. Compared with the signed version (${state.oldS.semester || '?'}): ${c.changedAreas.map((k) => AREAS[k]).join('; ') || 'formatting only'}. CO ${Math.round(c.coShare * 100)}%, CLO ${Math.round(c.cloShare * 100)}%.`;
  }

  // BM25 list for single mode (sessionStorage)
  const KEY = 'lscm_bm25_batch';
  const loadList = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch (e) { return state._list || []; } };
  const saveList = (b) => { state._list = b; try { sessionStorage.setItem(KEY, JSON.stringify(b)); } catch (e) { /* storage unavailable */ } };
  function renderBM25() {
    const b = loadList();
    $('bm25Box').innerHTML = b.length
      ? `<div class="scroll"><table><tr>${Object.keys(b[0]).map((h) => `<th>${esc(h)}</th>`).join('')}</tr>${b.map((r) => `<tr>${Object.values(r).map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table></div>`
      : 'No courses yet.';
  }
  function addBM25() {
    if (!state.cmp) return;
    const form = state.cmp.decision === 'NONE' ? 'NONE' : $('form').value;
    const b = loadList().filter((r) => r.MSHP !== (state.oldS.code || state.newS.code));
    b.push(E.bm25Row(state.cmp, state.oldS, state.newS, form, b.length + 1)); b.forEach((r, i) => (r.STT = i + 1)); saveList(b); renderBM25();
  }

  // ---------- wiring ----------
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === t));
    const batch = t.dataset.mode === 'batch';
    $('batchCard').classList.toggle('hidden', !batch); $('singleCard').classList.toggle('hidden', batch);
  }));
  const showBatchFiles = (key, nameId, dropId) => renderFiles(nameId, dropId, B[key], (i) => {
    B[key] = i < 0 ? [] : B[key].filter((_, k) => k !== i);
    showBatchFiles(key, nameId, dropId); runBatch();
  });
  const showSingleFile = (key, nameId, dropId) => renderFiles(nameId, dropId, state[key] ? [state[key]] : [], () => {
    state[key] = null; showSingleFile(key, nameId, dropId); clearResult();
  });
  setupDrop('dropOldB', 'fileOldB', (fs) => { const ok = filterDocx(fs); if (!ok.length) return; B.oldFiles = mergeFiles(B.oldFiles, ok); showBatchFiles('oldFiles', 'nameOldB', 'dropOldB'); runBatch(); });
  setupDrop('dropNewB', 'fileNewB', (fs) => { const ok = filterDocx(fs); if (!ok.length) return; B.newFiles = mergeFiles(B.newFiles, ok); showBatchFiles('newFiles', 'nameNewB', 'dropNewB'); runBatch(); });
  setupDrop('dropOld', 'fileOld', (fs) => { const ok = filterDocx(fs.slice(0, 1)); if (!ok.length) return; state.oldFile = ok[0]; showSingleFile('oldFile', 'nameOld', 'dropOld'); runSingle(); });
  setupDrop('dropNew', 'fileNew', (fs) => { const ok = filterDocx(fs.slice(0, 1)); if (!ok.length) return; state.newFile = ok[0]; showSingleFile('newFile', 'nameNew', 'dropNew'); runSingle(); });
  const infoKeep = () => { const v = P.collect($('previewBox')); return { tenHP: v.tenHP, mshp: v.mshp, ctql: v.ctql, hk: v.hk, namhoc: v.namhoc, nguoiDeNghi: v.nguoiDeNghi }; };
  $('form').addEventListener('change', () => { renderPreview(null, infoKeep()); if (state.current >= 0) renderBatch(); });
  $('isGDCT').addEventListener('change', () => { const el = $('previewBox').querySelector('[data-f=kinhGui]'); if (el) el.textContent = kinhGui($('isGDCT').checked); saveEdits(); });
  $('previewBox').addEventListener('input', saveEdits);
  $('btnPrint').addEventListener('click', printPreview);
  $('btnPrintFile').addEventListener('click', printFile);
  $('btnReset').addEventListener('click', () => renderPreview(null));
  $('btnBlank10').addEventListener('click', () => blankForm('BM10').then((b) => saveFile(formFileName('', 'BM10'), b)));
  $('btnBlank11').addEventListener('click', () => blankForm('BM11').then((b) => saveFile(formFileName('', 'BM11'), b)));
  $('btnDownload').addEventListener('click', downloadCurrent);
  $('btnBM25').addEventListener('click', addBM25);
  $('btnCSV').addEventListener('click', () => { const b = loadList(); if (b.length) saveFile('BM25_DS DCHP dieu chinh cap nhat.csv', new Blob([toCSV(b)], { type: 'text/csv' })); });
  $('btnClear').addEventListener('click', () => { saveList([]); renderBM25(); });
  $('btnZip').addEventListener('click', downloadZip);
  $('btnBatchCSV').addEventListener('click', () => saveFile('Tong hop so sanh DCHP.csv', new Blob([toCSV(summaryRows())], { type: 'text/csv' })));
  $('btnCopy').addEventListener('click', async () => {
    const t = summaryText();
    try { await navigator.clipboard.writeText(t); $('copied').textContent = 'Copied: ' + t; } catch (e) { $('copied').textContent = t; }
  });
  renderBM25();
})();
