/* Teaching hours (chấm công giờ giảng): class list with the weekly schedule, one log entry per session, totals per lecturer.
   Data is kept in this browser and, once the Apps Script is connected, in the "Teaching classes" and "Teaching log" tabs
   of the private Google Sheet. Nothing typed here is published on the site. To add a semester, extend SEMS. */
(function () {
  'use strict';
  const SEMS = ['2631', '2632', '2633'];
  const DAYS = ['', 'Mon (T2)', 'Tue (T3)', 'Wed (T4)', 'Thu (T5)', 'Fri (T6)', 'Sat (T7)', 'Sun (CN)'];
  const KIND = { taught: 'Taught (Dạy)', makeup: 'Make-up (Dạy bù)', off: 'Cancelled (Nghỉ)' };
  const PILL = { taught: 'OK', makeup: 'Check', off: 'Revise' };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const num = (x) => { const n = parseFloat(String(x == null ? '' : x).replace(',', '.')); return isFinite(n) && n >= 0 ? n : 0; };
  const f1 = (n) => String(Math.round(n * 100) / 100);
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const dmy = (s) => (/^\d{4}-\d\d-\d\d$/.test(s) ? s.split('-').reverse().join('/') : s || '—');
  const iso = (s) => { const m = String(s || '').trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : String(s || '').trim(); };
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const KEY = (s) => 'cmsHours:' + s;
  const st = { sem: SEMS.includes((window.ORIGINAL_SYLLABI || {}).semester) ? window.ORIGINAL_SYLLABI.semester : SEMS[0], sub: 'classes', month: '', who: '', edit: null, check: null, undo: null, busy: false, d: null, armed: '' };

  // ---------- data ----------
  const cls = (c) => ({ id: String(c.id || uid()), code: String(c.code || '').trim().toUpperCase(), title: String(c.title || ''), group: String(c.group || ''), lecturer: String(c.lecturer || '').trim(), day: +c.day || 0, time: String(c.time || ''), room: String(c.room || ''), start: iso(c.start), planned: num(c.planned), per: num(c.per), coef: c.coef === '' || c.coef == null ? 1 : num(c.coef), note: String(c.note || '') });
  const ses = (x) => ({ id: String(x.id || uid()), cid: String(x.cid || ''), date: iso(x.date), kind: KIND[x.kind] ? x.kind : 'taught', periods: num(x.periods), by: String(x.by || '').trim(), note: String(x.note || '') });
  // First use: HK 2632 starts from the course–lecturer list already on the site; other semesters start empty.
  function seed(sem) {
    const R = window.INFORCE_RUBRICS;
    const list = R && String(R.semester).includes(sem) ? R.courses : [];
    return { classes: list.map((c) => cls({ id: sem + '-' + c.code, code: c.code, title: c.title, lecturer: c.lecturer, planned: 45, per: 3 })), log: [], rev: '', dirty: false };
  }
  function norm(d) {
    const classes = (d.classes || []).map(cls), ids = new Set(classes.map((c) => c.id));
    return { classes, log: (d.log || []).map(ses).filter((x) => ids.has(x.cid)), rev: d.rev || '', dirty: !!d.dirty };
  }
  function open(sem) { st.sem = sem; const s = read(KEY(sem), null); st.d = s ? norm(s) : seed(sem); st.edit = st.check = st.undo = null; st.month = st.who = ''; }
  function store() { try { localStorage.setItem(KEY(st.sem), JSON.stringify(st.d)); return true; } catch (e) { return false; } }
  function change(text, fn) {
    const before = JSON.stringify(st.d);
    fn(); st.d.dirty = true; st.undo = before;
    const ok = store(); render();
    status(ok ? 'ok' : 'err', ok ? '✓ ' + text : '✗ This browser does not allow saving. Use Backup before closing the page.');
  }
  const C = (id) => st.d.classes.find((c) => c.id === id);
  const who = (x) => x.by || (C(x.cid) || {}).lecturer || '(no lecturer)';
  const inMonth = (x) => !st.month || x.date.slice(0, 7) === st.month;
  function tally(L) {
    const t = { done: 0, off: 0, makeup: 0 };
    L.forEach((x) => { if (x.kind === 'off') t.off += x.periods; else { t.done += x.periods; if (x.kind === 'makeup') t.makeup += x.periods; } });
    t.owed = Math.max(0, t.off - t.makeup); return t;
  }
  const ofClass = (id) => st.d.log.filter((x) => x.cid === id);
  /* Periods go to the person who taught (substitutes included); planned, remaining and owed stay with the lecturer in charge. */
  function summary() {
    const m = {}, get = (n) => m[n] || (m[n] = { name: n, classes: 0, planned: 0, sessions: 0, done: 0, conv: 0, left: 0, owed: 0 });
    st.d.classes.forEach((c) => {
      const r = get(c.lecturer || '(no lecturer)'), t = tally(ofClass(c.id));
      r.classes++; r.planned += c.planned; r.left += Math.max(0, c.planned - t.done); r.owed += t.owed;
    });
    st.d.log.filter((x) => x.kind !== 'off' && inMonth(x)).forEach((x) => { const r = get(who(x)); r.sessions++; r.done += x.periods; r.conv += x.periods * C(x.cid).coef; });
    return Object.values(m).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }
  function people() {
    const s = new Set(read('cmsStaff', []).map((x) => x.name));
    (window.CMS_DATASETS || []).forEach((d) => d.courses.forEach((c) => c.owner && s.add(c.owner)));
    ((window.INFORCE_RUBRICS || {}).courses || []).forEach((c) => c.lecturer && s.add(c.lecturer));
    st.d.classes.forEach((c) => c.lecturer && s.add(c.lecturer)); st.d.log.forEach((x) => x.by && s.add(x.by));
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'vi'));
  }
  function courses() {
    const m = {};
    (window.CMS_DATASETS || []).forEach((d) => d.courses.forEach((c) => { m[c.code] = c.title; }));
    ((window.ORIGINAL_SYLLABI || {}).files || []).forEach((f) => { m[f.code] = f.title; });
    return m;
  }

  // ---------- skills matrix (ma trận kỹ năng) ----------
  /* Scores 0–5 per lecturer and course. They are personal, so they are never part of this public code: they come from the
     Apps Script (property SKILLS_SHEET_ID) or a CSV file, and stay in this browser. */
  const LEVEL = ['Cannot teach yet (không dạy được)', 'Basic (cơ bản)', 'Average (trung bình)', 'Good (khá)', 'Strong (tốt)', 'Expert (chuyên sâu)'];
  const TONE = (n) => (n == null ? '' : n >= 4 ? 'ok' : n === 3 ? 'check' : 'fix');
  let SK = null;
  function parseCsv(t) {
    const out = []; let row = [], cell = '', q = false; t = t.replace(/^\ufeff/, '');
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); out.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    row.push(cell); out.push(row); return out;
  }
  function skills(rows, link) {
    const t = (x) => String(x == null ? '' : x).normalize('NFC').trim();
    const h = rows.findIndex((r) => /^mã môn/i.test(t(r[0]))); if (h < 0) throw new Error('No header row starting with "Mã môn học" was found.');
    const H = rows[h].map(t), cols = H.map((n, i) => ({ n, i })).filter((x) => x.i > 0 && x.n && !/^(tên môn|ghi chú)/i.test(x.n));
    const list = [];
    for (const r of rows.slice(h + 1)) {
      if (!/^LG\d{3}/i.test(t(r[0]))) { if (list.length) break; continue; }
      list.push({ code: t(r[0]).toUpperCase(), title: t(r[H.findIndex((x) => /^tên môn/i.test(x))]), note: t(r[H.findIndex((x) => /^ghi chú/i.test(x))]), score: cols.map((c) => { const v = t(r[c.i]); return /^[0-5]$/.test(v) ? +v : null; }) });
    }
    if (!cols.length || !list.length) throw new Error('No lecturers or courses were found in the matrix.');
    return { people: cols.map((c) => c.n), courses: list, link: link || '', at: today() };
  }
  // The matrix uses given names (Duy, Lan…). Match one to a full name only when exactly one lecturer has it.
  function full(short) {
    const low = short.toLowerCase(), hit = people().filter((n) => n.toLowerCase() === low || n.toLowerCase().split(/\s+/).pop() === low).filter((n) => n.includes(' '));
    return hit.length === 1 ? hit[0] : short;
  }
  // DV, DE and DI versions share one row: the matrix lists each course once.
  const skillRow = (code) => SK && (SK.courses.find((c) => c.code === code) || SK.courses.find((c) => c.code.slice(0, 5) === String(code).slice(0, 5)));
  function scoreOf(code, name) {
    const r = skillRow(code); if (!r || !name) return null;
    const i = SK.people.findIndex((p) => full(p) === name || p === name); return i < 0 ? null : r.score[i];
  }
  const english = (code) => /^LG\d{3}D[EI]/.test(code);
  function skillNote(c) {
    if (!SK || !c.lecturer) return '';
    const n = scoreOf(c.code, c.lecturer);
    if (n == null) return `<div class="hint">${skillRow(c.code) ? 'no skill score' : 'course not in skills matrix'}</div>`;
    return `<div><span class="pi ${TONE(n)}" title="${LEVEL[n]}">skill ${n}/5</span>${n < 3 ? ' <span class="warn">below 3</span>' : n < 4 && english(c.code) ? ' <span class="warn">DE: 4–5 preferred</span>' : ''}</div>`;
  }
  function suggest(code) {
    code = String(code || '').trim().toUpperCase(); if (!code) return '';
    if (!SK) return '<p class="hint">Load the skills matrix to see who can teach this course.</p>';
    const r = skillRow(code); if (!r) return `<p class="hint">${esc(code)} is not in the skills matrix.</p>`;
    const load = {}; st.d.classes.forEach((c) => { if (!st.edit || c.id !== st.edit.id) load[c.lecturer] = (load[c.lecturer] || 0) + c.planned; });
    const L = SK.people.map((p, i) => ({ n: full(p), s: r.score[i] })).filter((x) => x.s >= 3).sort((a, b) => b.s - a.s || (load[a.n] || 0) - (load[b.n] || 0));
    return `<p class="hint" style="margin:12px 0 6px">Suggested lecturers (skill 3 or higher${english(code) ? '; 4–5 preferred for DE / FIATA classes' : ''}), with periods already planned in HK ${st.sem}:</p>
      <div class="btns" style="margin:0">${L.map((x) => `<button class="sec" data-pick="${esc(x.n)}" style="padding:5px 10px"><span class="pi ${TONE(x.s)}">${x.s}</span> ${esc(x.n)} <span class="hint">${f1(load[x.n] || 0)}</span></button>`).join('') || '<span class="hint">Nobody scores 3 or higher, or the row is still empty.</span>'}</div>${r.note ? `<p class="hint">Note in the matrix: ${esc(r.note)}</p>` : ''}`;
  }
  // The matrix as last loaded is kept in "orig", so only the cells changed here are written back to the Sheet.
  const copySkills = (s) => ({ people: s.people.slice(), courses: JSON.parse(JSON.stringify(s.courses)) });
  function loadSkills() { const s = read('cmsSkills', null); if (s && !s.orig) s.orig = copySkills(s); return s; }
  function keepSkills() { try { localStorage.setItem('cmsSkills', JSON.stringify(SK)); return true; } catch (e) { return false; } }
  function skillEdits() {
    const O = SK.orig, cells = [];
    SK.courses.forEach((c) => {
      const o = O.courses.find((x) => x.code === c.code);
      SK.people.forEach((p, i) => { const k = O.people.indexOf(p), from = o && k >= 0 ? o.score[k] : null; if (from !== c.score[i]) cells.push({ code: c.code, person: p, from, to: c.score[i] }); });
      if (((o && o.note) || '') !== c.note) cells.push({ code: c.code, person: '', from: (o && o.note) || '', to: c.note });
    });
    return { cells, courses: SK.courses.filter((c) => !O.courses.some((x) => x.code === c.code)).map((c) => ({ code: c.code, title: c.title })), people: SK.people.filter((p) => !O.people.includes(p)) };
  }
  const editCount = () => { const e = skillEdits(); return e.cells.length + e.courses.length + e.people.length; };
  const pendingText = () => { const n = editCount(); return n ? `<span class="warn">● ${n} change(s) kept in this browser, not in the Google Sheet yet.</span>` : `✓ No changes since the matrix was loaded (${dmy(SK.at)}).`; };
  const readyCell = (c) => { const n = c.score.filter((x) => x >= 3).length; return c.score.every((x) => x == null) ? '<span class="hint">not scored</span>' : n < 2 ? `<span class="sp sevH">${n}</span>` : n; };
  function vSkills() {
    const top = `<div class="btns" style="margin:0 0 12px">${SK ? '<button id="skPush">↑ Save to Sheet</button>' : ''}<button class="${SK ? 'sec' : ''}" id="skPull">↓ Load from Sheet</button><button class="sec" id="skCsv">Load file (.csv)</button><input type="file" id="skFile" accept=".csv,.txt">${SK ? '<button class="sec" id="skSave">⬇ Download (.csv)</button>' : ''}${SK && /^https:\/\/docs\.google\.com\//.test(SK.link) ? `<a class="hint" style="align-self:center" href="${esc(SK.link)}" target="_blank" rel="noopener">Open Google Sheet ↗</a>` : ''}</div>`;
    if (!SK) return `${top}<p class="hint">The skills matrix (ma trận kỹ năng) is not loaded in this browser. Scores are private: they are read from your Google Sheet and never published on the site.</p>`;
    const used = new Set(st.d.classes.map((c) => { const r = skillRow(c.code); return r ? r.code + '|' + c.lecturer : ''; }));
    const isNew = (c) => !SK.orig.courses.some((x) => x.code === c.code);
    return `${top}<p class="hint">Choose a score in any cell (chọn điểm ngay trong ô); it is saved in this browser at once. A blue outline marks who teaches the course in HK ${st.sem}.</p><p class="hint" id="skPending">${pendingText()}</p>
      <div class="scroll"><table><tr><th>Course</th>${SK.people.map((p, i) => `<th title="${esc(full(p))}">${esc(p)}${SK.orig.people.includes(p) ? '' : ` <button class="sec" data-skdelp="${i}" aria-label="Remove ${esc(p)}" style="padding:0 6px">×</button>`}</th>`).join('')}<th>Can teach (≥ 3)</th><th>Note (ghi chú)</th></tr>
      ${SK.courses.map((c, r) => `<tr><td><b>${esc(c.code)}</b>${isNew(c) ? ` <button class="sec" data-skdelc="${r}" aria-label="Remove ${esc(c.code)}" style="padding:0 6px">×</button>` : ''}<div class="hint">${esc(c.title)}</div></td>${c.score.map((x, i) => `<td style="text-align:center${used.has(c.code + '|' + full(SK.people[i])) ? ';box-shadow:inset 0 0 0 2px var(--accent)' : ''}"><select class="pi ${TONE(x)}" data-sk="${r},${i}" aria-label="${esc(c.code)}, ${esc(SK.people[i])}" style="width:52px;padding:3px 4px">${[null, 0, 1, 2, 3, 4, 5].map((n) => `<option value="${n == null ? '' : n}" ${n === x ? 'selected' : ''}>${n == null ? '–' : n}</option>`).join('')}</select></td>`).join('')}<td data-skn="${r}">${readyCell(c)}</td><td style="min-width:170px"><input type="text" data-sknote="${r}" aria-label="Note for ${esc(c.code)}" value="${esc(c.note)}"></td></tr>`).join('')}</table></div>
      <div class="grid" style="margin-top:14px;align-items:end">
        <div><label for="skCode">Add a course (thêm môn)</label><input type="text" id="skCode" list="hrsCourses" placeholder="LG301DE01"></div><div><label for="skTitle">Title</label><input type="text" id="skTitle"></div><div><button class="sec" id="skAddC">＋ Add course</button></div>
        <div><label for="skName">Add a lecturer (thêm giảng viên)</label><input type="text" id="skName" list="hrsPeople" placeholder="Nguyễn Văn A"></div><div><button class="sec" id="skAddP">＋ Add lecturer</button></div>
      </div>
      <p class="hint" style="margin-top:10px">${LEVEL.map((t, i) => `${i} = ${t}`).join(' · ')}. Assign lecturers with 3 or higher; prefer 4–5 for DE (FIATA) classes. A dash means no score yet.</p>`;
  }
  function setSkills(rows, link, text) {
    const s = skills(rows, link); s.orig = copySkills(s); SK = s; keepSkills();
    st.undo = null; render(); status('ok', text || `✓ Skills matrix loaded: ${SK.courses.length} courses, ${SK.people.length} lecturers.`);
  }
  function wireSkills(v, on) {
    const each = (k, ev, fn) => v.querySelectorAll(`[data-${k}]`).forEach((e) => e.addEventListener(ev, () => fn(e, e.getAttribute('data-' + k))));
    const kept = () => { const ok = keepSkills(); $('skPending').innerHTML = pendingText(); if (!ok) status('err', '✗ This browser does not allow saving. Use Download before closing the page.'); };
    const redraw = (text) => { const ok = keepSkills(); st.undo = null; render(); status(ok ? 'ok' : 'err', ok ? '✓ ' + text : '✗ This browser does not allow saving. Use Download before closing the page.'); };
    each('sk', 'change', (e, k) => { const [r, i] = k.split(',').map(Number), c = SK.courses[r]; c.score[i] = e.value === '' ? null : +e.value; e.className = 'pi ' + TONE(c.score[i]); v.querySelector(`[data-skn="${r}"]`).innerHTML = readyCell(c); kept(); });
    each('sknote', 'change', (e, r) => { SK.courses[+r].note = e.value.trim(); kept(); });
    each('skdelc', 'click', (e, r) => { const c = SK.courses.splice(+r, 1)[0]; redraw(`${c.code} removed.`); });
    each('skdelp', 'click', (e, i) => { const p = SK.people.splice(+i, 1)[0]; SK.courses.forEach((c) => c.score.splice(+i, 1)); redraw(`${p} removed.`); });
    on('skCode', (e) => { const t = courses()[e.target.value.trim().toUpperCase()]; if (t) $('skTitle').value = t; }, 'change');
    on('skAddC', () => {
      const code = val('skCode').toUpperCase();
      if (!/^LG\d{3}/.test(code)) { status('err', '✗ Type a course code such as LG301DE01.'); return; }
      if (SK.courses.some((c) => c.code === code)) { status('err', `✗ ${code} is already in the matrix.`); return; }
      SK.courses.push({ code, title: val('skTitle') || courses()[code] || '', note: '', score: SK.people.map(() => null) }); redraw(`${code} added as the last row. Fill in the scores.`);
    });
    on('skAddP', () => {
      const name = val('skName').normalize('NFC'), low = name.toLowerCase();
      if (!name || /^(tên môn|ghi chú|mã môn)/i.test(name)) { status('err', '✗ Type the lecturer\'s name.'); return; }
      if (SK.people.some((p) => p.toLowerCase() === low || full(p).toLowerCase() === low)) { status('err', `✗ ${name} is already in the matrix.`); return; }
      SK.people.push(name); SK.courses.forEach((c) => c.score.push(null)); redraw(`${name} added as the last column. Fill in the scores.`);
    });
    const replace = (id) => !SK || !editCount() || armed(id, 'Loading replaces the matrix changes that are only in this browser. Click the same button again within 10 seconds to continue.');
    on('skPull', () => { if (replace('skPull')) run(async () => { const j = await sheet('skills'); setSkills(j.rows, j.link); }); });
    on('skCsv', () => { if (replace('skCsv')) $('skFile').click(); });
    on('skFile', async (e) => { const f = e.target.files[0]; if (!f) return; try { setSkills(parseCsv(await f.text()), SK && SK.link); } catch (err) { status('err', '✗ Could not read this file: ' + err.message); } }, 'change');
    on('skSave', () => save(`Ma_tran_ky_nang_${today()}.csv`, csv([['Mã môn học', 'Tên môn học (Tiếng Việt)'].concat(SK.people, 'Ghi chú')].concat(SK.courses.map((c) => [c.code, c.title].concat(c.score, c.note)))), 'text/csv;charset=utf-8'));
    on('skPush', () => run(async () => {
      const e = skillEdits(); if (!editCount()) { status('ok', '✓ Nothing to save: the matrix has no changes.'); return; }
      const j = await sheet('saveSkills', e), n = j.conflicts.length;
      setSkills(j.rows, j.link, `✓ ${j.saved} cell(s) saved to the Google Sheet.`);
      if (n) status('warn', `${j.saved} cell(s) saved. ${n} not saved because someone changed them in the Sheet meanwhile; the Sheet's value is shown: ${j.conflicts.join('; ')}.`);
    }));
  }

  // ---------- view ----------
  const inp = (id, label, val, attr) => `<div><label for="${id}">${label}</label><input id="${id}" value="${esc(val)}" ${attr || 'type="text"'}></div>`;
  const sel = (id, label, opts, val) => `<div><label for="${id}">${label}</label><select id="${id}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
  function render() {
    const v = $('viewHours'); if (!v) return;
    const d = st.d, S = summary(), T = tally(d.log), plan = d.classes.reduce((a, c) => a + c.planned, 0);
    const left = d.classes.reduce((a, c) => a + Math.max(0, c.planned - tally(ofClass(c.id)).done), 0), owed = S.reduce((a, r) => a + r.owed, 0);
    const kpi = (k, val, t) => `<div class="kpi ${k}"><div class="v">${val}</div><div class="k">${t}</div></div>`;
    v.innerHTML = `<section class="card">
      <h2>Teaching hours · HK ${st.sem} (Chấm công giờ giảng)</h2>
      <p class="hint">List each class once, then click <b>✓ Check in</b> after every session. Unit: teaching periods (tiết). Entries are saved in this browser as you type them in; use <b>Save to Sheet</b> to keep them in your private Google Sheet and open them on another computer. Nothing here is published on the site.</p>
      <div class="toolbar">
        <nav class="tabs" style="margin:0" aria-label="Semester">${SEMS.map((s) => `<button class="tab ${s === st.sem ? 'on' : ''}" data-hsem="${s}">HK ${s}</button>`).join('')}</nav>
        <div class="btns" style="margin:0"><button id="hrsPush">↑ Save to Sheet</button><button class="sec" id="hrsPull">↓ Load from Sheet</button><button class="sec" id="hrsBackup">⬇ Backup (.json)</button><button class="sec" id="hrsRestore">Restore</button><input type="file" id="hrsFile" accept=".json"></div>
      </div>
      <p class="hint" style="margin:10px 0 0">${d.dirty ? '<span class="warn">● Changes not saved to the Sheet yet.</span>' : d.rev ? '✓ Same as the last copy saved to or loaded from the Sheet.' : 'Not saved to the Sheet yet.'}</p>
      <div id="hrsStatus" class="sndStatus" role="status" aria-live="polite" hidden></div>
      <div class="kpis">${kpi('', d.classes.length, 'Classes')}${kpi('', f1(plan), 'Planned periods')}${kpi('cOk', f1(T.done), 'Taught (đã dạy)')}${kpi('', f1(left), 'Remaining (còn lại)')}${kpi(owed ? 'cRev' : '', f1(owed), 'Make-up owed (cần dạy bù)')}</div>
    </section>
    <nav class="tabs">${[['classes', 'Classes & schedule'], ['log', `Session log (${d.log.length})`], ['sum', 'Totals per lecturer'], ['skills', 'Skills matrix (Ma trận kỹ năng)']].map(([k, t]) => `<button class="tab ${st.sub === k ? 'on' : ''}" data-hsub="${k}">${t}</button>`).join('')}</nav>
    <section class="card">${({ classes: vClasses, log: vLog, sum: vSum, skills: vSkills })[st.sub](S)}</section>
    <datalist id="hrsPeople">${people().map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    <datalist id="hrsCourses">${Object.entries(courses()).map(([c, t]) => `<option value="${esc(c)}">${esc(t)}</option>`).join('')}</datalist>`;
    wire(v);
  }
  function vClasses() {
    const L = st.d.classes.slice().sort((a, b) => (a.day || 9) - (b.day || 9) || a.time.localeCompare(b.time) || a.code.localeCompare(b.code));
    const others = SEMS.filter((s) => s !== st.sem && (read(KEY(s), null) || seed(s)).classes.length);
    return `<div class="btns" style="margin:0 0 12px"><button id="hrsNew">＋ Add class</button>${!L.length ? others.map((s) => `<button class="sec" data-hcopy="${s}">Copy class list from HK ${s}</button>`).join('') : ''}</div>
      ${st.edit ? form() : ''}${st.check ? checkForm() : ''}
      ${L.length ? `<div class="scroll"><table><tr><th>Class</th><th>Lecturer</th><th>Schedule</th><th>Taught / planned</th><th>Owed</th><th></th></tr>${L.map((c) => {
        const t = tally(ofClass(c.id)), p = c.planned ? Math.min(1, t.done / c.planned) : 0;
        return `<tr><td><b>${esc(c.code)}</b>${c.group ? ' · ' + esc(c.group) : ''}<div class="hint">${esc(c.title)}</div>${c.note ? `<div class="hint">${esc(c.note)}</div>` : ''}</td><td>${esc(c.lecturer || '—')}${skillNote(c)}</td>
          <td>${c.day || c.time ? esc([DAYS[c.day], c.time].filter(Boolean).join(' · ')) : '<span class="hint">not set</span>'}<div class="hint">${esc(c.room)}${c.start ? (c.room ? ' · ' : '') + 'from ' + dmy(c.start) : ''}</div></td>
          <td class="small"><div class="bar"><span class="hi" style="width:${Math.round(p * 100)}%"></span></div><b>${f1(t.done)}</b> / ${f1(c.planned)}${t.done > c.planned ? `<div class="warn">${f1(t.done - c.planned)} over plan</div>` : ''}${c.coef !== 1 ? `<div class="hint">coefficient ${f1(c.coef)}</div>` : ''}</td>
          <td>${t.owed ? `<span class="sp sevH">${f1(t.owed)}</span>` : '—'}</td>
          <td class="small"><button data-hcheck="${esc(c.id)}">✓ Check in</button> <button class="sec" data-hedit="${esc(c.id)}">Edit</button></td></tr>`;
      }).join('')}</table></div>` : `<p class="hint">No classes in HK ${st.sem} yet. Click <b>Add class</b>.</p>`}`;
  }
  function form() {
    const c = st.edit;
    return `<div class="card" id="hrsForm" style="background:#fbfcfd"><h2>${C(c.id) ? 'Edit class' : 'Add class'}</h2><div class="grid">
      ${inp('hcCode', 'Course code', c.code, 'type="text" list="hrsCourses"')}${inp('hcTitle', 'Title', c.title)}${inp('hcGroup', 'Class / group (lớp)', c.group)}${inp('hcLect', 'Lecturer in charge', c.lecturer, 'type="text" list="hrsPeople"')}
      ${sel('hcDay', 'Day', DAYS.map((t, i) => [i, t || '— not set —']), c.day)}${inp('hcTime', 'Time or periods', c.time, 'type="text" placeholder="Tiết 1–3 or 07:00–09:30"')}${inp('hcRoom', 'Room / campus', c.room)}${inp('hcStart', 'First session', c.start, 'type="date"')}
      ${inp('hcPlan', 'Planned periods (tổng số tiết)', c.planned, 'type="number" min="0" step="0.5"')}${inp('hcPer', 'Periods per session', c.per, 'type="number" min="0" step="0.5"')}${inp('hcCoef', 'Coefficient (hệ số quy đổi)', c.coef, 'type="number" min="0" step="0.05"')}${inp('hcNote', 'Note', c.note)}
      </div><div id="hcSuggest">${suggest(c.code)}</div><div class="btns"><button id="hcSave">Save class</button><button class="sec" id="hcCancel">Cancel</button>${C(c.id) ? '<button class="sec" id="hcDel">Delete class and its sessions</button>' : ''}</div></div>`;
  }
  function checkForm() {
    const x = st.check, c = C(x.cid);
    return `<div class="card" id="hrsForm" style="background:#fbfcfd"><h2>${st.d.log.some((y) => y.id === x.id) ? 'Edit session' : 'Check in'} · ${esc(c.code)}${c.group ? ' · ' + esc(c.group) : ''}</h2><div class="grid">
      ${inp('hsDate', 'Date', x.date, 'type="date"')}${sel('hsKind', 'Status', Object.entries(KIND), x.kind)}${inp('hsPer', 'Periods (số tiết)', x.periods, 'type="number" min="0" step="0.5"')}${inp('hsBy', 'Taught by (change for a substitute, dạy thay)', x.by || c.lecturer, 'type="text" list="hrsPeople"')}${inp('hsNote', 'Note', x.note)}
      </div><div class="btns"><button id="hsSave">Save session</button><button class="sec" id="hsCancel">Cancel</button></div></div>`;
  }
  const months = () => Array.from(new Set(st.d.log.map((x) => x.date.slice(0, 7)))).sort();
  const filters = (withWho) => `<div class="filters"><select id="hrsMonth" aria-label="Month"><option value="">Whole semester</option>${months().map((m) => `<option value="${esc(m)}" ${m === st.month ? 'selected' : ''}>${esc(m.split('-').reverse().join('/'))}</option>`).join('')}</select>${withWho ? `<select id="hrsWho" aria-label="Lecturer"><option value="">All lecturers</option>${Array.from(new Set(st.d.log.map(who))).sort().map((n) => `<option ${n === st.who ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}<button class="sec" id="hrsCsv">⬇ Export (.csv, opens in Excel)</button></div>`;
  const logRows = () => st.d.log.filter((x) => inMonth(x) && (!st.who || who(x) === st.who)).sort((a, b) => b.date.localeCompare(a.date));
  function vLog() {
    const L = logRows();
    return `${st.check ? checkForm() : ''}${filters(true)}${L.length ? `<div class="scroll"><table><tr><th>Date</th><th>Class</th><th>Taught by</th><th>Status</th><th>Periods</th><th>Note</th><th></th></tr>${L.map((x) => { const c = C(x.cid); return `<tr><td class="small">${esc(dmy(x.date))}</td><td><b>${esc(c.code)}</b>${c.group ? ' · ' + esc(c.group) : ''}</td><td>${esc(who(x))}${x.by && x.by !== c.lecturer ? `<div class="hint">for ${esc(c.lecturer || '—')}</div>` : ''}</td><td><span class="st ${PILL[x.kind]}">${KIND[x.kind]}</span></td><td>${f1(x.periods)}</td><td>${esc(x.note)}</td><td class="small"><button class="sec" data-hses="${esc(x.id)}">Edit</button> <button class="sec" data-hdel="${esc(x.id)}">Delete</button></td></tr>`; }).join('')}</table></div>` : '<p class="hint">No sessions to show. Check in from <b>Classes &amp; schedule</b>.</p>'}`;
  }
  function vSum(S) {
    return `${filters(false)}${S.length ? `<div class="scroll"><table><tr><th>Lecturer</th><th>Classes</th><th>Planned</th><th>Sessions${st.month ? ' (month)' : ''}</th><th>Periods taught${st.month ? ' (month)' : ''}</th><th>Converted (quy đổi)</th><th>Remaining</th><th>Make-up owed</th></tr>${S.map((r) => `<tr><td><b>${esc(r.name)}</b></td><td>${r.classes}</td><td>${f1(r.planned)}</td><td>${r.sessions}</td><td><b>${f1(r.done)}</b></td><td>${f1(r.conv)}</td><td>${f1(r.left)}</td><td>${r.owed ? `<span class="sp sevH">${f1(r.owed)}</span>` : '—'}</td></tr>`).join('')}
      <tr><th>Total</th>${['classes', 'planned', 'sessions', 'done', 'conv', 'left', 'owed'].map((k) => `<th>${f1(S.reduce((a, r) => a + r[k], 0))}</th>`).join('')}</tr></table></div>` : '<p class="hint">No classes yet.</p>'}
      <p class="hint" style="margin-top:10px">Converted = periods taught × the class coefficient. A substitute's periods count for the substitute. Planned, remaining and make-up owed belong to the lecturer in charge and always cover the whole semester.</p>`;
  }

  // ---------- actions ----------
  function status(kind, t) {
    const b = $('hrsStatus'); if (!b) return;
    b.hidden = !t; b.className = 'sndStatus ' + kind; b.textContent = t;
    if (kind === 'ok' && st.undo) {
      const u = document.createElement('button'); u.className = 'sec'; u.textContent = '↶ Undo'; u.style.cssText = 'margin-left:12px;padding:4px 10px';
      u.addEventListener('click', () => { st.d = JSON.parse(st.undo); st.d.dirty = true; st.undo = null; st.edit = st.check = null; store(); render(); status('ok', '✓ Undone.'); }); b.appendChild(u);
    }
  }
  const toForm = () => { const f = $('hrsForm'); if (f) { f.scrollIntoView({ block: 'center' }); const i = f.querySelector('input'); if (i) i.focus(); } };
  const val = (id) => $(id).value.trim();
  function save(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  function csv(rows) {
    const q = (x) => { let s = String(x == null ? '' : x); if (typeof x !== 'number' && /^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    return '\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n');
  }
  // Two clicks for an action that overwrites data.
  function armed(id, text) {
    if (st.armed === id) { st.armed = ''; return true; }
    st.armed = id; status('warn', text); setTimeout(() => { if (st.armed === id) st.armed = ''; }, 10000); return false;
  }
  async function sheet(action, extra) {
    try { return await window.Sender.call(action, Object.assign({ semester: st.sem }, extra)); }
    catch (e) {
      const m = String(e.message || e);
      throw new Error(/Unknown action/.test(m) ? 'The Apps Script is an older version without this feature. Paste the new Code.gs, then Deploy → Manage deployments → Edit → New version.' : /first\.$/.test(m) ? 'Not connected to the Sheet: open Send to lecturers and fill in the web app URL and access key.' : m);
    }
  }
  async function run(fn) {
    if (st.busy) return; st.busy = true;
    const B = Array.from($('viewHours').querySelectorAll('button')); B.forEach((b) => { b.disabled = true; });
    status('busy', 'Working…');
    try { await fn(); } catch (e) { status('err', '✗ ' + (e.message || e)); }
    finally { st.busy = false; B.forEach((b) => { b.disabled = false; }); }
  }
  const push = (force) => run(async () => {
    const j = await sheet('saveHours', { rev: st.d.rev, force: !!force, classes: st.d.classes, log: st.d.log });
    if (j.conflict) { st.armed = 'push'; setTimeout(() => { if (st.armed === 'push') st.armed = ''; }, 15000); status('warn', `The Sheet has HK ${st.sem} data that this browser has not loaded. Click "Save to Sheet" again within 15 seconds to replace it, or "Load from Sheet" to use the Sheet's copy.`); return; }
    st.d.rev = j.rev; st.d.dirty = false; st.undo = null; store(); render(); status('ok', `✓ HK ${st.sem} saved to the Sheet: ${st.d.classes.length} class(es), ${st.d.log.length} session(s).`);
  });
  const pull = () => run(async () => {
    const j = await sheet('getHours');
    if (!j.classes.length) { status('warn', `The Sheet has no HK ${st.sem} classes yet. Nothing was changed here.`); return; }
    const before = JSON.stringify(st.d);
    st.d = norm({ classes: j.classes, log: j.log, rev: j.rev }); st.edit = st.check = null; st.undo = before; store(); render();
    status('ok', `✓ HK ${st.sem} loaded: ${st.d.classes.length} class(es), ${st.d.log.length} session(s).`);
  });
  function wire(v) {
    const on = (id, fn, ev) => { const e = $(id); if (e) e.addEventListener(ev || 'click', fn); };
    const each = (k, fn) => v.querySelectorAll(`[data-${k}]`).forEach((b) => b.addEventListener('click', () => fn(b.getAttribute('data-' + k))));
    each('hsem', (s) => { open(s); render(); });
    each('hsub', (s) => { st.sub = s; st.edit = st.check = null; render(); });
    on('hrsPush', () => { const f = st.armed === 'push'; st.armed = ''; push(f); });
    on('hrsPull', () => { if (!st.d.dirty || armed('pull', 'Loading replaces the unsaved changes in this browser. Click "Load from Sheet" again within 10 seconds to continue.')) pull(); });
    on('hrsBackup', () => save(`Teaching_hours_HK${st.sem}_${today()}.json`, JSON.stringify({ type: 'cmsHours', semester: st.sem, classes: st.d.classes, log: st.d.log }, null, 1), 'application/json'));
    on('hrsRestore', () => $('hrsFile').click());
    on('hrsFile', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const j = JSON.parse(await f.text());
        if (j.type !== 'cmsHours' || !SEMS.includes(j.semester)) throw new Error('not a teaching hours backup');
        if (j.semester !== st.sem) open(j.semester);
        change(`Backup restored for HK ${j.semester}.`, () => { const r = st.d.rev; st.d = norm(j); st.d.rev = r; });
      } catch (err) { status('err', '✗ Could not read this file: ' + err.message); }
    }, 'change');
    on('hrsNew', () => { st.check = null; st.edit = cls({ planned: 45, per: 3 }); render(); toForm(); });
    each('hedit', (id) => { st.check = null; st.edit = C(id); render(); toForm(); });
    each('hcopy', (s) => change(`Class list copied from HK ${s}. Check lecturers, schedule and planned periods.`, () => { st.d.classes = norm(read(KEY(s), null) || seed(s)).classes.map((c) => cls(Object.assign({}, c, { id: uid(), start: '' }))); }));
    on('hcCode', (e) => { const t = courses()[e.target.value.trim().toUpperCase()]; if (t) $('hcTitle').value = t; $('hcSuggest').innerHTML = suggest(e.target.value); }, 'change');
    on('hcSuggest', (e) => { const b = e.target.closest('[data-pick]'); if (b) $('hcLect').value = b.dataset.pick; });
    wireSkills(v, on);
    on('hcCancel', () => { st.edit = null; render(); });
    on('hcSave', () => {
      const c = cls({ id: st.edit.id, code: val('hcCode'), title: val('hcTitle'), group: val('hcGroup'), lecturer: val('hcLect'), day: val('hcDay'), time: val('hcTime'), room: val('hcRoom'), start: val('hcStart'), planned: val('hcPlan'), per: val('hcPer'), coef: val('hcCoef'), note: val('hcNote') });
      if (!c.code || !c.lecturer) { status('err', '✗ Type the course code and the lecturer.'); return; }
      change(`${c.code} saved.`, () => { const i = st.d.classes.findIndex((x) => x.id === c.id); if (i < 0) st.d.classes.push(c); else st.d.classes[i] = c; st.edit = null; });
    });
    on('hcDel', () => { const c = st.edit; change(`${c.code} deleted.`, () => { st.d.classes = st.d.classes.filter((x) => x.id !== c.id); st.d.log = st.d.log.filter((x) => x.cid !== c.id); st.edit = null; }); });
    each('hcheck', (id) => { const c = C(id); st.edit = null; st.check = ses({ cid: id, date: today(), periods: c.per || 3 }); render(); toForm(); });
    each('hses', (id) => { st.check = st.d.log.find((x) => x.id === id); render(); toForm(); });
    each('hdel', (id) => change('Session deleted.', () => { st.d.log = st.d.log.filter((x) => x.id !== id); }));
    on('hsCancel', () => { st.check = null; render(); });
    on('hsSave', () => {
      const c = C(st.check.cid), by = val('hsBy');
      const x = ses({ id: st.check.id, cid: c.id, date: val('hsDate'), kind: val('hsKind'), periods: val('hsPer'), by: by === c.lecturer ? '' : by, note: val('hsNote') });
      if (!x.date || !x.periods) { status('err', '✗ Fill in the date and the number of periods.'); return; }
      const twin = st.d.log.some((y) => y.id !== x.id && y.cid === x.cid && y.date === x.date);
      change(`${c.code} · ${dmy(x.date)} · ${f1(x.periods)} period(s) saved.${twin ? ' Note: this class already has another entry on this date.' : ''}`, () => { const i = st.d.log.findIndex((y) => y.id === x.id); if (i < 0) st.d.log.push(x); else st.d.log[i] = x; st.check = null; });
    });
    on('hrsMonth', (e) => { st.month = e.target.value; render(); }, 'change');
    on('hrsWho', (e) => { st.who = e.target.value; render(); }, 'change');
    on('hrsCsv', () => {
      const tag = `HK${st.sem}${st.month ? '_' + st.month : ''}`;
      if (st.sub === 'log') save(`Session_log_${tag}.csv`, csv([['Date', 'Course', 'Title', 'Class', 'Taught by', 'Lecturer in charge', 'Status', 'Periods', 'Coefficient', 'Note']].concat(logRows().reverse().map((x) => { const c = C(x.cid); return [dmy(x.date), c.code, c.title, c.group, who(x), c.lecturer, KIND[x.kind], x.periods, c.coef, x.note]; }))), 'text/csv;charset=utf-8');
      else save(`Teaching_hours_${tag}.csv`, csv([['Lecturer', 'Classes', 'Planned periods', 'Sessions', 'Periods taught', 'Converted', 'Remaining', 'Make-up owed']].concat(summary().map((r) => [r.name, r.classes, r.planned, r.sessions, r.done, Math.round(r.conv * 100) / 100, r.left, r.owed]))), 'text/csv;charset=utf-8');
    });
  }
  function init() {
    SK = loadSkills(); open(st.sem); render();
    // Another tab of this site changed the same semester.
    window.addEventListener('storage', (e) => { if (e.key === KEY(st.sem) && !st.edit && !st.check) { open(st.sem); render(); } });
  }
  window.Hours = { init };
})();
