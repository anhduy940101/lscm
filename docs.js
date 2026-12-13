/* Course documents: the templates pack (BM forms, guides) for each course, indexed from its Drive folder
   by the Apps Script mailer. Files stay private in Drive; this public page only shows the index it is given. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const datasets = () => window.CMS_DATASETS || [];
  const st = { d: null, i: 0, data: null, busy: false, msg: '' };
  const call = (a, x) => window.Sender.call(a, x);
  const fmt = (s) => (s ? new Date(s).toLocaleDateString('en-GB') : '');
  const CAT = { syllabus: 'syllabus versions', admin: 'semester admin files (decisions, lists, score sheets)', student: 'student reports (not listed here)', other: 'other files' };

  function render() {
    const v = $('viewDocs'); if (!v) return;
    const ds = datasets(); if (!ds.length) { v.innerHTML = '<section class="card hint">No dataset loaded.</section>'; return; }
    if (!st.d) { st.d = ds[ds.length - 1]; const k = st.d.courses.findIndex((c) => c.code === 'LG450DV01'); st.i = k >= 0 ? k : 0; }
    const d = st.d, c = d.courses[st.i], D = st.data;
    v.innerHTML = `<section class="card">
      <h2>Course documents · templates pack</h2>
      <p class="hint">Each course keeps its forms and guides (BM01b, BM02, BM03c, BM05b, BM06, BM08, HD_TTTN…) in a Drive folder. The mailer script indexes that folder into the <b>Documents</b> tab of your Sheet, sorting files by name into templates, syllabus versions, semester admin files and student work. Tick the templates that make up this course's pack; <b>Send to lecturers</b> can attach it for supervisors. Files stay private in Drive, and student work is never listed on this page. DE, DI and DV versions of a course share one folder.</p>
      <div class="toolbar">
        <div><label>Course</label><select id="docCourse">${d.courses.map((x, i) => `<option value="${i}" ${i === st.i ? 'selected' : ''}>${esc(x.code)} – ${esc(x.title)}</option>`).join('')}</select></div>
        <div style="flex:1;min-width:280px"><label>Drive folder for ${esc(c.code.slice(0, 5))} (link)</label><input type="text" id="docFolder" placeholder="https://drive.google.com/drive/folders/…" value="${D && D.folder ? 'https://drive.google.com/drive/folders/' + esc(D.folder) : ''}"></div>
      </div>
      <div class="btns"><button class="sec" id="docSave">Save folder</button><button id="docScan">↻ Scan Drive folder</button><button class="sec" id="docLoad">Load index</button></div>
      <p class="hint" id="docMsg">${esc(st.msg)}</p>
    </section>
    <section class="card">${D ? body(D) : '<p class="hint">Connect the mailer in <b>Send to lecturers</b>, then click <b>Load index</b> (or <b>Scan Drive folder</b> the first time).</p>'}</section>`;
    $('docCourse').addEventListener('change', (e) => { st.i = +e.target.value; st.data = null; st.msg = ''; render(); load(); });
    $('docSave').addEventListener('click', () => run(async () => { await call('setFolder', { code: c.code, folder: $('docFolder').value.trim() }); st.msg = 'Folder saved. Click "Scan Drive folder".'; }));
    $('docScan').addEventListener('click', () => run(async () => { st.msg = 'Scanning… large folders take up to a minute.'; render(); st.data = await call('scanDocs', { code: c.code }); st.msg = `Scanned ${new Date().toLocaleTimeString('en-GB')}.`; }));
    $('docLoad').addEventListener('click', () => load());
    v.querySelectorAll('.docPack').forEach((b) => b.addEventListener('change', () => run(async () => {
      await call('setPack', { fileId: b.dataset.id, on: b.checked });
      const t = (st.data.templates || []).concat(st.data.other || []).find((x) => x.id === b.dataset.id); if (t) t.pack = b.checked;
      st.msg = 'Pack updated.';
    })));
  }
  function body(D) {
    const T = (D.templates || []).concat((D.other || []).map((o) => Object.assign({}, o, { form: '' }))), n = T.filter((x) => x.pack).length, kb = T.filter((x) => x.pack).reduce((s, x) => s + (x.kb || 0), 0);
    const byForm = {}; T.forEach((t) => { const k = t.form || 'Guides and other templates'; (byForm[k] = byForm[k] || []).push(t); });
    // Unsorted files (e.g. a writing guide named without a BM code) are listed under the guides so they can join the pack.
    const keys = Object.keys(byForm).sort((a, b) => (a.startsWith('BM') ? 0 : 1) - (b.startsWith('BM') ? 0 : 1) || a.localeCompare(b));
    return `<h3 style="font-size:15px;margin:0 0 6px">Templates pack: ${n} file(s), ${(kb / 1024).toFixed(1)} MB</h3>
      <p class="hint">By default the newest file of each form is ticked. Older semester copies stay unticked.</p>
      ${T.length ? `<div class="scroll"><table><tr><th>In pack</th><th>Form</th><th>File</th><th>Semester</th><th>Updated</th></tr>
      ${keys.map((k) => byForm[k].sort((a, b) => (b.modified || '').localeCompare(a.modified || '')).map((t, j) => `<tr${j ? ' style="opacity:.75"' : ''}><td><input type="checkbox" class="docPack" data-id="${esc(t.id)}" ${t.pack ? 'checked' : ''}></td><td class="small"><b>${j ? '' : esc(k)}</b></td><td><a href="${esc(t.link)}" target="_blank" rel="noopener">${esc(t.title)}</a></td><td class="small">${esc(t.sem || '—')}</td><td class="small">${esc(fmt(t.modified))}</td></tr>`).join('')).join('')}
      </table></div>` : '<p class="hint">No templates found in the folder.</p>'}
      ${(D.syllabus || []).length ? `<h3 style="font-size:14px;margin:16px 0 6px">Syllabus versions in the folder</h3><ul class="hint">${D.syllabus.map((t) => `<li><a href="${esc(t.link)}" target="_blank" rel="noopener">${esc(t.title)}</a> · ${esc(fmt(t.modified))}</li>`).join('')}</ul>` : ''}
      <p class="hint" style="margin-top:10px">Also in the folder: ${Object.keys(CAT).filter((k) => k !== 'syllabus' && k !== 'other' && D.count[k]).map((k) => `${D.count[k]} ${CAT[k]}`).join(' · ') || 'nothing else'}.</p>`;
  }
  async function load() { await run(async () => { st.data = await call('docs', { code: st.d.courses[st.i].code }); st.msg = ''; }); }
  async function run(fn) {
    if (st.busy) return; st.busy = true;
    try { await fn(); } catch (e) { st.msg = String(e.message || e); } finally { st.busy = false; render(); }
  }
  window.Docs = { init: render, render };
})();
