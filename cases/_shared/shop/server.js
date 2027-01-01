// Corner Shop, the practice shop that every case breaks in its own way.
import { createServer } from "node:http";
import pg from "pg";
import { page, productList } from "./pages.js";

const { PORT = "3000", DB_HOST, DB_PORT = "5432", DB_USER, DB_PASSWORD, DB_NAME } = process.env;
const database = `${DB_HOST}:${DB_PORT}`;
const pool = new pg.Pool({ host: DB_HOST, port: Number(DB_PORT), user: DB_USER, password: DB_PASSWORD, database: DB_NAME, connectionTimeoutMillis: 3000 });
// Without this, the shop would stop whenever the database restarts.
pool.on("error", (error) => console.error(`Lost the database at ${database}: ${error.message}`));

/** Some connection errors only have a code, and some are a bundle of others. */
const reason = (error) => error.code ?? error.errors?.[0]?.code ?? error.message;

async function answer(path) {
  if (path === "/") return [200, page("Corner Shop", "<p>Snacks, drinks and light bulbs. Open until late.</p><p><a href='/products'>See all products</a></p>")];
  if (path === "/products") {
    const { rows } = await pool.query("SELECT name, price_cents FROM products ORDER BY id");
    return [200, page("Products", productList(rows))];
  }
  if (path === "/health") {
    await pool.query("SELECT 1");
    return [200, "ok"];
  }
  return [404, page("Nothing here", "<p>We don't have that page. <a href='/'>Back to the shop</a></p>")];
}

createServer(async (request, response) => {
  const path = new URL(request.url, "http://shop").pathname;
  let status, body;
  try {
    [status, body] = await answer(path);
  } catch (error) {
    console.error(`Can't reach the database at ${database} (${reason(error)})`);
    [status, body] = path === "/health" ? [503, "no database"] : [500, page("Something went wrong", "<p>We couldn't load the products. Our logs say more.</p><p><a href='/'>Back to the shop</a></p>")];
  }
  console.log(`${request.method} ${path} ${status}`);
  response.writeHead(status, { "content-type": `text/${path === "/health" ? "plain" : "html"}; charset=utf-8` }).end(body);
}).listen(Number(PORT), () => console.log(`The shop is open on port ${PORT}. Its database should be at ${database}.`));

// Docker sends this when it stops the container. Leaving right away saves ten seconds of waiting.
process.on("SIGTERM", () => process.exit(0));
