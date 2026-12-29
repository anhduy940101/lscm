/* Syllabi in force: a self-contained section for the signed syllabi used now (list, replacement status, sending).
   Data: original_syllabi.js. Files stay private in Drive. Courses are phased out there with "retired" / "archived". */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAMES = { DV: 'DV · Vietnamese', DE: 'DE · English' };
  const st = { lang: 'all', q: '', sub: 'list' };
  const D = window.ORIGINAL_SYLLABI;
  const folder = (id) => 'https://drive.google.com/drive/folders/' + encodeURIComponent(id);
  const fresh = () => (window.CMS_DATASETS || []).flatMap((d) => d.courses);
  const base = (c) => c.slice(0, 5);
  const isRetired = (f) => D.archived || (D.retired || []).includes(f.code);
  const active = () => D.files.filter((f) => !isRetired(f));

  // New syllabus that will replace a signed one: same code, or DE → DI (FIATA). Otherwise only another language version exists.
  function next(f) {
    const same = fresh().map((c) => c.code).filter((c) => base(c) === base(f.code));
    const hit = same.find((c) => c === f.code) || (f.lang === 'DE' && same.find((c) => c.slice(5, 7) === 'DI'));
    return hit ? { kind: 'ready', code: hit } : same.length ? { kind: 'lang', code: same.join(', ') } : { kind: 'none', code: '' };
  }
  const PILL = {
    ready: (n) => `<b>${esc(n.code)}</b> <span class="sp sevM">pending signature</span>`,
    lang: (n) => `<span class="sp sevL">other language only</span> ${esc(n.code)}`,
    none: () => '<span class="sp sevH">no new version</span>',
  };
  const link = (f) => `<a href="https://drive.google.com/file/d/${encodeURIComponent(f.id)}/view" target="_blank" rel="noopener" title="${esc(f.file)}">Open file ↗</a> <span class="hint">${(f.kb / 1024).toFixed(1)} MB</span>${f.note ? `<div class="warn">${esc(f.note)}</div>` : ''}`;
  const table = (L) => `<div class="scroll"><table><tr><th>Course</th><th>Title</th><th>Issued</th><th>Will be replaced by</th><th>Signed file</th></tr>
    ${L.map((f) => `<tr><td class="small"><b>${esc(f.code)}</b></td><td>${esc(f.title)}</td><td class="small">${esc(f.sem || '—')}</td><td>${isRetired(f) ? 'replaced' : (PILL[next(f).kind])(next(f))}</td><td>${link(f)}</td></tr>`).join('')}</table></div>`;

  function draw() {
    const q = st.q.trim().toLowerCase();
    const list = active().filter((f) => (st.lang === 'all' || f.lang === st.lang) && (!q || (f.code + ' ' + f.title + ' ' + f.file).toLowerCase().includes(q)));
    $('origList').innerHTML = list.length ? ['DV', 'DE'].map((g) => {
      const L = list.filter((f) => f.lang === g);
      return L.length ? `<h3 style="font-size:15px;margin:16px 0 8px">${NAMES[g]} (${L.length}) <a class="hint" href="${folder(D.folders[g])}" target="_blank" rel="noopener">Open Drive folder ↗</a></h3>${table(L)}` : '';
    }).join('') : '<p class="hint">No syllabus matches.</p>';
    $('origListCard').querySelectorAll('.fbtn').forEach((b) => b.classList.toggle('on', b.dataset.l === st.lang));
  }
  function sub(s) {
    st.sub = s;
    $('origSub').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.sub === s));
    $('origListCard').classList.toggle('hidden', s !== 'list'); $('origSend').classList.toggle('hidden', s !== 'send');
  }
  function init() {
    const v = $('viewOriginals'); if (!v || !D) return;
    const A = active(), R = D.files.filter(isRetired), n = (g) => A.filter((f) => f.lang === g).length, k = (x) => A.filter((f) => next(f).kind === x).length;
    const kpi = (c, val, t) => `<div class="kpi ${c}"><div class="v">${val}</div><div class="k">${t}</div></div>`;
    const have = new Set(D.files.map((f) => base(f.code))), extra = fresh().filter((c) => !have.has(base(c.code))).map((c) => c.code);
    v.innerHTML = `<section class="card">
      <h2>${A.length ? `Syllabi in force · HK ${esc(D.semester)} (Đề cương hiện hành, bản có chữ ký)` : 'Archived syllabi (Đề cương đã được thay thế)'}</h2>
      <p class="hint">${A.length ? 'Signed syllabi used for teaching now. They will be phased out as the new syllabi, now pending signature (đang trình ký), come into force.' : 'All of these have been replaced. Kept for reference only.'} Files stay in Drive: sign in with an account that has access. List updated ${esc(D.updated)} · <a href="${folder(D.folder)}" target="_blank" rel="noopener">Drive folder ↗</a></p>
      <div class="kpis">${kpi('cOk', A.length, 'In force')}${kpi('cChk', k('ready'), 'Replacement pending signature')}${kpi('', k('lang'), 'New version in the other language only')}${kpi('cRev', k('none'), 'No new version')}${kpi('', R.length, 'Replaced')}</div>
      ${A.length && extra.length ? `<p class="hint" style="margin-top:10px">New syllabi with no signed file in this folder: <b>${esc(extra.join(', '))}</b>.</p>` : ''}
    </section>
    ${A.length ? `<nav class="tabs" id="origSub"><button class="tab on" data-sub="list">Syllabi</button><button class="tab" data-sub="send">Send to lecturers</button></nav>
    <section class="card" id="origListCard">
      <div class="filters">
        <button class="sec fbtn" data-l="all">All (${A.length})</button><button class="sec fbtn" data-l="DV">DV (${n('DV')})</button><button class="sec fbtn" data-l="DE">DE (${n('DE')})</button>
        <input type="text" id="origQ" aria-label="Search syllabi in force" placeholder="Search code or title">
      </div>
      <div id="origList"></div>
    </section>
    <div id="origSend" class="hidden"></div>` : ''}
    ${R.length ? `<section class="card"><details ${A.length ? '' : 'open'}><summary>Replaced syllabi (${R.length})</summary><div style="margin-top:10px">${table(R)}</div></details></section>` : ''}`;
    if (!A.length) { const t = document.querySelector('.tn[data-view=originals]'); if (t) t.textContent = 'Archived syllabi'; return; }
    v.querySelectorAll('.fbtn').forEach((b) => b.addEventListener('click', () => { st.lang = b.dataset.l; draw(); }));
    $('origQ').addEventListener('input', (e) => { st.q = e.target.value; draw(); });
    $('origSub').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => sub(b.dataset.sub)));
    draw();

    const IR = window.INFORCE_RUBRICS ? window.INFORCE_RUBRICS.courses : [], rub = (f) => IR.find((c) => c.code === f.code);
    const owner = (f) => { const F = fresh(), x = rub(f); return x ? x.lecturer : (F.find((c) => c.code === f.code) || F.find((c) => base(c.code) === base(f.code)) || {}).owner || ''; };
    const set = [{ courses: A.map((f) => ({ code: f.code, title: f.title, owner: owner(f), assess: [], clo: [], inforce: !!rub(f) })) }];
    let sem = 'HK ' + D.semester; try { sem = JSON.parse(localStorage.getItem('cmsSend') || '{}').semester || sem; } catch (e) { /* storage unavailable */ }
    window.Sender.make({
      mount: 'origSend', key: 'cmsSendCurrent', prefix: 'cur', signedOnly: true, defaults: { semester: sem }, datasets: () => set, label: () => 'Signed syllabi in force',
      intro: () => `<h2>Send signed syllabi to lecturers</h2><p class="hint">One email per lecturer with the signed PDF of each ticked course its HK ${esc(D.semester)} rubrics where they exist (see the <b>Rubrics</b> tab), and a link to confirm receipt. Revision flags are left out: they belong to the new syllabi. The Apps Script property <b>SYLLABUS_FOLDER_ID</b> must be <code>${esc(D.folder)}</code>.</p>`,
    }).init();
  }
  window.Originals = { init };
})();
