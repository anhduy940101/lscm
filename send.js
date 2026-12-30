/* Send syllabi and rubrics to the lecturer in charge of each course, through a Google Apps Script
   web app bound to a Google Sheet (lecturer emails + send log). See tools/apps-script/README.md. */
(function () {
  'use strict';
  const Al = window.Align, R = window.Rubrics;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  (function css() {
    if (document.getElementById('sndCss')) return;
    const el = document.createElement('style'); el.id = 'sndCss';
    el.textContent = `.sndStatus{margin-top:12px;padding:10px 14px;border-radius:8px;font-weight:600;font-size:14px;border:1px solid var(--line);background:#f3f5f8}
.sndStatus.ok{background:#e2f3e8;border-color:#9fd3b2;color:var(--ok)}
.sndStatus.warn{background:#fdf0d5;border-color:#f0c97a;color:#8a5300}
.sndStatus.err{background:#fde4e1;border-color:#f1a89f;color:#b42318}
.sndStatus.busy{background:#e8f0fb;border-color:#a9c6ec;color:var(--accent)}
.sndStatus.busy::before{content:"";display:inline-block;width:12px;height:12px;margin-right:8px;vertical-align:-1px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:sndSpin .8s linear infinite}
@keyframes sndSpin{to{transform:rotate(360deg)}}
.sndRoot button.arm{background:#b42318;color:#fff}
.sndRoot button:disabled{opacity:.55;cursor:wait}
.sndRoot input.need{border-color:#b42318;box-shadow:0 0 0 3px #fde4e1}`;
    document.head.appendChild(el);
  })();
  // One sender per section. The connection (URL, key) and the lecturer list are shared; semester, message and course choice are not.
  const all = [];
  function make(opt) {
  const KEY = opt.key, P = opt.prefix || '';
  const $ = (id) => document.getElementById(/^snd/.test(id) ? P + id : id);
  const datasets = opt.datasets, setLabel = opt.label;
  let cfg = { url: '', key: '', semester: '', note: '', flags: true, tpl: false };
  try { cfg = Object.assign(cfg, opt.defaults, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* storage unavailable */ }
  function useConn() { try { const m = JSON.parse(localStorage.getItem('cmsSend') || '{}'); cfg.url = m.url || cfg.url; cfg.key = m.key || cfg.key; } catch (e) { /* ignore */ } }
  useConn();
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
    cfg.note = $('sndNote').value; if ($('sndFlags')) cfg.flags = $('sndFlags').checked; cfg.tpl = $('sndTpl').checked;
    try {
      localStorage.setItem(KEY, JSON.stringify(cfg));
      if (KEY !== 'cmsSend') localStorage.setItem('cmsSend', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('cmsSend') || '{}'), { url: cfg.url, key: cfg.key })));
    } catch (e) { /* ignore */ }
    all.forEach((x) => { if (x !== self) x.conn(cfg.url, cfg.key); });
  }
  async function call(action, extra) {
    saveCfg();
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(cfg.url)) throw new Error('Paste the Apps Script web app URL (https://script.google.com/macros/s/…/exec) first.');
    if (!cfg.key) throw new Error('Paste the access key shown by setup() first.');
    let res, txt;
    try {
      res = await fetch(cfg.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, key: cfg.key }, extra || {})) });
      txt = await res.text();
    } catch (e) {
      throw new Error('Could not reach the Apps Script (' + (e.message || e) + '). Check your connection and that the web app is deployed with access "Anyone". If this happened during a send, click "Receipts for this semester" to see whether emails went out before retrying.');
    }
    let j;
    try { j = JSON.parse(txt); } catch (e) {
      throw new Error('The Apps Script did not return a result (HTTP ' + res.status + '). Usually the deployment needs "Who has access: Anyone", or a new version after editing Code.gs.');
    }
    if (!j.ok) throw new Error(j.error || 'The script returned an error.');
    return j;
  }
  function flagsOf(c) {
    if (opt.signedOnly) return [];
    try { return Al.analyse(c, st.d.programme, st.d.review).flags.filter((f) => f.sev !== 'Low').map((f) => `${f.sev}: ${f.msg}${f.fix ? ' → ' + f.fix : ''}`); } catch (e) { return []; }
  }
  const chosen = () => st.d.courses.filter((c) => st.sel.has(c.code));

  const connFields = () => `<div><label>Apps Script web app URL</label><input type="text" id="${P}sndUrl" value="${esc(cfg.url)}" placeholder="https://script.google.com/macros/s/…/exec"></div>
        <div><label>Access key (from setup)</label><input type="text" id="${P}sndKey" value="${esc(cfg.key)}" autocomplete="off"></div>`;
  function render() {
    const v = $(opt.mount); if (!v) return; v.classList.add('sndRoot');
    const ds = datasets(); if (!ds.length) { v.innerHTML = '<section class="card hint">No dataset loaded.</section>'; return; }
    if (!st.d) { st.d = ds[ds.length - 1]; st.d.courses.forEach((c) => st.sel.add(c.code)); }
    const d = st.d;
    v.innerHTML = `<section class="card">
      ${opt.intro()}
      <div class="grid">
        ${opt.signedOnly ? '' : connFields()}
        <div><label>Semester</label><input type="text" id="${P}sndSem" value="${esc(cfg.semester)}" placeholder="HK2 2026–2027"></div>
      </div>
      <div style="margin-top:10px"><label>Message to lecturers (optional, added to every email)</label><textarea id="${P}sndNote" placeholder="Ví dụ: Thầy/Cô vui lòng gửi lại đề cương đã chỉnh sửa trước ngày …">${esc(cfg.note)}</textarea></div>
      ${opt.signedOnly ? '' : `<label style="color:var(--ink);font-size:14px;margin-top:8px"><input type="checkbox" id="${P}sndFlags" ${cfg.flags ? 'checked' : ''}> Include the revision flags (high and medium) for each course</label>`}
      <label style="color:var(--ink);font-size:14px;margin-top:4px"><input type="checkbox" id="${P}sndTpl" ${cfg.tpl ? 'checked' : ''}> Attach each course's templates pack (chosen in <b>Course documents</b>), e.g. the BM forms and guides for internship supervisors</label>
      ${opt.signedOnly ? `<details ${cfg.url && cfg.key ? '' : 'open'} style="margin-top:8px"><summary>Connection (shared with Send to lecturers)</summary><div class="grid" style="margin-top:8px">${connFields()}</div><div class="btns"><button class="sec" id="${P}sndTest">Test connection</button><button class="sec" id="${P}sndSeed">Fill the Sheet from this dataset</button></div></details>` : `<div class="btns"><button class="sec" id="${P}sndTest">Test connection</button><button class="sec" id="${P}sndSeed">Fill the Sheet from this dataset</button></div>`}
      <p class="hint" id="${P}sndMsg"></p>
    </section>
    <section class="card">
      <div class="toolbar"><div ${ds.length > 1 ? '' : 'class="hidden"'}><label>Dataset</label><select id="${P}sndSet">${ds.map((x, i) => `<option value="${i}" ${x === d ? 'selected' : ''}>${esc(setLabel(x))}</option>`).join('')}</select></div></div>
      <p class="hint" style="margin-top:10px">Choose the lecturer who teaches each course in <b>${esc(cfg.semester || 'this semester')}</b>. Choices are remembered per semester in this browser; the email comes from the <b>Staff</b> tab of your Sheet.</p>
      <div class="btns" style="margin-top:4px;align-items:flex-end">
        <button class="sec" id="${P}sndStaff">↻ Load lecturer list from Sheet</button>
        <button class="sec" id="${P}sndOwners">Reset to syllabus owners</button>
        <div><label>New lecturer: name</label><input type="text" id="${P}sndNewName" placeholder="Nguyễn Văn A" style="width:200px"></div>
        <div><label>Email</label><input type="text" id="${P}sndNewMail" placeholder="a.nguyenvan@hoasen.edu.vn" style="width:240px"></div>
        <button class="sec" id="${P}sndAdd">＋ Add lecturer</button>
      </div>
      <div class="btns" style="align-items:center"><button class="sec" id="${P}sndAll">☑ Tick all</button><button class="sec" id="${P}sndNone">☐ Untick all</button><span class="hint" id="${P}sndCount"></span></div>
      <div class="scroll" style="margin-top:10px"><table><tr><th><input type="checkbox" id="${P}sndHead" aria-label="Tick or untick all courses" title="Tick / untick all"></th><th>Course</th><th>Lecturer this semester</th>${opt.signedOnly ? '<th>Rubrics</th>' : '<th>Rubrics</th><th>Flags</th>'}</tr>
      ${d.courses.map((c) => `<tr><td><input type="checkbox" class="sndC" data-code="${esc(c.code)}" ${st.sel.has(c.code) ? 'checked' : ''}></td><td><b>${esc(c.code)}</b><div class="hint">${esc(c.title)}</div></td><td><select class="sndL" data-code="${esc(c.code)}"><option value="">— choose —</option>${names().map((n) => `<option ${n === lecturerOf(c) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><div class="hint">${lecturerOf(c) ? (emailOf(lecturerOf(c)) ? esc(emailOf(lecturerOf(c))) : '<span class="warn">no email yet</span>') : ''}${lecturerOf(c) && c.owner && lecturerOf(c) !== c.owner ? ' · syllabus owner: ' + esc(c.owner) : ''}</div></td>${opt.signedOnly ? `<td>${c.inforce ? '✓ attached' : '—'}</td>` : `<td>${(c.assess || []).length}</td><td>${flagsOf(c).length}</td>`}</tr>`).join('')}</table></div>
      <div class="btns"><button class="sec" id="${P}sndPreview">Preview (no email sent)</button><button id="${P}sndSend">✉ Send to lecturers</button><button class="sec" id="${P}sndLog">↻ Receipts for this semester</button></div>
      <div id="${P}sndStatus" class="sndStatus" role="status" aria-live="polite" hidden></div>
      <div id="${P}sndOut" style="margin-top:12px"></div>
    </section>`;
    $('sndSet').addEventListener('change', (e) => { st.d = ds[+e.target.value]; st.sel = new Set(st.d.courses.map((c) => c.code)); render(); });
    const count = () => { const n = chosen().length, h = $('sndHead'); $('sndCount').textContent = n + ' of ' + d.courses.length + ' ticked'; h.checked = n === d.courses.length; h.indeterminate = n > 0 && n < d.courses.length; };
    const tickAll = (on) => { st.sel = new Set(on ? d.courses.map((c) => c.code) : []); v.querySelectorAll('.sndC').forEach((b) => { b.checked = on; }); count(); };
    $('sndAll').addEventListener('click', () => tickAll(true));
    $('sndNone').addEventListener('click', () => tickAll(false));
    $('sndHead').addEventListener('change', (e) => tickAll(e.target.checked));
    count();
    v.querySelectorAll('.sndC').forEach((b) => b.addEventListener('change', () => { if (b.checked) st.sel.add(b.dataset.code); else st.sel.delete(b.dataset.code); count(); }));
    ['sndUrl', 'sndKey', 'sndNote', 'sndFlags', 'sndTpl'].forEach((id) => { if ($(id)) $(id).addEventListener('change', saveCfg); });
    $('sndSem').addEventListener('change', () => { saveCfg(); render(); });
    $('sndSem').addEventListener('input', (e) => e.target.classList.toggle('need', !e.target.value.trim()));
    v.querySelectorAll('.sndL').forEach((sel) => sel.addEventListener('change', () => { setAssign(sel.dataset.code, sel.value); render(); }));
    $('sndOwners').addEventListener('click', () => { try { localStorage.removeItem(aKey()); } catch (e) { /* ignore */ } render(); });
    $('sndStaff').addEventListener('click', () => run('bottom', async () => { const j = await call('staff'); setStaff(j.staff); render(); status('ok', `✓ ${j.staff.length} lecturer(s) loaded from the Staff tab.`); }));
    $('sndAdd').addEventListener('click', () => run('bottom', async () => {
      const name = $('sndNewName').value.trim(), email = $('sndNewMail').value.trim();
      if (!name || !email) throw new Error('Type the new lecturer\'s name and email.');
      const j = await call('addStaff', { name, email }); setStaff(j.staff); render(); status('ok', `✓ ${name} saved to the Staff tab.`);
    }));
    $('sndTest').addEventListener('click', () => run('top', async () => { const j = await call('ping'); msg(`Connected as ${j.account}. Emails left today: ${j.quota}.`); }));
    $('sndSeed').addEventListener('click', () => run('top', async () => {
      const j = await call('seed', { courses: d.courses.map((c) => ({ code: c.code, title: c.title, lecturer: c.owner || '' })) });
      msg(`Sheet filled: ${j.added} course(s) added to Lecturers, ${j.staffAdded} lecturer(s) added to Staff. Type each lecturer's email in the Staff tab, then click "Load lecturer list from Sheet".`);
    }));
    $('sndPreview').addEventListener('click', () => run('bottom', async () => {
      const j = await call('preview', { packs: chosen().map((c) => ({ code: c.code, title: c.title, lecturer: lecturerOf(c) })) });
      out(plan(j.groups, j.problems, 'Preview: these emails would be sent'));
      const np = (j.problems || []).length;
      status(np ? 'warn' : 'ok', `Preview ready, no email sent: ${j.groups.length} email(s) would go out${np ? `, ${np} thing(s) to check below` : ''}.`);
    }));
    $('sndSend').addEventListener('click', () => run('bottom', async () => {
      const list = chosen(); if (!list.length) throw new Error('Not sent: tick at least one course.');
      if (!cfg.semester) {
        const s = $('sndSem'); s.classList.add('need'); s.scrollIntoView({ block: 'center', behavior: 'smooth' }); s.focus();
        throw new Error('Not sent: type the semester first (box at the top, e.g. HK2 2026–2027). It goes in the subject line and the log.');
      }
      const none = list.filter((c) => !lecturerOf(c)).map((c) => c.code); if (none.length) throw new Error('Not sent: choose a lecturer for ' + none.join(', '));
      const b = $('sndSend');
      if (!st.armed) {
        st.armed = true; b.textContent = `✉ Click again to send ${list.length} course(s)`; b.classList.add('arm');
        status('warn', `Ready to send ${list.length} course(s) for ${cfg.semester}. Click the red button again within 10 seconds to confirm.`);
        clearTimeout(st.armT);
        st.armT = setTimeout(() => { st.armed = false; const x = $('sndSend'); if (x) { x.textContent = '✉ Send to lecturers'; x.classList.remove('arm'); } status('', ''); }, 10000);
        return;
      }
      st.armed = false; clearTimeout(st.armT); b.textContent = '✉ Send to lecturers'; b.classList.remove('arm');
      status('busy', `Sending ${list.length} course(s) for ${cfg.semester}… this can take a minute. Keep this tab open.`);
      // An older Code.gs ignores the Excel file and would email the syllabus without rubrics.
      if (!(await call('ping')).rubricXlsx) throw new Error('Not sent: the Apps Script is an older version that cannot attach Excel rubrics. Paste the new Code.gs, then Deploy → Manage deployments → Edit → New version.');
      const packs = [];
      for (const c of list) packs.push({ code: c.code, title: c.title, lecturer: lecturerOf(c), lang: c.lang, rubricXlsx: await R.courseXlsx(c), flags: cfg.flags ? flagsOf(c) : [] });
      const j = await call('send', { semester: cfg.semester, note: cfg.note, templates: cfg.tpl, packs });
      const sent = j.sent || [], failed = j.failed || [], problems = j.problems || [];
      const when = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      if (!sent.length) status('err', `✗ Nothing was sent (${when}). See the reasons below.`);
      else if (failed.length || problems.length) status('warn', `⚠ Sent ${sent.length} email(s) at ${when}${failed.length ? `, ${failed.length} failed` : ''}${problems.length ? `, ${problems.length} course issue(s)` : ''}. See below.`);
      else status('ok', `✓ Sent ${sent.length} email(s) at ${when}. Click "Receipts for this semester" later to see who confirmed.`);
      const rows = sent.map((x) => `<tr><td><span class="st OK">sent</span></td><td>${esc(x.lecturer)}</td><td>${esc(x.email)}</td><td>${esc(x.courses.join(', '))}</td><td>${x.attachments} file(s)</td></tr>`)
        .concat(failed.map((x) => `<tr><td><span class="st Revise">failed</span></td><td>${esc(x.lecturer)}</td><td>${esc(x.email)}</td><td>${esc((x.courses || []).join(', '))}</td><td class="small">${esc(x.error)}</td></tr>`));
      out(`<h3 style="font-size:14px">Send result · ${esc(cfg.semester)} · ${when}</h3><table><tr><th>Status</th><th>Lecturer</th><th>Email</th><th>Courses</th><th>Files / error</th></tr>${rows.join('') || '<tr><td colspan="5" class="hint">No email went out.</td></tr>'}</table>${probs(problems)}`);
    }));
    $('sndLog').addEventListener('click', () => run('bottom', async () => {
      const j = await call('log', { semester: cfg.semester });
      const n = j.rows.filter((r) => r.confirmedAt).length;
      out(`<h3 style="font-size:14px">Receipts ${esc(cfg.semester)} · ${n}/${j.rows.length} confirmed</h3><table><tr><th>Sent</th><th>Lecturer</th><th>Courses</th><th>Confirmed</th></tr>${j.rows.map((r) => `<tr><td class="small">${esc(fmt(r.sentAt))}</td><td>${esc(r.lecturer)}<div class="hint">${esc(r.email)}</div></td><td>${esc(r.courses)}</td><td>${r.confirmedAt ? `<span class="st OK">${esc(fmt(r.confirmedAt))}</span>` : '<span class="st Check">waiting</span>'}</td></tr>`).join('') || '<tr><td colspan="4" class="hint">Nothing sent for this semester yet.</td></tr>'}</table>`);
    }));
  }
  const fmt = (s) => (s ? new Date(s).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }) : '');
  const probs = (p) => (p && p.length ? `<h3 style="font-size:14px">Check these</h3><ul class="flags">${p.map((x) => `<li><span class="sp sevM">check</span> ${esc(x)}</li>`).join('')}</ul>` : '');
  const plan = (groups, problems, title) => `<h3 style="font-size:14px">${title}</h3><table><tr><th>Lecturer</th><th>Email</th><th>Courses and syllabus file found in Drive</th></tr>${groups.map((g) => `<tr><td>${esc(g.lecturer)}</td><td>${esc(g.email)}</td><td>${g.courses.map((c) => `<b>${esc(c.code)}</b> ${c.syllabus ? esc(c.syllabus) : '<span class="sp sevM">no syllabus file</span>'}`).join('<br>')}</td></tr>`).join('')}</table>${probs(problems)}`;
  const msg = (t) => { const m = $('sndMsg'); if (m) m.textContent = t; };
  function status(kind, t) {
    const b = $('sndStatus'); if (!b) return;
    b.hidden = !t; b.className = 'sndStatus ' + (kind || ''); b.textContent = t || '';
    if (t) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  const out = (h) => { const o = $('sndOut'); if (o) o.innerHTML = h; };
  async function run(where, fn) {
    if (st.busy) return; st.busy = true;
    const v = $(opt.mount), btns = v ? Array.from(v.querySelectorAll('button')) : [];
    btns.forEach((x) => { x.disabled = true; });
    if (where === 'top') msg('Working…'); else if (!st.armed) status('busy', 'Working…');
    try { await fn(); if (where === 'top' && $('sndMsg') && $('sndMsg').textContent === 'Working…') msg(''); }
    catch (e) {
      const t = String(e.message || e);
      if (where === 'top') msg('✗ ' + t); else status('err', '✗ ' + (t.startsWith('Not sent') ? t : 'Failed: ' + t));
    } finally {
      st.busy = false; btns.forEach((x) => { if (x.isConnected) x.disabled = false; });
      const sb = $('sndStatus'); if (sb && sb.textContent === 'Working…') status('', '');
    }
  }
  const self = {
    init: render, render, call: (a, x) => { if (!$('sndUrl')) render(); return call(a, x); },
    conn: (u, k) => { cfg.url = u; cfg.key = k; if ($('sndUrl')) { $('sndUrl').value = u; $('sndKey').value = k; } },
  };
  all.push(self);
  return self;
  }
  // Main sender: the new syllabi (pending signature), with rubrics and flags.
  window.Sender = make({
    mount: 'viewSend', key: 'cmsSend', datasets: () => window.CMS_DATASETS || [],
    label: (x) => `${x.programme.code} · ${x.programme.cohort} · syllabi ${x.programme.year}`,
    intro: () => `<h2>Send new syllabi and rubrics to lecturers</h2>
      <p class="hint" style="background:#fdf0d5;border:1px solid #f0c97a;color:#8a5300;border-radius:8px;padding:9px 13px;margin:0 0 12px"><b>Pending signature (đang trình ký).</b> These syllabi are not in force yet. For the current semester, send from <b>Syllabi in force</b>. Once they are signed, set <b>SYLLABUS_FOLDER_ID</b> in the Apps Script to the folder with the new signed files before sending: until then the script looks in the old signed folder.</p>
      <p class="hint">Emails go out from your HSU Gmail through a Google Apps Script linked to a Google Sheet, which keeps lecturer emails and a send log with receipts. Each lecturer gets one email with the syllabus from your Drive folder, the rubrics as an Excel file, the revision flags if you tick the box, and a link to confirm receipt. <a href="https://github.com/anhduy940101/lscm/blob/main/tools/apps-script/README.md" target="_blank" rel="noopener">One-time setup (about 10 minutes)</a></p>`,
  });
  window.Sender.make = make;
})();
