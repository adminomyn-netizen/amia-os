// Kiểm trùng lịch (0425): dựng các mục gửi cho hàm kiem_trung_lich và diễn giải kết quả thành câu báo cho lễ tân.
// Bác sĩ và máy trùng = chặn cứng (chỉ quản lý / Chủ bỏ qua, phải ghi lý do). Chuyên viên khác và chỗ vượt sức chứa = cảnh báo, bấm "Vẫn đặt trùng".

export type MucKiem = { i: number; bd: string; kt: string; nv: string | null; phong: string | null; dv: string[] };
export type DongTrung = { muc: number; loai: string; ten: string; chan: boolean; khach: string; bat_dau: string; ket_thuc: string };
export type KetQuaTrung = { chan: string[]; canhBao: string[] };

const NHAN_LOAI: Record<string, string> = { bac_si: "Bác sĩ", nhan_vien: "Chuyên viên", cho: "Chỗ", may: "Máy" };
const gioVN = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hour12: false });
const ngayVN = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).slice(5).split("-").reverse().join("/");

/** Mỗi buổi (lịch lặp) × mỗi khách (khách chính + khách đi cùng) là một mục. Khách đi cùng có thời lượng riêng thì kết thúc theo thời lượng đó. */
export function dungMucKiem(
  buoi: { bd: Date; kt: Date }[],
  chinh: { nv: string | null; phong: string | null; dv: string[] },
  diCung: { nhanVienId: string | null; phong: string | null; dichVuIds: string[]; thoiLuong: number | null }[],
): MucKiem[] {
  const ra: MucKiem[] = [];
  for (const b of buoi) {
    ra.push({ i: ra.length, bd: b.bd.toISOString(), kt: b.kt.toISOString(), nv: chinh.nv, phong: chinh.phong, dv: chinh.dv });
    for (const k of diCung)
      ra.push({ i: ra.length, bd: b.bd.toISOString(), kt: (k.thoiLuong ? new Date(b.bd.getTime() + k.thoiLuong * 60000) : b.kt).toISOString(), nv: k.nhanVienId, phong: k.phong, dv: k.dichVuIds });
  }
  return ra;
}

/** Gom kết quả thành câu dễ đọc ("Bác sĩ An đã có lịch chị Hoa 09:00–10:00 ngày 05/01"), bỏ câu lặp (hai khách cùng trùng một chỗ). */
export function dienGiaiTrung(ds: DongTrung[]): KetQuaTrung {
  const chan = new Set<string>(), canhBao = new Set<string>();
  for (const d of ds) {
    const nhan = NHAN_LOAI[d.loai] ?? d.loai;
    const ten = d.ten.toLowerCase().startsWith(nhan.toLowerCase()) ? d.ten : `${nhan} ${d.ten}`; // "Máy Pico" không thành "Máy Máy Pico"
    const viec = d.loai === "cho" ? "đã đủ khách" : d.loai === "may" ? "đang bận" : "đã có lịch";
    const cau = `${ten} ${viec}: ${d.khach} ${gioVN(d.bat_dau)}–${gioVN(d.ket_thuc)} ngày ${ngayVN(d.bat_dau)}`;
    (d.chan ? chan : canhBao).add(cau);
  }
  return { chan: [...chan], canhBao: [...canhBao] };
}

/** Quyết định lưu hay dừng. duocBoQua = quản lý / Chủ (có quyền sửa lịch). */
export function quyetDinhTrung(kq: KetQuaTrung, o: { duocBoQua: boolean; lyDo: string; vanDat: boolean }): { dung: false; boQua: boolean } | { dung: true; loi: string } {
  if (kq.chan.length) {
    if (!o.duocBoQua) return { dung: true, loi: "Trùng giờ bác sĩ / máy: chọn giờ khác, người khác, hoặc nhờ quản lý đặt." };
    if (o.lyDo.trim().length < 3) return { dung: true, loi: "Trùng giờ bác sĩ / máy. Quản lý vẫn đặt được nhưng phải ghi lý do." };
    return { dung: false, boQua: true };
  }
  if (kq.canhBao.length && !o.vanDat && o.lyDo.trim().length < 3) return { dung: true, loi: "Lịch bị trùng giờ. Xem lại hoặc bấm \"Vẫn đặt trùng\"." };
  return { dung: false, boQua: false };
}
