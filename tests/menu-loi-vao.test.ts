import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chucNangCon } from "../src/lib/nav";
import { MODULE } from "../src/lib/module";
import { coQuyen, type CoQuyen } from "../src/lib/quyen";
import { TAB_TAI_KHOAN } from "../src/lib/tab-tai-khoan";
import { HO_SO, loiVaoMenu } from "./menu-loi-vao";

// Bản chụp lối vào menu TRƯỚC đợt M2, M3, M4 (25/12), tạo bằng loiVaoMenu trên main.
const TRUOC: Record<string, string[]> = JSON.parse(readFileSync(new URL("./fixtures/menu-truoc-m234.json", import.meta.url), "utf8"));
const nguon = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

/** Sau khi sửa: menu + nút trên Tổng quan + tab trong màn gộp. */
function toiDuoc(nd: CoQuyen) {
  const ra = new Set(loiVaoMenu(nd));
  if (ra.has("/tong-quan") && coQuyen(nd, "tongquan.xem")) ra.add("/trang-chu");
  if (ra.has("/nhan-vien") && coQuyen(nd, "hethong.phanquyen")) for (const t of TAB_TAI_KHOAN) ra.add(t.duongDan);
  return ra;
}
const con = (nd: CoQuyen, muc: string) => chucNangCon(nd, muc).flatMap((g) => g.the.map((t) => t.duongDan));
const hoSo = (ten: string) => HO_SO.find(([t]) => t === ten)![1];

describe("không ai mất lối vào sau khi gom menu", () => {
  it.each(HO_SO)("%s", (ten, nd) => {
    const sau = toiDuoc(nd);
    expect(TRUOC[ten]).toBeDefined();
    expect(TRUOC[ten].filter((p) => !sau.has(p))).toEqual([]);
  });
  it("nút Việc của tôi và dải tab có thật trên trang", () => {
    expect(nguon("app/(app)/tong-quan/page.tsx")).toMatch(/<Link href="\/trang-chu"[^>]*>Việc của tôi<\/Link>/);
    for (const t of TAB_TAI_KHOAN) expect(nguon(`app/(app)${t.duongDan}/page.tsx`)).toContain(`<TabTaiKhoan dang="${t.duongDan}" />`);
  });
});

describe("M2, M3, M4", () => {
  it("M2: người chỉ có mua.xem (không quyền kho) mở được Nhà cung cấp và Mua hàng ở menu Kho", () => {
    for (const ten of ["thu_kho:mua.xem", "le_tan:mua.xem+vb.xem+noibo.dung"]) {
      const nd = hoSo(ten);
      expect(loiVaoMenu(nd)).toContain("/kho-mua-sam");
      expect(con(nd, "/kho-mua-sam")).toEqual(expect.arrayContaining(["/kho-mua-sam/nha-cung-cap", "/kho-mua-sam/mua-hang"]));
      expect(con(nd, "/kho-mua-sam")).not.toContain("/kho");
    }
    expect(MODULE.find((m) => m.duongDan === "/kho-mua-sam")!.quyen).toContain("mua.xem");
  });
  it("M3: menu chỉ còn một lối cho hai màn tài khoản", () => {
    const the = MODULE.flatMap((m) => m.nhom.flatMap((g) => g.the));
    expect(the.some((t) => t.duongDan === "/cai-dat/tai-khoan-dang-nhap")).toBe(false);
    expect(con(hoSo("chu"), "/cai-dat")).toContain("/nhan-vien");
  });
  it("M4: Việc của tôi không còn ở menu Nơi làm việc", () => {
    for (const [, nd] of HO_SO) expect(con(nd, "/noi-lam-viec")).not.toContain("/trang-chu");
  });
});
