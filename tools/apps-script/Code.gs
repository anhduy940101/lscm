/**
 * LSCM Course Management System – course mailer.
 * Sends each lecturer their syllabus (from Drive) and rubrics (Excel) and logs receipts.
 * Bound to a Google Sheet. Setup: see README.md in this folder.
 */
const SHEET_LECT = 'Lecturers';
const SHEET_LOG = 'Log';
const SHEET_STAFF = 'Staff';
const STAFF_HEAD = ['Name', 'Email', 'Active (Y/N)'];
const LECT_HEAD = ['Course code', 'Course title', 'Lecturer', 'Email', 'Syllabus file ID (optional)', 'CC (optional)', 'Documents folder ID'];
const SHEET_DOCS = 'Documents';
const DOCS_HEAD = ['Course', 'Category', 'Form', 'Title', 'Semester', 'Modified', 'In pack (Y/N)', 'File ID', 'Link', 'Size (KB)'];
const LOG_HEAD = ['Sent at', 'Semester', 'Lecturer', 'Email', 'Courses', 'Attachments', 'Receipt ID', 'Confirmed at'];

/** Run once from the editor: creates the two sheets and the access key. */
function setup() {
  const ss = SpreadsheetApp.getActive();
  sheet_(ss, SHEET_LECT, LECT_HEAD);
  sheet_(ss, SHEET_LOG, LOG_HEAD);
  sheet_(ss, SHEET_STAFF, STAFF_HEAD);
  sheet_(ss, SHEET_DOCS, DOCS_HEAD);
  const lh = ss.getSheetByName(SHEET_LECT); if (!lh.getRange(1, 7).getValue()) lh.getRange(1, 7).setValue(LECT_HEAD[6]).setFontWeight('bold');
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('ACCESS_KEY')) p.setProperty('ACCESS_KEY', Utilities.getUuid().replace(/-/g, '').slice(0, 20));
  Logger.log('Access key (paste it on the site): ' + p.getProperty('ACCESS_KEY'));
  if (!p.getProperty('SYLLABUS_FOLDER_ID')) Logger.log('Next: add SYLLABUS_FOLDER_ID in Project Settings > Script properties.');
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'Bad request' }); }
  if (!req.key || req.key !== prop_('ACCESS_KEY')) return out_({ ok: false, error: 'Wrong access key' });
  try {
    switch (req.action) {
      case 'ping': return out_({ ok: true, account: Session.getEffectiveUser().getEmail(), quota: MailApp.getRemainingDailyQuota(), rubricXlsx: true });
      case 'seed': return out_(seed_(req.courses || []));
      case 'staff': return out_({ ok: true, staff: staff_() });
      case 'addStaff': return out_(addStaff_(req.name, req.email));
      case 'docs': return out_(docs_(req.code));
      case 'scanDocs': return out_(scanDocs_(req.code));
      case 'setFolder': return out_(setFolder_(req.code, req.folder));
      case 'setPack': return out_(setPack_(req.fileId, req.on));
      case 'preview': { const p = plan_(req.packs || []); return out_({ ok: true, groups: p.groups, problems: p.problems }); }
      case 'send': return out_(send_(req));
      case 'log': return out_(log_(req.semester));
    }
    return out_({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  }
}

/** Receipt link in each email: ?ack=<receipt id>. */
function doGet(e) {
  const id = e && e.parameter && e.parameter.ack;
  if (!id) return HtmlService.createHtmlOutput('<p>LSCM course mailer is running.</p>');
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET_LOG);
  const v = sh.getDataRange().getValues();
  for (let r = 1; r < v.length; r++) {
    if (v[r][6] === id) {
      if (!v[r][7]) sh.getRange(r + 1, 8).setValue(new Date());
      return HtmlService.createHtmlOutput('<div style="font-family:Arial,sans-serif;padding:32px"><h2>Đã xác nhận / Receipt confirmed</h2><p>Cảm ơn Thầy/Cô ' + h_(v[r][2]) + '.</p><p>' + h_(v[r][1]) + ': ' + h_(v[r][4]) + '</p></div>');
    }
  }
  return HtmlService.createHtmlOutput('<p>Receipt link not found.</p>');
}

// ---------- actions ----------
function seed_(courses) {
  const sh = sheet_(SpreadsheetApp.getActive(), SHEET_LECT, LECT_HEAD);
  const v = sh.getDataRange().getValues();
  const have = {};
  for (let r = 1; r < v.length; r++) have[String(v[r][0]).trim().toUpperCase()] = r + 1;
  let added = 0;
  courses.forEach(function (c) {
    const code = String(c.code || '').trim().toUpperCase(); if (!code) return;
    const row = have[code];
    if (row) { if (!sh.getRange(row, 3).getValue() && c.lecturer) sh.getRange(row, 3).setValue(c.lecturer); return; }
    sh.appendRow([code, c.title || '', c.lecturer || '', '', '', '']); have[code] = sh.getLastRow(); added++;
  });
  let staffAdded = 0;
  courses.forEach(function (c) { if (c.lecturer && addStaff_(c.lecturer, '').added) staffAdded++; });
  return { ok: true, added: added, total: Object.keys(have).length, staffAdded: staffAdded };
}

function staff_() {
  const v = sheet_(SpreadsheetApp.getActive(), SHEET_STAFF, STAFF_HEAD).getDataRange().getValues().slice(1);
  return v.filter(function (r) { return String(r[0]).trim() && String(r[2]).trim().toUpperCase() !== 'N'; })
    .map(function (r) { return { name: String(r[0]).trim(), email: String(r[1]).trim() }; })
    .sort(function (a, b) { return a.name.localeCompare(b.name, 'vi'); });
}

/** Adds a lecturer to the Staff tab, or fills in the email of an existing one. */
function addStaff_(name, email) {
  name = String(name || '').trim(); email = String(email || '').trim();
  if (!name) return { ok: false, error: 'Name is required' };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'Email looks wrong: ' + email };
  const sh = sheet_(SpreadsheetApp.getActive(), SHEET_STAFF, STAFF_HEAD);
  const v = sh.getDataRange().getValues();
  for (let r = 1; r < v.length; r++) {
    if (String(v[r][0]).trim().toLowerCase() === name.toLowerCase()) {
      if (email) sh.getRange(r + 1, 2).setValue(email);
      return { ok: true, added: false, staff: staff_() };
    }
  }
  sh.appendRow([name, email, 'Y']);
  return { ok: true, added: true, staff: staff_() };
}

function plan_(packs) {
  const L = lecturers_(), groups = {}, problems = [];
  const S = {}; staff_().forEach(function (x) { S[x.name.toLowerCase()] = x; });
  packs.forEach(function (p) {
    const code = String(p.code || '').toUpperCase(), base = L[code] || { title: '', fileId: '', cc: '' };
    let row = base;
    if (p.lecturer) {
      const s = S[String(p.lecturer).trim().toLowerCase()];
      if (!s || !s.email) { problems.push(code + ': ' + p.lecturer + ' has no email in the Staff tab, not sent.'); return; }
      row = { title: base.title, lecturer: s.name, email: s.email, fileId: base.fileId, cc: base.cc };
    }
    if (!row.email) { problems.push(code + ': no lecturer selected and no email in the Lecturers tab, not sent.'); return; }
    const f = findSyllabus_(code, row.fileId);
    if (!f) problems.push(code + ': syllabus file not found in Drive (the rubrics are still sent).');
    const g = groups[row.email] || (groups[row.email] = { lecturer: row.lecturer, email: row.email, cc: row.cc, courses: [] });
    g.courses.push({ code: code, title: p.title || row.title, syllabus: f ? f.getName() : '', fileId: f ? f.getId() : '', pack: p });
  });
  const list = Object.keys(groups).map(function (k) { return groups[k]; });
  return {
    list: list, problems: problems,
    groups: list.map(function (g) { return { lecturer: g.lecturer, email: g.email, courses: g.courses.map(function (c) { return { code: c.code, title: c.title, syllabus: c.syllabus }; }) }; }),
  };
}

function send_(req) {
  const sem = String(req.semester || '').trim();
  const P = plan_(req.packs || []);
  const base = ScriptApp.getService().getUrl();
  const log = sheet_(SpreadsheetApp.getActive(), SHEET_LOG, LOG_HEAD);
  const sender = prop_('SENDER_NAME') || 'CTĐT Logistics và Quản lý chuỗi cung ứng – ĐH Hoa Sen';
  const ccAll = prop_('CC');
  if (!sem) return { ok: false, error: 'Semester is missing.' };
  const sent = [], failed = [];
  P.list.forEach(function (g) {
    try {
    const files = [], names = [];
    g.courses.forEach(function (c) {
      if (c.fileId) { const b = fileBlob_(DriveApp.getFileById(c.fileId)); files.push(b); names.push(b.getName()); }
      if (c.pack.rubricXlsx) {
        const x = Utilities.newBlob(Utilities.base64Decode(c.pack.rubricXlsx), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Rubrics_' + c.code + '.xlsx');
        files.push(x); names.push(x.getName());
      } else if (c.pack.rubricHtml) { // page still open from before the change to Excel
        const pdf = Utilities.newBlob(c.pack.rubricHtml, 'text/html', 'Rubrics_' + c.code + '.html').getAs('application/pdf').setName('Rubrics_' + c.code + '.pdf');
        files.push(pdf); names.push(pdf.getName());
      }
    });
    let packNote = '';
    if (req.templates) {
      const seen = {}, tpl = [];
      g.courses.forEach(function (c) { packFiles_(c.code).forEach(function (d) { if (!seen[d.id]) { seen[d.id] = 1; tpl.push(d); } }); });
      const size = files.reduce(function (t, b) { return t + b.getBytes().length; }, 0) + tpl.reduce(function (t, d) { return t + d.kb * 1024; }, 0);
      if (size < 20 * 1024 * 1024) tpl.forEach(function (d) { const b = fileBlob_(DriveApp.getFileById(d.id)); files.push(b); names.push(b.getName()); });
      if (tpl.length) packNote = '<p><b>Biểu mẫu và hướng dẫn của học phần</b>' + (size < 20 * 1024 * 1024 ? ' (đính kèm)' : ' (dung lượng lớn, xem liên kết)') + ':</p><ul>' + tpl.map(function (d) { return '<li><a href="' + d.link + '">' + h_(d.title) + '</a></li>'; }).join('') + '</ul>';
    }
    const id = Utilities.getUuid();
    const link = base + '?ack=' + id;
    const codes = g.courses.map(function (c) { return c.code; }).join(', ');
    const subject = '[' + sem + '] Đề cương học phần và rubric – ' + codes;
    const html = body_(g, sem, req.note, link, sender).replace('<p>Sau khi nhận', packNote + '<p>Sau khi nhận');
    const opts = { htmlBody: html, attachments: files, name: sender };
    const cc = [ccAll, g.cc].filter(function (x) { return x; }).join(',');
    if (cc) opts.cc = cc;
    GmailApp.sendEmail(g.email, subject, html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), opts);
    log.appendRow([new Date(), sem, g.lecturer, g.email, codes, names.join(', '), id, '']);
    sent.push({ lecturer: g.lecturer, email: g.email, courses: g.courses.map(function (c) { return c.code; }), attachments: names.length });
    } catch (err) {
      failed.push({ lecturer: g.lecturer, email: g.email, courses: g.courses.map(function (c) { return c.code; }), error: String(err && err.message || err) });
    }
  });
  return { ok: true, sent: sent, failed: failed, problems: P.problems };
}

function log_(sem) {
  const sh = sheet_(SpreadsheetApp.getActive(), SHEET_LOG, LOG_HEAD);
  const v = sh.getDataRange().getValues().slice(1);
  const rows = v.filter(function (r) { return !sem || String(r[1]) === String(sem); }).map(function (r) {
    return { sentAt: iso_(r[0]), semester: r[1], lecturer: r[2], email: r[3], courses: r[4], confirmedAt: iso_(r[7]) };
  });
  return { ok: true, rows: rows };
}

// ---------- helpers ----------
function body_(g, sem, note, link, sender) {
  let h = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5">';
  h += '<p>Kính gửi Thầy/Cô ' + h_(g.lecturer) + ',</p>';
  h += '<p>Chương trình Logistics và Quản lý chuỗi cung ứng gửi Thầy/Cô đề cương học phần và rubric đánh giá' + (sem ? ' cho ' + h_(sem) : '') + ':</p><ul>';
  g.courses.forEach(function (c) { h += '<li><b>' + h_(c.code) + '</b> – ' + h_(c.title) + (c.syllabus ? '' : ' <i>(đề cương sẽ gửi sau)</i>') + '</li>'; });
  h += '</ul>';
  if (note) h += '<p>' + h_(note).replace(/\n/g, '<br>') + '</p>';
  g.courses.forEach(function (c) {
    const f = c.pack.flags || [];
    if (f.length) h += '<p><b>Nội dung cần rà soát – ' + h_(c.code) + '</b></p><ul>' + f.map(function (x) { return '<li>' + h_(x) + '</li>'; }).join('') + '</ul>';
  });
  h += '<p>Sau khi nhận tài liệu, Thầy/Cô vui lòng bấm <a href="' + link + '"><b>xác nhận đã nhận</b></a>.</p>';
  h += '<p>Trân trọng,<br>' + h_(sender) + '</p></div>';
  return h;
}

function lecturers_() {
  const sh = sheet_(SpreadsheetApp.getActive(), SHEET_LECT, LECT_HEAD);
  const v = sh.getDataRange().getValues(), m = {};
  for (let r = 1; r < v.length; r++) {
    const code = String(v[r][0]).trim().toUpperCase(); if (!code) continue;
    m[code] = { row: r + 1, title: v[r][1], lecturer: v[r][2], email: String(v[r][3]).trim(), fileId: String(v[r][4]).trim(), cc: String(v[r][5]).trim(), folder: String(v[r][6] || '').trim() };
  }
  return m;
}

function findSyllabus_(code, fileId) {
  if (fileId) { try { return DriveApp.getFileById(fileId); } catch (e) { /* fall back to folder search */ } }
  const id = prop_('SYLLABUS_FOLDER_ID'); if (!id) return null;
  let best = null;
  (function walk(folder, depth) {
    const it = folder.searchFiles("title contains '" + code + "' and trashed = false");
    while (it.hasNext()) {
      const f = it.next(), t = f.getMimeType();
      const ok = /wordprocessingml|pdf|msword/.test(t) || t === MimeType.GOOGLE_DOCS;
      if (ok && (!best || f.getLastUpdated() > best.getLastUpdated())) best = f;
    }
    if (depth < 3) { const sub = folder.getFolders(); while (sub.hasNext()) walk(sub.next(), depth + 1); }
  })(DriveApp.getFolderById(id), 0);
  return best;
}

function fileBlob_(f) {
  return f.getMimeType() === MimeType.GOOGLE_DOCS ? f.getAs('application/pdf').setName(f.getName() + '.pdf') : f.getBlob();
}
function sheet_(ss, name, head) {
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); sh.getRange(1, 1, 1, head.length).setFontWeight('bold'); }
  return sh;
}
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k) || ''; }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function h_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function iso_(d) { return d instanceof Date ? d.toISOString() : (d ? String(d) : ''); }


// ---------- course documents ----------
const stem_ = function (code) { return String(code || '').toUpperCase().slice(0, 5); };

/** Saves the Drive folder that holds a course's documents (shared by the DE / DI / DV versions). */
function setFolder_(code, folder) {
  const m = String(folder || '').match(/folders\/([\w-]{10,})/) || String(folder || '').match(/^([\w-]{10,})$/);
  if (!m) return { ok: false, error: 'Paste the Drive folder link (…/folders/…)' };
  DriveApp.getFolderById(m[1]).getName();
  seed_([{ code: code }]);
  const L = lecturers_(), sh = sheet_(SpreadsheetApp.getActive(), SHEET_LECT, LECT_HEAD);
  Object.keys(L).forEach(function (k) { if (stem_(k) === stem_(code)) sh.getRange(L[k].row, 7).setValue(m[1]); });
  return { ok: true };
}
function folderOf_(code) {
  const L = lecturers_();
  const own = L[String(code).toUpperCase()]; if (own && own.folder) return own.folder;
  const k = Object.keys(L).find(function (x) { return stem_(x) === stem_(code) && L[x].folder; });
  return k ? L[k].folder : '';
}

function classify_(name, code) {
  const n = String(name), form = (n.match(/(?:^|[^A-Za-z])BM\s*0?(\d{1,2}[a-z]?)(?![A-Za-z0-9])/i) || [])[1];
  const sem = (n.match(/HK\s*(\d{3,4})/i) || n.match(/[_\s-](2[3-9]\d{2})\b/) || [])[1] || '';
  let cat = 'other';
  const admin = /QĐ|QD[_\s.-]|quyết định|bảng điểm|bang diem|danh sách|\bDS[_\s]|LỊCH|lịch|lich hoi dong|phân công|phan cong|thống kê|thong ke|biên bản|bien ban|GV\s+hướng dẫn|GV\s+Hướng dẫn|GVHD/i;
  if (admin.test(n) && !form) cat = 'admin';
  else if (new RegExp(stem_(code) + '(DE|DI|DV)\\d{2}', 'i').test(n)) cat = 'syllabus';
  else if (/BC\.?\s?TTTN|BÁO CÁO TT|bao cao tt|ĐÃ XONG|_ ?[A-ZĐ][a-zà-ỹ]+ [A-ZĐ]/.test(n) && !form) cat = 'student';
  else if (form || /hướng dẫn|huong dan|\bHD_|guide|mẫu|\bmau\b|template|sinh hoat|sinh hoạt|mLearning/i.test(n)) cat = 'template';
  return { cat: cat, form: form ? 'BM' + form.replace(/^(\d)([a-z]?)$/i, '0$1$2') : '', sem: sem };
}

/** Indexes every file under the course folder (4 levels) into the Documents tab. Keeps earlier pack choices. */
function scanDocs_(code) {
  const fid = folderOf_(code);
  if (!fid) return { ok: false, error: 'No documents folder for ' + stem_(code) + ' yet. Paste the folder link first.' };
  const sh = sheet_(SpreadsheetApp.getActive(), SHEET_DOCS, DOCS_HEAD), v = sh.getDataRange().getValues();
  const keep = {}, other = [];
  for (let r = 1; r < v.length; r++) { if (v[r][0] === stem_(code)) keep[v[r][7]] = v[r][6]; else other.push(v[r]); }
  const found = [];
  (function walk(folder, depth) {
    const it = folder.getFiles();
    while (it.hasNext()) {
      const f = it.next(), c = classify_(f.getName(), code);
      found.push({ f: f, c: c });
    }
    if (depth < 4) { const sub = folder.getFolders(); while (sub.hasNext()) walk(sub.next(), depth + 1); }
  })(DriveApp.getFolderById(fid), 0);
  // Default pack = newest file of each form code (or each guide title) among templates.
  const newest = {};
  found.filter(function (x) { return x.c.cat === 'template'; }).forEach(function (x) {
    const k = x.c.form || x.f.getName().replace(/[_\s-]*(HK\s*)?\d{3,4}.*$/i, '').toLowerCase();
    if (!newest[k] || x.f.getLastUpdated() > newest[k].getLastUpdated()) newest[k] = x.f;
  });
  const isNew = {}; Object.keys(newest).forEach(function (k) { isNew[newest[k].getId()] = 1; });
  const rows = found.map(function (x) {
    const id = x.f.getId(), pack = keep[id] || (x.c.cat === 'template' && isNew[id] ? 'Y' : 'N');
    return [stem_(code), x.c.cat, x.c.form, x.f.getName(), x.c.sem, x.f.getLastUpdated(), pack, id, x.f.getUrl(), Math.round(x.f.getSize() / 1024)];
  });
  sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), DOCS_HEAD.length).clearContent();
  const all = other.concat(rows);
  if (all.length) sh.getRange(2, 1, all.length, DOCS_HEAD.length).setValues(all);
  return docs_(code);
}

function docRows_(code) {
  const v = sheet_(SpreadsheetApp.getActive(), SHEET_DOCS, DOCS_HEAD).getDataRange().getValues().slice(1);
  return v.filter(function (r) { return r[0] === stem_(code); }).map(function (r) {
    return { cat: r[1], form: r[2], title: r[3], sem: String(r[4]), modified: iso_(r[5]), pack: r[6] === 'Y', id: r[7], link: r[8], kb: +r[9] || 0 };
  });
}
function docs_(code) {
  const rows = docRows_(code), count = {};
  rows.forEach(function (d) { count[d.cat] = (count[d.cat] || 0) + 1; });
  const pub = function (d) { return { form: d.form, title: d.title, sem: d.sem, modified: d.modified, pack: d.pack, id: d.id, link: d.link, kb: d.kb }; };
  return {
    ok: true, folder: folderOf_(code), count: count,
    templates: rows.filter(function (d) { return d.cat === 'template'; }).map(pub),
    syllabus: rows.filter(function (d) { return d.cat === 'syllabus'; }).map(pub),
    other: rows.filter(function (d) { return d.cat === 'other'; }).map(pub),
  };
}
function setPack_(fileId, on) {
  const sh = sheet_(SpreadsheetApp.getActive(), SHEET_DOCS, DOCS_HEAD), v = sh.getDataRange().getValues();
  for (let r = 1; r < v.length; r++) if (v[r][7] === fileId) { sh.getRange(r + 1, 7).setValue(on ? 'Y' : 'N'); return { ok: true }; }
  return { ok: false, error: 'File not in the Documents tab; scan the folder again.' };
}
function packFiles_(code) { return docRows_(code).filter(function (d) { return d.pack && (d.cat === 'template' || d.cat === 'other'); }); }
