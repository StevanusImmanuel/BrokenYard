import { CENTS_PER_DOLLAR, VERSION } from "./settings.js";
import { cat, logo, mouse, product, storefront, street, web } from "./art.js";

const { PHOTOS, SPECIAL, REPORT, ORDERS, PAYMENTS } = process.env;
const escape = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** What's running, drawn along the bottom of every page. public/shop.js keeps it up to date. */
const wiring = `<aside class="wiring" data-wiring>
  <ol><li>Your browser</li><li class="wire"><i></i></li><li>The shop</li><li class="wire" data-wire><i></i></li><li data-database>The database</li></ol>
  <p role="status" data-status>Checking the database…</p>
</aside>`;

const page = (title, name, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${title}</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="/public/style.css">
<script type="module" src="/public/shop.js"></script>
</head>
<body class="${name}">
<header><a href="/">${logo}Corner Shop</a><nav><a href="/products">Products</a>${PHOTOS ? '<a href="/photos">Photos</a>' : ""}${REPORT ? '<a href="/report">Report</a>' : ""}${ORDERS ? '<a href="/orders">Orders</a>' : ""}${PAYMENTS ? '<a href="/payments">Payments</a>' : ""}</nav></header>
<main>${body}</main>
${wiring}
</body>
</html>
`;

/** The same page for visitors who came in through Nginx, with Nginx on the wires. */
export const throughNginx = (html) => html.replace("<li>The shop</li>", '<li>Nginx</li><li class="wire"><i></i></li><li>The shop</li>');

/** Adds the version at the bottom, for when that's what it's about. */
export const withVersion = (html) => html.replace("</aside>", `<p class="version">Version <b>${VERSION}</b></p></aside>`);

export const homePage = () =>
  page(
    "Corner Shop",
    "home",
    `${street}<div class="front"><div class="words">${SPECIAL ? `<p class="special">${escape(SPECIAL)}</p>` : ""}<h1>Open until late</h1><p>Noodles at midnight, batteries when the remote dies. We've got you.</p><a class="button" href="/products">Step inside</a></div><div class="building">${storefront}${cat}</div></div>`,
  );

const money = (cents) => `$${(cents / CENTS_PER_DOLLAR).toFixed(2)}`;

/** Only in cases where the team adds products themselves. */
const addForm = `<form class="add" method="post" action="/products">
  <h2>Put something on the shelf</h2>
  <label>Name <input name="name" maxlength="40" required autocomplete="off"></label>
  <label>Price, in dollars <input name="price" type="number" min="0.01" max="999" step="0.01" required></label>
  <button class="button">Add it</button>
</form>`;

const buyButton = (id, name) => `<form class="buy" method="post" action="/orders"><button class="button" name="product" value="${id}" aria-label="Buy ${escape(name)}">Buy</button></form>`;

/** Empty spots, so the last shelf is as long as the others. */
const spots = (count) => "<li aria-hidden='true'></li>".repeat((4 - (count % 4)) % 4);

export const productsPage = (products, canAdd) =>
  page(
    "Products",
    "inside",
    `<div class="room"><div class="top"><h1>On the shelves</h1>${cat}</div><ul class="shelves">${products.map(({ id, name, price_cents, picture }) => `<li>${product(picture)}${ORDERS ? buyButton(id, name) : ""}<span class="tag"><span>${escape(name)}</span><b>${money(price_cents)}</b></span></li>`).join("")}${spots(products.length)}</ul>${canAdd ? addForm : ""}</div>`,
  );

/** The admin panel: the same products, but on a clipboard. */
export const officePage = (products) =>
  page(
    "Back office",
    "inside office",
    `<div class="room"><div class="top"><h1>The back office</h1>${cat}</div><div class="clipboard"><h2>What we sell</h2><table><thead><tr><th scope="col">Product</th><th scope="col">Price</th></tr></thead><tbody>${products.map(({ name, price_cents }) => `<tr><td>${escape(name)}</td><td>${money(price_cents)}</td></tr>`).join("")}</tbody></table></div></div>`,
  )
    .replace("Corner Shop</a>", "Back office</a>")
    .replace("<li>The shop</li>", "<li>The admin panel</li>");

/** The shop itself is fine when this shows. It just can't get to its products. */
export const noProductsPage = () =>
  page(
    "We can't get to our products",
    "inside dark",
    `<div class="room"><div class="top"><h1>Who turned off the lights?</h1>${cat}</div><div class="note"><p><b>Error 500.</b> The shop is running, but its database didn't answer. That's where all the products are.</p><p>The shop writes down what went wrong in its logs. Leave this page open while you fix it: the lights come back on by themselves.</p></div><ul class="shelves" aria-hidden="true">${[web, "", "", "", "", "", mouse, ""].map((found) => `<li>${found}</li>`).join("")}</ul><div class="torch" aria-hidden="true"></div></div>`,
  );

const photoForm = `<form class="add" method="post" action="/photos" enctype="multipart/form-data">
  <h2>Add a product photo</h2>
  <label>Photo <input name="photo" type="file" accept="image/png,image/jpeg,image/webp" required></label>
  <button class="button">Upload it</button>
</form>`;

/** `problem` is what went wrong with the last upload, if anything did. */
export const photosPage = (photos, problem) =>
  page(
    "Product photos",
    "inside",
    `<div class="room"><div class="top"><h1>Product photos</h1>${cat}</div>${problemNote(problem)}${photoForm}${photos.length ? `<ul class="photos">${photos.map((name) => `<li><img src="/photos/${name}" alt="A product photo" loading="lazy"></li>`).join("")}</ul>` : "<p class='empty'>No photos yet.</p>"}</div>`,
  );

/** `days` is what every day of the month brought in. */
export const reportPage = (days) => {
  const most = Math.max(...days);
  return page(
    "Monthly report",
    "inside office",
    `<div class="room"><div class="top"><h1>Monthly report</h1>${cat}</div><div class="clipboard"><h2>${money(days.reduce((sum, day) => sum + day, 0))} this month</h2><svg class="bars" viewBox="0 0 ${days.length * 20} 200" role="img" aria-label="What every day brought in">${days.map((day, i) => `<rect x="${i * 20 + 3}" y="${200 - (day / most) * 190}" width="14" height="${(day / most) * 190}"/>`).join("")}</svg></div></div>`,
  );
};

const clock = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const problemNote = (problem) => (problem ? `<div class="note"><p><b>${problem.title}</b> ${problem.body}</p></div>` : "");

/** `problem` is what went wrong with the last order, if anything did. */
export const ordersPage = (orders, problem) =>
  page(
    "Orders",
    "inside office",
    `<div class="room"><div class="top"><h1>Orders</h1>${cat}</div>${problemNote(problem)}<div class="clipboard"><h2>The latest ones</h2>${orders.length ? `<table><thead><tr><th scope="col">Order</th><th scope="col">Product</th><th scope="col">When</th></tr></thead><tbody>${orders.map(({ code, name, placed_at }) => `<tr><td>${code}</td><td>${escape(name)}</td><td>${clock.format(placed_at)}</td></tr>`).join("")}</tbody></table>` : "<p>No orders yet.</p>"}</div></div>`,
  );

/** `result` is how the last test payment went, if there was one. */
export const paymentsPage = (result) =>
  page(
    "Payments",
    "inside",
    `<div class="room"><div class="top"><h1>Card payments</h1>${cat}</div>${problemNote(result)}<form class="add" method="post" action="/payments"><h2>Try the card reader</h2><p>It's a pretend dollar, to see if the shop can still take cards.</p><button class="button">Pay one dollar</button></form></div>`,
  );

export const missingPage = () => page("Nothing here", "inside", `<div class="room"><div class="top"><h1>We don't sell that</h1>${cat}</div><p>There's no page at this address. <a href="/">Back to the front door</a></p></div>`);
