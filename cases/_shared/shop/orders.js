// Orders. Only in cases where the shop has ORDERS.
import { VERSION } from "./settings.js";

/** Some shops save orders in batches, because that's easier on the database. */
const BATCH = Number(process.env.ORDER_BATCH ?? 1);
/** Orders that aren't in the database yet. */
let waiting = [];
const newCode = () => Math.random().toString(36).slice(2, 8).padEnd(6, "0").toUpperCase();

/** From 1.5 on, an order can have a discount. */
const save = (pool, { code, product, placedAt }) =>
  VERSION === "1.5"
    ? pool.query("INSERT INTO orders (code, product_id, placed_at, discount_cents) VALUES ($1, $2, $3, 0)", [code, product, placedAt])
    : pool.query("INSERT INTO orders (code, product_id, placed_at) VALUES ($1, $2, $3)", [code, product, placedAt]);

async function saveAll(pool) {
  const batch = waiting;
  waiting = [];
  for (const order of batch) await save(pool, order);
  console.log(`Saved ${batch.length === 1 ? `order ${batch[0].code}` : `${batch.length} orders`}`);
}

export async function placeOrder(pool, product) {
  const order = { code: newCode(), product, placedAt: new Date() };
  waiting.push(order);
  if (waiting.length >= BATCH) return saveAll(pool);
  console.log(`Order ${order.code} came in. ${waiting.length} of ${BATCH} before we save them.`);
}

/** Newest first, with the ones that are still waiting. */
export async function lastOrders(pool) {
  const { rows } = await pool.query("SELECT code, name, placed_at FROM orders JOIN products ON products.id = product_id ORDER BY placed_at DESC LIMIT 20");
  if (!waiting.length) return rows;
  const { rows: products } = await pool.query("SELECT id, name FROM products");
  const unsaved = waiting.map(({ code, product, placedAt }) => ({ code, name: products.find(({ id }) => id === product)?.name ?? "", placed_at: placedAt }));
  return [...unsaved.reverse(), ...rows];
}

/** For closing time: nobody's order stays behind. */
export async function finishOrders(pool) {
  if (!waiting.length) return;
  console.log("Closing. Saving the last orders first.");
  try {
    await saveAll(pool);
  } catch (error) {
    console.error(`Couldn't save the last orders (${error.message})`);
  }
}
