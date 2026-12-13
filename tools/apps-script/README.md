# Course mailer – one-time setup (about 10 minutes)

The site's **Send to lecturers** tab emails each lecturer their syllabus and rubrics from your own HSU Gmail. A small Google Apps Script does the sending. It lives in a Google Sheet that keeps the lecturers' emails and a send log, so no email address is stored on the public site.

## 1. Create the Sheet and the script
1. In Google Drive (for example `12 HSU Syllabus System/03_Tools`), create a Google Sheet named **LSCM course mailer**.
2. Open **Extensions → Apps Script**. Delete the sample code, then paste in all of [`Code.gs`](Code.gs) and save.
3. In the function menu choose **setup**, then click **Run**. Allow access when Google asks (Gmail, Drive, Sheets).
4. Open **Execution log** and copy the **Access key**. The Sheet now has three tabs: **Staff** (lecturer names and emails), **Lecturers** (one row per course: optional syllabus file ID and CC) and **Log**.

## 2. Tell the script where the syllabi are
In **Project Settings (⚙) → Script properties**, add:

| Property | Value |
|---|---|
| `SYLLABUS_FOLDER_ID` | ID of the Drive folder that holds the signed syllabi: the part after `/folders/` in the folder's link. Subfolders up to 3 levels deep are searched. The file name must contain the course code (e.g. `LG313DI01`); the newest .docx, PDF or Google Doc wins. |
| `SENDER_NAME` *(optional)* | Name shown as the sender, e.g. `Đặng Huỳnh Anh Duy – GĐCT Logistics & QLCCU` |
| `CC` *(optional)* | Address copied on every email, e.g. the faculty office |

To send one particular file for a course, paste its Drive file ID in column E of the **Lecturers** tab.

## 3. Publish it as a web app
**Deploy → New deployment → Select type: Web app**
- Execute as: **Me**
- Who has access: **Anyone** (the access key protects sending; lecturers need it to open the "confirm receipt" link without signing in)

Copy the **Web app URL** (it ends in `/exec`).

> If HSU's Google admin does not allow "Anyone", choose "Anyone within Hoa Sen University". The receipt link still works for HSU accounts, but calls from the site may then be blocked, so tell the site maintainer.

## 4. Connect the site
On the site, open **Send to lecturers**, then:
1. Paste the URL and the access key, then click **Test connection**.
2. Click **Fill the Sheet from this dataset**. Then type each lecturer's email in the **Staff** tab and click **Load lecturer list from Sheet**.
   New lecturers can be added from the site (**＋ Add lecturer**) or straight in the Staff tab. Set *Active* to `N` for someone who has left.

## Course documents (templates pack)
1. Open the **Course documents** tab, choose a course (e.g. LG450DV01) and paste the link of its Drive folder (e.g. `LG450_Graduation Internship`). Click **Save folder**, then **Scan Drive folder**. DE, DI and DV versions share the folder.
2. The script indexes every file under the folder (4 levels) into the **Documents** tab, sorted by file name: templates (BM forms, guides), syllabus versions, semester admin files (QĐ, lists, score sheets) and student work. Student work and admin files are counted, never listed on the site.
3. The newest file of each BM form is ticked for the pack; change the ticks on the site. Re-scan whenever you add files.
4. In **Send to lecturers**, tick **Attach each course's templates pack** to send the pack with the syllabus. Above 20 MB the email lists Drive links instead of attaching.

## Each semester
1. Type the semester (e.g. `HK2 2026–2027`) and, if you like, a message.
1. In the course table, pick **the lecturer for this semester** from each dropdown. The choices are remembered per semester (on that browser); **Reset to syllabus owners** starts again from the owners in the syllabi.
2. Tick the courses, then click **Preview (no email sent)** to check who gets what and which syllabus file was found.
3. Click **Send to lecturers**. Each lecturer gets **one** email with all their courses: the syllabus file(s), the rubrics as PDF, the revision flags (if ticked) and a **confirm receipt** link.
4. Click **Receipts for this semester** to see who has confirmed (the **Log** tab holds the same data).

After changing `Code.gs`, use **Deploy → Manage deployments → Edit → New version** so the URL stays the same.
Gmail limit for Google Workspace accounts: 1,500 recipients a day.
