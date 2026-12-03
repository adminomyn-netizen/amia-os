import type { sb } from "@/lib/db";
import { CHUA_GHI, chiaTungNguoi, gomBanChia, layBanChia, layNhomNv, trongDienHhBan, type DongBan } from "@/lib/chia-doanh-so";
import { bangCaTriLieu, gomNguoiLam, layCaTriLieu, NGOAI_NHOM, type CaTriLieu } from "@/lib/ca-tri-lieu";
import { layBangThang, type BangThang } from "@/lib/cs-hoa-hong-tai";
import { MOC_HH_PHAN_MEM } from "@/lib/cs-hoa-hong";
import { docHet, ngayXuat, type BangXuat } from "@/lib/xuat-excel";

/** File tháng cho Kế toán (chị Lâm / chị Dung 3/12/2026): gọn, cả tháng một khối. Trang đầu là tổng từng người, các trang sau để dò. */
export type DongChot = { nv: string; ten: string; chucDanh: string; ma: string; nhan: string; ds: number | null; tien: number; ghiChu: string };
export type DuLieuThang = {
  nam: number; thang: number; den: string; tenCn: string; layLuc: string;
  ban: DongBan[]; nhom: Map<string, string | null>; ca: CaTriLieu[];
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

type Tong = { id: string; ten: string; dien: string; dsBan: number; ttBan: number; dsTv: number; ttHh: number; soCa: number; hhBan: number; phi: number; khac: number; tong: number };
const SO = ["dsBan", "ttBan", "dsTv", "ttHh", "hhBan", "phi", "khac", "tong"] as const;

function trangTongHop(d: DuLieuThang): BangXuat {
  const m = new Map<string, Tong>();
  const nguoi = (id: string, ten: string) => {
    let t = m.get(id);
    if (!t) { t = { id, ten, dien: id === CHUA_GHI ? "" : trongDienHhBan(d.nhom.get(id)) ? "Trong diện" : "Ngoài diện", dsBan: 0, ttBan: 0, dsTv: 0, ttHh: 0, soCa: 0, hhBan: 0, phi: 0, khac: 0, tong: 0 }; m.set(id, t); }
    return t;
  };
  // Cộng thẳng từ các dòng của trang chi tiết, nên lọc tên ở đó ra đúng số ở đây.
  for (const c of chiaTungNguoi(d.ban).values()) for (const p of c.nguoi) {
    const t = nguoi(p.nv ?? CHUA_GHI, p.ten);
    t.dsBan += Number(p.dsBan); t.ttBan += Number(p.ttBan); t.dsTv += Number(p.dsTv); t.ttHh += Number(p.ttHh);
  }
  for (const c of gomNguoiLam(d.ca)) nguoi(c.id, c.ten).soCa += c.soCa;
  for (const k of dongTien(d)) {
    const t = nguoi(k.nv, k.ten);
    if (k.ma.startsWith("ban.")) t.hhBan += k.tien; else if (k.ma === "phi_tl") t.phi += k.tien; else t.khac += k.tien;
    t.tong += k.tien;
  }
  // Người không có số nào trong tháng thì không liệt kê.
  const ds = [...m.values()].filter((r) => r.soCa || SO.some((k) => r[k])).sort((a, b) => Number(a.id === CHUA_GHI) - Number(b.id === CHUA_GHI) || b.tong - a.tong || b.dsBan - a.dsBan || a.ten.localeCompare(b.ten, "vi"));
  const cong = Object.fromEntries(SO.map((k) => [k, ds.reduce((s, r) => s + r[k], 0)]));
  const duTinh = MOC_HH_PHAN_MEM[khoaThang(d)] ? " (chưa trừ phần đã trả tay)" : "";
  return {
    ten: `Tổng hợp T${d.thang}`,
    dong: [...ds.map((r) => ({ ...r, soCa: r.soCa || "" })), { ten: "CỘNG", dien: "", soCa: "", ...cong }],
    cot: [
      { nhan: "Nhân viên", khoa: "ten", rong: 30 }, { nhan: "Diện hoa hồng bán", khoa: "dien", rong: 18 },
      { nhan: "Doanh số bán", khoa: "dsBan", tien: true }, { nhan: "Thực thu phần bán", khoa: "ttBan", tien: true, rong: 20 }, { nhan: "Doanh số tư vấn", khoa: "dsTv", tien: true }, { nhan: "Thực thu tính hoa hồng", khoa: "ttHh", tien: true, rong: 24 },
      { nhan: "Số ca trị liệu", khoa: "soCa", so: true, boTrong: true, rong: 14 },
      { nhan: "Hoa hồng bán hàng", khoa: "hhBan", tien: true, rong: 20 }, { nhan: "Phí trị liệu", khoa: "phi", tien: true }, { nhan: "Thưởng và khoản khác", khoa: "khac", tien: true, rong: 22 },
      { nhan: `TỔNG được hưởng${duTinh}`, khoa: "tong", tien: true, rong: duTinh ? 42 : 20 },
    ],
  };
}

const chiCot = (b: BangXuat, khoa: string[]) => ({ ...b, cot: khoa.map((k) => b.cot.find((c) => c.khoa === k)!) });

function trangBan(d: DuLieuThang): BangXuat {
  const chia = chiaTungNguoi(d.ban);
  return {
    ten: "Chi tiết bán hàng",
    dong: d.ban.flatMap((x) => chia.get(x.dongId)!.nguoi.map((p) => ({ ngay: ngayXuat(x.ngay), maHd: x.maHd, khach: x.khach, ten: x.ten, nv: p.ten, vai: p.vai === "ban" ? "Bán" : "Tư vấn", tl: p.tl, dsBan: p.dsBan, ttBan: p.ttBan, dsTv: p.dsTv, ttHh: p.ttHh }))),
    cot: [
      { nhan: "Ngày", khoa: "ngay", rong: 12 }, { nhan: "Mã hoá đơn", khoa: "maHd", rong: 14 }, { nhan: "Khách hàng", khoa: "khach", rong: 26 }, { nhan: "Dịch vụ / thẻ / sản phẩm", khoa: "ten", rong: 46 },
      { nhan: "Nhân viên", khoa: "nv", rong: 28 }, { nhan: "Vai", khoa: "vai", rong: 9 }, { nhan: "Tỉ lệ %", khoa: "tl", tp: true },
      { nhan: "Doanh số bán", khoa: "dsBan", tien: true, boTrong: true }, { nhan: "Thực thu phần bán", khoa: "ttBan", tien: true, boTrong: true, rong: 20 }, { nhan: "Doanh số tư vấn", khoa: "dsTv", tien: true, boTrong: true }, { nhan: "Thực thu tính hoa hồng", khoa: "ttHh", tien: true, boTrong: true, rong: 24 },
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
    ["Thực thu tính hoa hồng", "Tiền khách đã trả; dòng có ghi tư vấn thì tính cho tư vấn, không thì tính cho người bán. Chỉ người “Trong diện” được hoa hồng bán"],
    ["Tiền được hưởng", moc ? `Tính theo chính sách cho cả tháng ${d.thang}. LƯU Ý: phần trước ${moc.slice(8)}/${moc.slice(5, 7)} đã tính tay thì Kế toán trừ ra khi chi, tránh trả hai lần. Bảng tính tháng và Chốt tháng trên phần mềm vẫn chỉ tính từ ${moc.slice(8)}/${moc.slice(5, 7)}.${heSo}`
      : d.chot ? `Số ĐÃ CHỐT lúc ${d.chot.luc}.${heSo}` : d.bang.tamTinh ? `TẠM TÍNH đến ${ngayXuat(d.den)}, chưa chốt.${heSo}` : `Tính đủ tháng, CHƯA CHỐT.${heSo}`],
    ["Cần bổ sung trên phần mềm", `${dem("Chưa có đơn giá phí")} ca chưa có đơn giá phí, ${dem("Chưa ghi người làm")} ca chưa ghi người làm, ${dem("Người làm không thuộc nhóm bác sĩ / trị liệu viên")} ca người làm không thuộc nhóm bác sĩ / trị liệu viên (chưa được tính phí)`],
    ...(ngoai.length ? [["Người chưa xếp nhóm hưởng phí", ngoai.map((r) => `${r.ten} (${r.soCa} ca)`).join(", ")] as [string, string]] : []),
    ...(khongAi.length ? [["Hoá đơn chưa ghi ai bán, ai tư vấn", khongAi.join(", ")] as [string, string]] : []),
  ];
  return { ten: "Ghi chú", dong: muc.map(([m, n]) => ({ m, n })), cot: [{ nhan: "Mục", khoa: "m", rong: 36 }, { nhan: "Nội dung", khoa: "n", rong: 130 }] };
}

export function dungFileThang(d: DuLieuThang): BangXuat[] {
  const ca = bangCaTriLieu(d.ca, {}, true)[1];
  return [
    trangTongHop(d),
    trangBan(d),
    { ...chiCot(ca, ["ngay", "maHd", "khach", "ten", "sl", "bs", "phiBs", "tlv", "phiTlv", "ghiChu"]), ten: "Chi tiết trị liệu" },
    trangCachTinh(d),
    trangGhiChu(d),
  ];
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
    ban, nhom, ca,
    bang: { ...bang, nhanVien: bang.nhanVien.filter((r) => r.khoan.length && thuoc(r.id)) },
    chot: luc ? { luc: new Date(luc).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }), dong: dongChot } : null,
  };
}
