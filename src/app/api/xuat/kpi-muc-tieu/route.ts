import { coQuyen } from "@/lib/quyen";
import { kiemQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { layKpiThang } from "@/lib/kpi-muc-tieu";
import { baoCaoHangNgay, chonThangKpi, tinhTienDo } from "@/lib/kpi-muc-tieu-tinh";
import { phanHoiExcel, type Cot } from "@/lib/xuat-excel";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { GHI_CHU_PHONG_KHAC } from "@/lib/kpi-giao-tinh";
import { locBangKpi } from "@/lib/kpi-xem-nguoi";
import { gopChiSo, NHOM_CHI_SO, phanTramDat, type BangChiSo } from "@/lib/kpi-nhan-vien-tinh";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Tải Excel bảng KPI mục tiêu tháng (mọi tháng): tờ 1 mỗi người một dòng (mục tiêu, thực đạt, cơ cấu mỹ phẩm/dịch vụ/thẻ, lịch hẹn, lead) và doanh số từng ngày; tờ 2 "Báo cáo hằng ngày" theo mẫu chị Thuý (các ngày đã đến); tờ 3 "KPI từng nhân viên" theo mẫu chị Lâm (Thực đạt, % đạt, Cần đạt). Cùng số với trang /bao-cao/kpi (dùng chung bộ nhớ đệm). Quyền baocao.xem; từng người chỉ trong phạm vi kinh doanh và theo quyền xem từng người (người không thuộc nhóm đó chỉ có dòng của mình + tổng chi nhánh), lọc ở máy chủ bằng cùng locBangKpi với trang. */
export async function GET(req: Request) {
  const nd = await kiemQuyen("baocao.xem");
  if (!nd || !coQuyen(nd, "baocao.tong")) return new Response("Không đủ quyền", { status: 403 });
  const u = new URL(req.url).searchParams;
  const hom = homNayHCM(), { nam, thang, khoa } = chonThangKpi(u.get("thang") ?? undefined, hom);
  const db = sb();
  const cnQ = u.get("cn") ?? "";
  const { data: dsCn } = await db.from("chi_nhanh").select("id").order("ten");
  const cn = nd.chiNhanhId && dsCn?.some((c) => c.id === nd.chiNhanhId) ? nd.chiNhanhId : UUID.test(cnQ) && dsCn?.some((c) => c.id === cnQ) ? cnQ : dsCn?.[0]?.id;
  if (!cn) return new Response("Chưa có chi nhánh", { status: 404 });
  const [bGoc, v] = await Promise.all([layKpiThang(nam, thang, hom, cn), nguoiGiaoMoi(nd)]);
  const { b, kieu } = locBangKpi(bGoc, v);
  const tatCa = kieu === "tat_ca";

  const cotNgay: Cot[] = b.ngayThang.map((d) => ({ nhan: d.slice(8) + "/" + d.slice(5, 7), khoa: `n${d}`, tien: true, rong: 12 }));
  const cot: Cot[] = [
    { nhan: "Phòng ban", khoa: "pb", rong: 22 }, { nhan: "Người", khoa: "ten", rong: 26 }, { nhan: "Chức danh", khoa: "cd", rong: 20 },
    { nhan: "Mục tiêu", khoa: "mt", tien: true }, { nhan: "Thực đạt", khoa: "tong", tien: true }, { nhan: "% đạt", khoa: "pct", so: true, rong: 9 }, { nhan: "Cần đạt", khoa: "can", tien: true }, { nhan: "Dự báo cuối tháng", khoa: "db", tien: true },
    { nhan: "Mỹ phẩm", khoa: "my", tien: true }, { nhan: "Dịch vụ", khoa: "dv", tien: true }, { nhan: "Thẻ / gói", khoa: "the", tien: true },
    { nhan: "Lịch hẹn", khoa: "lich", so: true }, { nhan: "Lịch đã đến", khoa: "den", so: true }, { nhan: "Lead", khoa: "lead", so: true }, { nhan: "Lead thắng", khoa: "chot", so: true }, { nhan: "% chốt lead", khoa: "pchot", so: true, rong: 11 },
    ...cotNgay,
  ];
  const ngayRa = (ngay: number[]) => Object.fromEntries(b.ngayThang.map((d, i) => [`n${d}`, ngay[i] || 0]));
  const dong: Record<string, unknown>[] = [];
  for (const p of b.phong) {
    for (const x of p.nguoi) {
      const t = tinhTienDo(x.mucTieu, x.tong, b);
      dong.push({ pb: p.ten, ten: x.ten, cd: x.chucDanh, mt: x.mucTieu ?? 0, tong: x.tong, pct: x.mucTieu ? Math.round(t.pct * 1000) / 10 : 0, can: x.mucTieu ? Math.max(0, t.canDat) : 0, db: x.mucTieu && b.ngayQua ? Math.round(t.duBao) : 0,
        my: x.my, dv: x.dv, the: x.the, lich: x.lich, den: x.den, lead: x.lead, chot: x.chot, pchot: x.lead ? Math.round(x.chot / x.lead * 1000) / 10 : 0, ...ngayRa(x.ngay) });
    }
  }
  const td = tinhTienDo(b.toanCn.mucTieu, b.toanCn.tong, b);
  // Dòng tổng chi nhánh: lịch hẹn/lead cộng từ MỌI người (kể cả phòng ngoài phạm vi) chỉ khi người xem được xem mọi người; còn lại để 0 (không lộ phần của người khác).
  const ng = (tatCa ? bGoc.phong.flatMap((p) => p.nguoi) : []).reduce<{ lich: number; den: number; lead: number; chot: number }>((a, r) => ({ lich: a.lich + r.lich, den: a.den + r.den, lead: a.lead + r.lead, chot: a.chot + r.chot }), { lich: 0, den: 0, lead: 0, chot: 0 });
  dong.push({ pb: "", ten: "TOÀN CHI NHÁNH", cd: "", mt: b.toanCn.mucTieu ?? 0, tong: b.toanCn.tong, pct: b.toanCn.mucTieu ? Math.round(td.pct * 1000) / 10 : 0, can: b.toanCn.mucTieu ? Math.max(0, td.canDat) : 0, db: b.toanCn.mucTieu && b.ngayQua ? Math.round(td.duBao) : 0,
    my: b.toanCn.coCau.my, dv: b.toanCn.coCau.dv, the: b.toanCn.coCau.the, ...ng, pchot: ng.lead ? Math.round(ng.chot / ng.lead * 1000) / 10 : 0, ...ngayRa(b.toanCn.ngay) });
  const cotNgayBc: Cot[] = [
    { nhan: "Ngày", khoa: "nhan", rong: 12 }, { nhan: "Số đơn", khoa: "don", so: true, rong: 9 }, { nhan: "Thực thu", khoa: "thu", tien: true }, { nhan: "Chỉ tiêu ngày", khoa: "ct", tien: true },
    { nhan: "Lũy kế doanh thu", khoa: "lk", tien: true }, { nhan: "Lũy kế chỉ tiêu", khoa: "lkct", tien: true }, { nhan: "% lũy kế", khoa: "pct", so: true, rong: 10 }, { nhan: "Chênh lệch lũy kế", khoa: "chenh", tien: true },
  ];
  const dongNgayBc = baoCaoHangNgay({ ngayThang: b.ngayThang, homNay: b.homNay, mucTieu: b.toanCn.mucTieu, ngayLam: b.ngayLam, thu: b.toanCn.ngay, soDon: b.toanCn.soDon })
    .filter((r) => r.denNgay).map((r) => ({ nhan: r.nhan, don: r.soDon, thu: r.thucThu, ct: Math.round(r.chiTieuNgay), lk: r.luyKeThu, lkct: Math.round(r.luyKeChiTieu), pct: b.toanCn.mucTieu ? Math.round(r.pct * 1000) / 10 : 0, chenh: b.toanCn.mucTieu ? Math.round(r.chenh) : 0 }));
  // Tờ 3 "KPI từng nhân viên": mỗi người x mỗi chỉ số một dòng (Thực đạt | % đạt | Cần đạt), mỗi phòng có dòng tổng. Cần đạt trống = chưa đặt.
  const cotNv: Cot[] = [
    { nhan: "Phòng ban", khoa: "pb", rong: 22 }, { nhan: "Người", khoa: "ten", rong: 26 }, { nhan: "Nhóm", khoa: "nhom", rong: 22 }, { nhan: "Chỉ số", khoa: "cs", rong: 34 }, { nhan: "Đơn vị", khoa: "dv", rong: 9 },
    { nhan: "Thực đạt", khoa: "thuc", so: true, tp: true }, { nhan: "% đạt", khoa: "pct", so: true, tp: true, rong: 9 }, { nhan: "Cần đạt", khoa: "can", so: true, tp: true },
  ];
  const DV = { so: "lượt", tien: "đồng", pct: "%", ngay: "lượt/ngày" } as const;
  const dongNv: Record<string, unknown>[] = [];
  const ghiNguoi = (pb: string, ten: string, thuc: BangChiSo, can: Record<string, number>, mucTieuDt: number | null) => {
    for (const g of NHOM_CHI_SO) for (const c of g.chiSo) {
      const cd = can[c.ma] ?? (c.ma === "dt_tong" ? mucTieuDt : null), t = thuc[c.ma] ?? null, p = phanTramDat(t, cd);
      dongNv.push({ pb, ten, nhom: g.nhan, cs: c.nhan, dv: DV[c.kieu], thuc: t ?? "", pct: p == null ? "" : Math.round(p * 1000) / 10, can: cd ?? "" });
    }
  };
  for (const p of b.phong) {
    const ds = p.nguoi.filter((x) => b.chiSoNv[x.id]);
    if (!ds.length) continue;
    for (const x of ds) ghiNguoi(p.ten, x.ten, b.chiSoNv[x.id], b.canDatNv[x.id] ?? {}, x.mucTieu);
    if (kieu !== "minh") ghiNguoi(p.ten, `TỔNG ${p.ten}`, gopChiSo(ds.map((x) => b.chiSoNv[x.id])), {}, null);
  }
  return phanHoiExcel(db, nd, [{ ten: `KPI ${thang}-${nam}`, cot, dong }, { ten: `Báo cáo hằng ngày ${thang}-${nam}`, cot: cotNgayBc, dong: dongNgayBc }, { ten: `KPI từng nhân viên ${thang}-${nam}`, cot: cotNv, dong: dongNv }], { tenTep: `kpi-muc-tieu-${khoa}`, doiTuong: "bao_cao", chiTiet: { loai: "kpi-muc-tieu", nam, thang, cn, xem: kieu, ghi_chu: GHI_CHU_PHONG_KHAC } });
}
