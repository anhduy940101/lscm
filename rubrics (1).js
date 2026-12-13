/* Rubric generator: Australian grade bands (HD – D – C – P – F) on the faculty LG26 scale.
   One rubric per assessment component, built from the syllabus record (CLOs, levels, components).
   Exams get the question – CLO – level – points matrix (Mẫu 01.2) instead of an analytic rubric. */
(function () {
  'use strict';
  const Al = window.Align;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } return null; };
  const datasets = () => window.CMS_DATASETS || [];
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
  .rsheet table.info { margin-top:6px; } .rsheet table.info th { width:auto; font-weight:600; } .rsheet table.info td { height:22px; }
  .rsheet th.mkh { background:#0f2a4a; color:#fff; text-align:center; } .rsheet td.mk { text-align:center; font-weight:700; font-size:13px; background:#fbfcfd; }
  .rsheet tr.tot th { text-align:right; background:#e8edf4; } .rsheet td.tv { text-align:center; font-weight:800; font-size:14px; background:#e8edf4; }
  #rubCheck .sp { margin-right:4px; }
  @page rland { size:A4 landscape; margin:10mm; }
  @media print { #printArea .rsheet { page:rland; break-after:page; border:0; border-radius:0; padding:0; margin:0; } #printArea .rsheet [contenteditable] { background:none; outline:none; } }`;

  // ---------- building ----------
  function domainOf(cl) {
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
  function kind(a) {
    const n = String(a.name || '').toLowerCase(), s = n + ' ' + String(a.method || '').toLowerCase();
    const notExam = /present|thuyết trình|report|báo cáo|project|dự án|đề án|essay|tiểu luận|portfolio/.test(n);
    return {
      exam: !notExam && /exam|quiz|test|trắc nghiệm|kiểm tra|cuối kỳ|giữa kỳ|thi viết|thi tự luận/.test(s),
      group: /group|nhóm/.test(s),
      pres: /present|thuyết trình|pitch|role.?play|đóng vai|bảo vệ/.test(s),
      write: /report|essay|project|assignment|portfolio|báo cáo|tiểu luận|đề án|dự án|bài tập|khóa luận|kế hoạch/.test(s),
    };
  }
  // Language follows the course code: DE and DI = English, DV = Vietnamese (otherwise the syllabus language).
  const L = (c) => { const suf = String(c.code || '').slice(5, 7).toUpperCase(); return suf === 'DE' || suf === 'DI' ? 'en' : suf === 'DV' ? 'vi' : c.lang === 'EN' ? 'en' : 'vi'; };
  const EN_TITLE = {
    LG206DE01: 'Principles of Logistics and Supply Chain Management',
    LG303DE01: 'Seaport Management and Operations',
    LG311DI01: 'Foreign Trade Operations (FIATA)',
    LG314DI01: 'Water Transport (FIATA)',
    LG315DI01: 'Cargo and Insurance in International Transport (FIATA)',
    LG451DE01: 'Graduation Thesis',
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
      const dom = domainOf(cl), lvl = cl.vLevel || 2;
      return { clo: cl.id, dom, lvl, name: shortName(cl), text: cl.text, act: ACT[lg][Math.min(6, Math.max(1, lvl))] };
    });
    const extras = [];
    if (k.group) extras.push(['indiv', pick('PLO7')]);
    if (k.pres) extras.push(['comm', pick('PLO9')]);
    if (k.write) extras.push(['write', pick('PLO11')]);
    extras.push(['evid', pick('PLO3')]);
    const add = (key, clo) => { const e = EXTRA[key]; rows.push({ clo, dom: e.dom, lvl: 3, name: e[lg][0], text: e[lg][1], act: ACT[lg][3], extra: true }); };
    extras.forEach(([key, clo], i) => { if (rows.length < 6 && (key !== 'evid' || rows.length < 3)) add(key, clo); });
    if (rows.length < 3) add('comm', pick('PLO9'));
    const w = splitEven(rows.length, 100, 5);
    rows.forEach((r, i) => { r.w = w[i]; });
    return rows;
  }

  function head(c, a, idx) {
    const t = T[L(c)];
    return `<div class="rh"><div><b>${t.uni}</b><br>${t.fac}</div><div class="rt">RUBRIC ${idx + 1}</div></div>
      <h3 contenteditable="true">${esc(a.name)} – ${esc(c.code)} ${esc(titleOf(c))}</h3>
      <p class="rm" contenteditable="true">${t.w}: ${esc(a.weightText || a.weight + '%')} · ${t.when}: ${esc(a.time || '')} · CLO: ${esc((a.clos || []).join(', '))} · ${t.lect}: ${esc(c.owner || '')}</p>
      <p class="rm" contenteditable="true">${esc(a.method || '')}</p>
      <table class="info"><colgroup><col style="width:12%"><col style="width:38%"><col style="width:12%"><col style="width:38%"></colgroup>
      <tr><th>${t.grp}</th><td class="iv" contenteditable="true"></td><th>${t.mkr}</th><td class="iv" contenteditable="true"></td></tr>
      <tr><th>${t.mem}</th><td class="iv" contenteditable="true"></td><th>${t.date}</th><td class="iv" contenteditable="true"></td></tr></table>`;
  }
  function rubricInner(c, a, idx) {
    const lg = L(c), t = T[lg], k = kind(a);
    if (k.exam) return head(c, a, idx) + examMatrix(c, a);
    const rows = criteria(c, a);
    return head(c, a, idx) + `<table class="rub"><colgroup><col style="width:19%"><col style="width:6%">${BANDS.map(() => '<col style="width:13.4%">').join('')}<col style="width:8%"></colgroup>
      <tr><th>${t.crit}</th><th>${t.wt}</th>${BANDS.map((b) => `<th class="b${b.k}">${b.k} – ${b[lg]}<br><span>${b.r}</span></th>`).join('')}<th class="mkh">${t.mark}</th></tr>
      ${rows.map((r) => `<tr><td contenteditable="true"><b>${esc(r.name)}</b><div class="rc">${esc(r.clo)} · ${esc(scale(r.dom, r.lvl))}</div><div class="rx">${esc(cut(r.text, 200))}</div></td><td class="w" contenteditable="true">${r.w}%</td>${BANDS.map((b) => `<td contenteditable="true">${esc(DESC[r.dom][lg][b.k](r.act))}</td>`).join('')}<td class="mk" contenteditable="true"></td></tr>`).join('')}
      <tr class="tot"><th colspan="7">${t.tot}</th><td class="tv"></td></tr>
      </table><p class="rn" contenteditable="true">${t.note}${k.group ? ' ' + t.gnote : ''}</p>`;
  }
  function examMatrix(c, a) {
    const lg = L(c), t = T[lg];
    const clos = (a.clos || []).map((id) => c.clo.find((x) => x.id === id)).filter(Boolean);
    const lv = clos.map((cl) => cl.vLevel || 2);
    const sum = lv.reduce((s, x) => s + x, 0) || 1;
    let pts = lv.map((x) => Math.round((x / sum) * 10 * 2) / 2);
    const diff = Math.round((10 - pts.reduce((s, x) => s + x, 0)) * 2) / 2; if (pts.length) pts[pts.length - 1] += diff;
    const qt = (l, d) => (d !== 'K' || l >= 4 ? t.cs : l >= 3 ? t.sa : t.mcq);
    return `<h4 style="margin:10px 0 0;font-size:13px">${t.matrix}</h4><table class="xm"><colgroup><col style="width:11%"><col style="width:39%"><col style="width:14%"><col style="width:18%"><col style="width:9%"><col style="width:9%"></colgroup>
      <tr><th>${t.q}</th><th>CLO</th><th>Level</th><th>${t.type}</th><th>${t.pts}</th><th class="mkh">${t.mk}</th></tr>
      ${clos.map((cl, i) => `<tr><td contenteditable="true">${lg === 'en' ? 'Part' : 'Phần'} ${i + 1}</td><td contenteditable="true"><b>${esc(cl.id)}</b> – ${esc(cut(cl.text, 170))}</td><td contenteditable="true">${esc(scale(domainOf(cl), cl.vLevel))}</td><td contenteditable="true">${esc(qt(cl.vLevel || 2, domainOf(cl)))}</td><td class="w" contenteditable="true">${pts[i]}</td><td class="mk" contenteditable="true"></td></tr>`).join('')}
      <tr class="tot"><th colspan="4">${t.totx}</th><th>10</th><td class="tv"></td></tr></table><p class="rn" contenteditable="true">${t.xnote}</p>`;
  }

  const key = (c, i) => `rubric2:${c.code}:${i}`;
  // Save the rubric layout only: marks and group details are cleared so the next group starts blank.
  function blankHTML(sheet) { const x = sheet.cloneNode(true); x.querySelectorAll('td.mk, td.iv, td.tv').forEach((td) => { td.innerHTML = ''; }); return x.innerHTML; }
  function total(sheet) {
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
  function sheetInner(c, i) { return LS(key(c, i)) || rubricInner(c, c.assess[i], i); }
  function courseSheets(c) { return (c.assess || []).map((a, i) => `<div class="rsheet" data-code="${esc(c.code)}" data-i="${i}">${sheetInner(c, i)}</div>`).join(''); }
  function courseHTML(c) {
    const body = courseSheets(c).replace(/ contenteditable="true"/g, '');
    return `<!DOCTYPE html><html lang="${L(c)}"><head><meta charset="utf-8"><title>Rubrics – ${esc(c.code)} ${esc(titleOf(c))}</title><style>${CSS}
      body{margin:0;padding:16px;background:#f6f7f9} @page{size:A4 landscape;margin:10mm} @media print{body{padding:0;background:#fff}.rsheet{break-after:page;border:0;padding:0;margin:0}}</style></head><body>${body}</body></html>`;
  }

  // ---------- view ----------
  const st = { d: null, i: 0 };
  function render() {
    const v = $('viewRubrics'); if (!v) return;
    const ds = datasets(); if (!ds.length) { v.innerHTML = '<section class="card hint">No dataset loaded.</section>'; return; }
    if (!st.d) st.d = ds[ds.length - 1];
    const d = st.d, c = d.courses[st.i] || d.courses[0];
    v.innerHTML = `<section class="card">
      <div class="toolbar">
        <div><label>Dataset</label><select id="rubSet">${ds.map((x, i) => `<option value="${i}" ${x === d ? 'selected' : ''}>${esc(x.programme.code)} · ${esc(x.programme.cohort)} · syllabi ${esc(x.programme.year)}</option>`).join('')}</select></div>
        <div><label>Course</label><select id="rubCourse">${d.courses.map((x, i) => `<option value="${i}" ${x === c ? 'selected' : ''}>${esc(x.code)} – ${esc(titleOf(x))} · ${L(x) === 'en' ? 'EN' : 'VI'}${x.owner ? ' · ' + esc(x.owner) : ''}</option>`).join('')}</select></div>
      </div>
      <div class="btns">
        <button id="rubPrint">🖨 Print / Save as PDF</button>
        <button class="sec" id="rubHTML">⬇ Download rubrics (.html)</button>
        <button class="sec" id="rubAll">🖨 Print all courses</button>
        <button class="sec" id="rubReset">↺ Regenerate from syllabus</button>
      </div>
      <p class="hint">Australian grade bands on the faculty LG26 scale: HD 8.5–10 · D 7.5–8.4 · C 6.5–7.4 · P 5.0–6.4 · F &lt; 5.0. Descriptors follow the CLO's domain: SOLO levels for knowledge, the skill scale for skills, the attitude scale for attitudes. Language follows the course code: DE and DI in English, DV in Vietnamese. One rubric per assessment component; exams get the question – CLO – level – points matrix (Mẫu 01.2). Click any text to edit; edits stay in this browser until you regenerate. Type the group name and a mark (0–10) for each criterion to get the weighted total; marks are not saved, and blank copies print for marking by hand. To save a PDF, choose "Save as PDF" in the print window.</p>
      <div id="rubCheck"></div></section>
      <div id="rubSheets">${c.assess && c.assess.length ? courseSheets(c) : '<section class="card hint">This syllabus has no assessment components.</section>'}</div>`;
    $('rubSet').addEventListener('change', (e) => { st.d = ds[+e.target.value]; st.i = 0; render(); });
    $('rubCourse').addEventListener('change', (e) => { st.i = +e.target.value; render(); });
    $('rubPrint').addEventListener('click', () => printNow());
    $('rubAll').addEventListener('click', () => print(d.courses.filter((x) => x.assess && x.assess.length)));
    $('rubHTML').addEventListener('click', () => save(`Rubrics_${c.code}.html`, new Blob([courseHTML(c)], { type: 'text/html' })));
    $('rubReset').addEventListener('click', () => { (c.assess || []).forEach((a, i) => LS(key(c, i), null)); render(); });
    v.querySelectorAll('.rsheet').forEach((s) => s.addEventListener('input', (e) => { total(s); if (!e.target.closest('td.mk, td.iv')) LS(key(c, +s.dataset.i), blankHTML(s)); check(c); }));
    check(c);
  }
  function check(c) {
    const out = [];
    document.querySelectorAll('#rubSheets .rsheet').forEach((s, i) => {
      const tb = s.querySelector('table.rub'); if (!tb) return;
      const rows = Array.from(tb.querySelectorAll('tr')).slice(1).filter((r) => !r.classList.contains('tot'));
      const sum = rows.reduce((t, r) => t + (parseFloat((r.cells[1] || {}).textContent) || 0), 0);
      const a = c.assess[i], tag = `Rubric ${i + 1} (${a.name})`;
      if (rows.length < 3 || rows.length > 6) out.push(['sevM', `${tag}: ${rows.length} criteria; the faculty rule is 3–6.`]);
      if (Math.abs(sum - 100) > 0.5) out.push(['sevH', `${tag}: weights total ${sum}%, not 100%.`]);
      rows.forEach((r) => { const m = (r.cells[0].textContent.match(/CLO\d+/) || [])[0]; if (m && (a.clos || []).indexOf(m) < 0) out.push(['sevM', `${tag}: ${m} is not in this component's CLO list.`]); });
    });
    const el = $('rubCheck'); if (el) el.innerHTML = out.length ? out.map(([s, m]) => `<div><span class="sp ${s}">check</span>${esc(m)}</div>`).join('') : '<span class="hint">✓ Criteria 3–6, weights total 100%, one CLO per criterion from the component list.</span>';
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
  window.Rubrics = { init, render, courseHTML, criteria };
})();
