// Đường dẫn một người bấm tới được từ menu (mục lớn + thả xuống). Dùng chung cho bản chụp "trước khi sửa" và test sau khi sửa.
import { chucNangCon, locMenu } from "../src/lib/nav";
import { VAI_TRO, quyenHieuLuc, type CoQuyen, type VaiTro } from "../src/lib/quyen";

const rieng = (vaiTro: VaiTro, q: string[]): [string, CoQuyen] => [`${vaiTro}:${q.join("+") || "khong-quyen"}`, { vaiTro, quyen: quyenHieuLuc(vaiTro, q) }];
export const HO_SO: [string, CoQuyen][] = [
  ...VAI_TRO.map((v): [string, CoQuyen] => [v, { vaiTro: v, quyen: quyenHieuLuc(v, null) }]),
  rieng("le_tan", []),
  rieng("thu_kho", ["mua.xem"]),
  rieng("le_tan", ["mua.xem", "vb.xem", "noibo.dung"]),
  rieng("thu_ngan", ["ban.tao", "noibo.dung"]),
  rieng("ktv", ["tongquan.xem", "noibo.dung"]),
  rieng("nhan_vien", ["noibo.dung"]),
];
export const loiVaoMenu = (nd: CoQuyen) =>
  [...new Set(locMenu(nd).flatMap((m) => [m.duong_dan, ...chucNangCon(nd, m.duong_dan).flatMap((g) => g.the.map((t) => t.duongDan))]))].sort();
