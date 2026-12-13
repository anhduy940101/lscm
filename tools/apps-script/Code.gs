/**
 * LSCM Course Management System – course mailer.
 * Sends each lecturer their syllabus (from Drive) and rubrics (PDF) and logs receipts.
 * Bound to a Google Sheet. Setup: see README.md in this folder.
 */
const SHEET_LECT = 'Lecturers';
const SHEET_LOG = 'Log';
const SHEET_STAFF = 'Staff';
const STAFF_HEAD = ['Name', 'Email', 'Active (Y/N)'];
const LECT_HEAD = ['Course code', 'Course title', 'Lecturer', 'Email', 'Syllabus file ID (optional)', 'CC (optional)'];
const LOG_HEAD = ['Sent at', 'Semester', 'Lecturer', 'Email', 'Courses', 'Attachments', 'Receipt ID', 'Confirmed at'];

/** Run once from the editor: creates the two sheets and the access key. */
function setup() {
  const ss = SpreadsheetApp.getActive();
  sheet_(ss, SHEET_LECT, LECT_HEAD);
  sheet_(ss, SHEET_LOG, LOG_HEAD);
  sheet_(ss, SHEET_STAFF, STAFF_HEAD);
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
      case 'ping': return out_({ ok: true, account: Session.getEffectiveUser().getEmail(), quota: MailApp.getRemainingDailyQuota() });
      case 'seed': return out_(seed_(req.courses || []));
      case 'staff': return out_({ ok: true, staff: staff_() });
      case 'addStaff': return out_(addStaff_(req.name, req.email));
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
  const sent = [];
  P.list.forEach(function (g) {
    const files = [], names = [];
    g.courses.forEach(function (c) {
      if (c.fileId) { const b = fileBlob_(DriveApp.getFileById(c.fileId)); files.push(b); names.push(b.getName()); }
      if (c.pack.rubricHtml) {
        const pdf = Utilities.newBlob(c.pack.rubricHtml, 'text/html', 'Rubrics_' + c.code + '.html').getAs('application/pdf').setName('Rubrics_' + c.code + '.pdf');
        files.push(pdf); names.push(pdf.getName());
      }
    });
    const id = Utilities.getUuid();
    const link = base + '?ack=' + id;
    const codes = g.courses.map(function (c) { return c.code; }).join(', ');
    const subject = '[' + sem + '] Đề cương học phần và rubric – ' + codes;
    const html = body_(g, sem, req.note, link, sender);
    const opts = { htmlBody: html, attachments: files, name: sender };
    const cc = [ccAll, g.cc].filter(function (x) { return x; }).join(',');
    if (cc) opts.cc = cc;
    GmailApp.sendEmail(g.email, subject, html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), opts);
    log.appendRow([new Date(), sem, g.lecturer, g.email, codes, names.join(', '), id, '']);
    sent.push({ lecturer: g.lecturer, email: g.email, courses: g.courses.map(function (c) { return c.code; }), attachments: names.length });
  });
  return { ok: true, sent: sent, problems: P.problems };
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
    m[code] = { title: v[r][1], lecturer: v[r][2], email: String(v[r][3]).trim(), fileId: String(v[r][4]).trim(), cc: String(v[r][5]).trim() };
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
