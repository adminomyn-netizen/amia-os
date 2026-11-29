import Link from "next/link";
import { ChevronLeft, ChevronRight, UserPlus, Users } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { congNgay, homNayHCM, ngayVN } from "@/lib/dinh-dang";
import { layKhachMucTieuNgay, tomTatKhach } from "@/lib/kpi-khach-muc-tieu";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { duocXemNguoi, duocXoaKhachMucTieu, kieuXemNguoi } from "@/lib/kpi-giao-tinh";
import { nhanNgay } from "@/lib/kpi-muc-tieu-tinh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { The, tien } from "@/components/hoa-hong/cs/KhoiCs";
import { FormKhach, NutXoaKhach } from "./FormKhach";

const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const maSdt = (s: string) => (s.length > 4 ? `••••••${s.slice(-3)}` : s);

/** Khách mục tiêu hằng ngày (tab "Khách hàng mục tiêu" của chị Thuý): mỗi nhân viên ghi khách tiềm năng của mình. Chủ/Kỹ thuật, Giám đốc chi nhánh, Quản lý, Kế toán, Chỉ xem thấy tất cả; trưởng phòng thấy người trong phòng mình; còn lại (kể cả có baocao.xem riêng) chỉ thấy khách của chính mình. Kết quả chốt tự tính từ hoá đơn. */
export default async function TrangKhachMucTieu({ searchParams }: { searchParams: Promise<{ ngay?: string; cn?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  const db = sb();
  const hom = homNayHCM();
  const ngay = sp.ngay && NGAY.test(sp.ngay) && !Number.isNaN(Date.parse(`${sp.ngay}T00:00:00Z`)) ? sp.ngay : hom;
  const { data: dsCn } = await db.from("chi_nhanh").select("id, ten").order("ten");
  const cn = (nd.chiNhanhId && dsCn?.some((c) => c.id === nd.chiNhanhId) ? nd.chiNhanhId : dsCn?.find((c) => c.id === sp.cn)?.id ?? dsCn?.[0]?.id) as string | undefined;
  if (!cn) return <p className="text-[14px] text-muc-3">Chưa có chi nhánh.</p>;
  // Xem khách của ai: Chủ/Kỹ thuật, Giám đốc chi nhánh, Quản lý, Kế toán, Chỉ xem = tất cả; trưởng phòng = người trong phòng mình; còn lại (kể cả có quyền baocao.xem riêng) chỉ khách của chính mình. Lọc ở máy chủ.
  const [v, tatCa] = await Promise.all([nguoiGiaoMoi(nd), layKhachMucTieuNgay(cn, ngay)]);
  const xemTatCa = kieuXemNguoi(v, cn) === "tat_ca";
  const idNv = [...new Set(tatCa.map((x) => x.nhanVienId))];
  const { data: pbNv } = idNv.length ? await db.from("nhan_vien").select("id, phong_ban_id").in("id", idNv) : { data: [] as { id: string; phong_ban_id: string | null }[] };
  const pbCua = new Map((pbNv ?? []).map((x) => [x.id, x.phong_ban_id]));
  const ds = tatCa.filter((x) => duocXemNguoi(v, { nvId: x.nhanVienId, pbId: pbCua.get(x.nhanVienId) ?? null, cnId: cn }));
  const tt = tomTatKhach(ds);
  const theoNguoi = new Map<string, typeof ds>();
  for (const x of ds) theoNguoi.set(x.nhanVien, [...(theoNguoi.get(x.nhanVien) ?? []), x]);
  const cnQ = !nd.chiNhanhId && (dsCn?.length ?? 0) > 1 ? `&cn=${cn}` : "";
  const lienKet = (d: string) => `?ngay=${d}${cnQ}`;
  const duocGhi = ngay >= congNgay(hom, -31) && ngay <= congNgay(hom, 7);

  return (
    <div>
      <TieuDeNoi tieuDe="Khách mục tiêu hằng ngày" icon={Users} quayLai={{ href: `/bao-cao/kpi?thang=${ngay.slice(0, 7)}${cnQ}`, nhan: "KPI mục tiêu" }}
        phu={`${nhanNgay(ngay)}/${ngay.slice(0, 4)} · mỗi nhân viên ghi khách tiềm năng sẽ chốt trong ngày. Kết quả "Đã chốt" tự tính: khách có thu tiền thật từ ngày ghi đến hết tháng (cùng nguồn doanh số KPI, không tính thẻ tiền); khách gõ tay không gắn được hồ sơ thì chưa tự tính.`}>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={lienKet(congNgay(ngay, -1))} className="rounded-nho border border-vien p-1.5 text-muc-2 hover:bg-giay-tram" aria-label="Ngày trước"><ChevronLeft className="h-4 w-4" /></Link>
          <span className="min-w-[96px] text-center text-[14px] font-semibold tabular-nums text-muc">{ngayVN(ngay)}</span>
          <Link href={lienKet(congNgay(ngay, 1))} className="rounded-nho border border-vien p-1.5 text-muc-2 hover:bg-giay-tram" aria-label="Ngày sau"><ChevronRight className="h-4 w-4" /></Link>
          {ngay !== hom && <Link href={lienKet(hom)} className="rounded-nho border border-vien px-2.5 py-1 text-[13px] text-muc-2 hover:bg-giay-tram">Hôm nay</Link>}
        </div>
      </TieuDeNoi>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Khách mục tiêu", String(tt.so)], ["Doanh thu mục tiêu", tien(tt.mucTieu)], ["Đã chốt", `${tt.chot}${tt.so ? ` (${Math.round(tt.chot / tt.so * 100)}%)` : ""}`], ["Doanh thu thực đạt", tien(tt.thucDat)]].map(([n, v]) => (
          <div key={n} className="rounded-the border border-vien bg-giay-sang p-3"><div className="text-[12px] text-muc-3">{n}</div><div className="mt-1 text-[18px] font-semibold tabular-nums text-muc">{v}</div></div>
        ))}
      </div>

      {duocGhi && (
        <div className="mb-5">
          <The icon={UserPlus} mau="cam" tieuDe="Thêm khách mục tiêu của bạn" moTa={`Ghi cho chính bạn (${nd.hoTen}) trong ngày ${ngayVN(ngay)}. Hai người ghi cùng một khách trong một ngày thì cả hai dòng hiện cảnh báo "Trùng".`}>
            <FormKhach cn={cn} ngay={ngay} />
          </The>
        </div>
      )}

      <The icon={Users} mau="xanh" tieuDe={xemTatCa ? "Danh sách theo nhân viên" : "Khách mục tiêu của bạn"} moTa={xemTatCa ? undefined : v.truongPhongIds.length ? "Bạn thấy khách của chính bạn và của người trong phòng bạn phụ trách." : "Bạn chỉ thấy khách do chính bạn ghi."}>
        {ds.length === 0 ? <p className="text-[13.5px] text-muc-3">Ngày này chưa có khách mục tiêu nào.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-[13.5px]">
              <thead><tr className="nhan-muc border-b border-vien text-left">
                <th className="py-2.5 pr-3 font-medium">Họ tên khách</th><th className="py-2.5 pr-3 font-medium">SĐT</th><th className="py-2.5 pr-3 font-medium">Gói bán mục tiêu</th><th className="py-2.5 pr-3 text-right font-medium">DT mục tiêu</th>
                <th className="py-2.5 pr-3 font-medium">Kết quả</th><th className="py-2.5 pr-3 text-right font-medium">DT thực đạt</th><th className="py-2.5 pr-3 font-medium">Ghi chú</th><th className="py-2.5 font-medium" />
              </tr></thead>
              <tbody className="divide-y divide-vien">
                {[...theoNguoi.entries()].flatMap(([ten, dong]) => {
                  const s = tomTatKhach(dong);
                  return [
                    <tr key={`n${ten}`} className="bg-giay-sang align-top font-semibold">
                      <td className="py-2.5 pr-3 text-muc" colSpan={3}>{ten} · {s.so} khách</td><td className="py-2.5 pr-3 text-right tabular-nums">{tien(s.mucTieu)}</td>
                      <td className="py-2.5 pr-3">{s.chot} đã chốt</td><td className="py-2.5 pr-3 text-right tabular-nums">{tien(s.thucDat)}</td><td colSpan={2} />
                    </tr>,
                    ...dong.map((x) => {
                      const cua = x.nhanVienId === nd.nhanVienId;
                      return (
                        <tr key={x.id} className="align-top">
                          <td className="py-2 pr-3 pl-4 text-muc">{x.tenKhach}{!x.khachId && <span className="block text-[11.5px] text-muc-3">gõ tay, chưa gắn hồ sơ</span>}</td>
                          <td className="py-2 pr-3 tabular-nums text-muc-2">{x.sdt ? (cua || coQuyen(nd, "khach.sdt") ? x.sdt : maSdt(x.sdt)) : ""}</td>
                          <td className="py-2 pr-3 text-muc-2">{x.goiBan}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{x.doanhThuMucTieu ? tien(x.doanhThuMucTieu) : ""}</td>
                          <td className="py-2 pr-3">
                            <NhanTrangThai kieu={x.chot ? "tot" : "tram"}>{x.chot ? "Đã chốt" : "Chưa chốt"}</NhanTrangThai>
                            {x.trungVoi.length > 0 && <span className="mt-1 block"><NhanTrangThai kieu="cho">{xemTatCa ? `Trùng DS ${x.trungVoi.join(", ")}` : "Trùng: có người khác cùng ghi"}</NhanTrangThai></span>}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">{x.thucDat ? tien(x.thucDat) : ""}</td>
                          <td className="py-2 pr-3 text-muc-2">{x.ghiChu}</td>
                          <td className="py-2 text-right">{(cua || duocXoaKhachMucTieu(v, { nvId: x.nhanVienId, pbId: pbCua.get(x.nhanVienId) ?? null, cnId: cn })) && <NutXoaKhach id={x.id} />}</td>
                        </tr>
                      );
                    }),
                  ];
                })}
              </tbody>
            </table>
          </div>
        )}
      </The>
    </div>
  );
}
