/* Rubric generator: Australian grade bands (HD – D – C – P – F) on the faculty LG26 scale.
   One rubric per assessment component, built from the syllabus record (CLOs, levels, components).
   Exams get the question – CLO – level – points matrix (Mẫu 01.2) instead of an analytic rubric. */
(function () {
  'use strict';
  const Al = window.Align;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } return null; };
  // Signed syllabi in force have their own rubrics (inforce_rubrics.js) and are listed as a dataset of this view.
  const IR = window.INFORCE_RUBRICS;
  const irSet = IR && { label: `Signed syllabi in force · HK ${IR.semester}`, courses: IR.courses.map((c) => ({ code: c.code, title: c.title, owner: c.lecturer, clo: [], assess: [], inforce: true })) };
  const irOf = (c) => (c.inforce && IR ? IR.courses.find((x) => x.code === c.code) : null);
  const splitOf = (c) => { const k = LS('rubSplit:' + c.code); return IR.splits[k] ? k : '30-70'; };
  const datasets = () => (window.CMS_DATASETS || []).concat(irSet || []);
  const cut = (s, n) => { s = String(s || ''); if (s.length <= n) return s; const t = s.slice(0, n), sp = t.lastIndexOf(' '); return (sp > n * 0.6 ? t.slice(0, sp) : t).replace(/[,;:]$/, '') + '…'; };

  const BANDS = [
    { k: 'HD', en: 'High Distinction', vi: 'Xuất sắc', r: '8.5 – 10' },
    { k: 'D', en: 'Distinction', vi: 'Giỏi', r: '7.5 – 8.4' },
    { k: 'C', en: 'Credit', vi: 'Khá', r: '6.5 – 7.4' },
    { k: 'P', en: 'Pass', vi: 'Đạt', r: '5.0 – 6.4' },
    { k: 'F', en: 'Fail', vi: 'Không đạt', r: '< 5.0' },
  ];
  const ACT = {
    en: { 1: 'recall of the key facts', 2: 'explanation', 3: 'application', 4: 'analysis', 5: 'evaluation', 6: 'design or proposal' },
    vi: { 1: 'tái hiện kiến thức', 2: 'giải thích', 3: 'vận dụng', 4: 'phân tích', 5: 'đánh giá', 6: 'đề xuất, thiết kế' },
  };
  const DESC = {
    K: {
      en: {
        HD: (a) => `Extended abstract: insightful, fully accurate ${a} that integrates the ideas into a coherent whole, extends them to new or wider contexts and justifies every judgement with well-chosen evidence.`,
        D: (a) => `Relational: accurate ${a} that links the relevant ideas into a coherent whole and applies them correctly to the task; only minor gaps.`,
        C: (a) => `Multistructural, partly relational: covers most relevant ideas accurately with some links between them; the ${a} is sound but not fully developed.`,
        P: (a) => `Multistructural: lists relevant ideas, mostly accurate but treated separately; the ${a} is descriptive and loosely connected to the task.`,
        F: (a) => `Prestructural or unistructural: misses the point or gives one isolated idea; major errors, or the ${a} is missing.`,
      },
      vi: {
        HD: (a) => `Mức trừu tượng mở rộng: ${a} sâu sắc, chính xác hoàn toàn; kết nối các ý thành tổng thể chặt chẽ, mở rộng sang bối cảnh mới và lập luận mọi nhận định bằng bằng chứng phù hợp.`,
        D: (a) => `Mức quan hệ: ${a} chính xác, liên kết các ý liên quan thành tổng thể mạch lạc và áp dụng đúng vào yêu cầu; chỉ còn thiếu sót nhỏ.`,
        C: (a) => `Mức đa cấu trúc, có liên kết một phần: nêu đúng phần lớn các ý liên quan, có một số liên kết; ${a} hợp lý nhưng chưa phát triển đầy đủ.`,
        P: (a) => `Mức đa cấu trúc: liệt kê được các ý liên quan, phần lớn đúng nhưng rời rạc; ${a} còn mang tính mô tả, ít gắn với yêu cầu.`,
        F: (a) => `Mức tiền cấu trúc / đơn cấu trúc: lạc đề hoặc chỉ nêu một ý rời rạc; sai sót lớn hoặc không có ${a}.`,
      },
    },
    S: {
      en: {
        HD: () => 'Performs the skill independently, fluently and accurately and adapts it to new or complex situations; the output meets professional standard.',
        D: () => 'Performs the skill independently and accurately with only minor slips; the output is complete and well organised.',
        C: () => 'Performs the main steps correctly with little guidance; some inaccuracies that do not change the result.',
        P: () => 'Performs the basic steps with guidance; several inaccuracies; the output is usable but incomplete.',
        F: () => 'Cannot perform the basic steps even with guidance, or the output is missing or unusable.',
      },
      vi: {
        HD: () => 'Thực hiện kỹ năng độc lập, thành thạo, chính xác và linh hoạt trong tình huống mới hoặc phức tạp; sản phẩm đạt chuẩn nghề nghiệp.',
        D: () => 'Thực hiện kỹ năng độc lập, chính xác, chỉ còn sai sót nhỏ; sản phẩm đầy đủ, được tổ chức tốt.',
        C: () => 'Thực hiện đúng các bước chính với ít hướng dẫn; còn một số sai sót không làm thay đổi kết quả.',
        P: () => 'Thực hiện được các bước cơ bản khi có hướng dẫn; còn nhiều sai sót; sản phẩm dùng được nhưng chưa đầy đủ.',
        F: () => 'Không thực hiện được các bước cơ bản dù có hướng dẫn, hoặc không có sản phẩm / sản phẩm không dùng được.',
      },
    },
    A: {
      en: {
        HD: () => 'Consistently shows the attitude on own initiative, encourages it in others and justifies choices with professional and ethical values.',
        D: () => 'Consistently shows the attitude without prompting and explains why it matters for the task.',
        C: () => 'Usually shows the attitude; needs occasional reminders.',
        P: () => 'Shows the attitude only when prompted or required; little reflection on why it matters.',
        F: () => 'Does not show the attitude, or acts against it, even when prompted.',
      },
      vi: {
        HD: () => 'Luôn chủ động thể hiện thái độ, lan tỏa đến người khác và lý giải lựa chọn bằng giá trị nghề nghiệp, đạo đức.',
        D: () => 'Thể hiện thái độ ổn định mà không cần nhắc nhở và giải thích được vì sao điều đó quan trọng.',
        C: () => 'Thường thể hiện thái độ; đôi khi cần nhắc nhở.',
        P: () => 'Chỉ thể hiện thái độ khi được nhắc hoặc khi bị yêu cầu; ít suy ngẫm về ý nghĩa.',
        F: () => 'Không thể hiện, hoặc hành xử trái với thái độ yêu cầu dù đã được nhắc.',
      },
    },
  };
  const EXTRA = {
    indiv: { dom: 'A', en: ['Individual contribution and teamwork', 'Own share of the work, reliability and support for the team. Peer factor 0.8 – 1.1 is applied to the group mark.'], vi: ['Đóng góp cá nhân và làm việc nhóm', 'Phần việc cá nhân, tính trách nhiệm và hỗ trợ nhóm. Áp dụng hệ số đồng đẳng 0,8 – 1,1 cho điểm nhóm.'] },
    comm: { dom: 'S', en: ['Communication and delivery', 'Clear structure, visuals and delivery within the time; accurate answers to questions.'], vi: ['Giao tiếp và trình bày', 'Bố cục rõ, hình ảnh minh họa và trình bày đúng thời gian; trả lời câu hỏi chính xác.'] },
    write: { dom: 'S', en: ['Structure, evidence and referencing', 'Logical structure, credible sources, APA 7 referencing and academic integrity (including declared AI use).'], vi: ['Cấu trúc, minh chứng và trích dẫn', 'Bố cục logic, nguồn tin cậy, trích dẫn APA 7 và liêm chính học thuật (kể cả khai báo việc dùng AI).'] },
    evid: { dom: 'K', en: ['Use of evidence and sources', 'Relevant data, cases and literature support each point.'], vi: ['Sử dụng minh chứng và nguồn', 'Dữ liệu, tình huống và tài liệu phù hợp minh họa cho từng luận điểm.'] },
  };
  const T = {
    en: { uni: 'HOA SEN UNIVERSITY', fac: 'Faculty of Logistics – International Trade · Logistics and Supply Chain Management programme', w: 'Weight', when: 'When', lect: 'Lecturer', crit: 'Criterion (CLO · level)', wt: 'Weight', matrix: 'Question – CLO – level – points matrix (Mẫu 01.2)', q: 'Question / part', type: 'Question type', pts: 'Points', total: 'Total', mcq: 'Multiple choice', sa: 'Short answer / exercise', cs: 'Case study / problem', grp: 'Group name', mem: 'Members / Student IDs', mkr: 'Marker', date: 'Date', mark: 'Mark (/10)', mk: 'Mark', tot: 'Total mark (weighted, /10)', totx: 'Total mark (/10)', note: 'Score each criterion on the 10-point scale using the band descriptors, then weight it: component score = Σ (criterion score × weight). Grade bands: HD 8.5–10 · D 7.5–8.4 · C 6.5–7.4 · P 5.0–6.4 · F < 5.0.', gnote: 'Group work: individual mark = group mark × peer factor (0.8 – 1.1), capped at 10.', xnote: 'Mark against the answer key; case-study questions are marked with the band descriptors (HD – F) for the CLO level. Total score: 10 points.' },
    vi: { uni: 'TRƯỜNG ĐẠI HỌC HOA SEN', fac: 'Khoa Logistics – Thương mại quốc tế · CTĐT Logistics và Quản lý chuỗi cung ứng', w: 'Trọng số', when: 'Thời gian', lect: 'Giảng viên', crit: 'Tiêu chí (CLO · mức độ)', wt: 'Trọng số', matrix: 'Ma trận câu hỏi – CLO – mức độ – điểm (Mẫu 01.2)', q: 'Câu / phần', type: 'Dạng câu hỏi', pts: 'Điểm', total: 'Tổng', mcq: 'Trắc nghiệm', sa: 'Tự luận ngắn / bài tập', cs: 'Tình huống / bài toán', grp: 'Tên nhóm', mem: 'Thành viên / MSSV', mkr: 'Người chấm', date: 'Ngày chấm', mark: 'Điểm (/10)', mk: 'Điểm', tot: 'Tổng điểm (có trọng số, /10)', totx: 'Tổng điểm (/10)', note: 'Chấm từng tiêu chí theo thang 10 dựa vào mô tả các mức, sau đó nhân trọng số: điểm thành phần = Σ (điểm tiêu chí × trọng số). Các mức: HD 8,5–10 · D 7,5–8,4 · C 6,5–7,4 · P 5,0–6,4 · F < 5,0.', gnote: 'Bài nhóm: điểm cá nhân = điểm nhóm × hệ số đồng đẳng (0,8 – 1,1), tối đa 10.', xnote: 'Chấm theo đáp án; câu tình huống chấm theo mô tả các mức (HD – F) tương ứng mức độ CLO. Tổng điểm: 10.' },
  };

  const CSS = `
  .rsheet { background:#fff; border:1px solid #d9dee7; border-radius:8px; padding:16px 18px; margin-bottom:16px; font:12.5px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif; color:#1d2433; }
  .rsheet .rh { display:flex; justify-content:space-between; gap:12px; font-size:11.5px; color:#3b4a60; border-bottom:2px solid #0f2a4a; padding-bottom:6px; }
  .rsheet .rt { font-weight:800; font-size:15px; color:#0f2a4a; white-space:nowrap; }
  .rsheet h3 { font-size:15px; margin:10px 0 4px; }
  .rsheet .rm { margin:2px 0; color:#5b6475; font-size:12px; }
  .rsheet table { width:100%; border-collapse:collapse; margin-top:8px; table-layout:fixed; }
  .rsheet th, .rsheet td { border:1px solid #c9d1dc; padding:5px 6px; vertical-align:top; text-align:left; font-size:11.5px; }
  .rsheet th { background:#f0f3f7; }
  .rsheet th span { font-weight:400; font-size:11px; }
  .rsheet th.bHD { background:#1d7a46; color:#fff; } .rsheet th.bD { background:#4a9b63; color:#fff; } .rsheet th.bC { background:#0b5cad; color:#fff; } .rsheet th.bP { background:#c27a00; color:#fff; } .rsheet th.bF { background:#b42318; color:#fff; }
  .rsheet .rc { color:#0b5cad; font-size:11px; margin-top:2px; } .rsheet .rx { color:#5b6475; font-size:10.5px; margin-top:3px; }
  .rsheet td.w { text-align:center; font-weight:700; }
  .rsheet .rn { font-size:11px; color:#5b6475; margin-top:8px; }
  .rsheet [contenteditable]:hover { background:#fffbe6; outline:1px dashed #c9a400; } .rsheet [contenteditable]:focus { background:#fff7cc; outline:none; }
  .rsheet .noai { border:1.5px solid #b42318; background:#fdf1ef; border-radius:6px; padding:6px 9px; margin:8px 0 0; font-size:11px; color:#3b1a16; } .rsheet .noai b { color:#b42318; } .rsheet tr { break-inside:avoid; }
  .rsheet table.info { margin-top:6px; } .rsheet table.info th { width:auto; font-weight:600; } .rsheet table.info td { height:22px; }
  .rsheet th.mkh { background:#0f2a4a; color:#fff; text-align:center; } .rsheet td.mk { text-align:center; font-weight:700; font-size:13px; background:#fbfcfd; }
  .rsheet tr.tot th { text-align:right; background:#e8edf4; } .rsheet td.tv { text-align:center; font-weight:800; font-size:14px; background:#e8edf4; }
  .rsheet table.srub td:not(.mk):not(.tv) { font-size:11px; } .rsheet table.srub tr.tot td, .rsheet table.srub tr.tot th { background:#e8edf4; }
  #rubCheck .sp { margin-right:4px; } #rubCheck div { margin:2px 0; font-size:13px; }
  @page rland { size:A4 landscape; margin:10mm; }
  @media print { #printArea .rsheet { page:rland; break-after:page; border:0; border-radius:0; padding:0; margin:0; } #printArea .rsheet [contenteditable] { background:none; outline:none; } }`;

  // ---------- building ----------
  // Skill verbs (perform, use, negotiate, present fluently / to a panel / as a team member) are graded on the skill scale.
  const SKILL_VERB = /^\s*(thực hiện|sử dụng|giao tiếp|thương lượng|đàm phán|vận hành|perform|use|communicate|negotiate|operate)\b/i;
  const PRESENT_SKILL = /^\s*(trình bày|present)\b/i, SKILL_CUE = /thuần thục|fluent|proficien|nhóm|team|HĐBV|committee|panel|tiếng Anh|in English|phần mềm|software/i;
  function skillOverride(cl) { const t = String(cl.text || ''); return cl.vDomain === 'K' && (SKILL_VERB.test(t) || (PRESENT_SKILL.test(t) && SKILL_CUE.test(t))); }
  function levelOf(cl) { if (skillOverride(cl)) return /thuần thục|fluent|proficien/i.test(cl.text) ? 4 : 3; return cl.vLevel || 2; }
  function domainOf(cl) {
    if (skillOverride(cl)) return 'S';
    if (cl.vDomain) return cl.vDomain;
    const n = Math.min.apply(null, (cl.plos || ['PLO1']).map((p) => +String(p).replace(/\D/g, '') || 1));
    return n <= 5 ? 'K' : n <= 9 ? 'S' : 'A';
  }
  const scale = (dom, lvl) => { try { return Al.scaleName(dom, lvl); } catch (e) { return ''; } };
  function shortName(cl) {
    const re = new RegExp('^\\s*' + String(cl.verb || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s+', 'i');
    const focus = String(cl.text || '').replace(re, '').replace(/[.;:]\s*$/, '');
    const w = focus.split(/\s+/);
    const v = cl.verb ? cl.verb.charAt(0).toUpperCase() + cl.verb.slice(1) + ' ' : '';
    return v + w.slice(0, 9).join(' ') + (w.length > 9 ? '…' : '');
  }
  // The task in the method column decides the format: a "Test 1" that is a group presentation gets a rubric, not an exam matrix.
  const TASK = /present|thuyết trình|report|báo cáo|project|dự án|đề án|essay|tiểu luận|portfolio|assignment|practi|thực hành|software|phần mềm|tender|role.?play|đóng vai|viva|bảo vệ|evaluation form|marking form|phiếu|group exercise|discussion|thảo luận/;
  const EXAM_METHOD = /quiz|multiple.choice|trắc nghiệm|closed.book|open book|examination|câu hỏi|short questions|individual test|đề thi/;
  function kind(a) {
    const n = String(a.name || '').toLowerCase(), m = String(a.method || '').toLowerCase(), s = n + ' ' + m;
    const hurdle = /hurdle|điều kiện/.test(n), bonus = /bonus|điểm cộng/.test(n);
    const exam = !hurdle && (EXAM_METHOD.test(m) ? !/present|thuyết trình|report|báo cáo|project|thực hành|practi/.test(m)
      : !TASK.test(s) && /exam|quiz|test|trắc nghiệm|kiểm tra|cuối kỳ|giữa kỳ|thi /.test(n));
    return {
      exam, hurdle, bonus,
      group: /group|nhóm|team|đội/.test(s),
      pres: /present|thuyết trình|pitch|role.?play|đóng vai|bảo vệ/.test(s),
      write: /report|essay|project|assignment|portfolio|báo cáo|tiểu luận|đề án|dự án|bài tập|khóa luận|kế hoạch/.test(s),
    };
  }
  // Language follows the course code: DE and DI = English, DV = Vietnamese (otherwise the syllabus language).
  const L = (c) => { const suf = String(c.code || '').slice(5, 7).toUpperCase(); return suf === 'DE' || suf === 'DI' ? 'en' : suf === 'DV' ? 'vi' : c.lang === 'EN' ? 'en' : 'vi'; };
  // English titles as written in the DE / DI syllabus files (26.2 / 27.x).
  const EN_TITLE = {
    LG206DE01: 'Principles of Logistics and Supply Chain Management',
    LG303DE01: 'Seaport Management and Operation',
    LG311DI01: 'Techniques of International Trade (FIATA)',
    LG314DI01: 'Sea Transport (FIATA)',
    LG315DI01: 'Cargo and Insurance in International Transport (FIATA)',
    LG451DE01: 'Graduation Paper',
  };
  const titleOf = (c) => (L(c) === 'en' && EN_TITLE[c.code] ? EN_TITLE[c.code] : c.title);
  function splitEven(n, total, step) {
    const base = Math.floor(total / n / step) * step; const out = Array(n).fill(base);
    let rest = Math.round((total - base * n) / step);
    for (let i = n - 1; rest > 0; i--, rest--) out[(i + n) % n] += step;
    return out.map((x) => Math.round(x * 100) / 100);
  }

  function criteria(c, a) {
    const lg = L(c), clos = (a.clos || []).map((id) => c.clo.find((x) => x.id === id)).filter(Boolean);
    const k = kind(a);
    const pick = (plo) => ((clos.find((x) => (x.plos || []).indexOf(plo) >= 0) || clos[clos.length - 1] || {}).id || '—');
    let rows = clos.slice(0, k.group ? 5 : 6).map((cl) => {
      const dom = domainOf(cl), lvl = levelOf(cl);
      return { clo: cl.id, dom, lvl, name: shortName(cl), text: cl.text, act: ACT[lg][Math.min(6, Math.max(1, lvl))] };
    });
    const extras = [];
    if (k.group) extras.push(['indiv', pick('PLO7')]);
    const presCLO = clos.some((cl) => /present|trình bày|communicat|giao tiếp/i.test(cl.text));
    if (k.pres && !presCLO) extras.push(['comm', pick('PLO9')]);
    if (k.write) extras.push(['write', pick('PLO11')]);
    extras.push(['evid', pick('PLO3')]);
    const add = (key, clo) => { const e = EXTRA[key]; rows.push({ clo, dom: e.dom, lvl: 3, name: e[lg][0], text: e[lg][1], act: ACT[lg][3], extra: true }); };
    extras.forEach(([key, clo], i) => { if (rows.length < 6 && (key !== 'evid' || rows.length < 3)) add(key, clo); });
    if (rows.length < 3) add('comm', pick('PLO9'));
    const w = splitEven(rows.length, 100, 5);
    rows.forEach((r, i) => { r.w = w[i]; });
    return rows;
  }

  // "Rubric 2", "Rubrics 3, 4", "Rubric 2, 80%" (80% is a weight, not a rubric number).
  const refsOf = (a) => {
    const out = [], re = /rubrics?\s*(\d+)((?:\s*(?:,|&|\+|và|and)\s*\d+(?![\d.]*\s*%))*)/gi; let m;
    const txt = String(a.method || '');
    while ((m = re.exec(txt))) { out.push(+m[1]); (m[2].match(/\d+/g) || []).forEach((n) => out.push(+n)); }
    return Array.from(new Set(out));
  };
  function labelOf(c, idx) {
    const a = c.assess[idx], r = refsOf(a), k = kind(a);
    if (r.length) return 'RUBRIC ' + r.join(' + ');
    if (k.exam) return L(c) === 'en' ? 'MARKING GUIDE' : 'ĐÁP ÁN – THANG ĐIỂM';
    if (k.hurdle) return L(c) === 'en' ? 'HURDLE CHECKLIST' : 'ĐIỀU KIỆN';
    const used = new Set(); c.assess.forEach((x) => refsOf(x).forEach((n) => used.add(n)));
    let n = 0; for (let j = 0; j <= idx; j++) { const x = c.assess[j]; if (refsOf(x).length || kind(x).exam || kind(x).hurdle) continue; n++; while (used.has(n)) n++; used.add(n); }
    return 'RUBRIC ' + n;
  }
  function head(c, a, idx) {
    const t = T[L(c)], k = kind(a);
    const wt = a.weightText || (a.weight != null ? a.weight + '%' : k.hurdle ? (L(c) === 'en' ? 'pass / fail' : 'đạt / không đạt') : k.bonus ? (L(c) === 'en' ? 'bonus' : 'điểm cộng') : '—');
    return `<div class="rh"><div><b>${t.uni}</b><br>${t.fac}</div><div class="rt">${labelOf(c, idx)}</div></div>
      <h3 contenteditable="true">${esc(a.name)} – ${esc(c.code)} ${esc(titleOf(c))}</h3>
      <p class="rm" contenteditable="true">${t.w}: ${esc(wt)} · ${t.when}: ${esc(a.time || '')} · CLO: ${esc((a.clos || []).join(', '))} · ${t.lect}: ${esc(c.owner || '')}</p>
      <p class="rm" contenteditable="true">${esc(a.method || '')}</p>
      <table class="info"><colgroup><col style="width:12%"><col style="width:38%"><col style="width:12%"><col style="width:38%"></colgroup>
      <tr><th>${t.grp}</th><td class="iv" contenteditable="true"></td><th>${t.mkr}</th><td class="iv" contenteditable="true"></td></tr>
      <tr><th>${t.mem}</th><td class="iv" contenteditable="true"></td><th>${t.date}</th><td class="iv" contenteditable="true"></td></tr></table>`;
  }
  function rubricInner(c, a, idx) {
    const lg = L(c), t = T[lg], k = kind(a);
    if (k.exam) return head(c, a, idx) + examMatrix(c, a);
    if (k.hurdle) return head(c, a, idx) + hurdleList(c, a);
    const rows = criteria(c, a);
    return head(c, a, idx) + `<table class="rub"><colgroup><col style="width:19%"><col style="width:6%">${BANDS.map(() => '<col style="width:13.4%">').join('')}<col style="width:8%"></colgroup>
      <tr><th>${t.crit}</th><th>${t.wt}</th>${BANDS.map((b) => `<th class="b${b.k}">${b.k} – ${b[lg]}<br><span>${b.r}</span></th>`).join('')}<th class="mkh">${t.mark}</th></tr>
      ${rows.map((r) => `<tr><td contenteditable="true"><b>${esc(r.name)}</b><div class="rc">${esc(r.clo)} · ${esc(scale(r.dom, r.lvl))}</div><div class="rx">${esc(cut(r.text, 200))}</div></td><td class="w" contenteditable="true">${r.w}%</td>${BANDS.map((b) => `<td contenteditable="true">${esc(DESC[r.dom][lg][b.k](r.act))}</td>`).join('')}<td class="mk" contenteditable="true"></td></tr>`).join('')}
      <tr class="tot"><th colspan="7">${t.tot}</th><td class="tv"></td></tr>
      </table><p class="rn" contenteditable="true">${t.note}${k.group ? ' ' + t.gnote : ''}</p>`;
  }
  function hurdleList(c, a) {
    const en = L(c) === 'en';
    const items = String(a.name || '').replace(/^[^:]*:\s*/, '').split(/;|,| and | và /).map((x) => x.trim()).filter(Boolean);
    return `<table class="hl"><colgroup><col style="width:46%"><col style="width:12%"><col style="width:10%"><col style="width:10%"><col style="width:22%"></colgroup>
      <tr><th>${en ? 'Requirement' : 'Yêu cầu'}</th><th>CLO</th><th>${en ? 'Met' : 'Đạt'}</th><th>${en ? 'Not met' : 'Chưa đạt'}</th><th>${en ? 'Comment' : 'Nhận xét'}</th></tr>
      ${items.map((x) => `<tr><td contenteditable="true">${esc(x)}</td><td contenteditable="true">${esc((a.clos || []).join(', '))}</td><td class="mk" contenteditable="true"></td><td class="mk" contenteditable="true"></td><td class="iv" contenteditable="true"></td></tr>`).join('')}
      </table><p class="rn" contenteditable="true">${en ? 'All requirements must be met before the student may sit the final components. Not graded.' : 'Sinh viên phải đạt tất cả yêu cầu mới được tham gia các thành phần đánh giá cuối. Không tính điểm.'}</p>`;
  }
  function examMatrix(c, a) {
    const lg = L(c), t = T[lg];
    const clos = (a.clos || []).map((id) => c.clo.find((x) => x.id === id)).filter(Boolean);
    const lv = clos.map((cl) => levelOf(cl));
    const sum = lv.reduce((s, x) => s + x, 0) || 1;
    let pts = lv.map((x) => Math.round((x / sum) * 10 * 2) / 2);
    const diff = Math.round((10 - pts.reduce((s, x) => s + x, 0)) * 2) / 2; if (pts.length) pts[pts.length - 1] += diff;
    const qt = (l, d) => (d !== 'K' || l >= 4 ? t.cs : l >= 3 ? t.sa : t.mcq);
    return `<h4 style="margin:10px 0 0;font-size:13px">${t.matrix}</h4><table class="xm"><colgroup><col style="width:11%"><col style="width:39%"><col style="width:14%"><col style="width:18%"><col style="width:9%"><col style="width:9%"></colgroup>
      <tr><th>${t.q}</th><th>CLO</th><th>Level</th><th>${t.type}</th><th>${t.pts}</th><th class="mkh">${t.mk}</th></tr>
      ${clos.map((cl, i) => `<tr><td contenteditable="true">${lg === 'en' ? 'Part' : 'Phần'} ${i + 1}</td><td contenteditable="true"><b>${esc(cl.id)}</b> – ${esc(cut(cl.text, 170))}</td><td contenteditable="true">${esc(scale(domainOf(cl), levelOf(cl)))}</td><td contenteditable="true">${esc(qt(levelOf(cl), domainOf(cl)))}</td><td class="w" contenteditable="true">${pts[i]}</td><td class="mk" contenteditable="true"></td></tr>`).join('')}
      <tr class="tot"><th colspan="4">${t.totx}</th><th>10</th><td class="tv"></td></tr></table><p class="rn" contenteditable="true">${t.xnote}</p>`;
  }

  // ---------- rubrics for the signed syllabi in force ----------
  function inforceInner(c, h) {
    const en = L(c) === 'en', t = T[L(c)], x = irOf(c), ai = IR.ai[en ? 'en' : 'vi'], sp = IR.splits[splitOf(c)];
    const share = h.part ? sp[h.part === 'P' ? 0 : 1] : 100, num = (v) => (en ? String(v) : String(v).replace('.', ','));
    const wt = h.wtext || (h.part ? (en ? `${share}% of the final assessment = ${num(h.weight * share / 100)}% of the course` : `${share}% điểm cuối kỳ = ${num(h.weight * share / 100)}% điểm học phần`) : h.weight + '%');
    // Levels run from F to HD because each level adds to the one before it.
    const B = IR.asc ? BANDS.slice().reverse() : BANDS;
    const notes = [en ? 'How to mark: levels build up from left to right. Find the highest level the work reaches while also meeting the lower ones, then give a mark within its range. If the work skips a lower point but clearly does the higher one, use your judgement and write down why. Total = sum of mark × weight.' : 'Cách chấm: các mức cộng dồn từ trái sang phải. Tìm mức cao nhất mà bài đạt được, kể cả yêu cầu của các mức thấp hơn, rồi cho điểm trong khoảng của mức đó. Nếu bài thiếu một ý ở mức thấp nhưng làm được ý ở mức cao, giảng viên cân nhắc và ghi lại lý do. Tổng điểm = tổng của điểm × trọng số.'];
    if (h.part) notes.push(en ? `Final mark = presentation × ${sp[0]}% + report × ${sp[1]}%. Both parts are compulsory.` : `Điểm cuối kỳ = thuyết trình × ${sp[0]}% + báo cáo × ${sp[1]}%. Phải hoàn thành cả hai phần.`);
    if (x.groupMark) notes.push('All members receive the same mark, as the syllabus states; tell the lecturer if a member does not contribute.');
    else if (h.rows.some((r) => /individual|cá nhân/.test(r[0]))) notes.push(en ? 'Criteria marked "individual" are marked for each student. Use one sheet per student if the marks differ.' : 'Tiêu chí ghi "cá nhân" chấm riêng cho từng sinh viên; nếu điểm khác nhau thì mỗi sinh viên một phiếu.');
    if (x.origin === 'new') notes.push('The signed syllabus has no rubric for this task; this rubric supplements it.');
    return `<div class="rh"><div><b>${t.uni}</b><br>${t.fac}</div><div class="rt">${esc(h.label)}</div></div>
      <h3 contenteditable="true">${esc(h.name)} – ${esc(c.code)} ${esc(c.title)}</h3>
      <p class="rm" contenteditable="true">${t.w}: ${esc(wt)} · ${t.when}: ${esc(h.when)} · CLO: ${esc(h.clos)} · ${t.lect}: ${esc(c.owner)}</p>
      <p class="rm" contenteditable="true">${esc(h.task)}</p>
      <div class="noai"><b>${esc(ai[0])}</b> ${esc(ai[1])}</div>
      <table class="info"><colgroup><col style="width:12%"><col style="width:38%"><col style="width:12%"><col style="width:38%"></colgroup>
      <tr><th>${t.grp}</th><td class="iv" contenteditable="true"></td><th>${t.mkr}</th><td class="iv" contenteditable="true"></td></tr>
      <tr><th>${t.mem}</th><td class="iv" contenteditable="true"></td><th>${t.date}</th><td class="iv" contenteditable="true"></td></tr>
      <tr><th>${esc(ai[2])}</th><td class="iv" colspan="3" contenteditable="true"></td></tr></table>
      <table class="rub"><colgroup><col style="width:19%"><col style="width:6%">${BANDS.map(() => '<col style="width:13.4%">').join('')}<col style="width:8%"></colgroup>
      <tr><th>${en ? 'Criterion' : 'Tiêu chí'}</th><th>${t.wt}</th>${B.map((b) => `<th class="b${b.k}">${b.k} – ${b[en ? 'en' : 'vi']}<br><span>${en ? b.r : b.r.replace(/\./g, ',')}</span></th>`).join('')}<th class="mkh">${t.mark}</th></tr>
      ${h.rows.map((r) => `<tr><td contenteditable="true"><b>${esc(r[0])}</b><div class="rc">${esc(r[1])}</div><div class="rx">${esc(r[3])}</div></td><td class="w" contenteditable="true">${r[2]}%</td>${r.slice(4).map((d) => `<td contenteditable="true">${esc(d)}</td>`).join('')}<td class="mk" contenteditable="true"></td></tr>`).join('')}
      <tr class="tot"><th colspan="7">${t.tot}</th><td class="tv"></td></tr></table>${notes.map((n) => `<p class="rn" contenteditable="true">${esc(n)}</p>`).join('')}`;
  }

  // ---------- official rubrics copied from the syllabus appendix ----------
  const SR = () => window.CMS_SYL_RUBRICS || {};
  const hasOfficial = (c) => !!(SR()[c.code] && SR()[c.code].length);
  const useOfficial = (c) => hasOfficial(c) && st.src !== 'gen';
  function officialInner(c, r) {
    const en = L(c) === 'en', t = T[L(c)];
    const comps = (c.assess || []).filter((a) => refsOf(a).indexOf(r.n) >= 0);
    const a = comps[0] || { name: r.title, method: '', clos: [] };
    const label = r.n ? 'RUBRIC ' + r.n : (en ? 'APPENDIX' : 'PHỤ LỤC');
    const tables = r.tables.map((tb) => {
      const H = tb[0] || [], cols = H.length;
      const wI = H.findIndex((h) => /trọng số|weight/i.test(h)), pI = H.findIndex((h) => /điểm tối đa|max|^points?$|^điểm$/i.test(h));
      const scored = wI >= 0 || pI >= 0;
      const rowHTML = (row, ri) => {
        if (ri === 0) return `<tr>${row.map((x) => `<th>${esc(x)}</th>`).join('')}${scored ? `<th class="mkh">${t.mk}</th>` : ''}</tr>`;
        const full = row.length >= cols - 0, isTot = /^(tổng|total)/i.test(row[0]);
        const w = wI >= 0 ? parseFloat(String(row[wI] || '').replace(',', '.')) : NaN;
        const pts = pI >= 0 ? parseFloat(String(row[pI] || '').replace(',', '.')) : NaN;
        const markable = scored && full && !isTot && (!isNaN(w) || (!isNaN(pts) && row.slice(pI + 1).some((x) => x)));
        const cells = full ? row.map((x) => `<td contenteditable="true">${esc(x)}</td>`).join('') : `<td colspan="${cols}" contenteditable="true"><b>${esc(row.join(' '))}</b></td>`;
        return `<tr${isTot ? ' class="tot"' : ''}>${cells}${scored ? (markable ? `<td class="mk" contenteditable="true"${!isNaN(w) ? ` data-w="${w}"` : ''}></td>` : '<td></td>') : ''}</tr>`;
      };
      const body = tb.map(rowHTML).join('');
      const tot = scored ? `<tr class="tot"><th colspan="${cols}">${wI >= 0 ? t.tot : t.totx.replace('(/10)', '')}</th><td class="tv"></td></tr>` : '';
      return `<table class="srub">${body}${tot}</table>`;
    }).join('');
    const hd = `<div class="rh"><div><b>${t.uni}</b><br>${t.fac}</div><div class="rt">${label}</div></div>
      <h3 contenteditable="true">${esc(r.title)} – ${esc(c.code)} ${esc(titleOf(c))}</h3>
      <p class="rm">${en ? 'From the syllabus appendix' : 'Theo phụ lục của đề cương'}${comps.length ? ' · ' + esc(comps.map((x) => x.name + ' (' + (x.weightText || (x.weight != null ? x.weight + '%' : '—')) + ')').join(' / ')) : ''} · CLO: ${esc(Array.from(new Set(comps.flatMap((x) => x.clos || []))).join(', ') || '—')} · ${t.lect}: ${esc(c.owner || '')}</p>
      <table class="info"><colgroup><col style="width:12%"><col style="width:38%"><col style="width:12%"><col style="width:38%"></colgroup>
      <tr><th>${t.grp}</th><td class="iv" contenteditable="true"></td><th>${t.mkr}</th><td class="iv" contenteditable="true"></td></tr>
      <tr><th>${t.mem}</th><td class="iv" contenteditable="true"></td><th>${t.date}</th><td class="iv" contenteditable="true"></td></tr></table>`;
    return hd + tables + (r.notes || []).map((n) => `<p class="rn" contenteditable="true">${esc(n)}</p>`).join('');
  }
  const key = (c, i) => (c.inforce ? `rubricF2:${c.code}:${i}:${splitOf(c)}` : useOfficial(c) ? `rubricS1:${c.code}:${i}` : `rubric3:${c.code}:${i}`);
  // Save the rubric layout only: marks and group details are cleared so the next group starts blank.
  function blankHTML(sheet) { const x = sheet.cloneNode(true); x.querySelectorAll('td.mk, td.iv, td.tv').forEach((td) => { td.innerHTML = ''; }); return x.innerHTML; }
  function total(sheet) {
    if (sheet.querySelector('table.srub')) {
      sheet.querySelectorAll('table.srub').forEach((tb) => {
        const tv = tb.querySelector('td.tv'); if (!tv) return;
        let sum = 0, any = false, bad = false;
        tb.querySelectorAll('td.mk').forEach((m) => {
          const raw = m.textContent.trim().replace(',', '.'); if (!raw) return;
          const v = parseFloat(raw); if (isNaN(v)) { bad = true; return; } any = true;
          if (m.dataset.w) { if (v < 0 || v > 10) bad = true; sum += v * parseFloat(m.dataset.w) / 100; } else sum += v;
        });
        tv.textContent = any ? (Math.round(sum * 100) / 100).toString() + (bad ? ' ?' : '') : '';
      });
      return;
    }
    const tb = sheet.querySelector('table.rub, table.xm'); if (!tb) return;
    const tv = tb.querySelector('td.tv'); if (!tv) return;
    let sum = 0, any = false, bad = false;
    tb.querySelectorAll('tr').forEach((tr) => {
      const m = tr.querySelector('td.mk'); if (!m) return;
      const raw = m.textContent.trim().replace(',', '.'); if (!raw) return;
      const v = parseFloat(raw); if (isNaN(v)) { bad = true; return; }
      any = true;
      if (tb.classList.contains('rub')) { if (v < 0 || v > 10) bad = true; sum += v * (parseFloat(tr.cells[1].textContent) || 0) / 100; } else sum += v;
    });
    tv.textContent = any ? (Math.round(sum * 100) / 100).toString() + (bad ? ' ?' : '') : '';
    tv.title = bad ? 'Check the marks: each criterion is marked 0–10.' : '';
  }
  function sheetInner(c, i) { return LS(key(c, i)) || (c.inforce ? inforceInner(c, irOf(c).sheets[i]) : useOfficial(c) ? officialInner(c, SR()[c.code][i]) : rubricInner(c, c.assess[i], i)); }
  function courseSheets(c) {
    const list = c.inforce ? (irOf(c) || { sheets: [] }).sheets : useOfficial(c) ? SR()[c.code] : (c.assess || []);
    return list.map((a, i) => `<div class="rsheet${useOfficial(c) ? ' off' : ''}" data-code="${esc(c.code)}" data-i="${i}">${sheetInner(c, i)}</div>`).join('');
  }
  function courseHTML(c) {
    const body = courseSheets(c).replace(/ contenteditable="true"/g, '');
    return `<!DOCTYPE html><html lang="${L(c)}"><head><meta charset="utf-8"><title>Rubrics – ${esc(c.code)} ${esc(titleOf(c))}</title><style>${CSS}
      body{margin:0;padding:16px;background:#f6f7f9} @page{size:A4 landscape;margin:10mm} @media print{body{padding:0;background:#fff}.rsheet{break-after:page;border:0;padding:0;margin:0}}</style></head><body>${body}</body></html>`;
  }

  // ---------- view ----------
  const st = { d: null, i: 0, src: LS('rubricSrc') || 'syl' };
  function render() {
    const v = $('viewRubrics'); if (!v) return;
    const ds = datasets(); if (!ds.length) { v.innerHTML = '<section class="card hint">No dataset loaded.</section>'; return; }
    if (!st.d) st.d = ds[ds.length - 1];
    const ir = irOf(st.d.courses[st.i] || st.d.courses[0]);
    const d = st.d, c = d.courses[st.i] || d.courses[0];
    v.innerHTML = `<section class="card">
      <div class="toolbar">
        <div><label>Dataset</label><select id="rubSet">${ds.map((x, i) => `<option value="${i}" ${x === d ? 'selected' : ''}>${esc(x.label || `${x.programme.code} · ${x.programme.cohort} · syllabi ${x.programme.year} (pending signature)`)}</option>`).join('')}</select></div>
        <div class="${ir && ir.sheets.some((h) => h.part) ? '' : 'hidden'}"><label>Final: presentation – report</label><select id="rubSplit" style="min-width:0">${Object.keys(IR ? IR.splits : {}).map((k) => `<option value="${k}" ${ir && splitOf(c) === k ? 'selected' : ''}>${k.replace('-', ' – ')}</option>`).join('')}</select></div>
        <div class="${ir ? 'hidden' : ''}"><label>Rubric source</label><select id="rubSrc"><option value="syl" ${st.src !== 'gen' ? 'selected' : ''}>Syllabus appendix (official)</option><option value="gen" ${st.src === 'gen' ? 'selected' : ''}>Generated draft</option></select></div>
        <div><label>Course</label><select id="rubCourse">${d.courses.map((x, i) => `<option value="${i}" ${x === c ? 'selected' : ''}>${esc(x.code)} – ${esc(titleOf(x))} · ${L(x) === 'en' ? 'EN' : 'VI'}${hasOfficial(x) ? ' · ✓ syllabus rubrics' : ''}${x.owner ? ' · ' + esc(x.owner) : ''}</option>`).join('')}</select></div>
      </div>
      <div class="btns">
        <button id="rubPrint">🖨 Print / Save as PDF</button>
        <button class="sec" id="rubHTML">⬇ Download rubrics (.html)</button>
        <button class="sec" id="rubAll">🖨 Print all courses</button>
        <button class="sec" id="rubReset">↺ Regenerate from syllabus</button>
      </div>
      <p class="hint">Australian grade bands on the faculty LG26 scale: HD 8.5–10 · D 7.5–8.4 · C 6.5–7.4 · P 5.0–6.4 · F &lt; 5.0. Descriptors follow the CLO's domain: SOLO levels for knowledge, the skill scale for skills, the attitude scale for attitudes. Language follows the course code: DE and DI in English, DV in Vietnamese. One rubric per assessment component; exams get the question – CLO – level – points matrix (Mẫu 01.2). Click any text to edit; edits stay in this browser until you regenerate. Type the group name and a mark (0–10) for each criterion to get the weighted total; marks are not saved, and blank copies print for marking by hand. To save a PDF, choose "Save as PDF" in the print window.</p>
      ${ir ? `<p class="hint"><b>${ir.origin === 'new' ? 'New rubric.</b> The signed syllabus has a group presentation but no rubric for it.' : 'Rewritten rubrics.</b> They replace the four-band rubrics in the signed syllabus appendix.'} Each criterion measures one thing, Pass is the minimum for the CLO, and each level adds to the one before it. If several lecturers teach the course, mark two or three pieces together and compare before marking the rest.${ir.sheets.some((h) => h.part) ? ' The final report comes with a compulsory presentation; choose the 30 – 70 or 40 – 60 split above. It also applies to the emailed rubrics.' : ''}</p>` : hasOfficial(c) ? (useOfficial(c) ? '<p class="hint"><b>Showing the rubrics written in this syllabus (Phụ lục 1).</b> Type a mark for each criterion to get the total; weighted rubrics use the weight column.</p>' : '<p class="hint"><b>Showing a generated draft.</b> This course has official rubrics in its syllabus; switch the source to see them.</p>') : '<p class="hint">No syllabus rubrics imported for this course yet, so a generated draft is shown.</p>'}
      <div id="rubCheck"></div></section>
      <div id="rubSheets">${(ir || useOfficial(c) || (c.assess && c.assess.length)) ? courseSheets(c) : '<section class="card hint">This syllabus has no assessment components.</section>'}</div>`;
    $('rubSet').addEventListener('change', (e) => { st.d = ds[+e.target.value]; st.i = 0; render(); });
    $('rubCourse').addEventListener('change', (e) => { st.i = +e.target.value; render(); });
    $('rubSplit').addEventListener('change', (e) => { LS('rubSplit:' + c.code, e.target.value); render(); });
    $('rubSrc').addEventListener('change', (e) => { st.src = e.target.value; LS('rubricSrc', st.src); render(); });
    $('rubPrint').addEventListener('click', () => printNow());
    $('rubAll').addEventListener('click', () => print(d.courses.filter((x) => x.inforce || (x.assess && x.assess.length))));
    $('rubHTML').addEventListener('click', () => save(`Rubrics_${c.code}.html`, new Blob([courseHTML(c)], { type: 'text/html' })));
    $('rubReset').addEventListener('click', () => { (ir ? ir.sheets : useOfficial(c) ? SR()[c.code] : (c.assess || [])).forEach((a, i) => LS(key(c, i), null)); render(); });
    v.querySelectorAll('.rsheet').forEach((s) => s.addEventListener('input', (e) => { total(s); if (!e.target.closest('td.mk, td.iv')) LS(key(c, +s.dataset.i), blankHTML(s)); check(c); }));
    check(c);
  }
  function check(c) {
    const out = [];
    if (c.inforce || useOfficial(c)) { const el = $('rubCheck'); if (el) el.innerHTML = ''; return; }
    if (!(c.assess || []).length) out.push(['sevH', `${c.code}: no assessment components were read from the syllabus, so no rubric can be built and no CLO is graded. Check section on assessment in the .docx.`]);
    document.querySelectorAll('#rubSheets .rsheet').forEach((s, i) => {
      const tb = s.querySelector('table.rub'); if (!tb) return;
      const rows = Array.from(tb.querySelectorAll('tr')).slice(1).filter((r) => !r.classList.contains('tot'));
      const sum = rows.reduce((t, r) => t + (parseFloat((r.cells[1] || {}).textContent) || 0), 0);
      const a = c.assess[i], tag = `${labelOf(c, i)} (${a.name})`;
      if (rows.length < 3 || rows.length > 6) out.push(['sevM', `${tag}: ${rows.length} criteria; the faculty rule is 3–6.`]);
      if (Math.abs(sum - 100) > 0.5) out.push(['sevH', `${tag}: weights total ${sum}%, not 100%.`]);
      rows.forEach((r) => { const m = (r.cells[0].textContent.match(/CLO\d+/) || [])[0]; if (m && (a.clos || []).indexOf(m) < 0) out.push(['sevM', `${tag}: ${m} is not in this component's CLO list.`]); });
    });
    (c.assess || []).forEach((a, i) => {
      const tag = `${labelOf(c, i)} (${a.name})`, m = String(a.method || ''), r = refsOf(a);
      const form = m.match(/BM0?\d+[a-z]?/gi);
      if (form) out.push(['sevL', `${tag}: the syllabus grades this with faculty form ${Array.from(new Set(form)).join(', ')}. Make sure the criteria match that form.`]);
      if (r.length > 1) out.push(['sevM', `${tag}: the syllabus uses ${r.map((n) => 'Rubric ' + n).join(' and ')} in this component. Split the criteria between them (e.g. report vs process) as the syllabus sets out.`]);
      if (r.length === 1 && c.assess.some((x, j) => j !== i && refsOf(x).length === 1 && refsOf(x)[0] === r[0])) out.push(['sevL', `${tag}: Rubric ${r[0]} is also used by another component; the two sheets should be identical.`]);
    });
    const el = $('rubCheck'); if (el) el.innerHTML = out.length ? out.map(([s, m]) => `<div><span class="sp ${s}">check</span>${esc(m)}</div>`).join('') : '<span class="hint">✓ Criteria 3–6, weights total 100%, one CLO per criterion from the component list, numbering follows the syllabus.</span>';
  }
  function printNow() {
    const area = $('printArea');
    area.innerHTML = Array.from(document.querySelectorAll('#rubSheets .rsheet')).map((s) => s.outerHTML).join('').replace(/ contenteditable="true"/g, '');
    const done = () => { area.innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 50);
  }
  function print(courses) {
    const area = $('printArea');
    area.innerHTML = courses.map((c) => courseSheets(c)).join('').replace(/ contenteditable="true"/g, '');
    const done = () => { area.innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 50);
  }
  function save(name, blob) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  function init() {
    const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    render();
  }
  window.Rubrics = { init, render, inforce: (code) => !!IR && IR.courses.some((x) => x.code === code), courseHTML, criteria, kind, labelOf, domainOf, levelOf };
})();
