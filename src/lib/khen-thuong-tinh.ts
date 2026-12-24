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
  /** true = người xem không được thấy tiền của người này: thuc / mucTieu (và thucCuoi) đã đổi sang thang 100 (thuc = % đạt, mucTieu = 100), thẻ không in "x tr / cần y tr". */
  anTien?: boolean;
};

/** Rà soát 24/12/2026 (việc 9): thẻ / bảng vinh danh lộ doanh số + mục tiêu VNĐ của từng đồng nghiệp cho MỌI nhân viên.
 *  Chỉ chính chủ và người có số tổng ("baocao.tong": Chủ, Quản lý, Kế toán…) thấy tiền; người khác nhận bản đã quy về % ở MÁY CHỦ (cheTienThe). */
export const duocXemTienThe = (nd: { nhanVienId?: string | null; quyen: readonly string[] }, nhanVienId: string) => (!!nd.nhanVienId && nd.nhanVienId === nhanVienId) || nd.quyen.includes("baocao.tong");
export function cheTienThe<T extends TheThanhTich & { thucCuoi?: number }>(t: T, xem: boolean): T {
  if (xem) return t;
  const ra: T = { ...t, thuc: phanTramDat(t.thuc, t.mucTieu), mucTieu: 100, anTien: true };
  if (t.thucCuoi != null) ra.thucCuoi = phanTramDat(t.thucCuoi, t.mucTieu);
  return ra;
}

export const gioGhiNhan = (iso: string) => {
  const d = new Date(Date.parse(iso) + 7 * 3_600_000).toISOString();
  return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)} ${d.slice(11, 16)}`;
};

export const chuDau = (ten: string) => ten.trim().split(/\s+/).slice(-1)[0]?.[0]?.toUpperCase() ?? "?";
const xml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const CO_THE = { rong: 1080, cao: 1260 } as const;
/** Vòng ảnh đại diện trên thẻ (toạ độ trong khung CO_THE). */
export const VONG_ANH = { x: 540, y: 432, r: 146 } as const;
/** Thanh tiến độ trên thẻ. */
const THANH = { x: 100, y: 930, rong: 880, cao: 30 } as const;
/** Lô-gô trắng AMIA dùng ở đầu thẻ. */
export const LOGO_THE = "/logo-amia-trang.png";

/** Độ dài phần đã tô của thanh và vị trí vạch 100%: vượt mục tiêu thì thanh đầy, vạch lùi vào trong. */
export function thanhTienDo(thuc: number, mucTieu: number) {
  const dinh = Math.max(thuc, mucTieu, 1);
  return { day: (Math.max(0, thuc) / dinh) * THANH.rong, vach: (mucTieu / dinh) * THANH.rong };
}

/** Biểu tượng lucide (trophy, flame), khung 24 x 24. */
const CUP = ["M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2", "M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2", "M18 10h1.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3", "M4 22h16", "M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z", "M6 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"];
const LUA = ["M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"];

/** Vụn giấy trang trí ở đầu thẻ: vị trí giả ngẫu nhiên cố định, tránh vùng lô-gô và tiêu đề. */
function vunGiay() {
  const mau = ["#d9b877", "#f3dfae", "#14a394", "#e8794a", "#ffffff"];
  let hat = 7;
  const r = () => (hat = (hat * 48271) % 2147483647) / 2147483647;
  let ra = "";
  for (let i = 0; i < 70; i++) {
    const trai = i % 2 === 0, x = trai ? 24 + r() * 250 : 806 + r() * 250, y = 20 + r() * 360;
    const m = mau[Math.floor(r() * mau.length)], goc = Math.round(r() * 180), mo = (0.45 + r() * 0.5).toFixed(2);
    ra += i % 3 === 0 ? `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(3 + r() * 5).toFixed(1)}" fill="${m}" opacity="${mo}"/>`
      : `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${(8 + r() * 8).toFixed(0)}" height="${(18 + r() * 12).toFixed(0)}" rx="3" fill="${m}" opacity="${mo}" transform="rotate(${goc} ${x.toFixed(0)} ${y.toFixed(0)})"/>`;
  }
  return ra;
}

/**
 * Thẻ thành tích vẽ bằng SVG theo bộ nhận diện AMIA OS (xanh Mallard, vàng đồng, giấy ngà): một bản duy nhất cho cả hiển thị lẫn "Sao chép ảnh".
 * `logo`: đường dẫn hoặc data URL của lô-gô; `kieuChu`: CSS @font-face nhúng khi xuất ảnh. Chỉ có doanh số và mục tiêu, không có giá vốn / lợi nhuận.
 */
export function svgThe(t: TheThanhTich, o: { logo?: string; kieuChu?: string; phongChu?: string } = {}): string {
  const ten = t.ten.length > 28 ? `${t.ten.slice(0, 27)}…` : t.ten;
  const k = t.id.replace(/[^a-zA-Z0-9]/g, "");   // nhiều thẻ trên một trang: id gradient không được trùng
  const chu = (x: number, y: number, co: number, mau: string, nd: string, dam = 400, them = "") =>
    `<text x="${x}" y="${y}" font-size="${co}" fill="${mau}" font-weight="${dam}" text-anchor="middle" ${them}>${nd}</text>`;
  const { x, y, r } = VONG_ANH;
  const { day, vach } = thanhTienDo(t.thuc, t.mucTieu);
  const bt = (ds: string[], cx: number, cy: number, mau: string) =>
    `<g transform="translate(${cx - 33} ${cy - 33}) scale(2.75)" fill="none" stroke="${mau}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ds.map((d) => `<path d="${d}"/>`).join("")}</g>`;
  const huy = (bx: number, nen: string, vien: string, mauBt: string, ds: string[], lon: string, nho: string) =>
    `<rect x="${bx}" y="1040" width="430" height="140" rx="30" fill="${nen}" stroke="${vien}" stroke-width="2"/>`
    + `<rect x="${bx + 22}" y="1062" width="96" height="96" rx="24" fill="#ffffff"/>${bt(ds, bx + 70, 1110, mauBt)}`
    + `<text x="${bx + 138}" y="1104" font-size="42" font-weight="700" fill="#1b2926">${lon}</text><text x="${bx + 138}" y="1148" font-size="30" fill="#46544f">${nho}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CO_THE.rong}" height="${CO_THE.cao}" viewBox="0 0 ${CO_THE.rong} ${CO_THE.cao}" font-family="${xml(o.phongChu ?? "Roboto, 'Helvetica Neue', Helvetica, system-ui, sans-serif")}" style="font-variant-numeric:tabular-nums">
<defs>${o.kieuChu ? `<style>${o.kieuChu}</style>` : ""}
<linearGradient id="d${k}" x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stop-color="#0e3d36"/><stop offset="0.55" stop-color="#0a2b26"/><stop offset="1" stop-color="#061a17"/></linearGradient>
<radialGradient id="s${k}"><stop offset="0" stop-color="#ba9551" stop-opacity="0.55"/><stop offset="1" stop-color="#ba9551" stop-opacity="0"/></radialGradient>
<linearGradient id="v${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7e3ad"/><stop offset="0.5" stop-color="#ba9551"/><stop offset="1" stop-color="#e8cf92"/></linearGradient>
<linearGradient id="l${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a8576"/><stop offset="1" stop-color="#00564c"/></linearGradient>
<linearGradient id="t${k}" gradientUnits="userSpaceOnUse" x1="${THANH.x}" y1="0" x2="${THANH.x + THANH.rong}" y2="0"><stop offset="0" stop-color="#00564c"/><stop offset="0.65" stop-color="#14a394"/><stop offset="1" stop-color="#d9b877"/></linearGradient>
<clipPath id="c${k}"><rect width="1080" height="1260" rx="48"/></clipPath>
<clipPath id="a${k}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>
</defs>
<g clip-path="url(#c${k})">
<rect width="1080" height="1260" fill="#fffdf9"/>
<rect width="1080" height="440" fill="url(#d${k})"/>
<circle cx="540" cy="430" r="430" fill="url(#s${k})"/><circle cx="1040" cy="0" r="360" fill="url(#s${k})"/>
${vunGiay()}
<rect y="434" width="1080" height="7" fill="url(#v${k})"/>
${o.logo ? `<image href="${xml(o.logo)}" x="430" y="30" width="220" height="100"/>` : chu(540, 96, 56, "#ffffff", "AMIA", 700, 'letter-spacing="8"')}
${chu(540, 190, 42, "#d9b877", "HIỆU SUẤT BÁN HÀNG", 700, 'letter-spacing="5"')}${chu(540, 238, 28, "#cfe0dc", gioGhiNhan(t.datLuc))}
<circle cx="${x}" cy="${y}" r="${r + 38}" fill="url(#s${k})"/>
<circle cx="${x}" cy="${y}" r="${r + 20}" fill="url(#v${k})"/><circle cx="${x}" cy="${y}" r="${r + 9}" fill="#ffffff"/>
<circle cx="${x}" cy="${y}" r="${r}" fill="url(#l${k})"/>${chu(x, y + 42, 120, "#ffffff", xml(chuDau(t.ten)), 700)}
${t.anh ? `<image href="${xml(t.anh)}" x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#a${k})"/>` : ""}
${chu(540, 664, 58, "#1b2926", xml(`Sale ${ten}`), 700)}${chu(540, 716, 33, "#5a6864", "đạt target hôm nay")}
${chu(540, 886, 184, `url(#l${k})`, `<tspan data-pct="${phanTramDat(t.thuc, t.mucTieu)}">${phanTramDat(t.thuc, t.mucTieu)}</tspan><tspan font-size="100" dx="6">%</tspan>`, 700, 'letter-spacing="-4"')}
<rect x="${THANH.x}" y="${THANH.y}" width="${THANH.rong}" height="${THANH.cao}" rx="15" fill="#f1ece2"/>
<rect data-thanh="${day.toFixed(1)}" x="${THANH.x}" y="${THANH.y}" width="${day.toFixed(1)}" height="${THANH.cao}" rx="15" fill="url(#t${k})"/>
<rect x="${Math.min(THANH.x + vach, THANH.x + THANH.rong - 6).toFixed(1)}" y="${THANH.y - 9}" width="6" height="${THANH.cao + 18}" rx="3" fill="#7d5f22"/>
${t.anTien ? "" : `<text x="${THANH.x}" y="1008" font-size="38" font-weight="700" fill="#00564c">${trieu(t.thuc)}</text><text x="${THANH.x + THANH.rong}" y="1008" font-size="34" fill="#5a6864" text-anchor="end">cần ${trieu(t.mucTieu)}</text>`}
${huy(90, "#f6efdf", "#e5d3a8", "#7d5f22", CUP, `Người thứ ${t.thuTu}`, "đạt hôm nay")}
${huy(560, "#fdf0da", "#f0d2a4", "#b4410f", LUA, `${t.chuoi} ngày`, "liên tiếp")}
${chu(540, 1232, 24, "#8c8777", "AMIA OS · VINH DANH", 500, 'letter-spacing="6"')}
</g></svg>`;
}
