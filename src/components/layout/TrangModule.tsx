import Link from "next/link";
import { Boxes, Briefcase, ChevronRight, FilePenLine, Folder, FolderOpen, IdCard, Landmark, Megaphone, Settings, ShoppingBag, Users } from "lucide-react";
import { layNguoiDungDangNhap } from "@/lib/auth";
import { moduleTheoMa, NHAN_TRANG_THAI, type NhomThe, type The, type TrangThaiThe } from "@/lib/module";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { BieuTuongChucNang } from "@/components/layout/bieu-tuong";
import { redirect } from "next/navigation";
import { coMotQuyen as coMot, trangDau } from "@/lib/nav";

const ICON_MODULE: Record<string, typeof Settings> = { "noi-lam-viec": Briefcase, "tai-chinh": Landmark, "kho-mua-sam": Boxes, "van-ban": FilePenLine, marketing: Megaphone, "cai-dat": Settings, "khach-hang": Users, "ban-hang": ShoppingBag, "nhan-su": IdCard };
const KIEU: Record<TrangThaiThe, "tot" | "cho" | "tram"> = { san_sang: "tot", dang_lam: "cho", sap_co: "tram" };

/** Trang tổng quan của một mục lớn: các thẻ chức năng gom theo nhóm; thẻ đã làm bấm vào được, chưa làm thì mờ và có nhãn trạng thái (thẻ sẵn sàng không cần nhãn). */
export async function TrangModule({ ma }: { ma: string }) {
  const nd = await layNguoiDungDangNhap();
  const m = moduleTheoMa(ma)!;
  if (!coMot(nd, m.quyen)) redirect(trangDau(nd, true));
  const nhom = m.nhom
    .map((g) => ({ ...g, the: g.the.filter((t) => coMot(nd, t.quyen)) }))
    .filter((g) => g.the.length > 0);
  // Nhóm có thuMuc gom thành thư mục mẹ (bấm mới mở), giữ đúng thứ tự xuất hiện; nhóm không có thuMuc hiện như cũ.
  type Khoi = { loai: "nhom"; g: NhomThe } | { loai: "thu-muc"; ten: string; nhom: NhomThe[] };
  const khoi: Khoi[] = [];
  for (const g of nhom) {
    const cu = g.thuMuc ? khoi.find((k) => k.loai === "thu-muc" && k.ten === g.thuMuc) : undefined;
    if (cu && cu.loai === "thu-muc") cu.nhom.push(g);
    else if (g.thuMuc) khoi.push({ loai: "thu-muc", ten: g.thuMuc, nhom: [g] });
    else khoi.push({ loai: "nhom", g });
  }
  return (
    <div>
      <TieuDeNoi icon={ICON_MODULE[m.ma]} tieuDe={m.ten} phu={m.moTa} so={`${nhom.reduce((a, g) => a + g.the.length, 0)} chức năng`} />
      <div className="space-y-9">
        {khoi.map((k) => k.loai === "nhom" ? <NhomChucNang key={k.g.nhan} g={k.g} /> : (
          <details key={k.ten} className="the-noi the-noi-thap group">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
              <Folder strokeWidth={1.7} className="h-[21px] w-[21px] shrink-0 text-nhan-dam group-open:hidden" aria-hidden />
              <FolderOpen strokeWidth={1.7} className="hidden h-[21px] w-[21px] shrink-0 text-nhan-dam group-open:block" aria-hidden />
              <h2 className="flex-1 text-[16px] font-semibold text-muc">{k.ten}</h2>
              <span className="shrink-0 text-[12px] text-muc-3">{k.nhom.reduce((a, g) => a + g.the.length, 0)} chức năng</span>
              <ChevronRight strokeWidth={1.7} className="h-[18px] w-[18px] shrink-0 text-muc-3 transition-transform group-open:rotate-90" aria-hidden />
            </summary>
            <div className="space-y-7 border-t border-vien p-4">
              {k.nhom.map((g) => <NhomChucNang key={g.nhan} g={g} />)}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}

function NhomChucNang({ g }: { g: NhomThe }) {
  return (
    <section aria-label={g.thuMuc ? `${g.thuMuc} · ${g.nhan}` : g.nhan}>
      <div className="mb-3.5 flex items-center gap-3">
        <h3 className="nhan-muc shrink-0">{g.nhan}</h3>
        <span aria-hidden className="h-px flex-1 bg-vien" />
        <span className="shrink-0 text-[12px] text-muc-3">{g.the.length} chức năng</span>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {g.the.map((t) => <li key={t.ten}><TheChucNang the={t} /></li>)}
      </ul>
    </section>
  );
}

function TheChucNang({ the: t }: { the: The }) {
  const noiDung = (
    <div className="flex items-start gap-3.5">
      <span className="o-bieu-tuong" aria-hidden><BieuTuongChucNang ten={t.ten} className="h-[21px] w-[21px]" /></span>
      <div className="min-w-0 flex-1">
        <h3 className="text-[15px] font-semibold leading-snug text-muc">{t.ten}</h3>
        <p className="mt-1 text-[13.5px] leading-snug text-muc-3">{t.moTa}</p>
        {t.trangThai !== "san_sang" && <div className="mt-2.5"><NhanTrangThai kieu={KIEU[t.trangThai]}>{NHAN_TRANG_THAI[t.trangThai]}</NhanTrangThai></div>}
      </div>
      {t.duongDan ? <ChevronRight strokeWidth={1.7} className="the-mui-ten mt-1 h-[18px] w-[18px] shrink-0 text-muc-3" aria-hidden /> : null}
    </div>
  );
  if (t.duongDan) return <Link href={t.duongDan} className="the-noi the-noi-nang the-chuc-nang block h-full p-4">{noiDung}</Link>;
  return <div className="the-noi the-noi-thap h-full p-4 opacity-70" aria-disabled="true">{noiDung}</div>;
}
