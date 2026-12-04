import type { sb } from "@/lib/db";
import { CHUA_GHI, chiaTungNguoi, gomBanChia, layBanChia, layNhomNv, trongDienHhBan, type DongBan, type DongNguoi } from "@/lib/chia-doanh-so";
import { bangCaTriLieu, gomNguoiLam, layCaTriLieu, NGOAI_NHOM, type CaTriLieu } from "@/lib/ca-tri-lieu";
import { layBangThang, type BangThang } from "@/lib/cs-hoa-hong-tai";
import { MOC_HH_PHAN_MEM } from "@/lib/cs-hoa-hong";
import { layTheTheoDong, layTheTheoMa, type ThongTinThe } from "@/lib/the-cua-dong";
import { docHet, ngayXuat, type BangXuat } from "@/lib/xuat-excel";
import { layDongGoi, type DongGoi } from "@/lib/cs-gia-goi";

/** File tháng cho Kế toán (chị Lâm / chị Dung 3/12/2026): gọn, cả tháng một khối. Trang đầu là tổng từng người, các trang sau để dò. */
export type DongChot = { nv: string; ten: string; chucDanh: string; ma: string; nhan: string; ds: number | null; tien: number; ghiChu: string };
export type DuLieuThang = {
  nam: number; thang: number; den: string; tenCn: string; layLuc: string;
  ban: DongBan[]; nhom: Map<string, string | null>; ca: CaTriLieu[];
  /** số buổi, giá trị thẻ theo dòng bán và theo mã thẻ */
  theDong?: Map<string, ThongTinThe>; theMa?: Map<string, ThongTinThe>;
  /** gói / dịch vụ có tiền thu trong tháng: giá cả gói, số buổi, mức hoa hồng */
  goi?: DongGoi[];
  /** ngày thu tiền trong tháng theo hoá đơn (dd/mm/yyyy, tăng dần): để dò khoản trả nợ đơn cũ (chị Dung 4/12) */
  ngayThu?: Map<string, string[]>;
  /** tính đủ cả tháng */
  bang: Pick<BangThang, "nhanVien" | "phi" | "tamTinh">; chot: { luc: string; dong: DongChot[] } | null;
};

const tienChu = (n: number) => `${n.toLocaleString("vi-VN")} đ`;
const khoaThang = (d: Pick<DuLieuThang, "nam" | "thang">) => `${d.nam}-${String(d.thang).padStart(2, "0")}`;

/** Tiền được hưởng theo khoản. Tháng đã chốt lấy số đã chốt, trừ tháng có phần trả ngoài phần mềm (số chốt chỉ là một phần tháng). */
function dongTien(d: DuLieuThang): DongChot[] {
  if (d.chot && !MOC_HH_PHAN_MEM[khoaThang(d)]) return d.chot.dong;
  return d.bang.nhanVien.flatMap((r) => r.khoan.map((k) => ({ nv: r.id, ten: r.ten, chucDanh: r.chucDanh, ma: k.ma, nhan: k.nhan, ds: k.ds == null ? null : Math.round(k.ds), tien: k.tien, ghiChu: k.ghiChu ?? "" })));
}

type Tong = { id: string; ten: string; dien: string; ds: number; ttHh: number; soCa: number; hhBan: number; phi: number; khac: number; tong: number };
const SO = ["ds", "ttHh", "hhBan", "phi", "khac", "tong"] as const;

/** Một cột tiền hàng duy nhất (chị Dung 3/12): mỗi dòng bán chỉ tính một lần, có tư vấn thì tính cho tư vấn, không thì cho người bán.
 *  Người bán trên dòng đã có tư vấn vẫn hiện tên nhưng ô tiền để trống; hàng "Chưa ghi người bán" rỗng của dòng đó thì bỏ. */
export function nguoiTrenDong(nguoi: DongNguoi[]) {
  const coTv = nguoi.some((p) => p.vai === "tu_van");
  return nguoi.filter((p) => !(coTv && p.vai === "ban" && !p.nv)).map((p) => ({ ...p, ds: coTv ? (p.vai === "tu_van" ? p.dsTv : "") : p.dsBan }));
}

function trangTongHop(d: DuLieuThang): BangXuat {
  const m = new Map<string, Tong>();
  const nguoi = (id: string, ten: string) => {
    let t = m.get(id);
    if (!t) { t = { id, ten, dien: id === CHUA_GHI ? "" : trongDienHhBan(d.nhom.get(id)) ? "Trong diện" : "Ngoài diện", ds: 0, ttHh: 0, soCa: 0, hhBan: 0, phi: 0, khac: 0, tong: 0 }; m.set(id, t); }
    return t;
  };
  // Cộng thẳng từ các dòng của trang chi tiết, nên lọc tên ở đó ra đúng số ở đây.
  for (const c of chiaTungNguoi(d.ban).values()) for (const p of nguoiTrenDong(c.nguoi)) {
    const t = nguoi(p.nv ?? CHUA_GHI, p.ten);
    t.ds += Number(p.ds); t.ttHh += Number(p.ttHh);
  }
  for (const c of gomNguoiLam(d.ca)) nguoi(c.id, c.ten).soCa += c.soCa;
  for (const k of dongTien(d)) {
    const t = nguoi(k.nv, k.ten);
    if (k.ma.startsWith("ban.")) t.hhBan += k.tien; else if (k.ma === "phi_tl") t.phi += k.tien; else t.khac += k.tien;
    t.tong += k.tien;
  }
  // Người không có số nào trong tháng thì không liệt kê.
  const ds = [...m.values()].filter((r) => r.soCa || SO.some((k) => r[k])).sort((a, b) => Number(a.id === CHUA_GHI) - Number(b.id === CHUA_GHI) || b.tong - a.tong || b.ds - a.ds || a.ten.localeCompare(b.ten, "vi"));
  const cong = Object.fromEntries(SO.map((k) => [k, ds.reduce((s, r) => s + r[k], 0)]));
  const duTinh = MOC_HH_PHAN_MEM[khoaThang(d)] ? " (chưa trừ phần đã trả tay)" : "";
  return {
    ten: `Tổng hợp T${d.thang}`,
    dong: [...ds.map((r) => ({ ...r, soCa: r.soCa || "" })), { ten: "CỘNG", dien: "", soCa: "", ...cong }],
    cot: [
      { nhan: "Nhân viên", khoa: "ten", rong: 30 }, { nhan: "Diện hoa hồng bán", khoa: "dien", rong: 18 },
      { nhan: "Tiền hàng trên hoá đơn (sau giảm giá)", khoa: "ds", tien: true, rong: 38 }, { nhan: "Thực thu tính hoa hồng", khoa: "ttHh", tien: true, rong: 24 },
      { nhan: "Số ca trị liệu", khoa: "soCa", so: true, boTrong: true, rong: 14 },
      { nhan: "Hoa hồng bán hàng", khoa: "hhBan", tien: true, rong: 20 }, { nhan: "Phí trị liệu", khoa: "phi", tien: true }, { nhan: "Thưởng và khoản khác", khoa: "khac", tien: true, rong: 22 },
      { nhan: `TỔNG được hưởng${duTinh}`, khoa: "tong", tien: true, rong: duTinh ? 42 : 20 },
    ],
  };
}

const chiCot = (b: BangXuat, khoa: string[]) => ({ ...b, cot: khoa.map((k) => b.cot.find((c) => c.khoa === k)!) });

/** Dịch vụ lẻ không có thẻ: lấy tiền sau giảm của cả dòng (chị Lâm duyệt 4/12). Dòng 0đ để trống. */
const giaTheDong = (d: DuLieuThang, x: DongBan) => d.theDong?.get(x.dongId)?.giaTri ?? (x.loai === "dich_vu" ? Math.round(x.doanhSo) || "" : "");

/** Dòng có thực thu: ngày thu trong tháng; đơn tháng trước thì ghi "Trả nợ đơn cũ" (chị Lâm duyệt 4/12). */
export function thuTrongThang(d: Pick<DuLieuThang, "nam" | "thang" | "ngayThu">, x: Pick<DongBan, "hoaDonId" | "ngay" | "thucThu">) {
  if (!x.thucThu) return { ngayThu: "", ghiChu: "" };
  const cu = x.ngay < `${khoaThang(d)}-01`;
  return { ngayThu: (d.ngayThu?.get(x.hoaDonId) ?? []).join(", "), ghiChu: cu ? `Trả nợ đơn cũ (hoá đơn ngày ${ngayXuat(x.ngay)})` : "" };
}

function trangBan(d: DuLieuThang): BangXuat {
  const chia = chiaTungNguoi(d.ban);
  return {
    ten: "Chi tiết bán hàng",
    dong: d.ban.flatMap((x) => nguoiTrenDong(chia.get(x.dongId)!.nguoi).map((p) => ({ ngay: ngayXuat(x.ngay), maHd: x.maHd, khach: x.khach, ten: x.ten, soBuoi: d.theDong?.get(x.dongId)?.soBuoi ?? "", giaThe: giaTheDong(d, x), nv: p.ten, vai: p.vai === "ban" ? "Bán" : "Tư vấn", tl: p.tl, ds: p.ds, ttHh: p.ttHh, ...thuTrongThang(d, x) }))),
    cot: [
      { nhan: "Ngày hoá đơn", khoa: "ngay", rong: 14 }, { nhan: "Ngày thu tiền (trong tháng)", khoa: "ngayThu", rong: 26 }, { nhan: "Mã hoá đơn", khoa: "maHd", rong: 14 }, { nhan: "Khách hàng", khoa: "khach", rong: 26 }, { nhan: "Dịch vụ / thẻ / sản phẩm", khoa: "ten", rong: 46 },
      { nhan: "Số buổi (cả dòng)", khoa: "soBuoi", rong: 18 }, { nhan: "Giá trị thẻ (cả dòng, không chia)", khoa: "giaThe", tien: true, boTrong: true, rong: 32 },
      { nhan: "Nhân viên", khoa: "nv", rong: 28 }, { nhan: "Vai", khoa: "vai", rong: 9 }, { nhan: "Tỉ lệ %", khoa: "tl", tp: true },
      { nhan: "Tiền hàng trên hoá đơn này (sau giảm giá)", khoa: "ds", tien: true, boTrong: true, rong: 40 }, { nhan: "Thực thu tính hoa hồng", khoa: "ttHh", tien: true, boTrong: true, rong: 24 },
      { nhan: "Ghi chú", khoa: "ghiChu", rong: 40 },
    ],
  };
}

function trangCachTinh(d: DuLieuThang): BangXuat {
  const m = new Map<string, DongChot[]>();
  for (const x of dongTien(d)) if (x.tien) m.set(x.nv, [...(m.get(x.nv) ?? []), x]);
  const tong = (x: DongChot[]) => x.reduce((s, k) => s + k.tien, 0);
  return {
    ten: "Cách tính tiền",
    dong: [...m.values()].sort((a, b) => tong(b) - tong(a)).flatMap((x) => x.map((k) => ({ ten: k.ten, chucDanh: k.chucDanh, khoan: k.nhan, ds: k.ds ?? "", tien: k.tien, ghiChu: k.ghiChu }))),
    cot: [{ nhan: "Nhân viên", khoa: "ten", rong: 30 }, { nhan: "Chức danh", khoa: "chucDanh", rong: 36 }, { nhan: "Khoản", khoa: "khoan", rong: 44 }, { nhan: "Doanh số tính", khoa: "ds", tien: true, boTrong: true }, { nhan: "Tiền được hưởng", khoa: "tien", tien: true }, { nhan: "Ghi chú", khoa: "ghiChu", rong: 60 }],
  };
}

function trangGhiChu(d: DuLieuThang): BangXuat {
  const khoa = khoaThang(d), moc = MOC_HH_PHAN_MEM[khoa], g = gomBanChia(d.ban);
  const dem = (t: string) => d.ca.filter((c) => c.ghiChu === t).length;
  const ngoai = gomNguoiLam(d.ca).filter((r) => r.vai === NGOAI_NHOM);
  const khongAi = [...new Set(d.ban.filter((x) => (x.doanhSo || x.thucThu) && !x.nguoi.length).map((x) => x.maHd))].sort();
  const heSo = d.bang.phi.bs.heSo < 1 || d.bang.phi.tlv.heSo < 1 ? ` Phí vượt trần nên trang Tổng hợp đã nhân hệ số: bác sĩ ${d.bang.phi.bs.heSo.toFixed(4)}, trị liệu viên ${d.bang.phi.tlv.heSo.toFixed(4)}.` : "";
  const muc: [string, string][] = [
    ["Kỳ số liệu", `${ngayXuat(`${khoa}-01`)} – ${ngayXuat(d.den)}, ${d.tenCn}, lấy từ AMIA OS ${d.layLuc}`],
    ["Tiền hàng trên các hoá đơn", tienChu(g.tienDong)], ["Trả bằng thẻ / cọc (trừ ra)", tienChu(g.truThe)], ["Doanh số hoá đơn", tienChu(g.doanhSo)], ["Thực thu", tienChu(g.thucThu)],
    ["Cách dò", "Mỗi số bán hàng ở trang Tổng hợp bằng đúng tổng các dòng của người đó ở trang Chi tiết bán hàng (lọc theo tên). Số ca và phí dò ở trang Chi tiết trị liệu; từng khoản tiền ở trang Cách tính tiền"],
    ["Tiền hàng trên hoá đơn", "Mỗi dòng bán chỉ tính một lần: dòng có ghi tư vấn thì tính cho tư vấn, không thì tính cho người bán"],
    ["Thực thu tính hoa hồng", "Tiền khách đã trả; dòng có ghi tư vấn thì tính cho tư vấn, không thì tính cho người bán. Chỉ người “Trong diện” được hoa hồng bán"],
    ["Tiền đặt cọc", "Cọc bán từ 17/11 không tính hoa hồng lúc thu. Khi khách trả hoá đơn bằng thẻ cọc đó thì số tiền trừ cọc được tính vào hoá đơn dùng (PL05)"],
    ["Mức hoa hồng của gói", "Xét theo giá cả gói và số buổi cả gói, tỉ lệ tính trên tiền thu trong kỳ. Phần khách đã trả ở hoá đơn khác chỉ được cộng khi Kế toán nhập ở Hoa hồng tháng › Giá cả gói (xem trang Gói và mức hoa hồng)"],
    ["Ngày thu tiền, trả nợ đơn cũ", "Trang Chi tiết bán hàng: “Ngày hoá đơn” là ngày bán; “Ngày thu tiền” là ngày khách trả trong tháng (không tính trừ thẻ). Hoá đơn tháng trước khách trả nợ trong tháng ghi “Trả nợ đơn cũ”: tiền hàng 0, chỉ có thực thu"],
    ["Ca có nhiều người làm", "Trang Chi tiết trị liệu: ca ghi 2 người trở lên thì chỉ 1 người được tính phí, tên người đó có chữ “(tính phí)”. Người còn lại chỉ ghi tên, không cộng phí"],
    ["Số buổi, giá trị thẻ", "Giá trị thẻ là tiền trên hoá đơn bán thẻ đó, không gồm tiền khách đã trả ở hoá đơn khác. Trang Chi tiết bán hàng: dịch vụ lẻ không có thẻ thì lấy tiền sau giảm của cả dòng. Ô trống: phần mềm không có hoặc không nối được thẻ"],
    ["Tiền được hưởng", moc ? `Tính theo chính sách cho cả tháng ${d.thang}. LƯU Ý: phần trước ${moc.slice(8)}/${moc.slice(5, 7)} đã tính tay thì Kế toán trừ ra khi chi, tránh trả hai lần. Bảng tính tháng và Chốt tháng trên phần mềm vẫn chỉ tính từ ${moc.slice(8)}/${moc.slice(5, 7)}.${heSo}`
      : d.chot ? `Số ĐÃ CHỐT lúc ${d.chot.luc}.${heSo}` : d.bang.tamTinh ? `TẠM TÍNH đến ${ngayXuat(d.den)}, chưa chốt.${heSo}` : `Tính đủ tháng, CHƯA CHỐT.${heSo}`],
    ["Cần bổ sung trên phần mềm", `${dem("Chưa có đơn giá phí")} ca chưa có đơn giá phí, ${dem("Chưa ghi người làm")} ca chưa ghi người làm, ${dem("Người làm không thuộc nhóm bác sĩ / trị liệu viên")} ca người làm không thuộc nhóm bác sĩ / trị liệu viên (chưa được tính phí)`],
    ...(ngoai.length ? [["Người chưa xếp nhóm hưởng phí", ngoai.map((r) => `${r.ten} (${r.soCa} ca)`).join(", ")] as [string, string]] : []),
    ...(khongAi.length ? [["Hoá đơn chưa ghi ai bán, ai tư vấn", khongAi.join(", ")] as [string, string]] : []),
  ];
  return { ten: "Ghi chú", dong: muc.map(([m, n]) => ({ m, n })), cot: [{ nhan: "Mục", khoa: "m", rong: 36 }, { nhan: "Nội dung", khoa: "n", rong: 130 }] };
}

/** Trang trị liệu: ca trừ thẻ ghi thêm số buổi và giá trị của thẻ đó. */
function trangTriLieu(d: DuLieuThang): BangXuat {
  const b = chiCot(bangCaTriLieu(d.ca, {}, true)[1], ["ngay", "maHd", "khach", "ten", "sl", "bs", "phiBs", "tlv", "phiTlv", "ghiChu"]);
  const the = (maHd: unknown) => d.theMa?.get(String(maHd).replace(/^Thẻ /, ""));
  return {
    ten: "Chi tiết trị liệu",
    dong: b.dong.map((r) => ({ ...r, soBuoi: the(r.maHd)?.soBuoi ?? "", giaThe: the(r.maHd)?.giaTri ?? "", giaBuoi: the(r.maHd)?.giaBuoi ?? "" })),
    cot: [...b.cot, { nhan: "Số buổi trên thẻ", khoa: "soBuoi", rong: 18 }, { nhan: "Giá trị thẻ (tiền trên hoá đơn bán thẻ)", khoa: "giaThe", tien: true, boTrong: true, rong: 38 }, { nhan: "Giá trị 1 buổi", khoa: "giaBuoi", tien: true, boTrong: true, rong: 16 }],
  };
}

/** Gói trong tháng (chị Dung 3/12): giá bán gói, phần trả trước, số buổi, thu trong kỳ, còn nợ — căn cứ xét mức hoa hồng. */
function trangGoi(goi: DongGoi[]): BangXuat {
  return {
    ten: "Gói và mức hoa hồng",
    dong: goi.map((x) => ({
      ngay: ngayXuat(x.ngay), maHd: x.maHd, khach: x.khach, ten: x.ten, giaGoi: x.giaXetCaGoi, soBuoi: x.soBuoiXet ?? "", giaBuoi: x.giaBuoi ?? "", giaHd: x.giaHd, traTruoc: x.traTruoc ?? "", thu: x.thu, conNo: x.conNo,
      muc: x.muc, tl: Math.round(x.tl * 1000) / 10, nv: x.nguoi.map((p) => `${p.ten}${p.trongDien ? "" : " (ngoài diện)"}`).join(", "), nhap: x.nhap ? `Kế toán đã nhập${x.nhap.ghiChu ? `: ${x.nhap.ghiChu}` : ""}` : "",
    })),
    cot: [
      { nhan: "Ngày", khoa: "ngay", rong: 12 }, { nhan: "Mã hoá đơn", khoa: "maHd", rong: 14 }, { nhan: "Khách hàng", khoa: "khach", rong: 26 }, { nhan: "Gói / dịch vụ", khoa: "ten", rong: 46 },
      { nhan: "Giá cả gói (xét mức)", khoa: "giaGoi", tien: true, rong: 22 }, { nhan: "Số buổi", khoa: "soBuoi", so: true, boTrong: true, rong: 10 }, { nhan: "Giá 1 buổi", khoa: "giaBuoi", tien: true, boTrong: true, rong: 14 },
      { nhan: "Giá trên hoá đơn này", khoa: "giaHd", tien: true, rong: 22 }, { nhan: "Trả ở hoá đơn khác", khoa: "traTruoc", tien: true, boTrong: true, rong: 20 },
      { nhan: "Thu trong kỳ", khoa: "thu", tien: true, rong: 16 }, { nhan: "Còn nợ (cả hoá đơn)", khoa: "conNo", tien: true, rong: 20 },
      { nhan: "Mức hoa hồng", khoa: "muc", rong: 36 }, { nhan: "Tỉ lệ %", khoa: "tl", tp: true }, { nhan: "Người bán / tư vấn", khoa: "nv", rong: 40 }, { nhan: "Ghi chú", khoa: "nhap", rong: 40 },
    ],
  };
}

export function dungFileThang(d: DuLieuThang): BangXuat[] {
  return [
    trangTongHop(d),
    trangBan(d),
    trangTriLieu(d),
    trangCachTinh(d),
    trangGhiChu(d),
    ...(d.goi?.length ? [trangGoi(d.goi)] : []),
  ];
}

/** Ngày khách trả tiền trong kỳ (không tính trừ thẻ tiền: không phải tiền thu mới). */
async function layNgayThu(db: ReturnType<typeof sb>, ids: string[], tu: string, den: string) {
  const m = new Map<string, Set<string>>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from("thanh_toan").select("hoa_don_id, ngay").in("hoa_don_id", ids.slice(i, i + 200)).gte("ngay", tu).lte("ngay", den).neq("phuong_thuc", "the_tien").order("ngay");
    if (error) throw new Error(error.message);
    for (const r of data ?? []) m.set(r.hoa_don_id, (m.get(r.hoa_don_id) ?? new Set<string>()).add(r.ngay));
  }
  return new Map([...m].map(([k, v]) => [k, [...v].sort().map(ngayXuat)]));
}

export async function layDuLieuThang(db: ReturnType<typeof sb>, l: { nam: number; thang: number; homNay: string; cn?: string; layLuc: string }): Promise<DuLieuThang> {
  const mm = String(l.thang).padStart(2, "0"), tu = `${l.nam}-${mm}-01`;
  const cuoi = `${l.nam}-${mm}-${String(new Date(Date.UTC(l.nam, l.thang, 0)).getUTCDate()).padStart(2, "0")}`;
  const den = l.homNay < cuoi ? l.homNay : cuoi, k = { tu, den, cn: l.cn };
  const [ban, nhom, ca, bang, chot, nv, cn] = await Promise.all([
    layBanChia(db, k), layNhomNv(db), layCaTriLieu(db, k), layBangThang(l.nam, l.thang, l.homNay, true, true),
    docHet((a, b) => db.from("cs_hh_chot").select("nhan_vien_id, khoan, so_tien, chi_tiet, chot_luc").eq("nam", l.nam).eq("thang", l.thang).order("nhan_vien_id").order("khoan").range(a, b)),
    db.from("nhan_vien").select("id, ho_ten, chuc_danh, chi_nhanh_id"),
    db.from("chi_nhanh").select("id, ten"),
  ]);
  for (const r of [nv, cn]) if (r.error) throw new Error(r.error.message);
  const [theDong, theMa] = await Promise.all([layTheTheoDong(db, ban), layTheTheoMa(db, ca.filter((c) => c.maHd.startsWith("Thẻ ")).map((c) => c.maHd.slice(4)))]);
  const goi = await layDongGoi(db, bang.goi.filter((x) => !l.cn || x.cn === l.cn));
  const ngayThu = await layNgayThu(db, [...new Set(ban.filter((x) => x.thucThu).map((x) => x.hoaDonId))], tu, den);
  const nguoi = new Map((nv.data ?? []).map((x) => [x.id, x]));
  // Người gắn chi nhánh chỉ xuất được người của chi nhánh mình.
  const thuoc = (id: string) => !l.cn || nguoi.get(id)?.chi_nhanh_id === l.cn;
  const dongChot: DongChot[] = chot.filter((x) => thuoc(x.nhan_vien_id)).map((x) => {
    const c = (x.chi_tiet ?? {}) as { nhan?: string; ds?: number | null; ghi_chu?: string | null };
    const p = nguoi.get(x.nhan_vien_id);
    return { nv: x.nhan_vien_id, ten: (p?.ho_ten ?? "(đã xoá)").replace(/^MSC[.\-A-Z0-9]*\.\s*/, ""), chucDanh: p?.chuc_danh ?? "", ma: x.khoan, nhan: c.nhan ?? x.khoan, ds: c.ds == null ? null : Math.round(c.ds), tien: Number(x.so_tien), ghiChu: c.ghi_chu ?? "" };
  });
  const luc = chot.map((x) => x.chot_luc).sort().at(-1);
  return {
    nam: l.nam, thang: l.thang, den, layLuc: l.layLuc, tenCn: l.cn ? `chi nhánh ${(cn.data ?? []).find((x) => x.id === l.cn)?.ten ?? ""}` : "tất cả chi nhánh",
    ban, nhom, ca, theDong, theMa, goi, ngayThu,
    bang: { ...bang, nhanVien: bang.nhanVien.filter((r) => r.khoan.length && thuoc(r.id)) },
    chot: luc ? { luc: new Date(luc).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }), dong: dongChot } : null,
  };
}
