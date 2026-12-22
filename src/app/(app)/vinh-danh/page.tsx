import { yeuCauNoiBo } from "@/lib/auth";
import { coDoanhSoTong } from "@/lib/quyen";
import { congNgay, homNayHCM } from "@/lib/dinh-dang";
import { kiemHomNay, layThanhTich } from "@/lib/khen-thuong";
import { BangVinhDanh, thangKe } from "@/components/khen-thuong/BangVinhDanh";

/** Vinh danh: ai đạt mục tiêu theo ngày / theo tháng, % cao nhất. Số tiền chỉ hiện cho người xem được doanh số tổng và cho chính chủ. */
export default async function TrangVinhDanh({ searchParams }: { searchParams: Promise<{ kieu?: string; ngay?: string; thang?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  const hom = homNayHCM();
  const theoThang = sp.kieu === "thang";
  const ngay = sp.ngay && /^\d{4}-\d{2}-\d{2}$/.test(sp.ngay) && !Number.isNaN(Date.parse(sp.ngay)) && sp.ngay <= hom ? sp.ngay : hom;
  const thang = sp.thang && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.thang) ? sp.thang : hom.slice(0, 7);
  if (!theoThang && ngay === hom) await kiemHomNay().catch(() => {});
  const ds = await layThanhTich(theoThang ? `${thang}-01` : ngay, theoThang ? congNgay(`${thangKe(thang, 1)}-01`, -1) : ngay, nd.nhanVienId).catch(() => null);

  return <BangVinhDanh ds={ds} theoThang={theoThang} ngay={ngay} thang={thang} xemHetTien={coDoanhSoTong(nd)} nguoiXem={nd.nhanVienId} />;
}
