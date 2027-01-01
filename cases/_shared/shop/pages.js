const escape = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const style = `
  body { margin: 0; background: #f3efe4; color: #24302f; font: 19px/1.6 system-ui, sans-serif; }
  header { padding: 20px max(20px, 50vw - 340px); background: #1f5b43; }
  header a { color: #fff; font-size: 26px; font-weight: 700; text-decoration: none; }
  main { max-width: 680px; margin: auto; padding: 24px 20px 60px; }
  h1 { font-size: 34px; }
  ul { padding: 0; list-style: none; }
  li { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #c9c2ae; }
  a { color: #1f5b43; }
`;

export const page = (title, body) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${title}</title>
<style>${style}</style>
<header><a href="/">Corner Shop</a></header>
<main><h1>${title}</h1>${body}</main>
</html>
`;

export const productList = (products) => `<ul>${products.map(({ name, price_cents }) => `<li><span>${escape(name)}</span><b>$${(price_cents / 100).toFixed(2)}</b></li>`).join("")}</ul>`;
