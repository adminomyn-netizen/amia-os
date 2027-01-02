(()=>{"use strict";module.exports=[801484,a=>{let b=["duy nhất","nhất","100%","hết nám"];a.s(["b",0,function(a){let b=/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(a);if(!b)return"Chưa có chữ ký của khách.";let c=Buffer.from(b[1],"base64");return c.length<200?"Chữ ký quá ngắn, nhờ khách ký lại.":c.length>409600?"Ảnh chữ ký quá lớn, xoá và ký lại.":"89504e470d0a1a0a"!==c.subarray(0,8).toString("hex")?"Ảnh chữ ký không hợp lệ.":c},"l",0,function(a){let c=a.normalize("NFC").toLowerCase();return b.find(a=>c.includes(a))??null},"q",0,function(a){var b;let c=(a.cam_ket_noi_dung??"").trim();return c?{noiDung:c,phienBan:a.cam_ket_phien_ban}:{noiDung:(b=a.ten,`PHIẾU CAM KẾT THỰC HIỆN THỦ THUẬT: ${b}

Trước khi l\xe0m ${b}, chị x\xe1c nhận:
1. Chị đ\xe3 được b\xe1c sĩ / chuy\xean vi\xean giải th\xedch r\xf5 về thủ thuật, quy tr\xecnh, số buổi dự kiến v\xe0 chi ph\xed.
2. Chị đ\xe3 được nghe về c\xe1c phản ứng c\xf3 thể gặp sau l\xe0m (đỏ da, sưng nhẹ, ch\xe2m ch\xedch, bong vảy, tăng sắc tố tạm thời…) v\xe0 c\xe1ch chăm s\xf3c tại nh\xe0.
3. Chị đ\xe3 khai thật về sức khoẻ: mang thai, cho con b\xfa, dị ứng (thuốc t\xea, mỹ phẩm, kim loại…), bệnh nền, thuốc đang d\xf9ng, thủ thuật đ\xe3 l\xe0m gần đ\xe2y.
4. Chị hiểu kết quả kh\xe1c nhau ở mỗi người, tuỳ cơ địa v\xe0 việc chăm s\xf3c sau l\xe0m; ph\xf2ng kh\xe1m kh\xf4ng hứa trước một kết quả cụ thể.
5. Chị cam kết l\xe0m theo hướng dẫn chăm s\xf3c sau thủ thuật v\xe0 quay lại t\xe1i kh\xe1m theo lịch; c\xf3 dấu hiệu bất thường th\xec b\xe1o ngay cho ph\xf2ng kh\xe1m.
6. Chị đồng \xfd để ph\xf2ng kh\xe1m thực hiện thủ thuật tr\xean v\xe0 đ\xe3 c\xf3 thời gian hỏi mọi điều c\xf2n băn khoăn.

AMIA \xb7 Ph\xf2ng kh\xe1m da liễu \xb7 Giấy ph\xe9p 1233/NA-GPHĐ \xb7 39A L\xea Hồng Phong, TP. Vinh.`),phienBan:0}}])},200602,a=>{var b=a.i(721781),c=a.i(245035);a.s(["f",0,function(a){return[...a].map(a=>{let d;return{gia_tri:a.id,nhan:(0,b.f)(a.ho_ten),nhom:(d=a.vai_tro)&&(0,c.r)(d)?c.f[d]:"Khác"}}).sort((a,b)=>a.nhom.localeCompare(b.nhom,"vi")||a.nhan.localeCompare(b.nhan,"vi"))}])},721781,a=>{a.s(["f",0,a=>a.trim().replace(/^MSC\.[^.\s]+\.[^.\s]+\./i,"").replace(/^MSC\.[A-Za-z]+\s*-\s*/i,"").replace(/^MSC\.\d+\.\s*/i,"").replace(/^\d{2,6}\.\s*/,"").trim()||a.trim()])}];})()

//# sourceMappingURL=src_lib_17mfn_mxf6eje._.js.map