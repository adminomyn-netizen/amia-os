import { yeuCauQuyen } from "@/lib/auth";
import { dsChiNhanhRutGon } from "@/lib/chi-nhanh";
import { coQuyen, xemGiaVon } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { ngayGioVN, ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Tab } from "@/components/ui/Tab";
import { Bang } from "@/components/ui/Table";
import { ThanhTrang } from "@/components/ui/ThanhTrang";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop } from "@/components/ui/BieuMau";
import Link from "next/link";
import { NHAN_LOAI_KHO, MOC_HAN } from "@/lib/kho";
import { homNayHCM, congNgay, ngayCuaIso } from "@/lib/dinh-dang";
import { congGiaTri, layLoCanHan, layTieuHao, layTonKho, locTonLau, NGAY_TIEU_HAO, NHAN_NHOM_HAN } from "@/lib/kho-phan-tich";
import { nhapKho } from "./actions";

const TAB = [{ ma: "ton", ten: "Tồn kho" }, { ma: "han", ten: "Lô & hạn dùng" }, { ma: "can-han", ten: "Cận hạn & tồn lâu" }, { ma: "so", ten: "Sổ kho" }];

export default async function TrangKho({ searchParams }: { searchParams: Promise<{ tab?: string; cn?: string; thieu?: string; trang?: string }> }) {
  const nd = await yeuCauQuyen("kho.xem");
  const sp = await searchParams;
  const tab = sp.tab === "so" ? "so" : sp.tab === "han" ? "han" : sp.tab === "can-han" ? "can-han" : "ton";
  const db = sb();
  const { data: dsCn } = await dsChiNhanhRutGon();
  const cn = nd.chiNhanhId ?? sp.cn ?? dsCn?.[0]?.id ?? "";
  const { data: spAll } = await db.from("san_pham").select("id, ma, ten, don_vi, don_vi_mua, he_so_quy_doi, nhom_cap, ton_toi_thieu, gia_nhap_don_vi, theo_doi_kho").eq("hoat_dong", true).eq("theo_doi_kho", true).order("ten");
  const sua = coQuyen(nd, "kho.nhap");
  const spLC = (spAll ?? []).map((s) => ({ gia_tri: s.id, nhan: `${s.ten} (${s.don_vi}${s.don_vi_mua && Number(s.he_so_quy_doi) > 0 ? ` · 1 ${s.don_vi_mua} = ${Number(s.he_so_quy_doi)} ${s.don_vi}` : ""})` }));
  let noiDung: React.ReactNode;
  if (tab === "ton") {
    const { data: ton } = await db.from("v_ton_kho").select("*").eq("chi_nhanh_id", cn);
    const tonMap = new Map((ton ?? []).map((t) => [t.san_pham_id, Number(t.ton)]));
    let ds = (spAll ?? []).map((s) => ({ ...s, ton: tonMap.get(s.id) ?? 0 }));
    if (sp.thieu === "1") ds = ds.filter((s) => s.ton < Number(s.ton_toi_thieu));
    // Gần 500 mặt hàng: mỗi trang 100 để trang nhẹ, hiện nhanh.
    const trang = Math.max(1, Math.min(Number(sp.trang) || 1, Math.max(1, Math.ceil(ds.length / 100))));
    const tongMatHang = ds.length;
    ds = ds.slice((trang - 1) * 100, trang * 100);
    const gan = (t: number | undefined) => `/kho?${new URLSearchParams(Object.entries({ tab: "ton", cn, thieu: sp.thieu === "1" ? "1" : undefined, trang: t && t > 1 ? String(t) : undefined }).filter((e): e is [string, string] => !!e[1])).toString()}`;
    noiDung = (
      <>
        <div className="mb-4"><Link href={`/kho?cn=${cn}${sp.thieu === "1" ? "" : "&thieu=1"}`} className="text-[14px] font-medium text-nhan-dam hover:underline">{sp.thieu === "1" ? "Hiện tất cả" : "Chỉ hiện hàng dưới mức tối thiểu"}</Link></div>
        <Bang noi duLieu={ds} khoa={(r) => r.id} trong="Không có mặt hàng nào."
          cot={[
            { nhan: "Mã", hienThi: (r) => r.ma }, { nhan: "Vật tư / sản phẩm", hienThi: (r) => <span className="text-muc">{r.ten}</span> }, { nhan: "Nhóm cấp", hienThi: (r) => r.nhom_cap ?? "" },
            { nhan: "Tồn", hienThi: (r) => <span className={r.ton < Number(r.ton_toi_thieu) ? "font-medium text-canh-bao" : ""}>{soVN(r.ton)} {r.don_vi}</span>, phai: true },
            { nhan: "Tối thiểu", hienThi: (r) => (Number(r.ton_toi_thieu) > 0 ? soVN(r.ton_toi_thieu) : ""), phai: true },
            ...(xemGiaVon(nd) ? [{ nhan: "Giá trị tồn", hienThi: (r: { ton: number; gia_nhap_don_vi: number | null }) => (r.gia_nhap_don_vi == null ? "chưa có giá" : tienVN(Math.round(r.ton * Number(r.gia_nhap_don_vi)))), phai: true }] : []),
            { nhan: "", hienThi: (r) => (r.ton < Number(r.ton_toi_thieu) ? <NhanTrangThai kieu="cho">Sắp hết</NhanTrangThai> : null) },
          ]} />
        <ThanhTrang trang={trang} tong={tongMatHang} moi={100} gan={gan} don="mặt hàng" />
      </>
    );
  } else if (tab === "han") {
    const { data: lo } = await db.from("v_ton_lo").select("*").eq("chi_nhanh_id", cn).gt("con_lai", 0).not("han_dung", "is", null).order("han_dung");
    const hom = homNayHCM(), tenSp = new Map((spAll ?? []).map((s) => [s.id, s]));
    const nhom = (han: string) => { if (han < hom) return 0; for (const m of MOC_HAN) if (han <= congNgay(hom, m)) return m; return 999; };
    const ds = (lo ?? []).map((l) => ({ ...l, nhom: nhom(l.han_dung!) })).filter((l) => l.nhom !== 999 || sp.thieu === "1");
    noiDung = (
      <>
        <p className="mb-3 text-[13px] text-muc-3">Tồn theo lô tính theo FEFO: hàng hết hạn sớm coi như xuất trước. Chỉ hiện lô còn hàng và hết hạn trong {MOC_HAN[MOC_HAN.length - 1]} ngày tới (hoặc đã quá hạn). Hàng đã quá hạn không được bán hay dùng, cần lập phiếu <Link href="/kho/xu-ly" className="text-nhan-dam hover:underline">xử lý vật tư</Link>.</p>
        <Bang noi duLieu={ds} khoa={(r) => `${r.san_pham_id}${r.so_lo}${r.han_dung}`} trong="Không có lô nào sắp hết hạn."
          cot={[
            { nhan: "Vật tư", chinh: true, hienThi: (r) => tenSp.get(r.san_pham_id!)?.ten ?? "" }, { nhan: "Lô", hienThi: (r) => r.so_lo }, { nhan: "Hạn dùng", hienThi: (r) => ngayVN(r.han_dung) },
            { nhan: "Còn lại", phai: true, hienThi: (r) => `${soVN(r.con_lai)} ${tenSp.get(r.san_pham_id!)?.don_vi ?? ""}` },
            { nhan: "Mức", hienThi: (r) => <NhanTrangThai kieu={r.nhom === 0 ? "loi" : r.nhom <= 30 ? "loi" : "cho"}>{r.nhom === 0 ? "Đã quá hạn" : `Dưới ${r.nhom} ngày`}</NhanTrangThai> },
          ]} />
      </>
    );
  } else if (tab === "can-han") {
    noiDung = <BaoCaoCanHan cn={cn} xemTien={xemGiaVon(nd)} />;
  } else {
    const { data: so } = await db.from("kho_so_cai").select("*").eq("chi_nhanh_id", cn).order("id", { ascending: false }).limit(150);
    const tenSp = new Map((spAll ?? []).map((s) => [s.id, s]));
    const { data: nv } = await db.from("nhan_vien").select("id, ho_ten");
    const tenNv = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
    noiDung = (
      <Bang noi duLieu={so ?? []} khoa={(r) => String(r.id)} trong="Sổ kho còn trống." cot={[
        { nhan: "Lúc", hienThi: (r) => ngayGioVN(r.tao_luc) }, { nhan: "Việc", hienThi: (r) => NHAN_LOAI_KHO[r.loai] ?? r.loai }, { nhan: "Vật tư", hienThi: (r) => tenSp.get(r.san_pham_id)?.ten ?? "" },
        { nhan: "Lô / hạn", hienThi: (r) => [r.so_lo, r.han_dung ? ngayVN(r.han_dung) : ""].filter(Boolean).join(" · ") }, { nhan: "Người ghi", hienThi: (r) => tenNv.get(r.nguoi_id ?? "") ?? "" }, { nhan: "Ghi chú", hienThi: (r) => r.ghi_chu ?? "" },
        { nhan: "Số lượng", hienThi: (r) => <span className={Number(r.so_luong) < 0 ? "text-loi" : "text-nhan-dam"}>{Number(r.so_luong) > 0 ? "+" : ""}{soVN(r.so_luong)}</span>, phai: true },
      ]} />
    );
  }
  return (
    <>
      <TieuDeNoi tieuDe="Kho" phu="Tồn kho là tổng sổ kho (nhập, cấp theo phiếu, trả, bán lẻ, kiểm kê). Không sửa số trực tiếp.">
        {sua && <NutHop nhan="Nhập kho" tieuDe="Nhập kho" rong an={{ chi_nhanh_id: cn }} truong={[
          { ten: "san_pham_id", nhan: "Vật tư / sản phẩm", loai: "chon", batBuoc: true, rong: true, luaChon: spLC }, { ten: "so_luong", nhan: "Số lượng", loai: "so", batBuoc: true }, { ten: "nhap_theo", nhan: "Số lượng tính theo", loai: "chon", goiY: "Đơn vị dùng", luaChon: [{ gia_tri: "dung", nhan: "Đơn vị dùng" }, { gia_tri: "mua", nhan: "Đơn vị mua (tự nhân hệ số quy đổi)" }] },
          { ten: "tong_tien", nhan: "Tổng tiền nhập (để tính giá vốn, không bắt buộc)", loai: "tien" }, { ten: "so_lo", nhan: "Số lô", loai: "chu" }, { ten: "han_dung", nhan: "Hạn dùng", loai: "ngay" }, { ten: "hang_tang", nhan: "Hàng tặng / khuyến mãi (0đ, không kéo giá vốn bình quân)", loai: "gat", rong: true }, { ten: "ngoai_le", nhan: "Ngoại lệ hạn dùng (hàng còn dưới 90 ngày, đã được đồng ý; ghi lý do vào ghi chú)", loai: "gat", rong: true }, { ten: "ghi_chu", nhan: "Ghi chú (nhà cung cấp, số phiếu...)", loai: "chu", rong: true }]} action={nhapKho} />}
      </TieuDeNoi>
      {!nd.chiNhanhId && (dsCn?.length ?? 0) > 1 && <div className="mb-4 flex gap-2 text-[14px]">{(dsCn ?? []).map((c) => <Link key={c.id} href={`/kho?tab=${tab}&cn=${c.id}`} className={`rounded-nho px-3 py-2 ${c.id === cn ? "bg-nhan-nhat font-medium text-nhan-dam" : "text-muc-3 hover:text-muc"}`}>{c.ten}</Link>)}</div>}
      <div className="mb-3 flex flex-wrap gap-4 text-[14px]">{(coQuyen(nd, "baocao.tong") || coQuyen(nd, "kho.duyet")) && <Link href={`/kho/tong-quan?cn=${cn}`} className="font-medium text-nhan-dam hover:underline">Tổng quan kho</Link>}<Link href="/kho/chuyen-kho" className="font-medium text-nhan-dam hover:underline">Chuyển kho</Link><Link href="/kho/kiem-ke" className="font-medium text-nhan-dam hover:underline">Kiểm kê</Link><Link href="/kho/chuan-hoa" className="font-medium text-nhan-dam hover:underline">Chuẩn hoá vật tư</Link><Link href="/kho/xu-ly" className="font-medium text-nhan-dam hover:underline">Xử lý vật tư &amp; xuất khẩn cấp</Link></div>
      <Tab muc={TAB} dang={tab} goc="/kho" them={`&cn=${cn}`} />
      {noiDung}
    </>
  );
}

/** Báo cáo hàng cận hạn (theo lô) và tồn lâu không xuất (chị Lâm 19/12/2026). Giá trị theo giá nhập, chỉ hiện cho người có "baocao.tong". */
async function BaoCaoCanHan({ cn, xemTien }: { cn: string; xemTien: boolean }) {
  const [ds, lo, tieuHao] = await Promise.all([layTonKho(cn), layLoCanHan(cn), layTieuHao(cn)]);
  const spMap = new Map(ds.map((s) => [s.id, s]));
  const dongLo = lo.map((l) => ({ ...l, sp: spMap.get(l.san_pham_id), gia: spMap.get(l.san_pham_id)?.gia ?? null }));
  const tonLau = locTonLau(ds, tieuHao).sort((a, b) => (b.gia ?? 0) * b.ton - (a.gia ?? 0) * a.ton);
  const coLoHan = ds.filter((s) => s.ton > 0).length;
  const tien = (gia: number | null, sl: number) => (gia == null ? <span className="text-muc-3">chưa có giá nhập</span> : tienVN(Math.round(gia * Math.max(0, sl))));
  const tomTat = [0, 30, 60, 90].map((m) => { const nhom = dongLo.filter((l) => l.nhom === m); return { m, so: nhom.length, gt: congGiaTri(nhom, (l) => l.con_lai) }; });
  const gtTonLau = congGiaTri(tonLau, (s) => s.ton);
  return (
    <>
      <h2 className="mb-2 text-[15px] font-semibold text-muc">Hàng cận hạn theo lô</h2>
      <p className="mb-3 text-[13px] text-muc-3">Lô còn hàng (tồn theo lô tính FEFO như tab Lô &amp; hạn dùng), hết hạn trong 90 ngày tới hoặc đã quá hạn. Lô chỉ có khi phiếu nhập ghi số lô / hạn dùng.</p>
      {dongLo.length === 0 ? (
        <p className="mb-8 rounded-the border border-vien bg-giay-sang px-4 py-3 text-[14px] text-muc-2">Chưa có lô / hạn dùng nào cận hạn. {coLoHan > 0 ? "Hiện các phiếu nhập kho chưa ghi số lô và hạn dùng, nên chưa theo dõi được hạn: nhập kho kèm lô / hạn để báo cáo này có số." : ""}</p>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2 text-[13px]">
            {tomTat.map((t) => (
              <span key={t.m} className={`rounded-nho border px-3 py-1.5 ${t.m <= 30 && t.so ? "border-loi/40 bg-loi-nen text-loi" : "border-vien bg-giay-sang text-muc-2"}`}>
                {NHAN_NHOM_HAN[t.m]}: {t.so} lô{xemTien && t.so > 0 ? ` · ${t.gt.coGia ? tienVN(t.gt.tien) : "chưa có giá nhập"}${t.gt.thieuGia && t.gt.coGia ? ` (+${t.gt.thieuGia} lô chưa có giá)` : ""}` : ""}
              </span>
            ))}
          </div>
          <Bang noi duLieu={dongLo} khoa={(r) => `${r.san_pham_id}${r.so_lo}${r.han_dung}`} trong="Không có lô nào cận hạn."
            cot={[
              { nhan: "Vật tư", chinh: true, hienThi: (r) => r.sp?.ten ?? "" }, { nhan: "Lô", hienThi: (r) => r.so_lo || <span className="text-muc-3">không số lô</span> },
              { nhan: "Hạn dùng", hienThi: (r) => ngayVN(r.han_dung) }, { nhan: "Còn lại", phai: true, hienThi: (r) => `${soVN(r.con_lai)} ${r.sp?.don_vi ?? ""}` },
              ...(xemTien ? [{ nhan: "Giá trị", phai: true, hienThi: (r: (typeof dongLo)[number]) => tien(r.gia, r.con_lai) }] : []),
              { nhan: "Mức", hienThi: (r) => <NhanTrangThai kieu={r.nhom <= 30 ? "loi" : "cho"}>{r.nhom === 0 ? `Quá hạn ${-r.ngayCon} ngày` : `Còn ${r.ngayCon} ngày`}</NhanTrangThai> },
            ]} />
        </>
      )}
      <h2 className="mb-2 mt-8 text-[15px] font-semibold text-muc">Tồn lâu: còn hàng mà {NGAY_TIEU_HAO} ngày không xuất</h2>
      <p className="mb-3 text-[13px] text-muc-3">
        Xuất = bán lẻ, cấp theo phiếu, xuất khẩn cấp, xuất sang kho nội bộ (đã trừ phần trả lại). Lưu ý: vật tư dùng trong ca xuất kho ngay khi chuyên viên trị liệu kết thúc buổi (từ 22/12/2026); phiếu <Link href="/phieu-cap?tab=chot" className="text-nhan-dam hover:underline">theo buổi</Link> còn mở hoặc gắn &quot;Chưa trừ kho&quot; (kho không đủ) thì vật tư đó vẫn hiện là &quot;không xuất&quot;.
        {xemTien && tonLau.length > 0 ? ` Tổng giá trị: ${gtTonLau.coGia ? tienVN(gtTonLau.tien) : "chưa tính được"}${gtTonLau.thieuGia ? ` (${gtTonLau.thieuGia}/${tonLau.length} mặt hàng chưa có giá nhập, không cộng)` : ""}.` : ""}
      </p>
      <Bang noi duLieu={tonLau} khoa={(r) => r.id} trong={`Không có mặt hàng nào còn tồn mà ${NGAY_TIEU_HAO} ngày không xuất.`}
        cot={[
          { nhan: "Mã", hienThi: (r) => r.ma }, { nhan: "Vật tư / sản phẩm", chinh: true, hienThi: (r) => <span className="text-muc">{r.ten}</span> },
          { nhan: "Tồn", phai: true, hienThi: (r) => `${soVN(r.ton)} ${r.don_vi}` },
          ...(xemTien ? [{ nhan: "Giá trị", phai: true, hienThi: (r: (typeof tonLau)[number]) => tien(r.gia, r.ton) }] : []),
          { nhan: "Lần xuất gần nhất", hienThi: (r) => (r.xuatCuoi ? ngayVN(ngayCuaIso(r.xuatCuoi)) : <span className="text-muc-3">không xuất trong 1 năm</span>) },
        ]} />
    </>
  );
}
