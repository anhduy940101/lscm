/* Course Management System: courses dashboard (CLO – PLO – PI alignment and revision flags). */
(function () {
  'use strict';
  const Al = window.Align, E = window.SyllabusEngine;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const env = { JSZip: window.JSZip, DOMParser: window.DOMParser, XMLSerializer: window.XMLSerializer };
  const SEV = { High: 'sevH', Medium: 'sevM', Low: 'sevL' };
  const st = { data: null, results: [], prog: null, sel: null, sub: 'courses', filter: 'all', owner: '', q: '' };

  const datasets = () => window.CMS_DATASETS || [];
  const label = (d) => `${d.programme.code} · ${d.programme.cohort} · syllabi ${d.programme.year} (${d.courses.length} courses)`;

  function load(d) {
    st.data = d; st.sel = null;
    st.results = d.courses.map((c) => Al.analyse(c, d.programme, d.review));
    st.prog = Al.programme(d.courses, st.results, d.programme, d.review);
    render();
  }
  function saveFile(name, blob) {
    const fn = window.CMS_SAVE || ((n, b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); });
    return fn(name, blob);
  }

  // ---------- render ----------
  function render() {
    const d = st.data, R = st.results;
    $('cmsSet').innerHTML = datasets().map((x, i) => `<option value="${i}" ${x === d ? 'selected' : ''}>${esc(label(x))}</option>`).join('');
    const n = (s) => R.filter((r) => r.status === s).length;
    const piOk = st.prog.piHealth.filter((p) => p.rows.some((x) => x.row.state !== 'fix')).length;
    const ploOk = d.programme.plos.filter((p) => st.prog.cover[p.id].length).length;
    $('cmsCards').innerHTML = [
      ['Courses', d.courses.length, ''], ['Revise', n('Revise'), 'cRev'], ['Check', n('Check'), 'cChk'], ['OK', n('OK'), 'cOk'],
      ['PIs with usable evidence', `${piOk}/${d.programme.pis.length}`, piOk < d.programme.pis.length ? 'cChk' : 'cOk'],
      ['PLOs mapped by CLOs', `${ploOk}/${d.programme.plos.length}`, ploOk < d.programme.plos.length ? 'cRev' : 'cOk'],
    ].map(([k, v, c]) => `<div class="kpi ${c}"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
    $('cmsSource').textContent = `Built ${d.builtAt || ''} from ${d.courses.length} syllabi · BM1 plan ${d.programme.cohort} · review: ${(d.review && d.review.source) || 'none'}`;
    document.querySelectorAll('#cmsSub button').forEach((b) => b.classList.toggle('on', b.dataset.sub === st.sub));
    ({ courses: renderCourses, pi: renderPI, plo: renderPLO, prog: renderProg })[st.sub]();
  }

  function renderCourses() {
    const d = st.data;
    const owners = Array.from(new Set(d.courses.map((c) => c.owner).filter(Boolean))).sort();
    let rows = d.courses.map((c, i) => ({ c, r: st.results[i], i }));
    if (st.filter !== 'all') rows = rows.filter((x) => x.r.status === st.filter);
    if (st.owner) rows = rows.filter((x) => x.c.owner === st.owner);
    if (st.q) rows = rows.filter((x) => (x.c.code + ' ' + x.c.title).toLowerCase().includes(st.q.toLowerCase()));
    const order = { Revise: 0, Check: 1, OK: 2 };
    rows.sort((a, b) => order[a.r.status] - order[b.r.status] || b.r.counts.H - a.r.counts.H || a.c.code.localeCompare(b.c.code));
    $('cmsBody').innerHTML = `
      <div class="filters">
        ${['all', 'Revise', 'Check', 'OK'].map((f) => `<button class="sec fbtn ${st.filter === f ? 'on' : ''}" data-f="${f}">${f === 'all' ? 'All' : f}</button>`).join('')}
        <select id="cmsOwner"><option value="">All lecturers</option>${owners.map((o) => `<option ${o === st.owner ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
        <input type="text" id="cmsQ" placeholder="Search code or title" value="${esc(st.q)}">
      </div>
      <div class="scroll"><table class="clist"><tr><th>Status</th><th>Course</th><th>Lecturer</th><th>CLOs</th><th>PLOs</th><th>BM1 PIs</th><th>Active learning</th><th>Flags</th><th>QA guideline</th></tr>
      ${rows.map(({ c, r, i }) => {
        const plos = Array.from(new Set(c.clo.flatMap((x) => x.plos))).sort((a, b) => +a.slice(3) - +b.slice(3));
        const g = r.guideline;
        return `<tr class="crow ${st.sel === i ? 'sel' : ''}" data-i="${i}"><td><span class="st ${r.status}">${r.status}</span></td><td><b>${esc(c.code)}</b><div class="hint">${esc(c.title)}</div></td><td class="small">${esc(c.owner || '—')}</td><td>${c.clo.length}</td><td>${plos.length}<div class="hint">${esc(plos.map((x) => x.slice(3)).join(', '))}</div></td><td>${r.piRows.map((p) => `<span class="pi ${p.state}">${esc(p.pi.replace('PI ', ''))}</span>`).join(' ') || '—'}</td><td>${r.isPlacement ? '<span class="hint">placement</span>' : r.activeShare == null ? '—' : bar(r.activeShare)}</td><td class="small">${sevPills(r.counts)}</td><td class="small">${g ? `${g.gFail} not met<div class="hint">priority ${esc(g.priority)}</div>` : '—'}</td></tr>`;
      }).join('')}</table></div>
      <div id="cmsDetail"></div>`;
    $('cmsBody').querySelectorAll('.fbtn').forEach((b) => b.addEventListener('click', () => { st.filter = b.dataset.f; render(); }));
    $('cmsOwner').addEventListener('change', (e) => { st.owner = e.target.value; render(); });
    $('cmsQ').addEventListener('input', (e) => { st.q = e.target.value; const p = e.target.selectionStart; render(); const q = $('cmsQ'); q.focus(); q.setSelectionRange(p, p); });
    $('cmsBody').querySelectorAll('tr.crow').forEach((tr) => tr.addEventListener('click', () => { st.sel = +tr.dataset.i; render(); $('cmsDetail').scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
    // Close the detail panel when the selected course is hidden by the current filters,
    // so one lecturer's course never shows under another lecturer's list.
    if (st.sel != null && !rows.some((x) => x.i === st.sel)) st.sel = null;
    if (st.sel != null) renderDetail(st.sel);
  }
  const bar = (x) => `<div class="bar"><span style="width:${Math.round(x * 100)}%" class="${x < 0.15 ? 'lo' : x < 0.3 ? 'mid' : 'hi'}"></span></div><span class="hint">${Math.round(x * 100)}%</span>`;
  const sevPills = (c) => ['H', 'M', 'L'].map((k) => (c[k] ? `<span class="sp ${'sev' + k}">${c[k]} ${k === 'H' ? 'high' : k === 'M' ? 'med' : 'low'}</span>` : '')).join(' ') || '<span class="hint">none</span>';

  function renderDetail(i) {
    const c = st.data.courses[i], r = st.results[i], P = st.data.programme;
    const piOf = (cl) => r.piRows.filter((p) => cl.plos.indexOf(p.plo) >= 0).map((p) => p.pi);
    const lvl = (cl) => (cl.vLevel == null ? '<span class="hint">?</span>' : `${esc(cl.verb)}<div class="hint">${esc(Al.scaleName(cl.vDomain, cl.vLevel))}</div>`);
    const areas = ['PI evidence', 'CLO', 'Assessment', 'Pedagogy', 'QA guideline'];
    $('cmsDetail').innerHTML = `<div class="card detail">
      <div class="dhead"><span class="st ${r.status}">${r.status}</span> <b>${esc(c.code)}</b> – ${esc(c.title)} <span class="hint">· ${esc(c.owner || 'lecturer not set')} · ${c.lang === 'EN' ? 'taught in English' : 'taught in Vietnamese'} · ${esc(c.semester || '')}</span></div>
      <h3>CLO → PLO → PI</h3>
      <div class="scroll"><table><tr><th>CLO</th><th>Statement</th><th>Verb (level)</th><th>PLOs</th><th>BM1 PIs</th><th>Assessed by</th></tr>
      ${c.clo.map((cl) => `<tr><td><b>${esc(cl.id)}</b></td><td>${esc(cl.text)}</td><td class="small">${lvl(cl)}</td><td class="small">${esc(cl.plos.join(', '))}</td><td class="small">${esc(piOf(cl).join(', ') || '—')}</td><td class="small">${(cl.assessedBy || []).map(esc).join('<br>') || '<span class="sevH sp">not graded</span>'}</td></tr>`).join('')}</table></div>
      <h3>Teaching and learning methods</h3>
      ${c.methods.length ? `<div class="scroll"><table><tr><th>Method</th><th>Type</th><th>Periods</th><th>Description</th></tr>${c.methods.map((m) => `<tr><td>${esc(m.name)}</td><td class="small">${esc(Al.METHOD_EN[m.main] || m.main)}</td><td>${m.periods == null ? '—' : m.periods}</td><td class="hint">${esc(m.desc).slice(0, 260)}</td></tr>`).join('')}</table></div>` : '<p class="hint">No methods table in section F.</p>'}
      <h3>BM1 PI evidence</h3>
      ${r.piRows.length ? `<div class="scroll"><table><tr><th>PI</th><th>Level</th><th>Evidence in BM1</th><th>Result</th></tr>${r.piRows.map((p) => `<tr><td><span class="pi ${p.state}">${esc(p.pi)}</span></td><td>${p.level || ''}</td><td class="small">${esc(p.evidence)}</td><td class="small">${esc(p.result || '—')}</td></tr>`).join('')}</table></div>` : '<p class="hint">This course is not an evidence course in BM1.</p>'}
      <h3>What to revise</h3>
      ${areas.map((a) => { const f = r.flags.filter((x) => x.area === a); return f.length ? `<h4>${a} <span class="hint">(${f.length})</span></h4><ul class="flags">${f.map((x) => `<li><span class="sp ${SEV[x.sev]}">${x.sev}</span> ${esc(x.msg)}${x.fix ? `<div class="fix">→ ${esc(x.fix)}</div>` : ''}${x.manual ? `<div class="hint">From the 11/12 review${x.owner ? ' · ' + esc(x.owner) : ''}${x.status ? ' · ' + esc(x.status) : ''}</div>` : ''}</li>`).join('')}</ul>` : ''; }).join('') || '<p class="hint">Nothing to revise.</p>'}
      <div class="btns"><button class="sec" id="cmsOpenForms">Compare versions / BM10–BM11 →</button></div>
    </div>`;
    $('cmsOpenForms').addEventListener('click', () => window.CMS_GOTO && window.CMS_GOTO('forms'));
  }

  function renderPI() {
    const P = st.data.programme;
    $('cmsBody').innerHTML = `<p class="hint">Each PI in the BM1 plan (${esc(P.cohort)}) with its evidence courses. Green = usable, amber = check, red = must fix before the PI can be measured. Click a course to open it.</p>
      <div class="scroll"><table><tr><th>PI</th><th>Level</th><th>Statement</th><th>Evidence courses</th></tr>
      ${st.prog.piHealth.map((h) => { const pi = P.pis.find((x) => x.id === h.pi); return `<tr><td><b>${esc(h.pi)}</b><div class="hint">${esc(h.plo)}</div></td><td>${h.level || ''}</td><td class="hint" style="min-width:320px">${esc(pi.text)}</td><td style="min-width:200px">${h.rows.map((x) => `<a href="#" class="pi ${x.row.state} jump" data-code="${esc(x.code)}" title="${esc(x.row.evidence)}">${esc(x.code)}</a>`).join(' ')}${h.missing.map((m) => ` <span class="pi miss" title="Syllabus not loaded">${esc(m)}</span>`).join('')}</td></tr>`; }).join('')}</table></div>`;
    jumpLinks();
  }
  function renderPLO() {
    const d = st.data, P = d.programme;
    $('cmsBody').innerHTML = `<p class="hint">Which CLOs map to each PLO. Domain and level come from the BM1 plan; empty rows mean no course in this set develops the PLO.</p>
      <div class="scroll"><table class="matrix"><tr><th>PLO</th>${d.courses.map((c) => `<th class="vert"><a href="#" class="jump" data-code="${esc(c.code)}">${esc(c.code)}</a></th>`).join('')}<th>Courses</th></tr>
      ${P.plos.map((p) => `<tr><td title="${esc(p.text)}"><b>${esc(p.id)}</b><div class="hint">${esc(p.levelText)}</div></td>${d.courses.map((c) => { const ids = c.clo.filter((x) => x.plos.indexOf(p.id) >= 0).map((x) => x.id.replace('CLO', '')); return `<td class="${ids.length ? 'hit' : ''}">${ids.join(',')}</td>`; }).join('')}<td><b>${st.prog.cover[p.id].length}</b></td></tr>`).join('')}</table></div>`;
    jumpLinks();
  }
  function renderProg() {
    const pf = st.prog.flags, d = st.data;
    $('cmsBody').innerHTML = `<h3>Programme flags</h3><ul class="flags">${pf.map((x) => `<li><span class="sp ${SEV[x.sev]}">${x.sev}</span> ${esc(x.msg)}<div class="fix">→ ${esc(x.fix)}</div></li>`).join('') || '<li class="hint">None.</li>'}</ul>
      <h3>Digital competence and AI (TT54/2026)</h3><p>${st.prog.digital.length}/${d.courses.length} syllabi mention digital tools or AI: <span class="hint">${esc(st.prog.digital.join(', '))}</span>. Courses without any mention: <span class="hint">${esc(d.courses.filter((c) => !c.digital).map((c) => c.code).join(', ') || 'none')}</span>.</p>
      <h3>How the checks work</h3><ul class="hint rules">
      <li><b>Constructive alignment:</b> each CLO's verb sets its level (Bloom 1–6 for knowledge; skill 1–5; attitude 1–5). Teaching activities and assessment tasks must practise and test that same level. CLOs at Analyse level or above need active learning (cases, projects, workshops, simulations), not lecture only.</li>
      <li><b>Domain fit:</b> CLOs mapped to PLO6 need negotiation practice, PLO7 group work with individual accountability, PLO8 software sessions, PLO9 English tasks, PLO11 research or self-study tasks.</li>
      <li><b>Assessment:</b> every CLO is graded; at least 3 components; final at least 50%; weights total 100%; higher-order CLOs are not tested only by quizzes.</li>
      <li><b>BM1 PI evidence:</b> the CLO named in BM1 exists, maps to the PI's PLO, reaches the PI level and is graded. Manual results from the 11/12 review are shown with owner and status.</li>
      <li><b>Status:</b> Revise = at least one high flag or QA priority "Cao"; Check = medium flags only; OK = low or none. Levels estimated from verbs are a guide: confirm against the CLO–PLO level matrix.</li></ul>`;
  }
  function jumpLinks() {
    $('cmsBody').querySelectorAll('.jump').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault(); const i = st.data.courses.findIndex((c) => c.code === a.dataset.code); if (i < 0) return;
      st.sub = 'courses'; st.filter = 'all'; st.owner = ''; st.q = ''; st.sel = i; render(); $('cmsDetail').scrollIntoView({ behavior: 'smooth' });
    }));
  }

  // ---------- actions ----------
  async function addSyllabi(files) {
    const d = st.data; let n = 0, bad = [];
    for (const f of files) {
      if (!/\.docx$/i.test(f.name)) { bad.push(f.name); continue; }
      try {
        const p = await E.parseDocx(await f.arrayBuffer(), env);
        const code = p.code || (f.name.toUpperCase().match(/[A-Z]{2}\d{3}[A-Z]{2}\d{2}/) || [''])[0];
        const old = d.courses.findIndex((c) => c.code === code);
        const rec = Al.toRecord(Object.assign(p, { code }), { owner: old >= 0 ? d.courses[old].owner : ((d.review && d.review.summary[code]) || {}).owner || '', file: f.name });
        if (old >= 0) d.courses[old] = rec; else d.courses.push(rec);
        n++;
      } catch (e) { bad.push(f.name); }
    }
    d.builtAt = new Date().toISOString().slice(0, 10);
    load(d);
    $('cmsMsg').textContent = `${n} syllabus file(s) added or replaced.${bad.length ? ' Skipped: ' + bad.join(', ') : ''}`;
  }
  function csv(rows) {
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    return '﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n');
  }
  function exportFlags() {
    const rows = [['Course', 'Title', 'Lecturer', 'Status', 'Severity', 'Area', 'Issue', 'Suggested fix', 'Source', 'Fix status']];
    st.data.courses.forEach((c, i) => st.results[i].flags.forEach((f) => rows.push([c.code, c.title, f.owner || c.owner, st.results[i].status, f.sev, f.area, f.msg, f.fix, f.manual ? 'Review 11/12' : 'Automatic check', f.status || ''])));
    st.prog.flags.forEach((f) => rows.push(['Programme', '', '', '', f.sev, 'Programme', f.msg, f.fix, 'Automatic check', '']));
    saveFile(`Revision flags_${st.data.programme.code}_${st.data.programme.cohort}_${new Date().toISOString().slice(0, 10)}.csv`, new Blob([csv(rows)], { type: 'text/csv' }));
  }
  function exportDataset() {
    const d = st.data;
    saveFile(`CMS dataset_${d.programme.code}_${d.programme.cohort}_${d.programme.year}.json`, new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' }));
  }
  async function importDataset(file) {
    try {
      const d = JSON.parse(await file.text());
      if (!d.programme || !Array.isArray(d.courses)) throw new Error('not a dataset file');
      window.CMS_DATASETS.push(d); load(d);
      $('cmsMsg').textContent = 'Loaded ' + file.name;
    } catch (e) { $('cmsMsg').textContent = 'Could not load ' + file.name + ': ' + e.message; }
  }

  // ---------- wiring ----------
  function init() {
    if (!datasets().length) { $('cmsBody').innerHTML = '<p class="hint">No dataset loaded.</p>'; return; }
    $('cmsSet').addEventListener('change', (e) => load(datasets()[+e.target.value]));
    document.querySelectorAll('#cmsSub button').forEach((b) => b.addEventListener('click', () => { st.sub = b.dataset.sub; render(); }));
    $('cmsAdd').addEventListener('click', () => $('cmsAddFile').click());
    $('cmsAddFile').addEventListener('change', (e) => { addSyllabi(Array.from(e.target.files || [])); e.target.value = ''; });
    $('cmsCSV').addEventListener('click', exportFlags);
    $('cmsSave').addEventListener('click', exportDataset);
    $('cmsLoad').addEventListener('click', () => $('cmsLoadFile').click());
    $('cmsLoadFile').addEventListener('change', (e) => { if (e.target.files[0]) importDataset(e.target.files[0]); e.target.value = ''; });
    load(datasets()[datasets().length - 1]);
  }
  window.CMS = { init, load };
})();
