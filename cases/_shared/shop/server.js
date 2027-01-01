// Corner Shop, the practice shop that every case breaks in its own way.
import { lookup } from "node:dns/promises";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { text } from "node:stream/consumers";
import pg from "pg";
import { homePage, missingPage, noProductsPage, officePage, photosPage, productsPage, reportPage, throughNginx, withVersion } from "./pages.js";
import { listPhotos, readPhoto, savePhoto } from "./photos.js";
import { monthlyReport } from "./report.js";
import { VERSION } from "./settings.js";

const { HOST = "0.0.0.0", PORT = "3000", DB_HOST, DB_PORT = "5432", DB_USER, DB_PASSWORD, DB_NAME, TEAM_CAN_ADD, SHOW_VERSION, OFFICE, PHOTOS, REPORT, NEEDS_DATABASE, ASSETS = "public" } = process.env;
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

/** Saves a photo and goes back to the others. A problem with the folder shows up in the log. */
async function addPhoto(request) {
  const isPhoto = await savePhoto(request);
  if (isPhoto) return { status: 303, type: "text/plain", body: "", location: "/photos" };
  return html(400, photosPage(await listPhotos(), { title: "That didn't work.", body: "Use a PNG, JPEG or WebP of up to 5 MB." }));
}

async function answer(path) {
  if (REPORT && path === "/report") return html(200, reportPage(await monthlyReport()));
  if (PHOTOS && path === "/photos") return html(200, photosPage(await listPhotos()));
  const photo = PHOTOS && path.startsWith("/photos/") && (await readPhoto(path.slice(8)));
  if (photo) return photo;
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
      return { status: 200, type: "text/css", body: await readFile(`${ASSETS}/style.css`) };
    case "/public/shop.js":
      return { status: 200, type: "text/javascript", body: await readFile("public/shop.js") };
    default:
      return html(404, missingPage());
  }
}

/** A name that exists is found right away. On some computers, one that doesn't keeps you waiting until the connection times out. */
async function findsDatabase() {
  const tooLong = new Promise((resolve) => setTimeout(resolve, 1000, false));
  return Promise.race([lookup(DB_HOST).then(() => true, () => false), tooLong]);
}

/** Says what a connection error means. Some only have a code, and some are a bundle of others. */
async function explain(error) {
  if (error.message.includes("connection timeout") && !(await findsDatabase())) return `timed out, there's nothing with the name ${DB_HOST}`;
  const code = error.code ?? error.errors?.[0]?.code;
  const meaning = { ECONNREFUSED: "nobody is listening there", ENOTFOUND: "there's nothing with that name", EAI_AGAIN: "there's nothing with that name" }[code];
  return meaning ? `${code}, ${meaning}` : (code ?? error.message);
}

const explainFile = (error) => {
  const meaning = { EACCES: "the shop isn't allowed to", EROFS: "it's read-only", ENOENT: "there's no such folder" }[error.code];
  return meaning ? `${error.code}, ${meaning}` : error.message;
};

function troubleWith(path) {
  if (path === "/health") return { status: 503, type: "text/plain", body: "no database" };
  if (path.startsWith("/photos")) return html(500, photosPage([], { title: "Error 500.", body: "The shop couldn't save that photo. Its logs say why." }));
  return html(500, noProductsPage());
}

// Some shops would rather not open at all than open without products.
if (NEEDS_DATABASE === "yes") {
  try {
    await pool.query("SELECT 1 FROM products");
  } catch (error) {
    console.error(`Can't reach the database at ${database} (${await explain(error)}). Giving up.`);
    process.exit(1);
  }
}

createServer(async (request, response) => {
  const path = new URL(request.url, "http://shop").pathname;
  // The pages ask for these all the time, and that would bury the lines you're looking for.
  const isNoise = path === "/health" || path.startsWith("/public/");
  let reply;
  try {
    const adding = request.method === "POST" && path === "/products" && TEAM_CAN_ADD === "yes";
    if (request.method === "POST" && path === "/photos" && PHOTOS) reply = await addPhoto(request);
    else reply = adding ? await addProduct(new URLSearchParams(await text(request))) : await answer(path);
  } catch (error) {
    if (!isNoise) console.error(path.startsWith("/photos") ? `Can't save or read photos in ${PHOTOS} (${explainFile(error)})` : `Can't reach the database at ${database} (${await explain(error)})`);
    reply = troubleWith(path);
  }
  if (reply.type === "text/html" && request.headers["x-forwarded-for"]) reply.body = throughNginx(reply.body);
  if (reply.type === "text/html" && SHOW_VERSION === "yes") reply.body = withVersion(reply.body);
  if (!isNoise) console.log(`${request.method} ${path} ${reply.status}`);
  response.writeHead(reply.status, { "content-type": reply.type.startsWith("image/") ? reply.type : `${reply.type}; charset=utf-8`, ...(reply.location && { location: reply.location }) }).end(reply.body);
}).listen(Number(PORT), HOST, () => console.log(`The ${name} is open at ${HOST}, port ${PORT}. Its database should be at ${database}.`));

// Docker sends this when it stops the container. Leaving right away saves ten seconds of waiting.
process.on("SIGTERM", () => process.exit(0));
