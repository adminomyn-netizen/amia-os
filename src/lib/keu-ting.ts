let lanCuoi = 0;
/** Tiếng "ting" ngắn khi có việc mới (Web Audio, không cần tệp âm thanh). Trình duyệt chặn khi người dùng chưa chạm trang lần nào thì thôi.
 *  Chuông trong app (realtime) và thông báo đẩy có thể tới cùng lúc cho cùng một việc: trong 2 giây chỉ kêu một lần. */
export function keuTing() {
  const bay = Date.now();
  if (bay - lanCuoi < 2000) return;
  lanCuoi = bay;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ac = new AC(), o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(880, ac.currentTime); o.frequency.setValueAtTime(1320, ac.currentTime + 0.12);
    g.gain.setValueAtTime(0.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.45);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.5); o.onended = () => void ac.close();
  } catch { /* trình duyệt chặn */ }
}
