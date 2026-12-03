const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/*
 * new Date() -> giờ hiện tại (lấy theo múi giờ hệ thống, vd GMT+7)
 * new Date(value)
 *  Nhận vào timestamp (số mili-giây), chuỗi ngày giờ, hoặc một đối tượng Date khác.
 *  vd: new Date(1796256000000), new Date("2026-12-03")
 * new Date(year, monthIndex, day, hours, minutes, seconds, ms)
 *
 * KQ của new Date(...) là một Date Object (khi in ra/gửi JSON tự hiển thị dạng ISO 8601: YYYY-MM-DDTHH:mm:ss.sssZ)
 * Khi dùng .getTime() / Date.now() / Date.UTC() -> KQ trả về số mili-giây kể từ 1970-01-01T00:00:00.000Z (vd: 1796256000000)
 */

/**
 * Lấy ngày hiện tại theo múi giờ Việt Nam (GMT+7) ở mốc 00:00:00Z.
 * Cắt bỏ giờ phút giây, chỉ lấy ngày tháng năm,
 * k truyền tham số vào là bỏ new Date(year, monthIndex, day, hours, minutes, seconds, ms)
 */
export function getTodayVnDateUtc(): Date {
  const vnNow = new Date(Date.now() + VN_OFFSET_MS);
  return new Date(
    Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate()),
  );
}

/**
 * Chuẩn hóa ngày đầu vào (Date từ DB hoặc chuỗi dạng "2026-12-03" / "2026-12-03T10:30:00.000Z") về mốc 00:00:00Z.
 * Cắt bỏ giờ phút giây, chỉ lấy ngày tháng năm,
 * k truyền tham số vào là bỏ new Date(year, monthIndex, day, hours, minutes, seconds, ms)
 */
export function toDateOnlyUtc(dateInput: Date | string): Date {
  const d = new Date(dateInput);
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
}

/**
 * Tính số ngày chênh lệch từ hôm nay (giờ VN) đến ngày hạn chót.
 * Lấy tổng mili-giây của 2 ngày trừ nhau rồi chia cho số mili-giây của 1 ngày (86.400.000 ms).
 * Trả về: số âm = quá hạn, 0 = hôm nay, số dương = còn hạn.
 */
export function diffDaysFromTodayVn(dueDate: Date | string): number {
  const todayMs = getTodayVnDateUtc().getTime();
  const dueMs = toDateOnlyUtc(dueDate).getTime();
  return Math.round((dueMs - todayMs) / MS_PER_DAY);
}
