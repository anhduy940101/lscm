/* CLO – PLO – PI alignment checks for HSU course syllabi.
   Works in the browser (window.Align) and in Node (module.exports).
   Input: a syllabus parsed by SyllabusEngine.parseDocx, the programme config (PLO, PI, BM1 plan)
   and, optionally, a manual review (PI evidence results, QA guideline results). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Align = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- verbs: Bloom (knowledge 1–6), skill scale (1–5), attitude scale (1–5) ----------
  const K = [
    [1, ['define', 'list', 'recall', 'recognise', 'recognize', 'identify', 'name', 'state', 'nêu', 'liệt kê', 'nhận biết', 'xác định', 'nhắc lại', 'nhận diện']],
    [2, ['explain', 'describe', 'summarise', 'summarize', 'classify', 'interpret', 'discuss', 'outline', 'distinguish', 'understand', 'giải thích', 'mô tả', 'trình bày', 'tóm tắt', 'phân loại', 'phân biệt', 'hiểu', 'thảo luận', 'diễn giải']],
    [3, ['apply', 'use', 'calculate', 'compute', 'prepare', 'complete', 'demonstrate', 'implement', 'solve', 'execute', 'operate', 'perform', 'practise', 'practice', 'carry out', 'conduct', 'estimate', 'determine', 'handle', 'record', 'complete', 'process', 'issue', 'fill', 'draft', 'vận dụng', 'áp dụng', 'tính toán', 'tính', 'lập', 'thực hiện', 'sử dụng', 'giải quyết', 'soạn', 'thu thập', 'khai báo', 'ứng dụng']],
    [4, ['analyse', 'analyze', 'compare', 'examine', 'differentiate', 'investigate', 'diagnose', 'contrast', 'phân tích', 'so sánh', 'khảo sát']],
    [5, ['evaluate', 'assess', 'justify', 'critique', 'recommend', 'select', 'choose', 'appraise', 'judge', 'prioritise', 'prioritize', 'đánh giá', 'lựa chọn', 'thẩm định', 'rút ra', 'biện luận']],
    [6, ['design', 'create', 'develop', 'formulate', 'plan', 'construct', 'propose', 'produce', 'compose', 'build', 'devise', 'thiết kế', 'xây dựng', 'đề xuất', 'phát triển', 'lập kế hoạch', 'sáng tạo', 'tổng hợp']],
  ];
  const S = [
    [3, ['present', 'communicate', 'write', 'report', 'thuyết trình', 'giao tiếp', 'viết', 'báo cáo']],
    [4, ['negotiate', 'coordinate', 'collaborate', 'lead', 'work', 'cooperate', 'đàm phán', 'thương lượng', 'phối hợp', 'hợp tác', 'làm việc', 'lãnh đạo', 'điều phối']],
  ];
  const A = [
    [2, ['comply', 'follow', 'respect', 'adhere', 'observe', 'tuân thủ', 'tôn trọng', 'chấp hành']],
    [3, ['show', 'display', 'value', 'commit', 'take responsibility', 'thể hiện', 'cam kết', 'có trách nhiệm']],
    [4, ['reflect', 'organise', 'organize', 'self-direct', 'phản tư', 'tự tổ chức', 'tổ chức']],
    [5, ['adapt', 'adjust', 'thích ứng', 'điều chỉnh']],
  ];
  const BLOOM = ['', 'Remember', 'Understand', 'Apply', 'Analyse', 'Evaluate', 'Create'];
  const SKILL = ['', 'Imitate', 'Manipulate', 'Precision', 'Articulate', 'Naturalise'];
  const ATT = ['', 'Receive', 'Respond', 'Value', 'Organise', 'Characterise'];

  const lower = (s) => String(s || '').toLowerCase().normalize('NFC');
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // The first action verb of a CLO (looks only at the first few words).
  function verbOf(text) {
    const head = lower(text).replace(/^[^a-zà-ỹđ]+/i, '').split(/[,.;:(]/)[0].split(/\s+/).slice(0, 4).join(' ');
    let best = null;
    const scan = (list, domain) => list.forEach(([lvl, words]) => words.forEach((w) => {
      const m = head.match(new RegExp('(^|\\s)' + esc(w) + '(s|es|d|ed|ing)?(\\s|$)'));
      if (m && (!best || m.index < best.pos || (m.index === best.pos && w.length > best.verb.length))) best = { verb: w, level: lvl, domain, pos: m.index };
    }));
    scan(K, 'K'); scan(S, 'S'); scan(A, 'A');
    if (best && best.verb === 'demonstrate' && /responsib|initiative|integrity|ethic|commitment|attitude|compliance/.test(lower(text))) best = { verb: 'demonstrate (attitude)', level: 3, domain: 'A', pos: best.pos };
    return best;
  }
  // Estimated level of a CLO on the scale of a PLO domain.
  function levelFor(v, domain) {
    if (!v) return null;
    if (domain === 'K') return v.domain === 'K' ? v.level : 3;
    if (domain === 'S') return v.domain === 'S' ? v.level : v.domain === 'K' ? [0, 2, 2, 3, 4, 5, 5][v.level] : null;
    if (domain === 'A') return v.domain === 'A' ? v.level : null;
    return null;
  }
  const scaleName = (domain, lvl) => (lvl == null ? '?' : (domain === 'K' ? BLOOM : domain === 'S' ? SKILL : ATT)[lvl] + ' (' + lvl + ')');

  // ---------- teaching and learning methods ----------
  const METHOD = [
    ['lecture', /lecture|lý thuyết|giảng/i], ['discussion', /discuss|thảo luận|brainstorm|debate/i], ['case', /case|tình huống/i],
    ['group', /group|nhóm|team/i], ['presentation', /present|thuyết trình/i], ['project', /project|dự án|đề án|tender|thầu|report|báo cáo/i],
    ['practice', /exercise|bài tập|calculation|thực hành|workshop|practical|hands-on/i], ['software', /excel|software|phần mềm|computer|máy tính|ecus|laptop|wms|erp|power ?bi|python|tableau/i],
    ['roleplay', /role-?play|đóng vai|negotiat|đàm phán|simulat|mô phỏng|game/i], ['field', /field ?trip|thực tế|visit|tham quan|study tour|workplace|internship|thực tập|doanh nghiệp/i],
    ['flipped', /flipped|self-study|tự học|before class|trước buổi học|trước khi đến lớp/i], ['research', /research|nghiên cứu|literature|tổng quan tài liệu|data collection|thu thập dữ liệu/i],
    ['quiz', /quiz|test|kiểm tra/i], ['supervision', /supervis|hướng dẫn|gvhd|mentor/i],
  ];
  const ACTIVE = ['discussion', 'case', 'group', 'presentation', 'project', 'practice', 'software', 'roleplay', 'field', 'research', 'supervision'];
  const METHOD_EN = { lecture: 'Lecture', discussion: 'Discussion', case: 'Case study', group: 'Group work', presentation: 'Presentation', project: 'Project / report', practice: 'Exercises / workshop', software: 'Software / Excel', roleplay: 'Role-play / simulation', field: 'Field / workplace', flipped: 'Flipped / self-study', research: 'Research', quiz: 'Quiz / test', supervision: 'Supervision' };
  const tags = (s) => METHOD.filter(([, re]) => re.test(s)).map(([k]) => k);

  function parseMethods(modes) {
    const rooms = {}, methods = [], req = [];
    let part = 'rooms';
    (modes || []).forEach((line) => {
      const c = line.split('|').map((x) => x.trim());
      if (/modes of instruction|hình thức tổ chức|cách tổ chức|^format$/i.test(c[1] || '') || /modes of instruction|hình thức tổ chức|cách tổ chức giảng dạy/i.test(line)) { part = 'methods'; return; }
      if (/^(requirements|yêu cầu)/i.test(line)) { part = 'req'; return; }
      if (/^(how to organi[sz]e|cách tổ chức)/i.test(line)) return;
      if (c.length === 1) { if (part !== 'methods') req.push(line); return; }
      if (/^(total|tổng)/i.test(c[0])) return;
      if (part === 'rooms' && c.length >= 3 && /^\d+$/.test(c[0])) rooms[c[1]] = parseInt(c[c.length - 1], 10) || 0;
      else if (part === 'methods' && /^\d+$/.test(c[0])) {
        const name = c[1] || '', desc = c.length >= 4 ? c[2] : '', periods = parseInt(c[c.length - 1], 10);
        const nt = tags(name).filter((t) => t !== 'lecture');
        methods.push({ name, desc, periods: isNaN(periods) ? null : periods, tags: tags(name + ' ' + desc), main: nt[0] || tags(name)[0] || tags(desc)[0] || 'other' });
      }
    });
    return { rooms, methods, req };
  }

  // ---------- normalised course record ----------
  const pct = (w) => { const m = String(w || '').match(/(\d+(?:[.,]\d+)?)\s*%/); return m ? parseFloat(m[1].replace(',', '.')) : null; };
  function cloList(s) {
    const out = [];
    String(s || '').replace(/CLO\s*(\d+)(?:\s*[–-]\s*CLO\s*(\d+))?/gi, (m, a, b) => { const x = +a, y = b ? +b : x; for (let i = x; i <= y; i++) out.push('CLO' + i); });
    return Array.from(new Set(out));
  }
  const ploList = (s) => Array.from(new Set((String(s || '').match(/PLO\s*\d+/gi) || []).map((x) => x.replace(/\s+/g, '').toUpperCase())));

  function toRecord(parsed, extra) {
    extra = extra || {};
    const code = parsed.code || extra.code || '';
    const m = parseMethods(parsed.modes);
    const allMethodText = m.methods.map((x) => x.name + ' ' + x.desc).join(' ') + ' ' + m.req.join(' ');
    const lang = /D[EI]\d*$/.test(code) || /language of teaching[^.]*english|in english/i.test(m.req.join(' ')) ? 'EN' : 'VI';
    const assess = (parsed.assess || []).map((a) => ({ name: a.name, method: a.method || '', weight: pct(a.weight), weightText: a.weight, clos: cloList(a.clos), time: a.time || '' }))
      .filter((a) => !/^\(\d+\)$/.test(a.name));
    return {
      code, title: parsed.title || '', semester: parsed.semester || '', credits: parsed.credits || '', lang,
      owner: extra.owner || '', file: extra.file || '',
      clo: (parsed.clo || []).map((c) => { const v = verbOf(c.text); return { id: String(c.id).replace(/\s+/g, '').toUpperCase(), text: c.text, plos: ploList(c.plo), verb: v ? v.verb : '', vDomain: v ? v.domain : '', vLevel: v ? v.level : null }; }),
      assess, rooms: m.rooms, methods: m.methods, requirements: m.req,
      methodTags: Array.from(new Set(m.methods.flatMap((x) => x.tags).concat(tags(m.req.join(' ')).filter((t) => t === 'software' || t === 'flipped')))),
      explain: (parsed.assessExplain || []).join('\n'),
      digital: /\b(ai|genai|chatgpt)\b|artificial intelligence|trí tuệ nhân tạo|digital|chuyển đổi số|số hóa|số hoá/i.test((parsed.allText || '') + ' ' + allMethodText),
    };
  }

  // ---------- checks ----------
  const base = (c) => (String(c || '').match(/^[A-Z]+\d+/) || [''])[0];
  const H = 'High', M = 'Medium', L = 'Low';

  function analyse(course, prog, review) {
    const flags = [];
    const add = (sev, area, msg, fix, extra) => flags.push(Object.assign({ sev, area, msg, fix: fix || '' }, extra || {}));
    const plo = (id) => prog.plos.find((p) => p.id === id) || { domain: 'K', level: null, text: '' };
    const weighted = course.assess.filter((a) => a.weight != null && a.weight > 0);
    const has = (t) => course.methodTags.indexOf(t) >= 0;
    const activeMethods = course.methods.filter((x) => ACTIVE.indexOf(x.main) >= 0);
    const totalP = course.methods.reduce((s, x) => s + (x.periods || 0), 0);
    const activeP = activeMethods.reduce((s, x) => s + (x.periods || 0), 0);
    const activeShare = totalP ? activeP / totalP : null;
    const isPlacement = /intern|thực tập|khóa luận|khoá luận|graduation paper|đề án|thesis|capstone/i.test(course.title) || (course.methods.some((x) => x.main === 'field') && !course.methods.some((x) => x.main === 'lecture'));

    // structure (QA guideline E1/E2)
    if (course.clo.length < 3 || course.clo.length > 5) add(H, 'CLO', `${course.clo.length} CLOs (rule: 3–5).`, 'Merge or split CLOs to reach 3–5, one Bloom verb each.');
    if (course.clo.some((c) => /\.\d/.test(c.id))) add(H, 'CLO', 'Uses sub-CLOs (e.g. CLO1.1).', 'Replace sub-CLOs with 3–5 single CLOs.');
    const coursePLOs = Array.from(new Set(course.clo.flatMap((c) => c.plos)));
    if (coursePLOs.length > 8) add(M, 'CLO', `The course claims ${coursePLOs.length} of 12 PLOs.`, 'Focus on the PLOs the course really teaches and grades (usually 4–7); weak links dilute PI evidence.');
    course.clo.forEach((c) => {
      if (!c.plos.length) add(H, 'CLO', `${c.id} has no PLO.`, 'Map it to its 2–4 strongest PLOs.', { clo: c.id });
      else if (c.plos.length > 4) add(M, 'CLO', `${c.id} maps to ${c.plos.length} PLOs (${c.plos.join(', ')}); rule is the 2–4 strongest.`, 'Keep the 2–4 PLOs this CLO really develops and assesses.', { clo: c.id });
      if (!c.verb) add(L, 'CLO', `${c.id}: action verb not recognised.`, 'Start the CLO with one measurable Bloom verb.', { clo: c.id });
    });

    // assessment (H1) and assessment–CLO alignment
    const sum = weighted.reduce((s, a) => s + a.weight, 0);
    if (course.assess.length) {
      if (weighted.length < 3) add(H, 'Assessment', `${weighted.length} weighted components (rule: at least 3).`, 'Add a component or split one.');
      if (Math.abs(sum - 100) > 0.5) add(H, 'Assessment', `Weights add up to ${sum}% (should be 100%).`, 'Fix the weights in section H.');
      const fin = weighted.filter((a) => /final|cuối|viva|bảo vệ|thi\b|exam/i.test(a.name));
      const finW = fin.length ? Math.max.apply(null, fin.map((a) => a.weight)) : (weighted.length ? Math.max.apply(null, weighted.map((a) => a.weight)) : 0);
      if (finW < 50) add(H, 'Assessment', `Final component is ${finW}% (rule: at least 50%).`, 'Raise the final component to 50% or more.');
      weighted.filter((a) => !a.clos.length).forEach((a) => add(M, 'Assessment', `"${a.name}" is not linked to any CLO.`, 'List the CLOs this component assesses.'));
      course.clo.forEach((c) => {
        const by = weighted.filter((a) => a.clos.indexOf(c.id) >= 0);
        const w = by.reduce((s, a) => s + a.weight, 0);
        if (!by.length) add(H, 'Assessment', `${c.id} is not assessed by any graded component.`, 'Assess it in a graded component, or drop it.', { clo: c.id });
        else if ((c.vLevel || 0) >= 4 && c.vDomain === 'K' && by.every((a) => /multiple|trắc nghiệm|mcq|quiz/i.test(a.name + ' ' + a.method))) add(M, 'Assessment', `${c.id} (${BLOOM[c.vLevel]}) is assessed only by quizzes / multiple choice.`, 'Add a case, project or open question that requires this level.', { clo: c.id });
        c.assessedBy = by.map((a) => `${a.name} (${a.weight}%)`); c.assessedWeight = w;
      });
    } else add(H, 'Assessment', 'No assessment table found (section H).', 'Add the assessment table with components, weights and CLOs.');

    // pedagogy: constructive alignment of CLO level and domain with teaching activities
    const higher = course.clo.filter((c) => (c.vDomain === 'K' && c.vLevel >= 4) || (c.vDomain === 'S' && c.vLevel >= 4));
    if (!course.methods.length) add(M, 'Pedagogy', 'Section F has no table of teaching methods, so alignment with CLOs cannot be checked.', 'Add the methods table (method, short description, periods) and the teaching language.');
    else if (!isPlacement) {
      if (higher.length && !activeMethods.length) add(H, 'Pedagogy', `${higher.map((c) => c.id).join(', ')} are higher-order, but the only teaching method is lecture.`, 'Add active learning (case, project, simulation, workshop) that practises these CLOs.');
      else if (higher.length && activeShare != null && activeShare < 0.15) add(M, 'Pedagogy', `Active learning is ${Math.round(activeShare * 100)}% of periods while ${higher.length} CLO(s) are Analyse level or above.`, 'Move more periods to cases, workshops or projects (aim for at least 30%).');
    }
    const usesPLO = (id) => course.clo.filter((c) => c.plos.indexOf(id) >= 0).map((c) => c.id);
    let u;
    if (!isPlacement && (u = usesPLO('PLO8')).length && !has('software') && !(course.rooms && Object.keys(course.rooms).some((k) => /computer|máy tính/i.test(k) && course.rooms[k] > 0)))
      add(M, 'Pedagogy', `${u.join(', ')} → PLO8 (software skills), but no computer room or software activity is planned.`, 'Plan Excel/software sessions (computer room or laptops) and say so in section F.');
    if ((u = usesPLO('PLO9')).length && course.lang !== 'EN' && !/tiếng anh|english/i.test(course.methods.map((x) => x.name + x.desc).join(' ')))
      add(M, 'Pedagogy', `${u.join(', ')} → PLO9 (English), but the course is taught in Vietnamese with no English activity.`, 'Add an English task (reading, presentation or report) and an English-language criterion.');
    if (!isPlacement && (u = usesPLO('PLO6')).length && !has('roleplay') && !/negotiat|đàm phán/i.test(course.explain))
      add(M, 'Pedagogy', `${u.join(', ')} → PLO6 (negotiation), but there is no negotiation role-play or simulation.`, 'Add a graded negotiation role-play with a BATNA/plan criterion.');
    if ((u = usesPLO('PLO7')).length && !has('group') && !isPlacement)
      add(M, 'Pedagogy', `${u.join(', ')} → PLO7 (teamwork), but no group activity is planned.`, 'Add group work with an individual criterion or peer factor.');
    if ((u = usesPLO('PLO7')).length && has('group') && !/peer|individual|cá nhân|đánh giá chéo|chéo/i.test(course.explain + ' ' + course.assess.map((a) => a.name + a.method).join(' ')))
      add(L, 'Assessment', `${u.join(', ')} → PLO7: group work has no individual criterion or peer evaluation.`, 'Add peer evaluation (factor 0.8–1.1) or an individual criterion.');
    if (!isPlacement && (u = usesPLO('PLO11')).length && !has('research') && !has('project') && !has('flipped'))
      add(L, 'Pedagogy', `${u.join(', ')} → PLO11 (self-study, research), but no self-study or research task is planned.`, 'Add a research or self-study task with a sources criterion.');

    // BM1 PI evidence
    const piRows = [];
    prog.pis.forEach((pi) => {
      const ev = (pi.evidenceCourses || []).filter((c) => base(c) === base(course.code));
      const rv = ((review && review.pi) || []).filter((r) => r.pi === pi.id && base(r.course) === base(course.code));
      if (!ev.length && !rv.length) return;
      const p = plo(pi.plo);
      const evText = rv.map((r) => r.evidence).join('; ');
      const cloIds = cloList(evText);
      const checks = [];
      if (ev.length && ev.some((c) => c !== course.code)) checks.push({ sev: L, msg: `BM1 lists ${ev.join(', ')}; the syllabus is ${course.code}.`, fix: 'Use the same course code in BM1 and the syllabus.' });
      cloIds.forEach((id) => {
        const c = course.clo.find((x) => x.id === id);
        if (!c) { checks.push({ sev: H, msg: `${id} (named in BM1) is not in the syllabus.`, fix: 'Point BM1 to an existing CLO.' }); return; }
        if (c.plos.indexOf(pi.plo) < 0) checks.push({ sev: H, msg: `${id} does not map to ${pi.plo}.`, fix: `Map ${id} to ${pi.plo} or use another CLO as evidence.` });
        const lv = levelFor({ domain: c.vDomain, level: c.vLevel }, p.domain);
        if (pi.level && lv != null && lv < pi.level - (p.domain === 'K' ? 0 : 1)) checks.push({ sev: M, msg: `${id} verb "${c.verb}" ≈ ${scaleName(p.domain, lv)}, below ${pi.id} level ${pi.level}.`, fix: 'Raise the CLO verb or the assessment task to the PI level, or choose another CLO.' });
        if (c.assessedBy && !c.assessedBy.length) checks.push({ sev: H, msg: `${id} is not graded, so ${pi.id} cannot be measured.`, fix: 'Grade it in the component named in BM1.' });
      });
      if (!course.assess.filter((x) => x.weight > 0).length) checks.push({ sev: H, msg: 'The syllabus has no graded assessment table, so the PI cannot be measured.', fix: 'Add weighted components linked to CLOs (section H) and a rubric.' });
      if (!cloIds.length && !course.clo.some((c) => c.plos.indexOf(pi.plo) >= 0)) checks.push({ sev: H, msg: `No CLO maps to ${pi.plo}.`, fix: `Map a CLO to ${pi.plo} or remove the course from BM1 for ${pi.id}.` });
      if (rv.length && !cloIds.length) checks.push({ sev: M, msg: 'BM1 evidence names no CLO.', fix: 'Name the CLO and the component in BM1.' });
      rv.forEach((r) => {
        const done = /đã sửa|done|xong/i.test(r.status || '');
        if (/không khớp|cần sửa/i.test(r.result || '')) checks.push({ sev: done ? L : H, msg: `Review: ${r.result}. ${r.issue}`, fix: r.fix, owner: r.owner, status: r.status, manual: true });
        else if (/cần ghi rõ/i.test(r.result || '')) checks.push({ sev: L, msg: `Review: ${r.result}. ${r.issue}`, fix: r.fix, owner: r.owner, status: r.status, manual: true });
        else if (/chưa rà/i.test(r.result || '')) checks.push({ sev: M, msg: 'Review: not reviewed yet.', fix: '', owner: r.owner, manual: true });
      });
      const worst = checks.some((x) => x.sev === H) ? 'fix' : checks.some((x) => x.sev === M) ? 'check' : 'ok';
      piRows.push({ pi: pi.id, plo: pi.plo, level: pi.level, evidence: evText || '(BM1 lists this course)', result: rv.map((r) => r.result).join('; '), checks, state: worst });
      checks.forEach((x) => add(x.sev, 'PI evidence', `${pi.id}: ${x.msg}`, x.fix, { owner: x.owner, status: x.status, manual: x.manual }));
    });

    // QA guideline review (manual)
    const g = review && review.summary ? review.summary[course.code] || null : null;
    const gItems = ((review && review.guideline) || []).filter((r) => r.course === course.code);
    gItems.filter((r) => r.result === 'Chưa đạt' && !/đã sửa/i.test(r.status)).forEach((r) => add(M, 'QA guideline', `${r.code}: ${r.detail || r.criterion}`, r.fix, { owner: r.owner, status: r.status, manual: true }));

    const count = (s) => flags.filter((f) => f.sev === s).length;
    const status = count(H) || (g && g.priority === 'Cao') ? 'Revise' : count(M) ? 'Check' : 'OK';
    return { flags, piRows, status, counts: { H: count(H), M: count(M), L: count(L) }, guideline: g || null, activeShare, isPlacement };
  }

  // Programme-level view: PLO coverage by course CLOs, PI evidence health.
  function programme(courses, results, prog, review) {
    const flags = [];
    const cover = {};
    prog.plos.forEach((p) => (cover[p.id] = courses.filter((c) => c.clo.some((x) => x.plos.indexOf(p.id) >= 0)).map((c) => c.code)));
    const over = prog.plos.filter((p) => courses.length >= 8 && cover[p.id].length / courses.length > 0.85);
    if (over.length) flags.push({ sev: M, msg: `${over.length} PLOs are each mapped by more than 85% of the courses (${over.map((p) => p.id + ' ' + cover[p.id].length + '/' + courses.length).join(', ')}): the CLO–PLO matrix is likely over-mapped.`, fix: 'For each PLO keep the courses that teach and grade it, tagged Introduce – Reinforce – Master; drop weak links so PI evidence stays meaningful.' });
    prog.plos.forEach((p) => { if (!cover[p.id].length) flags.push({ sev: H, msg: `${p.id} is not mapped by any CLO in these syllabi.`, fix: 'Map at least two courses to it.' }); });
    const piHealth = prog.pis.map((pi) => {
      const rows = courses.map((c, i) => ({ code: c.code, row: results[i].piRows.find((r) => r.pi === pi.id) })).filter((x) => x.row);
      const valid = rows.filter((x) => x.row.state !== 'fix');
      const missing = (pi.evidenceCourses || []).filter((c) => !courses.some((x) => base(x.code) === base(c)));
      if (!valid.length) flags.push({ sev: H, msg: `${pi.id}: no evidence course is usable yet${missing.length ? ' (' + missing.join(', ') + ' not loaded)' : ''}.`, fix: 'Fix the evidence course(s) or choose another course in BM1.' });
      else if (valid.length === 1 && (pi.evidenceCourses || []).length > 1) flags.push({ sev: L, msg: `${pi.id}: only ${valid[0].code} is usable as evidence.`, fix: 'Fix the second evidence course so the PI is measured twice.' });
      return { pi: pi.id, plo: pi.plo, level: pi.level, rows, missing };
    });
    const digital = courses.filter((c) => c.digital).map((c) => c.code);
    return { cover, piHealth, flags, digital };
  }

  return { verbOf, levelFor, scaleName, parseMethods, toRecord, analyse, programme, METHOD_EN, BLOOM, SKILL, ATT };
});
