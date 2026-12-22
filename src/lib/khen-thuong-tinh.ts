/**
 * Khen thưởng bán hàng hằng ngày: phần tính THUẦN (không đụng CSDL), có test. Dùng được cả ở trình duyệt.
 */

/**
 * Chia mục tiêu tháng cho từng ngày lịch. Ngày quản lý sửa tay (`sua`, khoá là chỉ số ngày từ 0; 0 đồng = nghỉ) giữ nguyên;
 * phần còn lại chia đều cho các ngày chưa sửa, lẻ dồn vào ngày tự động cuối nên cộng đúng bằng mục tiêu tháng.
 * Sửa tay cộng lại đã vượt mục tiêu tháng thì ngày tự động = 0.
 */
export function chiaMucTieuNgay(mucTieuThang: number, soNgay: number, sua: Map<number, number>): number[] {
  const tuDong: number[] = [];
  let daSua = 0;
  for (let i = 0; i < soNgay; i++) {
    const v = sua.get(i);
    if (v == null) tuDong.push(i); else daSua += v;
  }
  const con = Math.max(0, Math.round(mucTieuThang) - daSua);
  const moi = tuDong.length ? Math.floor(con / tuDong.length) : 0;
  const ra = Array.from({ length: soNgay }, (_, i) => sua.get(i) ?? moi);
  if (tuDong.length) ra[tuDong[tuDong.length - 1]] += con - moi * tuDong.length;
  return ra;
}

/** Phần trăm đạt, làm tròn XUỐNG (99,6% không được hiện thành 100%). Không có mục tiêu thì 0. */
export const phanTramDat = (thuc: number, mucTieu: number) => (mucTieu > 0 ? Math.floor((thuc * 100) / mucTieu) : 0);
export const daDat = (thuc: number, mucTieu: number) => mucTieu > 0 && thuc >= mucTieu;

const truMotNgay = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/**
 * Số ngày liên tiếp đạt, tính cả `ngay` (đang đạt). Lùi từng ngày: ngày đạt thì cộng; ngày không có mục tiêu (nghỉ) thì bỏ qua, không đứt chuỗi;
 * ngày có mục tiêu mà không đạt thì dừng.
 */
export function demChuoi(ngay: string, ngayDat: Set<string>, mucTieuNgay: (d: string) => number, luiToiDa = 60): number {
  let chuoi = 1, d = ngay;
  for (let i = 0; i < luiToiDa; i++) {
    d = truMotNgay(d);
    if (ngayDat.has(d)) chuoi++;
    else if (mucTieuNgay(d) > 0) break;
  }
  return chuoi;
}

/** "12,5 tr": một chữ số lẻ, làm tròn xuống để không báo quá số thật. */
export const trieu = (x: number) => `${(Math.floor(x / 100_000) / 10).toLocaleString("vi-VN")} tr`;

export type TheThanhTich = {
  id: string; nhanVienId: string; ten: string; anh: string | null;
  thuc: number; mucTieu: number; thuTu: number; chuoi: number; datLuc: string; chucMung: string[]; daChuc: boolean;
};

export const gioGhiNhan = (iso: string) => {
  const d = new Date(Date.parse(iso) + 7 * 3_600_000).toISOString();
  return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)} ${d.slice(11, 16)}`;
};

export const chuDau = (ten: string) => ten.trim().split(/\s+/).slice(-1)[0]?.[0]?.toUpperCase() ?? "?";
const xml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const CO_THE = { rong: 1080, cao: 1080 } as const;
/** Vòng ảnh đại diện trên thẻ (toạ độ trong khung 1080 x 1080). */
export const VONG_ANH = { x: 540, y: 368, r: 150 } as const;

/** Thẻ thành tích vẽ bằng SVG: một bản duy nhất cho cả hiển thị lẫn "Sao chép ảnh". Chỉ có doanh số và mục tiêu, không có giá vốn / lợi nhuận. */
export function svgThe(t: TheThanhTich): string {
  const ten = t.ten.length > 30 ? `${t.ten.slice(0, 29)}…` : t.ten;
  const chu = (y: number, co: number, mau: string, nd: string, dam = 400, them = "") =>
    `<text x="540" y="${y}" font-size="${co}" fill="${mau}" font-weight="${dam}" text-anchor="middle" ${them}>${xml(nd)}</text>`;
  const { x, y, r } = VONG_ANH;
  // Tia pháo hoa trang trí cố định.
  const tia = [[150, 250, 74], [930, 290, 92], [190, 610, 52], [905, 640, 60]].map(([cx, cy, dai]) =>
    Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6, p = (k: number) => `${(cx + Math.cos(a) * k).toFixed(1)} ${(cy + Math.sin(a) * k).toFixed(1)}`;
      return `<path d="M${p(dai * 0.42)}L${p(i % 2 ? dai * 0.75 : dai)}" stroke="${i % 2 ? "#f3dfae" : "#d9ab4e"}" stroke-width="5" stroke-linecap="round"/>`;
    }).join("")).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CO_THE.rong}" height="${CO_THE.cao}" viewBox="0 0 1080 1080" font-family="'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', sans-serif">
<rect width="1080" height="1080" fill="#2b1d14"/><rect x="28" y="28" width="1024" height="1024" fill="none" stroke="#d9ab4e" stroke-width="3"/>${tia}
${chu(108, 34, "#d9ab4e", "HIỆU SUẤT BÁN HÀNG", 700, 'letter-spacing="3"')}${chu(156, 28, "#cbb9a6", gioGhiNhan(t.datLuc))}
<circle cx="${x}" cy="${y}" r="${r}" fill="#4a3425"/>${chu(y + 40, 116, "#f3dfae", chuDau(t.ten), 700)}
${t.anh ? `<clipPath id="a"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><image href="${xml(t.anh)}" x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#a)"/>` : ""}
<circle cx="${x}" cy="${y}" r="${r + 6}" fill="none" stroke="#d9ab4e" stroke-width="8"/>
${chu(610, 46, "#fbf6ee", `Sale ${ten}`, 700)}${chu(668, 38, "#cbb9a6", "đạt target hôm nay")}
${chu(826, 160, "#f0c868", `${phanTramDat(t.thuc, t.mucTieu)}%`, 800)}
${chu(892, 40, "#fbf6ee", `${trieu(t.thuc)} / cần ${trieu(t.mucTieu)}`, 600)}
<path d="M240 930H840" stroke="#d9ab4e" stroke-width="2" opacity=".6"/>
${chu(978, 34, "#f3dfae", `Người thứ ${t.thuTu} đạt hôm nay`, 600)}${chu(1026, 30, "#cbb9a6", `${t.chuoi} ngày liên tiếp`)}
</svg>`;
}
