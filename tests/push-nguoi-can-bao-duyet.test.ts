import { describe, expect, it } from "vitest";
import { nguoiCanBaoDuyet, type NguoiXet } from "@/lib/quy-trinh-duyet";

// Thông báo "đề xuất chờ bạn duyệt": chỉ báo người đứng đúng bước đang tới lượt, không báo người gửi, không báo Kỹ thuật (duyệt thay được nhưng không phải việc của họ).
const ds: NguoiXet[] = [
  { nhanVienId: "kt-truong", vaiTro: "ke_toan", chucDanhTaiChinh: "ke_toan_truong" },
  { nhanVienId: "kt-2", vaiTro: "ke_toan", chucDanhTaiChinh: null },
  { nhanVienId: "ql", vaiTro: "quan_ly", chucDanhTaiChinh: null },
  { nhanVienId: "chu", vaiTro: "chu", chucDanhTaiChinh: null },
  { nhanVienId: "kythuat", vaiTro: "ky_thuat", chucDanhTaiChinh: null },
];
const coGiu = (giu: string[]) => (cd: string) => giu.includes(cd);

describe("nguoiCanBaoDuyet", () => {
  it("bước theo chức danh: chỉ người giữ chức danh", () => {
    const b = { nguoi_duyet_loai: "chuc_danh", nguoi_duyet_gia_tri: "ke_toan_truong", du_phong_vai_tro: ["ke_toan"] };
    expect(nguoiCanBaoDuyet(ds, b, "nv-gui", coGiu(["ke_toan_truong"]))).toEqual(["kt-truong"]);
  });
  it("chức danh chưa ai giữ: báo vai trò dự phòng", () => {
    const b = { nguoi_duyet_loai: "chuc_danh", nguoi_duyet_gia_tri: "giam_doc_tai_chinh", du_phong_vai_tro: ["chu"] };
    expect(nguoiCanBaoDuyet(ds, b, "nv-gui", coGiu([]))).toEqual(["chu"]);
  });
  it("quản lý đơn vị: quản lý + chủ, không có Kỹ thuật", () => {
    const b = { nguoi_duyet_loai: "quan_ly_chi_nhanh", nguoi_duyet_gia_tri: null, du_phong_vai_tro: [] };
    expect(nguoiCanBaoDuyet(ds, b, "nv-gui", coGiu([])).sort()).toEqual(["chu", "ql"]);
  });
  it("không báo người gửi dù đứng đúng bước", () => {
    const b = { nguoi_duyet_loai: "vai_tro", nguoi_duyet_gia_tri: "ke_toan", du_phong_vai_tro: [] };
    expect(nguoiCanBaoDuyet(ds, b, "kt-2", coGiu([]))).toEqual(["kt-truong"]);
  });
  it("chỉ định đích danh", () => {
    const b = { nguoi_duyet_loai: "nhan_vien", nguoi_duyet_gia_tri: "kythuat", du_phong_vai_tro: [] };
    expect(nguoiCanBaoDuyet(ds, b, "nv-gui", coGiu([]))).toEqual(["kythuat"]);
  });
});
