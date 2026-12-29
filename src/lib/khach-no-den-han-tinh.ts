/**
 * Khách nợ đến hạn cần nhắc (Kế toán duyệt 29/12/2026). Phần THUẦN (không đụng CSDL): mốc ngày, nhãn kết quả gọi, gom theo người phụ trách.
 * Dùng chung cho màn "của tôi", màn tổng của kế toán, Excel và chuông.
 */
import { congNgay } from "@/lib/dinh-dang";

/** Chưa có hẹn trả thì quá bao nhiêu ngày kể từ ngày mua là đến hạn. Đổi số này phải đổi cả mặc định p_moc của hàm no_den_han / tao_nhac_no_tuan (0476). */
export const MOC_DEN_HAN_NGAY = 30;

export const KET_QUA_GOI: Record<string, string> = {
  khong_nghe: "Không nghe máy",
  hen_tra: "Khách hẹn trả",
  da_tra: "Khách báo đã trả",
  tu_choi: "Khách từ chối / khiếu nại",
  khac: "Khác",
};

export const NGUON_PHU_TRACH: Record<string, string> = { giao: "Kế toán giao", tu_van: "Tư vấn trên hoá đơn", khach: "Phụ trách khách" };

/** Ngày thứ 2 của tuần chứa ngày d (theo lịch, ISO: tuần bắt đầu thứ 2). */
export const thu2CuaTuan = (d: string) => congNgay(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7));

/** Một hoá đơn còn nợ (một dòng của hàm no_den_han, đã ghép tên). */
export type DongNo = {
  hoa_don_id: string; ma: string; khach_id: string | null; chi_nhanh_id: string | null; ngay_hd: string; con_no: number;
  hen_tra: string | null; moc: string; den_han: boolean; qua_ngay: number; phu_trach_id: string | null; nguon: string | null;
};

export type NhomNguoi = {
  phu_trach_id: string | null; so_khach: number; so_hd: number; tong: number;
  /** Số khách đến hạn đã có ít nhất một lần gọi từ thứ 2 tuần này. */
  khach_da_goi: number;
  /** Ngày hẹn trả (mọi khoản còn nợ của người này, kể cả chưa tới hạn), tăng dần, không trùng. */
  ngay_hen: string[];
};

/** Gom các khoản theo người phụ trách: chỉ khoản ĐẾN HẠN vào số khách / tổng tiền; ngày hẹn lấy cả khoản đã hẹn chưa tới ngày. */
export function gomTheoNguoi(ds: DongNo[], daGoiTuanNay: Set<string>): NhomNguoi[] {
  const m = new Map<string, { kh: Set<string>; khGoi: Set<string>; so_hd: number; tong: number; hen: Set<string>; id: string | null }>();
  for (const d of ds) {
    const k = d.phu_trach_id ?? "";
    const g = m.get(k) ?? { kh: new Set(), khGoi: new Set(), so_hd: 0, tong: 0, hen: new Set(), id: d.phu_trach_id };
    if (d.hen_tra) g.hen.add(d.hen_tra);
    if (d.den_han) {
      const kh = d.khach_id ?? d.hoa_don_id;
      g.kh.add(kh); g.so_hd++; g.tong += d.con_no;
      if (daGoiTuanNay.has(d.hoa_don_id)) g.khGoi.add(kh);
    }
    m.set(k, g);
  }
  return [...m.values()].filter((g) => g.so_hd > 0 || g.hen.size > 0)
    .map((g) => ({ phu_trach_id: g.id, so_khach: g.kh.size, so_hd: g.so_hd, tong: g.tong, khach_da_goi: g.khGoi.size, ngay_hen: [...g.hen].sort() }))
    .sort((a, b) => (a.phu_trach_id === null ? 1 : 0) - (b.phu_trach_id === null ? 1 : 0) || b.tong - a.tong);
}

/** Lời chuông nhắc hằng tuần. */
export const loiNhacTuan = (soKhach: number, tongTien: string) => `Bạn có ${soKhach} khách nợ đến hạn, tổng ${tongTien}`;
