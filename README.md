# Course Management System – Logistics & Supply Chain Management (HSU)

Static web app (no server). Open `index.html`, or publish the folder with GitHub Pages.

## Views
- **Courses & alignment**: CLO → PLO → PI mapping per course, teaching methods, assessment, BM1 PI evidence and a revision status (Revise / Check / OK) with suggested fixes. Tabs: Courses, PI map (BM1), PLO coverage, Programme flags.
- **Change requests (BM10 / BM11)**: compare the signed and revised syllabus, preview / print / download the official form, BM25 list.

## Data (one file per programme · cohort · syllabus year)
- `data/lg_k2026.js` – LG programme, BM1 plan K2026, 20 syllabi (2026 review round), review results of 11/12/2026.
- Add or replace syllabi in the page (.docx), then **Save dataset (.json)** and keep it with the year's records.
- To rebuild a dataset file from a folder of syllabi (Node 18+, `npm i jszip @xmldom/xmldom`):
  `node tools/build_data.js <syllabi folder> tools/programme_LG_K2026.json data/lg_k2026.js`

Files are read in the browser only; nothing is uploaded.
