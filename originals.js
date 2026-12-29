/* Syllabi in force (DV / DE): links to the signed PDFs in Drive. Files stay private in Drive; this page only lists them. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAMES = { DV: 'DV · Vietnamese', DE: 'DE · English' };
  const st = { lang: 'all', q: '' };
  const folder = (id) => 'https://drive.google.com/drive/folders/' + encodeURIComponent(id);
  // DV, DE and DI codes with the same first five characters are versions of one course.
  function revision(code) {
    const ds = window.CMS_DATASETS || [], d = ds[ds.length - 1];
    return d ? d.courses.map((c) => c.code).filter((c) => c.slice(0, 5) === code.slice(0, 5)).sort() : [];
  }
  function rows() {
    const D = window.ORIGINAL_SYLLABI, q = st.q.trim().toLowerCase();
    const list = D.files.filter((f) => (st.lang === 'all' || f.lang === st.lang) && (!q || (f.code + ' ' + f.title + ' ' + f.file).toLowerCase().includes(q)));
    if (!list.length) return '<p class="hint">No syllabus matches.</p>';
    return ['DV', 'DE'].map((g) => {
      const L = list.filter((f) => f.lang === g); if (!L.length) return '';
      return `<h3 style="font-size:15px;margin:16px 0 8px">${NAMES[g]} (${L.length}) <a class="hint" href="${folder(D.folders[g])}" target="_blank" rel="noopener">Open Drive folder ↗</a></h3>
      <div class="scroll"><table><tr><th>Course</th><th>Title</th><th>Issued</th><th>2026 revision (under review)</th><th>Signed file</th></tr>
      ${L.map((f) => `<tr><td class="small"><b>${esc(f.code)}</b></td><td>${esc(f.title)}</td><td class="small">${esc(f.sem || '—')}</td><td>${esc(revision(f.code).join(', ') || '—')}</td><td><a href="https://drive.google.com/file/d/${encodeURIComponent(f.id)}/view" target="_blank" rel="noopener" title="${esc(f.file)}">Open PDF ↗</a> <span class="hint">${(f.kb / 1024).toFixed(1)} MB</span></td></tr>`).join('')}
      </table></div>`;
    }).join('');
  }
  function draw() {
    $('origList').innerHTML = rows();
    $('viewOriginals').querySelectorAll('.fbtn').forEach((b) => b.classList.toggle('on', b.dataset.l === st.lang));
  }
  function init() {
    const v = $('viewOriginals'), D = window.ORIGINAL_SYLLABI; if (!v || !D) return;
    const n = (g) => D.files.filter((f) => f.lang === g).length;
    v.innerHTML = `<section class="card">
      <h2>Syllabi in force · HK ${esc(D.semester)} (Đề cương hiện hành, bản có chữ ký)</h2>
      <p class="hint">Use these signed syllabi for HK ${esc(D.semester)}. The 2026 revisions are still under review and do not apply yet. Files stay in Drive: sign in with an account that has access to open them. List updated ${esc(D.updated)} · <a href="${folder(D.folder)}" target="_blank" rel="noopener">Drive folder ↗</a></p>
      <div class="filters">
        <button class="sec fbtn" data-l="all">All (${D.files.length})</button><button class="sec fbtn" data-l="DV">DV (${n('DV')})</button><button class="sec fbtn" data-l="DE">DE (${n('DE')})</button>
        <input type="text" id="origQ" aria-label="Search syllabi in force" placeholder="Search code or title">
      </div>
      <div id="origList"></div>
    </section>`;
    v.querySelectorAll('.fbtn').forEach((b) => b.addEventListener('click', () => { st.lang = b.dataset.l; draw(); }));
    $('origQ').addEventListener('input', (e) => { st.q = e.target.value; draw(); });
    draw();
  }
  window.Originals = { init };
})();
