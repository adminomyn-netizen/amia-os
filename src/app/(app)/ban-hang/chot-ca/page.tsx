import Link from "next/link";
import { notFound } from "next/navigation";
import { Wallet } from "lucide-react";
import { layNguoiDungDangNhap } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { dsChiNhanhRutGon } from "@/lib/chi-nhanh";
import { ngayGioVN, tienVN } from "@/lib/dinh-dang";
import { duocVaoChotCa, duocXemMoiCa, goiYTienDauCa, tienMatLyThuyet } from "@/lib/ca-thu-ngan";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NutHop } from "@/components/ui/BieuMau";
import { chotCa, chotHoCa, moCa, xemTruocChotCa } from "./actions";

const COT = "id, chi_nhanh_id, thu_ngan_id, mo_luc, dong_luc, tien_dau_ca, ghi_chu_mo, ht_tien_mat, ht_chuyen_khoan, ht_quet_the, ht_vi_dien_tu, ht_ship_cod, ht_hoan_tien_mat, ht_hoan_khac, tien_mat_ly_thuyet, tien_mat_dem, chenh_lech, ghi_chu, nguoi_nhan_ca_id, nguoi_chot_ho_id, trang_thai";

/** Chốt ca thu ngân (rà soát 10.2, 24/12/2026): mở ca (tiền mặt đầu két) → chốt ca (đếm tiền, hệ thống tự tính theo từng hình thức, thừa / thiếu).
 *  Thu ngân ("ban.tao") mở / chốt ca của mình và xem ca của mình; Chủ và người có "kho.duyet" (kế toán) xem mọi ca. Màn riêng, không đổi màn kế toán. */
export default async function TrangChotCa() {
  const nd = await layNguoiDungDangNhap();
  if (!duocVaoChotCa(nd)) notFound();
  const xemMoi = duocXemMoiCa(nd), banDuoc = coQuyen(nd, "ban.tao");
  const db = sb();
  let qDs = db.from("ca_thu_ngan").select(COT).order("mo_luc", { ascending: false }).limit(60);
  if (nd.chiNhanhId) qDs = qDs.eq("chi_nhanh_id", nd.chiNhanhId);
  if (!xemMoi) qDs = qDs.eq("thu_ngan_id", nd.nhanVienId);
  let qTruoc = db.from("ca_thu_ngan").select("tien_mat_dem").eq("trang_thai", "dong").order("dong_luc", { ascending: false }).limit(1);
  qTruoc = nd.chiNhanhId ? qTruoc.eq("chi_nhanh_id", nd.chiNhanhId) : qTruoc.eq("thu_ngan_id", nd.nhanVienId);
  const [{ data: ds }, { data: truoc }, { data: cn }, { data: nv }] = await Promise.all([
    qDs, qTruoc, dsChiNhanhRutGon(),
    db.from("nhan_vien").select("id, ho_ten, chi_nhanh_id").eq("hoat_dong", true).order("ho_ten"),
  ]);
  const tenCn = new Map((cn ?? []).map((c) => [c.id, c.ten]));
  const tenNv = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
  const caMo = (ds ?? []).filter((c) => c.trang_thai === "mo" && c.thu_ngan_id === nd.nhanVienId);
  // Số hệ thống tạm tính tới lúc này cho ca đang mở của mình (số chốt thật DB tính lại lúc bấm Chốt).
  const tam = new Map(await Promise.all(caMo.map(async (c) => {
    const { data } = await db.rpc("so_he_thong_ca", { p_cn: c.chi_nhanh_id, p_nv: c.thu_ngan_id, p_tu: c.mo_luc, p_den: new Date().toISOString() });
    return [c.id, data?.[0] ?? null] as const;
  })));
  const nvCua = (cnId: string) => (nv ?? []).filter((n) => n.id !== nd.nhanVienId && (!n.chi_nhanh_id || n.chi_nhanh_id === cnId)).map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }));
  const lech = (v: number | null) => (v == null ? "" : v === 0 ? "Khớp" : `${v > 0 ? "Thừa" : "Thiếu"} ${tienVN(Math.abs(v))}`);
  return (
    <div>
      <TieuDeNoi tieuDe="Chốt ca thu ngân" icon={Wallet} quayLai={{ href: "/ban-hang", nhan: "Bán hàng" }}
        phu="Đầu ca nhập tiền mặt trong két; cuối ca đếm tiền, hệ thống tự cộng tiền mặt, chuyển khoản, quẹt thẻ, ví, hoàn tiền trong ca của chi nhánh và báo thừa / thiếu. Ca đã chốt không sửa được.">
        {banDuoc && <NutHop nhan="Mở ca" tieuDe="Mở ca thu ngân" moTa="Đếm tiền mặt đang có trong két rồi nhập. Gợi ý lấy từ số đếm lúc chốt ca trước."
          truong={[...(nd.chiNhanhId ? [] : [{ ten: "chi_nhanh_id", nhan: "Chi nhánh", loai: "chon" as const, batBuoc: true, luaChon: (cn ?? []).map((c) => ({ gia_tri: c.id, nhan: c.ten })) }]),
            { ten: "tien_dau_ca", nhan: "Tiền mặt đầu ca", loai: "tien", batBuoc: true }, { ten: "ghi_chu", nhan: "Ghi chú", loai: "nhieu_dong" }]}
          giaTri={{ tien_dau_ca: goiYTienDauCa(truoc?.[0]), ...((cn ?? []).length === 1 && !nd.chiNhanhId ? { chi_nhanh_id: cn![0].id } : {}) }} nhanLuu="Mở ca" action={moCa} />}
      </TieuDeNoi>

      {caMo.map((c) => {
        const s = tam.get(c.id);
        return (
          <section key={c.id} className="mb-5 rounded-the border border-vien bg-giay-sang p-4 text-[13.5px]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-muc">Ca đang mở · {tenCn.get(c.chi_nhanh_id) ?? ""}</div>
                <div className="text-muc-3">Mở lúc {ngayGioVN(c.mo_luc)} · đầu ca {tienVN(c.tien_dau_ca)}</div>
              </div>
              <NutHop nhan="Chốt ca" tieuDe="Chốt ca thu ngân" moTa="Đếm tiền mặt trong két rồi nhập. Lệch so với hệ thống thì phải ghi chú lý do. Chốt xong không sửa được."
                an={{ ca_id: c.id }} thongTin={{ theoDoi: ["tien_mat_dem"], lay: xemTruocChotCa }}
                truong={[{ ten: "tien_mat_dem", nhan: "Tiền mặt đếm thực", loai: "tien", batBuoc: true }, { ten: "nguoi_nhan_ca_id", nhan: "Người nhận ca (nếu bàn giao)", loai: "chon", luaChon: nvCua(c.chi_nhanh_id) },
                  { ten: "ghi_chu", nhan: "Ghi chú (bắt buộc nếu lệch)", loai: "nhieu_dong" }]} nhanLuu="Chốt ca" action={chotCa} />
            </div>
            {s && (
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-4">
                <div><dt className="text-muc-3">Thu tiền mặt</dt><dd>{tienVN(s.tien_mat)}</dd></div>
                <div><dt className="text-muc-3">Hoàn tiền mặt</dt><dd>{tienVN(s.hoan_tien_mat)}</dd></div>
                <div><dt className="text-muc-3">Tiền mặt trong két (hệ thống)</dt><dd className="font-medium">{tienVN(tienMatLyThuyet(Number(c.tien_dau_ca), s))}</dd></div>
                <div><dt className="text-muc-3">Chuyển khoản</dt><dd>{tienVN(s.chuyen_khoan)}</dd></div>
                <div><dt className="text-muc-3">Quẹt thẻ</dt><dd>{tienVN(s.quet_the)}</dd></div>
                <div><dt className="text-muc-3">Ví điện tử</dt><dd>{tienVN(s.vi_dien_tu)}</dd></div>
                <div><dt className="text-muc-3">Hoàn hình thức khác</dt><dd>{tienVN(s.hoan_khac)}</dd></div>
                <div><dt className="text-muc-3">Ship COD (chưa về quỹ)</dt><dd>{tienVN(s.ship_cod)}</dd></div>
              </dl>
            )}
          </section>
        );
      })}

      <h2 className="mb-2 mt-2 text-[15px] font-semibold text-muc">Ca gần đây{xemMoi ? "" : " của bạn"}</h2>
      <Bang duLieu={ds ?? []} khoa={(r) => r.id} trong="Chưa có ca nào."
        cot={[
          { nhan: "Thu ngân", chinh: true, hienThi: (r) => <span className="font-medium">{tenNv.get(r.thu_ngan_id) ?? ""}</span> },
          { nhan: "Chi nhánh", hienThi: (r) => tenCn.get(r.chi_nhanh_id) ?? "" },
          { nhan: "Mở lúc", hienThi: (r) => ngayGioVN(r.mo_luc) },
          { nhan: "Chốt lúc", hienThi: (r) => (r.dong_luc ? ngayGioVN(r.dong_luc) : <span className="text-muc-3">Đang mở</span>) },
          { nhan: "Đầu ca", phai: true, hienThi: (r) => tienVN(r.tien_dau_ca) },
          { nhan: "Tiền mặt (HT)", phai: true, hienThi: (r) => (r.tien_mat_ly_thuyet == null ? "" : tienVN(r.tien_mat_ly_thuyet)) },
          { nhan: "Đếm thực", phai: true, hienThi: (r) => (r.tien_mat_dem == null ? "" : tienVN(r.tien_mat_dem)) },
          { nhan: "Thừa / thiếu", phai: true, hienThi: (r) => <span className={r.chenh_lech ? "font-medium text-loi" : ""}>{lech(r.chenh_lech)}</span> },
          { nhan: "CK / thẻ / ví", phai: true, hienThi: (r) => (r.trang_thai === "dong" ? tienVN(Number(r.ht_chuyen_khoan) + Number(r.ht_quet_the) + Number(r.ht_vi_dien_tu) - Number(r.ht_hoan_khac)) : "") },
          { nhan: "Ghi chú", hienThi: (r) => [r.ghi_chu, r.nguoi_nhan_ca_id ? `Nhận ca: ${tenNv.get(r.nguoi_nhan_ca_id) ?? ""}` : "", r.nguoi_chot_ho_id ? `Chốt hộ: ${tenNv.get(r.nguoi_chot_ho_id) ?? ""}` : ""].filter(Boolean).join(" · ") },
          // Chủ / kho.duyet chốt hộ ca bị quên của người khác (bắt buộc ghi chú, ghi người chốt hộ).
          ...(xemMoi ? [{ nhan: "", hienThi: (r: NonNullable<typeof ds>[number]) => (r.trang_thai === "mo" && r.thu_ngan_id !== nd.nhanVienId ? <NutHop kieu="chu" nhan="Chốt hộ" tieuDe={`Chốt hộ ca của ${tenNv.get(r.thu_ngan_id) ?? ""}`} moTa="Dùng khi thu ngân quên chốt ca. Đếm tiền mặt trong két rồi nhập; số hệ thống tính theo các khoản thu ngân đó ghi trong ca. Bắt buộc ghi chú."
            an={{ ca_id: r.id }} truong={[{ ten: "tien_mat_dem", nhan: "Tiền mặt đếm thực", loai: "tien", batBuoc: true }, { ten: "ghi_chu", nhan: "Lý do chốt hộ", loai: "nhieu_dong", batBuoc: true }]} nhanLuu="Chốt hộ" action={chotHoCa} /> : null) }] : []),
        ]} />
      <p className="mt-3 text-[12px] text-muc-3">Số hệ thống = các khoản thu / hoàn chính thu ngân của ca ghi sổ trong giờ ca ở chi nhánh (kể cả thu nợ), không tính trừ thẻ tiền và dữ liệu chuyển từ SalonHero. Ship COD hiện để biết, không vào két. <Link href="/ban-hang" className="text-nhan-dam hover:underline">Về Bán hàng</Link></p>
    </div>
  );
}
