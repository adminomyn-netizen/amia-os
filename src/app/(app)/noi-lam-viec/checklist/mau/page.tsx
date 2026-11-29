import Link from "next/link";
import { redirect } from "next/navigation";
import { ListChecks } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { sb } from "@/lib/db";
import { chonChiNhanhCl } from "@/lib/checklist";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { NGUON_DO, NHAN_TAN_SUAT, NHAN_VAI_JD, TAN_SUAT, VAI_JD, duocSuaJd, duocXemQuanLyJd, laDoBang, vaiChecklistCua, type VaiJd } from "@/lib/jd-checklist-tinh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { The } from "@/components/hoa-hong/cs/KhoiCs";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { themMucChecklist, luuMucChecklist } from "../../mo-ta-cong-viec/actions";

const truongMuc: Truong[] = [
  { ten: "noi_dung", nhan: "Nội dung", loai: "nhieu_dong", batBuoc: true, rong: true },
  { ten: "gio", nhan: "Giờ / thời điểm (chữ hiển thị)", loai: "chu", rong: true },
  { ten: "han_gio", nhan: "Hạn giờ cảnh báo (HH:MM, trống = không cảnh báo)", loai: "chu", goiY: "17:30" },
  { ten: "tan_suat", nhan: "Tần suất", loai: "chon", batBuoc: true, luaChon: TAN_SUAT.map((t) => ({ gia_tri: t, nhan: NHAN_TAN_SUAT[t] })) },
  { ten: "bat_buoc", nhan: "Bắt buộc (chỉ mục Hằng ngày mới vào % và cảnh báo)", loai: "gat" },
  { ten: "hoat_dong", nhan: "Đang dùng (tắt thì nhân viên không thấy)", loai: "gat" },
];

/** Quản lý checklist mẫu theo vai của chi nhánh: xem (quản lý chi nhánh trở lên) và sửa/thêm (Chủ, Kỹ thuật, Giám đốc chi nhánh trong chi nhánh mình). Mục "tự đo" do hệ thống nối với phần mềm, không sửa nguồn đo ở đây. */
export default async function TrangChecklistMau({ searchParams }: { searchParams: Promise<{ cn?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  const [{ cn }, v] = await Promise.all([chonChiNhanhCl(nd, sp.cn), nguoiGiaoMoi(nd)]);
  if (!cn || !duocXemQuanLyJd(v, cn)) redirect("/noi-lam-viec");
  const sua = duocSuaJd(v, cn);
  const { data } = await sb().from("checklist_mau").select("id, vai, thu_tu, gio, han_gio, noi_dung, bat_buoc, tan_suat, tu_do_so_lieu, do_bang, nguon, hoat_dong").eq("chi_nhanh_id", cn).order("thu_tu").limit(2000);
  const theoVai = (vai: VaiJd) => (data ?? []).filter((x) => x.vai === vai);
  const vaiCo = VAI_JD.filter((x) => vaiChecklistCua(x) === x);
  return (
    <div>
      <TieuDeNoi tieuDe="Checklist mẫu theo vai" icon={ListChecks} quayLai={{ href: "/noi-lam-viec/mo-ta-cong-viec/quan-ly", nhan: "Quản lý mô tả công việc" }}
        phu={`${sua ? "Bạn sửa và thêm được." : "Bạn chỉ xem."} Bắt buộc = tần suất Hằng ngày trong tài liệu. Hạn giờ chỉ ghi giờ tài liệu nêu rõ; mục khác dùng hạn mặc định của phần mềm. Không có chế tài phạt tiền.`} />
      <div className="mb-4 text-[13px]"><Link href="/noi-lam-viec/checklist" className="font-medium text-nhan-dam underline-offset-2 hover:underline">Về checklist hôm nay</Link></div>
      {vaiCo.map((vai) => {
        const ds = theoVai(vai);
        return (
          <The key={vai} icon={ListChecks} tieuDe={`${NHAN_VAI_JD[vai]} (${ds.filter((x) => x.hoat_dong).length} mục đang dùng)`}
            moTa={vai === "tri_lieu" ? "Trưởng bộ phận Trị liệu dùng chung checklist này (tài liệu chưa có checklist riêng)." : undefined}
            phai={sua ? <NutHop nhan="Thêm mục" kieu="phu" tieuDe={`Thêm mục checklist: ${NHAN_VAI_JD[vai]}`} truong={truongMuc} action={themMucChecklist} an={{ chi_nhanh_id: cn, vai }} giaTri={{ noi_dung: "", gio: "", han_gio: "", tan_suat: "hang_ngay", bat_buoc: false, hoat_dong: true }} rong /> : undefined}>
            {ds.length === 0 ? <p className="text-[13.5px] text-muc-3">Chưa có mục nào.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-[13px]">
                  <thead><tr className="nhan-muc border-b border-vien text-left"><th className="py-2 pr-2 font-medium">#</th><th className="py-2 pr-2 font-medium">Nội dung</th><th className="py-2 pr-2 font-medium">Giờ · hạn</th><th className="py-2 pr-2 font-medium">Tần suất</th><th className="py-2 pr-2 font-medium">Đo</th>{sua && <th className="py-2" />}</tr></thead>
                  <tbody className="divide-y divide-vien align-top">
                    {ds.map((x) => (
                      <tr key={x.id} className={x.hoat_dong ? "" : "opacity-50"}>
                        <td className="py-2 pr-2 tabular-nums text-muc-3">{x.thu_tu + 1}</td>
                        <td className="py-2 pr-2 text-muc">{x.noi_dung}{x.bat_buoc && <span className="ml-1.5 rounded-nho bg-nhan-nhat px-1.5 py-0.5 text-[11px] font-medium text-nhan-dam">Bắt buộc</span>}{!x.hoat_dong && <span className="ml-1.5 text-[11px] text-muc-3">(đang tắt)</span>}</td>
                        <td className="py-2 pr-2 text-muc-2">{x.gio}{x.han_gio ? <div className="text-[11.5px] text-muc-3">Hạn {x.han_gio}</div> : null}</td>
                        <td className="py-2 pr-2 text-muc-2">{NHAN_TAN_SUAT[x.tan_suat as keyof typeof NHAN_TAN_SUAT] ?? x.tan_suat}</td>
                        <td className="py-2 pr-2 text-muc-2">{laDoBang(x.do_bang) ? <span title={NGUON_DO[x.do_bang]}>Tự đo ({x.do_bang})</span> : x.tu_do_so_lieu ? "Tick tay (tài liệu ghi tự đo, phần mềm chưa đo)" : "Tick tay"}</td>
                        {sua && <td className="py-2 text-right"><NutHop nhan="Sửa" kieu="phu" tieuDe="Sửa mục checklist" truong={truongMuc} action={luuMucChecklist} giaTri={{ id: x.id, noi_dung: x.noi_dung, gio: x.gio, han_gio: x.han_gio ?? "", tan_suat: x.tan_suat, bat_buoc: x.bat_buoc, hoat_dong: x.hoat_dong }} rong /></td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </The>
        );
      })}
    </div>
  );
}
