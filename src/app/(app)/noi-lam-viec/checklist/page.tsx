import Link from "next/link";
import { AlertTriangle, ListChecks, Phone } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { chonChiNhanhCl, layChecklistNhieuNguoi, layNguoiCl, layNguoiClChiNhanh, type ChecklistNguoi } from "@/lib/checklist";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { kieuXemNguoi } from "@/lib/kpi-giao-tinh";
import { CHECKLIST_DUNG_TAM, MA_GOI, NHAN_MA_GOI, NHAN_VAI_JD, NHAN_TAN_SUAT, duocSuaJd, duocXemChecklistNguoi, duocXemQuanLyJd, phutHienTaiVN } from "@/lib/jd-checklist-tinh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { The } from "@/components/hoa-hong/cs/KhoiCs";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { DanhSachMuc } from "@/components/checklist/DanhSachMuc";
import { NHAN_MAU, ThanhPct, pctGon } from "@/components/checklist/ThanhPct";
import { luuNhapTayGoi } from "./actions";

const VAI_GOI = new Set(["tu_van", "tri_lieu", "truong_bp_tri_lieu", "telesales"]);
const ngayVN = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

/**
 * Checklist công việc HÔM NAY: nhân viên thấy checklist theo vai của mình (mục tự đo tính từ phần mềm, còn lại tick tay, có thời điểm tick); quản lý thấy % mục bắt buộc đã xong của từng người trong phạm vi quyền.
 * Quyền kiểm ở máy chủ: người ngoài phạm vi xem không thấy người khác. Cảnh báo vàng/đỏ khi quá hạn giờ mà mục bắt buộc chưa xong. Chỉ ghi nhận, KHÔNG phạt tiền.
 */
export default async function TrangChecklist({ searchParams }: { searchParams: Promise<{ nv?: string; cn?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  const hom = homNayHCM(), phut = phutHienTaiVN();
  const [{ cn, ds: dsCn }, v, toi] = await Promise.all([chonChiNhanhCl(nd, sp.cn), nguoiGiaoMoi(nd), layNguoiCl(nd.nhanVienId)]);
  const tieuDe = <TieuDeNoi tieuDe="Checklist công việc hôm nay" icon={ListChecks} quayLai={{ href: "/noi-lam-viec", nhan: "Nơi làm việc" }} phu={`Hôm nay ${ngayVN(hom)}. Mục tự đo tính từ phần mềm; mục còn lại bạn tự tick. Chỉ để theo dõi và nhắc việc, chưa có chế tài phạt tiền.`} />;
  const cnXem = cn ?? toi?.cnId ?? null;

  // Người được xem: chính mình, hoặc người khác nếu có quyền xem (kiểm ở máy chủ).
  let xemNguoi = toi;
  let xemHo = false;
  if (sp.nv && sp.nv !== nd.nhanVienId) {
    const o = await layNguoiCl(sp.nv);
    if (o && duocXemChecklistNguoi(v, { nvId: o.id, pbId: o.pbId, cnId: o.cnId })) { xemNguoi = o; xemHo = true; }
  }
  const cnNguoi = xemHo ? xemNguoi?.cnId ?? cnXem : cnXem;
  const mine = xemNguoi && cnNguoi ? (await layChecklistNhieuNguoi(cnNguoi, hom, [xemNguoi], phut)).get(xemNguoi.id) ?? null : null;

  // Bảng cả đội: chỉ người có quyền xem người khác (quản lý chi nhánh, trưởng phòng, Chủ/Kỹ thuật/Kế toán); lọc từng người bằng duocXemChecklistNguoi.
  const kieu = cnXem ? kieuXemNguoi(v, cnXem) : "minh";
  let doi: ChecklistNguoi[] = [];
  if (cnXem && kieu !== "minh") {
    const ds = (await layNguoiClChiNhanh(cnXem)).filter((x) => x.id !== nd.nhanVienId && duocXemChecklistNguoi(v, { nvId: x.id, pbId: x.pbId, cnId: x.cnId }));
    const kq = await layChecklistNhieuNguoi(cnXem, hom, ds, phut);
    doi = [...kq.values()].sort((a, b) => (b.tomTat.treDo - a.tomTat.treDo) || (b.tomTat.treVang - a.tomTat.treVang) || ((a.tomTat.pct ?? 2) - (b.tomTat.pct ?? 2)));
  }

  const nhapTay = !xemHo && toi && VAI_GOI.has(toi.vai);
  const { data: tayHom } = nhapTay ? await sb().from("goi_nhap_tay").select("chi_so, so_luong, ghi_chu").eq("nhan_vien_id", nd.nhanVienId).eq("ngay", hom) : { data: [] as { chi_so: string; so_luong: number; ghi_chu: string | null }[] };
  const truongTay: Truong[] = [
    { ten: "ngay", nhan: "Ngày", loai: "ngay", batBuoc: true },
    { ten: "chi_so", nhan: "Chỉ số", loai: "chon", batBuoc: true, luaChon: MA_GOI.map((m) => ({ gia_tri: m, nhan: NHAN_MA_GOI[m] })) },
    { ten: "so_luong", nhan: "Số lượng (để trống hoặc 0 = xoá số nhập tay của ngày đó)", loai: "so" },
    { ten: "ghi_chu", nhan: "Ghi chú (tối đa 300 ký tự)", loai: "chu", rong: true },
  ];
  const dsCnChon = !nd.chiNhanhId && dsCn.length > 1 ? dsCn : [];

  return (
    <div>
      {tieuDe}
      <div className="mb-4 flex flex-wrap items-center gap-3 text-[13px]">
        <Link href="/noi-lam-viec/mo-ta-cong-viec" className="font-medium text-nhan-dam underline-offset-2 hover:underline">Mô tả công việc của tôi</Link>
        {cnXem && duocXemQuanLyJd(v, cnXem) && <Link href={`/noi-lam-viec/mo-ta-cong-viec/quan-ly${nd.chiNhanhId ? "" : `?cn=${cnXem}`}`} className="font-medium text-nhan-dam underline-offset-2 hover:underline">Quản lý mô tả công việc và checklist mẫu{cnXem && duocSuaJd(v, cnXem) ? "" : " (chỉ xem)"}</Link>}
        {dsCnChon.map((c) => <Link key={c.id} href={`/noi-lam-viec/checklist?cn=${c.id}`} className={`rounded-nho border px-2.5 py-1 ${c.id === cnXem ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>{c.ten}</Link>)}
      </div>

      {xemHo && xemNguoi && <p className="mb-3 rounded-nho border border-vien bg-giay-tram px-3 py-2 text-[13px] text-muc-2">Đang xem checklist của <b>{xemNguoi.ten}</b> ({NHAN_VAI_JD[xemNguoi.vai]}), chỉ xem. <Link href="/noi-lam-viec/checklist" className="font-medium text-nhan-dam underline-offset-2 hover:underline">Về checklist của tôi</Link></p>}

      {!xemNguoi && <The icon={ListChecks} tieuDe="Checklist của bạn" moTa="Hồ sơ của bạn chưa khớp vai nào có checklist trong phạm vi kinh doanh (Giám đốc chi nhánh, Tư vấn, Telesales, Thu ngân - Lễ tân, Trị liệu, Trưởng BP Trị liệu, Bác sĩ), nên không có checklist ngày riêng."><p className="text-[13.5px] text-muc-3">{doi.length ? "Bảng theo dõi cả đội ở bên dưới." : "Cần thêm vai thì nhờ Chủ hoặc Giám đốc chi nhánh kiểm tra nhóm và chức danh của bạn."}</p></The>}

      {xemNguoi && !mine && <The icon={ListChecks} tieuDe="Checklist chưa có" moTa={`Vai ${NHAN_VAI_JD[xemNguoi.vaiCl]} chưa có mục checklist ở chi nhánh này.`}><p className="text-[13.5px] text-muc-3">Chủ, Kỹ thuật hoặc Giám đốc chi nhánh thêm mục ở trang quản lý checklist mẫu.</p></The>}

      {mine && xemNguoi && (
        <The icon={ListChecks} mau={mine.tomTat.mau === "do" ? "hong" : mine.tomTat.mau === "vang" ? "cam" : "nhan"} tieuDe={`${xemHo ? xemNguoi.ten : "Checklist của bạn"} · ${NHAN_VAI_JD[xemNguoi.vai]}`}
          moTa={xemNguoi.vai === "truong_bp_tri_lieu" ? CHECKLIST_DUNG_TAM : undefined}>
          <div className="mb-4">
            <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[15px] font-semibold text-muc">{pctGon(mine.tomTat)}<span className="ml-2 text-[13px] font-normal text-muc-3">{mine.tomTat.batBuocXong}/{mine.tomTat.batBuoc} mục bắt buộc hằng ngày đã xong · {NHAN_MAU[mine.tomTat.mau]}</span></p>
            </div>
            <ThanhPct t={mine.tomTat} cao="h-2.5" />
            {(mine.tomTat.treVang > 0 || mine.tomTat.treDo > 0) && (
              <p className={`mt-2 flex items-center gap-1.5 rounded-nho border px-3 py-2 text-[13px] ${mine.tomTat.treDo > 0 ? "border-loi bg-loi-nen text-loi" : "border-canh-bao bg-canh-bao-nen text-canh-bao"}`}>
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />{mine.tomTat.treDo > 0 ? `${mine.tomTat.treDo} mục bắt buộc quá giờ lâu chưa xong` : ""}{mine.tomTat.treDo > 0 && mine.tomTat.treVang > 0 ? "; " : ""}{mine.tomTat.treVang > 0 ? `${mine.tomTat.treVang} mục bắt buộc vừa quá giờ chưa xong` : ""}.
              </p>
            )}
          </div>
          <DanhSachMuc cl={mine} tick={!xemHo} />
        </The>
      )}

      {nhapTay && (
        <The icon={Phone} mau="cam" tieuDe="Số gọi nhập tay (ngoài phần mềm)"
          moTa="Cuộc gọi, tin nhắn chưa ghi vào Chăm sóc khách hay Hộp Lead thì nhập tay ở đây, theo ngày. Số nhập tay được CỘNG THÊM vào số phần mềm đã ghi (ghi rõ “nhập tay”). Phút đàm thoại phần mềm chưa ghi nhận nên chỉ có số nhập tay."
          phai={<NutHop nhan="Nhập số gọi" tieuDe="Nhập số gọi ngoài phần mềm" moTa="Mỗi ngày mỗi chỉ số một số; nhập lại thì thay số cũ." truong={truongTay} giaTri={{ ngay: hom, chi_so: "goi_cuoc", so_luong: "", ghi_chu: "" }} action={luuNhapTayGoi} />}>
          {(tayHom ?? []).length === 0 ? <p className="text-[13.5px] text-muc-3">Hôm nay bạn chưa nhập tay số nào.</p> : (
            <ul className="space-y-1 text-[13.5px] text-muc">
              {(tayHom ?? []).map((t) => <li key={t.chi_so}>{NHAN_MA_GOI[t.chi_so as keyof typeof NHAN_MA_GOI] ?? t.chi_so}: <b>{Number(t.so_luong).toLocaleString("vi-VN")}</b> (nhập tay){t.ghi_chu ? ` · ${t.ghi_chu}` : ""}</li>)}
            </ul>
          )}
        </The>
      )}

      {doi.length > 0 && !xemHo && (
        <The icon={ListChecks} tieuDe="Cả đội hôm nay" moTa={`% mục bắt buộc hằng ngày đã xong của từng người trong phạm vi bạn xem (${kieu === "phong" ? "phòng của bạn" : "chi nhánh"}). Xếp người quá giờ lên đầu.`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-[13.5px]">
              <thead><tr className="nhan-muc border-b border-vien text-left"><th className="py-2 pr-3 font-medium">Người</th><th className="py-2 pr-3 font-medium">Vai</th><th className="w-[28%] py-2 pr-3 font-medium">Hoàn thành</th><th className="py-2 pr-3 text-right font-medium">Bắt buộc xong</th><th className="py-2 text-right font-medium">Cảnh báo</th></tr></thead>
              <tbody className="divide-y divide-vien">
                {doi.map((x) => (
                  <tr key={x.nguoi.id}>
                    <td className="py-2 pr-3"><Link href={`/noi-lam-viec/checklist?nv=${x.nguoi.id}${nd.chiNhanhId ? "" : `&cn=${cnXem}`}`} className="font-medium text-muc underline-offset-2 hover:underline">{x.nguoi.ten}</Link><div className="text-[12px] text-muc-3">{x.nguoi.pb}</div></td>
                    <td className="py-2 pr-3 text-muc-2">{NHAN_VAI_JD[x.nguoi.vai]}</td>
                    <td className="py-2 pr-3"><div className="flex items-center gap-2"><ThanhPct t={x.tomTat} /><span className="w-10 text-right tabular-nums font-medium">{pctGon(x.tomTat)}</span></div></td>
                    <td className="py-2 pr-3 text-right tabular-nums text-muc-2">{x.tomTat.batBuocXong}/{x.tomTat.batBuoc}</td>
                    <td className="py-2 text-right">{x.tomTat.treDo > 0 ? <span className="rounded-nho bg-loi-nen px-2 py-0.5 text-[12px] font-medium text-loi">Đỏ · {x.tomTat.treDo}</span> : x.tomTat.treVang > 0 ? <span className="rounded-nho bg-canh-bao-nen px-2 py-0.5 text-[12px] font-medium text-canh-bao">Vàng · {x.tomTat.treVang}</span> : <span className="text-[12px] text-muc-3">{x.tomTat.batBuoc === 0 ? "—" : "Đúng tiến độ"}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </The>
      )}

      <p className="mb-2 text-[12px] leading-relaxed text-muc-3">Mục bắt buộc = mục tần suất “{NHAN_TAN_SUAT.hang_ngay}” đánh dấu bắt buộc trong tài liệu. Hạn giờ ghi trong tài liệu (trước 09:00, trước 21:00, 08:00-20:30); mục không ghi giờ dùng hạn mặc định (đầu ngày 09:00, hết ngày 17:30, Telesales 20:30, Thu ngân 21:00), sửa được ở trang quản lý checklist mẫu.</p>
    </div>
  );
}
