// Corner Shop, the practice shop that every case breaks in its own way.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import pg from "pg";
import { homePage, missingPage, noProductsPage, productsPage } from "./pages.js";

const { PORT = "3000", DB_HOST, DB_PORT = "5432", DB_USER, DB_PASSWORD, DB_NAME } = process.env;
const database = `${DB_HOST}:${DB_PORT}`;
const pool = new pg.Pool({ host: DB_HOST, port: Number(DB_PORT), user: DB_USER, password: DB_PASSWORD, database: DB_NAME, connectionTimeoutMillis: 3000 });
// Without this, the shop would stop whenever the database restarts.
pool.on("error", (error) => console.error(`Lost the database at ${database}: ${error.message}`));

const html = (status, body) => ({ status, type: "text/html", body });

async function answer(path) {
  switch (path) {
    case "/":
      return html(200, homePage());
    case "/products": {
      const { rows } = await pool.query("SELECT name, price_cents, picture FROM products ORDER BY id");
      return html(200, productsPage(rows));
    }
    case "/health":
      await pool.query("SELECT 1");
      return { status: 200, type: "text/plain", body: "ok" };
    case "/public/style.css":
      return { status: 200, type: "text/css", body: await readFile("public/style.css") };
    case "/public/shop.js":
      return { status: 200, type: "text/javascript", body: await readFile("public/shop.js") };
    default:
      return html(404, missingPage());
  }
}

/** Says what a connection error means. Some only have a code, and some are a bundle of others. */
function explain(error) {
  const code = error.code ?? error.errors?.[0]?.code;
  const meaning = { ECONNREFUSED: "nobody is listening there", ENOTFOUND: "there's nothing with that name", EAI_AGAIN: "there's nothing with that name" }[code];
  return meaning ? `${code}, ${meaning}` : (code ?? error.message);
}

createServer(async (request, response) => {
  const path = new URL(request.url, "http://shop").pathname;
  // The pages ask for these all the time, and that would bury the lines you're looking for.
  const isNoise = path === "/health" || path.startsWith("/public/");
  let reply;
  try {
    reply = await answer(path);
  } catch (error) {
    if (!isNoise) console.error(`Can't reach the database at ${database} (${explain(error)})`);
    reply = path === "/health" ? { status: 503, type: "text/plain", body: "no database" } : html(500, noProductsPage());
  }
  if (!isNoise) console.log(`${request.method} ${path} ${reply.status}`);
  response.writeHead(reply.status, { "content-type": `${reply.type}; charset=utf-8` }).end(reply.body);
}).listen(Number(PORT), () => console.log(`The shop is open on port ${PORT}. Its database should be at ${database}.`));

// Docker sends this when it stops the container. Leaving right away saves ten seconds of waiting.
process.on("SIGTERM", () => process.exit(0));
