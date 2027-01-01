// The monthly report. Only in cases where the shop has REPORT.
const DAYS = 31;
/** What a day of orders takes up, with everything that belongs to them. */
const DAY = 8 * 1024 * 1024;
const moment = () => new Promise((done) => setTimeout(done, 40));

/** One day of orders. Made up, but as big as the real thing. */
const readDay = (day) => Buffer.alloc(DAY, day);

/** Adds up the month. It reads everything first, and only then starts adding. */
export async function monthlyReport() {
  const days = [];
  for (let day = 1; day <= DAYS; day += 1) {
    days.push(readDay(day));
    await moment();
  }
  return days.map((orders) => orders.reduce((sum, byte, i) => (i % 65536 ? sum : sum + byte), 0));
}
