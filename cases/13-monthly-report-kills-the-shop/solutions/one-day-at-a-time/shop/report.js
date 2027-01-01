// The monthly report. Only in cases where the shop has REPORT.
const DAYS = 31;
/** What a day of orders takes up, with everything that belongs to them. */
const DAY = 8 * 1024 * 1024;
const moment = () => new Promise((done) => setTimeout(done, 40));

/** One day of orders. Made up, but as big as the real thing. */
const readDay = (day) => Buffer.alloc(DAY, day);

/** Adds up the month, one day after the other. Nothing has to stay around. */
export async function monthlyReport() {
  const totals = [];
  const orders = Buffer.alloc(DAY);
  for (let day = 1; day <= DAYS; day += 1) {
    orders.fill(day);
    totals.push(orders.reduce((sum, byte, i) => (i % 65536 ? sum : sum + byte), 0));
    await moment();
  }
  return totals;
}
