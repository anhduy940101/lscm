/* In-page preview of BM10 / BM11, laid out like the official templates (QT-CNCT08/25/HSU ver3).
   Cells are editable; the same values feed the Word file and the print view. */
(function (root) {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lines = (L) => (L || []).map(esc).join('<br>');

  const ROWS11 = [
    ['name', '1. Tên học phần (HP)'], ['ctql', '2. Chương trình quản lý'], ['level', '3. Cấp độ HP'], ['bachoc', '4. Bậc học của mã số HP'],
    ['credits', '5. Số tín chỉ của HP'], ['total', '6. Tổng số tiết HP'], ['comp', '7. Số tiết thành phần, số tiết sử dụng phòng học'],
    ['prereq', '8. Môn tiên quyết, học trước'], ['coclo', '9. Mục tiêu HP và chuẩn đầu ra HP (thay đổi dưới 50%)'],
    ['materials', '10. Phiên bản mới của tài liệu bắt buộc, không bắt buộc hoặc thêm/ bớt tài liệu bắt buộc, không bắt buộc (*)'],
    ['weights', '11. Số lần, trọng số đánh giá'], ['form', '12. Hình thức đánh giá'], ['explain', '13. Thuyết minh về cách đánh giá học phần'],
    ['schedule', '14. Kế hoạch giảng dạy'], ['typo', '15. Sửa lỗi chính tả'], ['code', '16. Mã số học phần'],
  ];
  const ROWS13 = [
    ['name', 'Tên học phần (HP)'], ['ctql', 'Chương trình quản lý'], ['level', 'Cấp độ HP'], ['bachoc', 'Bậc học của mã số HP'],
    ['credits', 'Số tín chỉ của HP'], ['total', 'Tổng số tiết HP'], ['comp', 'Số tiết thành phần, số tiết sử dụng phòng học'],
    ['prereq', 'Môn tiên quyết, học trước'],
    ['materials', 'Phiên bản mới của tài liệu bắt buộc, không bắt buộc hoặc thêm/ bớt tài liệu bắt buộc, không bắt buộc (*)'],
    ['weights', 'Số lần, trọng số đánh giá'], ['form', 'Hình thức đánh giá'], ['explain', 'Thuyết minh về cách đánh giá học phần'],
    ['schedule', 'Kế hoạch giảng dạy'], ['code', 'Mã số học phần'],
  ];
  const ROWS10 = [
    ['co', '1.1. Mục tiêu HP (thay đổi 50% trở lên, có đối chiếu chuẩn đầu ra HP, chuẩn đầu ra CTĐT theo hướng quốc tế hoá) kèm thay đổi Tài liệu bắt buộc, Kế hoạch giảng dạy, v.v…'],
    ['clo', '1.2. Chuẩn đầu ra HP (thay đổi 50% trở lên, có đối chiếu mục tiêu HP, chuẩn đầu ra HP, chuẩn đầu ra CTĐT theo hướng quốc tế hoá) kèm thay đổi Tài liệu bắt buộc, Kế hoạch giảng dạy, …'],
  ];
  const ED = (f, html, cls) => `<span class="ed ${cls || ''}" contenteditable="true" data-f="${f}">${html}</span>`;
  const cell = (k, side, L) => `<td class="ed" contenteditable="true" data-k="${k}" data-s="${side}">${lines(L)}</td>`;
  const sig = (extra) => `<p>Ngày . . . . /. . . /. . . . . . . Họ và tên: . . . . . . . . . . . . . . . . . . . . . . . . . . . . . Chữ ký: . . . . . . . . . . . . .${extra || ''}</p>`;
  const dept = ['Phòng Đào tạo Đại học:', 'Phòng Tài chính – Kế toán:', 'Thư viện:', 'Giám đốc chương trình (trong trường hợp thay đổi chương trình quản lý học phần):', 'Trưởng khoa (trong trường hợp thay đổi chương trình quản lý học phần):', 'Phòng Khảo thí – Đảm bảo chất lượng:'];

  function header(title) {
    return `<table class="hd"><tr><td><b>TRƯỜNG ĐẠI HỌC HOA SEN</b><br><b>KHOA LOGISTICS – THƯƠNG MẠI QUỐC TẾ</b><div class="rule"></div></td>
      <td><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><b>Độc lập - Tự do - Hạnh phúc</b><div class="rule"></div></td></tr></table>
      <h1>${title}</h1>`;
  }
  function info(v) {
    return `<p><b>Tên học phần:</b> ${ED('tenHP', esc(v.tenHP))} &nbsp; <b>MSHP:</b> ${ED('mshp', esc(v.mshp))}</p>
      <p><b>Chương trình quản lý:</b> ${ED('ctql', esc(v.ctql))}</p>
      <p><b>Thời gian áp dụng:</b> Học kỳ: ${ED('hk', esc(v.hk))} - Năm học: ${ED('namhoc', esc(v.namhoc))}</p>
      <p><b>Kính gửi:</b> ${ED('kinhGui', esc(v.kinhGui))}</p>`;
  }
  const libNote = '<p class="note">Ghi chú: (*) Giảng viên kiểm tra tài liệu trên website Thư viện (theo hướng dẫn trong quy định quản lý học phần) hoặc gửi Giám đốc chương trình tổng hợp danh sách tài liệu theo biểu mẫu TV-BM01 kèm đề cương học phần và gửi Thư viện kiểm tra tình trạng tài liệu.</p>';
  function rowTable(rows, defs, verb, first) {
    return `<table class="ftab"><colgroup><col style="width:30%"><col style="width:30%"><col style="width:30%"><col style="width:10%"></colgroup>
      ${first ? '<tr><td colspan="4"><i>Ghi chú: Chỉ ghi vào những mục có sự thay đổi</i></td></tr>' : ''}
      <tr class="th"><td>${first ? 'Nội dung điều chỉnh' : 'Nội dung cập nhật'}</td><td>Cũ</td><td>${verb}</td><td>Ghi chú</td></tr>
      ${defs.map(([k, label], i) => { const r = rows[k] || { old: [], new: [] }; return `<tr data-row="${k}"><td>${esc(label)}</td>${cell(k, 'old', r.old)}${cell(k, 'new', r.new)}<td>${i === 0 ? 'Tham khảo ý kiến của các BP liên quan' : ''}</td></tr>`; }).join('')}
    </table>`;
  }
  function signBlock(v, bm10) {
    const left = bm10 ? `<ul><li>Đề nghị này được chuyển cho GĐCT để gửi các bộ phận liên quan xem xét các tác động, ảnh hưởng của việc cập nhật.</li><li>Sau khi các bộ phận có ý kiến, Chương trình tổ chức họp Chương trình/ HĐKH&amp;ĐT Khoa để có ý kiến (đặc biệt là với các ý kiến trái chiều của bộ phận liên quan) và có quyết định cuối cùng sau đó trình HĐKH&amp;ĐT trường xem xét. Nội dung cuộc họp cần được ghi nhận theo mẫu biên bản đính kèm.</li></ul>` : '';
    return `<table class="sign"><tr><td>${left}</td><td><i>TP.Hồ Chí Minh, ${ED('ngay', esc(v.ngay))}</i><br><b>Người đề nghị</b><br><i>(Ký, ghi rõ họ tên)</i><div class="space"></div>${ED('nguoiDeNghi', esc(v.nguoiDeNghi), 'b')}</td></tr></table>`;
  }
  function approvals(bm10) {
    return `<div class="appr"><p><b>Phê duyệt của Giám đốc chương trình (hoàn thành trước tuần 05 của HK 2):</b></p><p>☐ Đồng ý - ☐ Không đồng ý. Lý do:</p>${sig()}
      <p><b>Phê duyệt của Trưởng Khoa/ HĐKH&amp;ĐT-Khoa (hoàn thành trước tuần 05 của HK 2):</b></p><p>☐ Đồng ý - ☐ Không đồng ý - ☐ Đề nghị CT/BM tổ chức họp để xem xét, làm rõ thêm. Lý do:</p>${sig()}
      ${bm10 ? '<p><i>* Ghi chú: Hồ sơ cập nhật học phần trình ký Giám đốc chương trình, Trưởng khoa gồm:</i><br>- Tờ đề nghị cập nhật học phần<br>- ĐCHP cập nhật + Bảng lượng giá ĐCHP (nếu có)<br>- Biên bản họp chương trình/ HĐKH&amp;ĐT-Khoa</p>' : ''}
      <p><b>Ý kiến của các bộ phận liên quan (hoàn thành trước tuần 06 của HK 2):</b></p>
      ${dept.map((d) => `<p><b>${d}</b></p>${sig()}`).join('')}
      <p><b>Xét duyệt:</b></p>
      ${bm10 ? '<p>- P.KT-ĐBCL rà soát hồ sơ và làm quyết định ban hành ĐCHP cập nhật trình BGH ký duyệt trước tuần 8 HK2 hằng năm. ĐCHP cập nhật đã ký duyệt phải có trước tuần 10 HK2 hằng năm.</p>' : '<p>- P.KT-ĐBCL rà soát hồ sơ và làm quyết định ban hành ĐCHP điều chỉnh trình BGH ký duyệt trước tuần 8 HK2 hằng năm.</p><p>- ĐCHP điều chỉnh đã ký duyệt phải có trước tuần 10 HK2 hằng năm.</p>'}
      <p>- Thư viện có kế hoạch chuẩn bị tài liệu học tập cho SV theo ĐCHP điều chỉnh, đảm bảo có đầy đủ trước khi HK1 của năm học mới bắt đầu.</p></div>`;
  }

  function render(form, v) {
    const rows = v.rows || {};
    if (form === 'BM10') {
      return `<div class="sheet">${header('ĐỀ NGHỊ CẬP NHẬT HỌC PHẦN')}${info(v)}
        <p><b>1. Đề nghị cập nhật đề cương học phần như sau:</b></p>${rowTable(rows, ROWS10, 'Cập nhật', false)}
        <p><b>1.3. Nội dung điều chỉnh kèm theo (nếu có):</b></p>${rowTable(rows, ROWS13, 'Điều chỉnh', true)}${libNote}
        <p><b>2. Lý do cập nhật học phần:</b> <i>(Nêu ngắn gọn những căn cứ khoa học/thực tiễn và số liệu cụ thể)</i></p>${ED('lyDo', lines((v.lyDo || '').split('\n')), 'block')}
        <p><b>3. Dự báo tác động, ảnh hưởng của việc cập nhật và cách giải quyết:</b></p>${ED('tacDong', lines((v.tacDong || '').split('\n')), 'block')}
        ${signBlock(v, true)}${approvals(true)}</div>`;
    }
    return `<div class="sheet">${header('ĐỀ NGHỊ ĐIỀU CHỈNH HỌC PHẦN')}${info(v)}
      <p>Đề nghị điều chỉnh đề cương học phần như sau:</p>${rowTable(rows, ROWS11, 'Điều chỉnh', true)}${libNote}
      <p><b>Lý do điều chỉnh:</b> ${ED('lyDo', lines((v.lyDo || '').split('\n')))}</p><p>Trân trọng.</p>
      ${signBlock(v, false)}${approvals(false)}</div>`;
  }

  // Read edits back: same shape as the values passed to render().
  function collect(box) {
    const text = (el) => (el ? el.innerText.replace(/ /g, ' ').trim() : '');
    const v = { rows: {} };
    box.querySelectorAll('[data-f]').forEach((el) => (v[el.getAttribute('data-f')] = text(el)));
    box.querySelectorAll('tr[data-row]').forEach((tr) => {
      const k = tr.getAttribute('data-row');
      const split = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);
      v.rows[k] = { old: split(text(tr.querySelector('[data-s=old]'))), new: split(text(tr.querySelector('[data-s=new]'))) };
    });
    return v;
  }

  const CSS = `.sheet{font-family:"Times New Roman",Times,serif;font-size:13pt;line-height:1.3;color:#000;background:#fff;max-width:800px;margin:0 auto;padding:40px 48px}
  .sheet h1{text-align:center;font-size:15pt;margin:18px 0 14px}.sheet p{margin:6px 0}.sheet .note{font-size:11.5pt;font-style:italic}
  .sheet table{border-collapse:collapse;width:100%}.sheet .hd td,.sheet .sign td{border:0;padding:2px 4px}.sheet .hd td{text-align:center;vertical-align:top;width:50%;font-size:12.5pt}
  .sheet .rule{width:40%;margin:4px auto 0;border-top:1px solid #000}
  .sheet .ftab td{text-align:left;border:1px solid #000;padding:4px 6px;vertical-align:top;font-size:12pt;word-break:break-word}.sheet .ftab .th td{font-weight:bold;text-align:center}
  .sheet .sign{margin-top:14px}.sheet .sign td{vertical-align:top;width:50%;font-size:12pt}.sheet .sign td:last-child{text-align:center}
  .sheet .space{height:56px}.sheet .appr{margin-top:18px;font-size:12pt}.sheet .b{font-weight:bold}
  .sheet .block{display:block;min-height:1.4em}`;

  // A standalone printable page with the current preview (fallback when printing inside the page is blocked).
  function printableHTML(box, title) {
    const clone = box.cloneNode(true);
    clone.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));
    return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}@page{size:A4;margin:15mm}@media print{.sheet{padding:0;max-width:none}}</style></head><body>${clone.innerHTML}<script>window.onload=function(){window.print()}<\/script></body></html>`;
  }

  root.FormPreview = { render, collect, CSS, printableHTML };
})(window);
