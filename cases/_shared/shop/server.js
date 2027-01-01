// Corner Shop, the practice shop that every case breaks in its own way.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { text } from "node:stream/consumers";
import pg from "pg";
import { homePage, missingPage, noProductsPage, officePage, productsPage, throughNginx, withVersion } from "./pages.js";
import { VERSION } from "./settings.js";

const { HOST = "0.0.0.0", PORT = "3000", DB_HOST, DB_PORT = "5432", DB_USER, DB_PASSWORD, DB_NAME, TEAM_CAN_ADD, SHOW_VERSION, OFFICE } = process.env;
/** The admin panel is this same app, with another front page. */
const name = OFFICE === "yes" ? "admin panel" : "shop";
const database = `${DB_HOST}:${DB_PORT}`;
const pool = new pg.Pool({ host: DB_HOST, port: Number(DB_PORT), user: DB_USER, password: DB_PASSWORD, database: DB_NAME, connectionTimeoutMillis: 3000 });
// Without this, the shop would stop whenever the database restarts.
pool.on("error", (error) => console.error(`Lost the database at ${database}: ${error.message}`));

/** Another one means the shop was replaced, and pages that are open should load again. */
const openedAt = Date.now();

const html = (status, body) => ({ status, type: "text/html", body });

/** Puts a product from the form on the shelf, then goes back to it. */
async function addProduct(form) {
  const name = (form.get("name") ?? "").trim().slice(0, 40);
  const cents = Math.round(Number(form.get("price")) * 100);
  if (name && cents > 0 && cents < 100_000) {
    await pool.query("INSERT INTO products (name, price_cents) VALUES ($1, $2)", [name, cents]);
    console.log(`Added a product: ${name}`);
  }
  return { status: 303, type: "text/plain", body: "", location: "/products" };
}

async function answer(path) {
  switch (path) {
    case "/": {
      if (OFFICE !== "yes") return html(200, homePage());
      const { rows } = await pool.query("SELECT name, price_cents FROM products ORDER BY id");
      return html(200, officePage(rows));
    }
    case "/version":
      return { status: 200, type: "text/plain", body: `${VERSION}\n` };
    case "/products": {
      const { rows } = await pool.query("SELECT name, price_cents, picture FROM products ORDER BY id");
      return html(200, productsPage(rows, TEAM_CAN_ADD === "yes"));
    }
    case "/health":
      await pool.query("SELECT 1");
      return { status: 200, type: "text/plain", body: `ok, open since ${openedAt}` };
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
    const adding = request.method === "POST" && path === "/products" && TEAM_CAN_ADD === "yes";
    reply = adding ? await addProduct(new URLSearchParams(await text(request))) : await answer(path);
  } catch (error) {
    if (!isNoise) console.error(`Can't reach the database at ${database} (${explain(error)})`);
    reply = path === "/health" ? { status: 503, type: "text/plain", body: "no database" } : html(500, noProductsPage());
  }
  if (reply.type === "text/html" && request.headers["x-forwarded-for"]) reply.body = throughNginx(reply.body);
  if (reply.type === "text/html" && SHOW_VERSION === "yes") reply.body = withVersion(reply.body);
  if (!isNoise) console.log(`${request.method} ${path} ${reply.status}`);
  response.writeHead(reply.status, { "content-type": `${reply.type}; charset=utf-8`, ...(reply.location && { location: reply.location }) }).end(reply.body);
}).listen(Number(PORT), HOST, () => console.log(`The ${name} is open at ${HOST}, port ${PORT}. Its database should be at ${database}.`));

// Docker sends this when it stops the container. Leaving right away saves ten seconds of waiting.
process.on("SIGTERM", () => process.exit(0));
