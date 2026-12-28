import type { MetadataRoute } from "next";

/** Cài lên màn hình chính điện thoại / máy tính (PWA): tên, màu, biểu tượng các cỡ (có bản "maskable" chừa lề cho Android bo tròn) và lối tắt.
 *  start_url "/" tự chuyển tới trang đầu của người dùng (hoặc trang đăng nhập). Bản cài mở riêng cửa sổ (standalone) và nhận thông báo đẩy. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "AMIA OS",
    short_name: "AMIA",
    description: "Phần mềm vận hành phòng khám AMIA",
    lang: "vi",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#0a2b26",
    theme_color: "#0a2b26",
    categories: ["business", "productivity", "medical"],
    icons: [
      { src: "/icon-96.png", sizes: "96x96", type: "image/png", purpose: "any" },
      { src: "/icon-144.png", sizes: "144x144", type: "image/png", purpose: "any" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-256.png", sizes: "256x256", type: "image/png", purpose: "any" },
      { src: "/icon-384.png", sizes: "384x384", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Việc của tôi", short_name: "Việc", url: "/noi-lam-viec/viec?tab=cho-toi", icons: [{ src: "/icon-96.png", sizes: "96x96" }] },
      { name: "Chờ tôi duyệt", short_name: "Duyệt", url: "/noi-lam-viec/phe-duyet?tab=cho-duyet", icons: [{ src: "/icon-96.png", sizes: "96x96" }] },
      { name: "Lịch hẹn", short_name: "Lịch", url: "/lich-hen", icons: [{ src: "/icon-96.png", sizes: "96x96" }] },
    ],
  };
}
