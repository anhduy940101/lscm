/* Send syllabi and rubrics to the lecturer in charge of each course, through a Google Apps Script
   web app bound to a Google Sheet (lecturer emails + send log). See tools/apps-script/README.md. */
(function () {
  'use strict';
  const Al = window.Align, R = window.Rubrics;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'cmsSend';
  const datasets = () => window.CMS_DATASETS || [];
  let cfg = { url: '', key: '', semester: '', note: '', flags: true, tpl: false };
  try { cfg = Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* storage unavailable */ }
  const st = { d: null, sel: new Set(), busy: false, staff: [] };
  try { st.staff = JSON.parse(localStorage.getItem('cmsStaff') || '[]'); } catch (e) { /* ignore */ }
  const aKey = () => 'cmsAssign:' + (cfg.semester || 'default');
  function assignments() { try { return JSON.parse(localStorage.getItem(aKey()) || '{}'); } catch (e) { return {}; } }
  function setAssign(code, name) { const a = assignments(); a[code] = name; try { localStorage.setItem(aKey(), JSON.stringify(a)); } catch (e) { /* ignore */ } }
  const lecturerOf = (c) => { const a = assignments(); return a[c.code] != null ? a[c.code] : (c.owner || ''); };
  function setStaff(list) { st.staff = list || []; try { localStorage.setItem('cmsStaff', JSON.stringify(st.staff)); } catch (e) { /* ignore */ } }
  function names() {
    const set = new Set(st.staff.map((x) => x.name));
    st.d.courses.forEach((c) => { if (c.owner) set.add(c.owner); const l = lecturerOf(c); if (l) set.add(l); });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }
  const emailOf = (n) => (st.staff.find((x) => x.name === n) || {}).email || '';

  function saveCfg() {
    cfg.url = $('sndUrl').value.trim(); cfg.key = $('sndKey').value.trim(); cfg.semester = $('sndSem').value.trim();
    cfg.note = $('sndNote').value; cfg.flags = $('sndFlags').checked; cfg.tpl = $('sndTpl').checked;
    try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* ignore */ }
  }
  async function call(action, extra) {
    saveCfg();
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(cfg.url)) throw new Error('Paste the Apps Script web app URL (https://script.google.com/macros/s/…/exec) first.');
    if (!cfg.key) throw new Error('Paste the access key shown by setup() first.');
    const res = await fetch(cfg.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, key: cfg.key }, extra || {})) });
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || 'The script returned an error.');
    return j;
  }
  function flagsOf(c) {
    try { return Al.analyse(c, st.d.programme, st.d.review).flags.filter((f) => f.sev !== 'Low').map((f) => `${f.sev}: ${f.msg}${f.fix ? ' → ' + f.fix : ''}`); } catch (e) { return []; }
  }
  const chosen = () => st.d.courses.filter((c) => st.sel.has(c.code));

  function render() {
    const v = $('viewSend'); if (!v) return;
    const ds = datasets(); if (!ds.length) { v.innerHTML = '<section class="card hint">No dataset loaded.</section>'; return; }
    if (!st.d) { st.d = ds[ds.length - 1]; st.d.courses.forEach((c) => st.sel.add(c.code)); }
    const d = st.d;
    v.innerHTML = `<section class="card">
      <h2>Send syllabi and rubrics to lecturers</h2>
      <p class="hint">Emails go out from your HSU Gmail through a Google Apps Script linked to a Google Sheet. The Sheet keeps lecturer emails (they are not stored on this public site) and a send log with receipt confirmations. Each lecturer gets one email with the signed syllabus from your Drive folder, the rubrics as PDF, the revision flags if you tick the box, and a link to confirm receipt. <a href="https://github.com/anhduy940101/lscm/blob/main/tools/apps-script/README.md" target="_blank" rel="noopener">One-time setup (about 10 minutes)</a></p>
      <div class="grid">
        <div><label>Apps Script web app URL</label><input type="text" id="sndUrl" value="${esc(cfg.url)}" placeholder="https://script.google.com/macros/s/…/exec"></div>
        <div><label>Access key (from setup)</label><input type="text" id="sndKey" value="${esc(cfg.key)}" autocomplete="off"></div>
        <div><label>Semester</label><input type="text" id="sndSem" value="${esc(cfg.semester)}" placeholder="HK2 2026–2027"></div>
      </div>
      <div style="margin-top:10px"><label>Message to lecturers (optional, added to every email)</label><textarea id="sndNote" placeholder="Ví dụ: Thầy/Cô vui lòng gửi lại đề cương đã chỉnh sửa trước ngày …">${esc(cfg.note)}</textarea></div>
      <label style="color:var(--ink);font-size:14px;margin-top:8px"><input type="checkbox" id="sndFlags" ${cfg.flags ? 'checked' : ''}> Include the revision flags (high and medium) for each course</label>
      <label style="color:var(--ink);font-size:14px;margin-top:4px"><input type="checkbox" id="sndTpl" ${cfg.tpl ? 'checked' : ''}> Attach each course's templates pack (chosen in <b>Course documents</b>), e.g. the BM forms and guides for internship supervisors</label>
      <div class="btns"><button class="sec" id="sndTest">Test connection</button><button class="sec" id="sndSeed">Fill the Sheet from this dataset</button></div>
      <p class="hint" id="sndMsg"></p>
    </section>
    <section class="card">
      <div class="toolbar"><div><label>Dataset</label><select id="sndSet">${ds.map((x, i) => `<option value="${i}" ${x === d ? 'selected' : ''}>${esc(x.programme.code)} · ${esc(x.programme.cohort)} · syllabi ${esc(x.programme.year)}</option>`).join('')}</select></div>
      <div class="btns" style="margin-top:0"><button class="sec" id="sndAll">Select all</button><button class="sec" id="sndNone">Select none</button></div></div>
      <p class="hint" style="margin-top:10px">Choose the lecturer who teaches each course in <b>${esc(cfg.semester || 'this semester')}</b>. Choices are remembered per semester in this browser; the email comes from the <b>Staff</b> tab of your Sheet.</p>
      <div class="btns" style="margin-top:4px;align-items:flex-end">
        <button class="sec" id="sndStaff">↻ Load lecturer list from Sheet</button>
        <button class="sec" id="sndOwners">Reset to syllabus owners</button>
        <div><label>New lecturer: name</label><input type="text" id="sndNewName" placeholder="Nguyễn Văn A" style="width:200px"></div>
        <div><label>Email</label><input type="text" id="sndNewMail" placeholder="a.nguyenvan@hoasen.edu.vn" style="width:240px"></div>
        <button class="sec" id="sndAdd">＋ Add lecturer</button>
      </div>
      <div class="scroll" style="margin-top:10px"><table><tr><th></th><th>Course</th><th>Lecturer this semester</th><th>Rubrics</th><th>Flags</th></tr>
      ${d.courses.map((c) => `<tr><td><input type="checkbox" class="sndC" data-code="${esc(c.code)}" ${st.sel.has(c.code) ? 'checked' : ''}></td><td><b>${esc(c.code)}</b><div class="hint">${esc(c.title)}</div></td><td><select class="sndL" data-code="${esc(c.code)}"><option value="">— choose —</option>${names().map((n) => `<option ${n === lecturerOf(c) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><div class="hint">${lecturerOf(c) ? (emailOf(lecturerOf(c)) ? esc(emailOf(lecturerOf(c))) : '<span class="warn">no email yet</span>') : ''}${lecturerOf(c) && c.owner && lecturerOf(c) !== c.owner ? ' · syllabus owner: ' + esc(c.owner) : ''}</div></td><td>${(c.assess || []).length}</td><td>${flagsOf(c).length}</td></tr>`).join('')}</table></div>
      <div class="btns"><button class="sec" id="sndPreview">Preview (no email sent)</button><button id="sndSend">✉ Send to lecturers</button><button class="sec" id="sndLog">↻ Receipts for this semester</button></div>
      <div id="sndOut" style="margin-top:12px"></div>
    </section>`;
    $('sndSet').addEventListener('change', (e) => { st.d = ds[+e.target.value]; st.sel = new Set(st.d.courses.map((c) => c.code)); render(); });
    $('sndAll').addEventListener('click', () => { d.courses.forEach((c) => st.sel.add(c.code)); render(); });
    $('sndNone').addEventListener('click', () => { st.sel.clear(); render(); });
    v.querySelectorAll('.sndC').forEach((b) => b.addEventListener('change', () => { if (b.checked) st.sel.add(b.dataset.code); else st.sel.delete(b.dataset.code); }));
    ['sndUrl', 'sndKey', 'sndNote', 'sndFlags', 'sndTpl'].forEach((id) => $(id).addEventListener('change', saveCfg));
    $('sndSem').addEventListener('change', () => { saveCfg(); render(); });
    v.querySelectorAll('.sndL').forEach((sel) => sel.addEventListener('change', () => { setAssign(sel.dataset.code, sel.value); render(); }));
    $('sndOwners').addEventListener('click', () => { try { localStorage.removeItem(aKey()); } catch (e) { /* ignore */ } render(); });
    $('sndStaff').addEventListener('click', () => run(async () => { const j = await call('staff'); setStaff(j.staff); render(); msg(`${j.staff.length} lecturer(s) loaded from the Staff tab.`); }));
    $('sndAdd').addEventListener('click', () => run(async () => {
      const name = $('sndNewName').value.trim(), email = $('sndNewMail').value.trim();
      if (!name || !email) throw new Error('Type the new lecturer\'s name and email.');
      const j = await call('addStaff', { name, email }); setStaff(j.staff); render(); msg(`${name} saved to the Staff tab.`);
    }));
    $('sndTest').addEventListener('click', () => run(async () => { const j = await call('ping'); msg(`Connected as ${j.account}. Emails left today: ${j.quota}.`); }));
    $('sndSeed').addEventListener('click', () => run(async () => {
      const j = await call('seed', { courses: d.courses.map((c) => ({ code: c.code, title: c.title, lecturer: c.owner || '' })) });
      msg(`Sheet filled: ${j.added} course(s) added to Lecturers, ${j.staffAdded} lecturer(s) added to Staff. Type each lecturer's email in the Staff tab, then click "Load lecturer list from Sheet".`);
    }));
    $('sndPreview').addEventListener('click', () => run(async () => {
      const j = await call('preview', { packs: chosen().map((c) => ({ code: c.code, title: c.title, lecturer: lecturerOf(c) })) });
      out(plan(j.groups, j.problems, 'Preview: these emails would be sent'));
    }));
    $('sndSend').addEventListener('click', () => run(async () => {
      const list = chosen(); if (!list.length) throw new Error('Tick at least one course.');
      if (!cfg.semester) throw new Error('Type the semester first (it goes in the subject line and the log).');
      const none = list.filter((c) => !lecturerOf(c)).map((c) => c.code); if (none.length) throw new Error('Choose a lecturer for: ' + none.join(', '));
      if (!window.confirm(`Send ${list.length} course(s) for ${cfg.semester} to their lecturers now?`)) return;
      msg('Sending… this can take a minute.');
      const packs = list.map((c) => ({ code: c.code, title: c.title, lecturer: lecturerOf(c), lang: c.lang, rubricHtml: (c.assess || []).length ? R.courseHTML(c) : '', flags: cfg.flags ? flagsOf(c) : [] }));
      const j = await call('send', { semester: cfg.semester, note: cfg.note, templates: cfg.tpl, packs });
      msg(`Sent ${j.sent.length} email(s).`);
      out(`<h3 style="font-size:14px">Sent</h3><table><tr><th>Lecturer</th><th>Email</th><th>Courses</th><th>Files</th></tr>${j.sent.map((s) => `<tr><td>${esc(s.lecturer)}</td><td>${esc(s.email)}</td><td>${esc(s.courses.join(', '))}</td><td>${s.attachments}</td></tr>`).join('')}</table>${probs(j.problems)}`);
    }));
    $('sndLog').addEventListener('click', () => run(async () => {
      const j = await call('log', { semester: cfg.semester });
      const n = j.rows.filter((r) => r.confirmedAt).length;
      out(`<h3 style="font-size:14px">Receipts ${esc(cfg.semester)} · ${n}/${j.rows.length} confirmed</h3><table><tr><th>Sent</th><th>Lecturer</th><th>Courses</th><th>Confirmed</th></tr>${j.rows.map((r) => `<tr><td class="small">${esc(fmt(r.sentAt))}</td><td>${esc(r.lecturer)}<div class="hint">${esc(r.email)}</div></td><td>${esc(r.courses)}</td><td>${r.confirmedAt ? `<span class="st OK">${esc(fmt(r.confirmedAt))}</span>` : '<span class="st Check">waiting</span>'}</td></tr>`).join('') || '<tr><td colspan="4" class="hint">Nothing sent for this semester yet.</td></tr>'}</table>`);
    }));
  }
  const fmt = (s) => (s ? new Date(s).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }) : '');
  const probs = (p) => (p && p.length ? `<h3 style="font-size:14px">Check these</h3><ul class="flags">${p.map((x) => `<li><span class="sp sevM">check</span> ${esc(x)}</li>`).join('')}</ul>` : '');
  const plan = (groups, problems, title) => `<h3 style="font-size:14px">${title}</h3><table><tr><th>Lecturer</th><th>Email</th><th>Courses and syllabus file found in Drive</th></tr>${groups.map((g) => `<tr><td>${esc(g.lecturer)}</td><td>${esc(g.email)}</td><td>${g.courses.map((c) => `<b>${esc(c.code)}</b> ${c.syllabus ? esc(c.syllabus) : '<span class="sp sevM">no syllabus file</span>'}`).join('<br>')}</td></tr>`).join('')}</table>${probs(problems)}`;
  const msg = (t) => { const m = $('sndMsg'); if (m) m.textContent = t; };
  const out = (h) => { const o = $('sndOut'); if (o) o.innerHTML = h; };
  async function run(fn) {
    if (st.busy) return; st.busy = true;
    try { await fn(); } catch (e) { msg(String(e.message || e)); } finally { st.busy = false; }
  }
  window.Sender = { init: render, render, call: (a, x) => { if (!$('sndUrl')) render(); return call(a, x); } };
})();
