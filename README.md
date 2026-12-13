# Course Management System – Logistics & Supply Chain Management (HSU)

Static web app (no server). Open `index.html`, or publish the folder with GitHub Pages.

## Views
- **Courses & alignment**: CLO → PLO → PI mapping per course, teaching methods, assessment, BM1 PI evidence and a revision status (Revise / Check / OK) with suggested fixes. Tabs: Courses, PI map (BM1), PLO coverage, Programme flags.
- **Change requests (BM10 / BM11)**: compare the signed and revised syllabus, preview / print / download the official form, BM25 list.
- **Rubrics (HD – F)**: one Australian-style rubric per assessment component, generated from the syllabus (faculty LG26 scale HD 8.5–10 · D 7.5–8.4 · C 6.5–7.4 · P 5.0–6.4 · F < 5.0; SOLO / skill / attitude descriptors by CLO domain; exam question–CLO–points matrix). Editable, print / save as PDF, download .html.
- **Send to lecturers**: emails each lecturer their syllabus (from Drive), rubrics (PDF) and revision flags through a Google Apps Script, with a receipt log. Setup: [`tools/apps-script/README.md`](tools/apps-script/README.md).

## Data (one file per programme · cohort · syllabus year)
- `data/lg_k2026.js` – LG programme, BM1 plan K2026, 20 syllabi (2026 review round), review results of 11/12/2026.
- Add or replace syllabi in the page (.docx), then **Save dataset (.json)** and keep it with the year's records.
- To rebuild a dataset file from a folder of syllabi (Node 18+, `npm i jszip @xmldom/xmldom`):
  `node tools/build_data.js <syllabi folder> tools/programme_LG_K2026.json data/lg_k2026.js`

Files are read in the browser only; nothing is uploaded.
