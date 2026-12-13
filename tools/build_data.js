// Builds data/<programme>_<cohort>.js from the syllabi folder and the programme/review JSON.
const E = require('../engine.js'), Al = require('../align.js'), JSZip = require('jszip'), { DOMParser, XMLSerializer } = require('@xmldom/xmldom'), fs = require('fs');
(async () => {
  const [src, progFile, out] = process.argv.slice(2);
  const P = JSON.parse(fs.readFileSync(progFile, 'utf8'));
  const courses = [];
  for (const f of fs.readdirSync(src).filter((x) => /\.docx$/i.test(x)).sort()) {
    const parsed = await E.parseDocx(fs.readFileSync(src + '/' + f), { JSZip, DOMParser, XMLSerializer });
    const code = parsed.code || (f.match(/[A-Z]{2}\d{3}[A-Z]{2}\d{2}/) || [''])[0];
    const sum = P.review.summary[code] || {};
    courses.push(Al.toRecord(Object.assign(parsed, { code }), { owner: sum.owner || '', file: f }));
  }
  const data = { version: 1, programme: P.programme, review: P.review, courses, builtAt: new Date().toISOString().slice(0, 10) };
  fs.mkdirSync(require('path').dirname(out), { recursive: true });
  fs.writeFileSync(out, 'window.CMS_DATASETS = window.CMS_DATASETS || [];\nwindow.CMS_DATASETS.push(' + JSON.stringify(data) + ');\n');
  // console report
  courses.forEach((c) => { const r = Al.analyse(c, P.programme, P.review); console.log(c.code.padEnd(10), r.status.padEnd(7), JSON.stringify(r.counts), 'active', r.activeShare == null ? '-' : Math.round(r.activeShare * 100) + '%', c.clo.map((x) => x.id + ':' + (x.verb || '?') + x.vLevel).join(' ')); });
  const res = courses.map((c) => Al.analyse(c, P.programme, P.review));
  const pg = Al.programme(courses, res, P.programme, P.review);
  console.log('PROGRAMME', pg.flags.map((f) => f.sev + ' ' + f.msg).join('\n'));
  console.log('digital', pg.digital.length);
})();
