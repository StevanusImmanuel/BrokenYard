// The drawings. Nothing in here matters for solving a case.
const drawing = (box, body, extra = "") => `<svg viewBox="${box}" aria-hidden="true" ${extra}>${body}</svg>`;

/** One for every value of products.picture. Anything else gets a plain box. */
const products = {
  bulb: '<path d="M36 92c0-14-16-20-16-42a30 30 0 0 1 60 0c0 22-16 28-16 42z" fill="#ffd25e"/><path d="M42 60l8 8 8-8M50 68v22" fill="none"/><path d="M37 92h26v10H37zM40 102h20v10H40z" fill="#b9c4c2"/><path d="M45 112h10v6H45z" fill="#1e2b2e"/>',
  noodles: '<path d="M18 52h64l-9 66H27z" fill="#e8704f"/><path d="M14 40h72v12H14z" fill="#fff4dc"/><path d="M21 74h58l-3 22H24z" fill="#fff4dc"/><path d="M32 85c5-7 9 7 14 0s9 7 14 0 6 4 8 2" fill="none"/><path d="M62 40L78 8M70 40L88 12" fill="none"/>',
  water: '<path d="M40 10h20v12H40z" fill="#3f7fa6"/><path d="M40 22h20c0 12 12 14 12 30v60a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6V52c0-16 12-18 12-30z" fill="#a8d5ea"/><path d="M28 62h44v28H28z" fill="#fff"/><circle cx="44" cy="76" r="4" fill="#3f7fa6"/><circle cx="56" cy="71" r="3" fill="#3f7fa6"/><circle cx="57" cy="82" r="3" fill="#3f7fa6"/>',
  batteries: '<path d="M12 46h22v72H12zM39 46h22v72H39zM66 46h22v72H66z" fill="#2f6f5a"/><path d="M12 46h22v22H12zM39 46h22v22H39zM66 46h22v22H66z" fill="#ffd25e"/><path d="M18 38h10v8H18zM45 38h10v8H45zM72 38h10v8H72z" fill="#b9c4c2"/><path d="M8 78h84v20H8z" fill="#fff4dc"/>',
  biscuits: '<path d="M18 30l8-8 8 8 8-8 8 8 8-8 8 8 8-8 8 8v88H18z" fill="#ddae74"/><path d="M26 50h48v44H26z" fill="#fff4dc"/><path d="M38 66a5 5 0 1 1 5 7h14a5 5 0 1 1 5-7 5 5 0 1 1-5 13H43a5 5 0 1 1-5-13z" fill="#e8704f"/>',
  coffee: '<path d="M24 30h52v88H24z" fill="#8a4b32"/><path d="M28 18h44v12H28z" fill="#1e2b2e"/><path d="M24 52h52v40H24z" fill="#fff4dc"/><path d="M38 64h20v10a10 10 0 0 1-20 0zM58 66h5a5 5 0 0 1 0 9h-5" fill="#e8704f"/>',
  tape: '<circle cx="50" cy="82" r="36" fill="#b9c4c2"/><circle cx="50" cy="82" r="17" fill="#3a4a4c"/><path d="M50 46h36v12H62" fill="#b9c4c2"/>',
  umbrella: '<path d="M50 20v82a10 10 0 0 0 20 0" fill="none" stroke-width="5"/><path d="M8 66a42 42 0 0 1 84 0c-7-7-14-7-21 0-7-7-14-7-21 0-7-7-14-7-21 0-7-7-14-7-21 0z" fill="#e8704f"/><path d="M50 24c-12 10-20 24-21 42M50 24c12 10 20 24 21 42" fill="none"/>',
  box: '<path d="M14 54h72v64H14z" fill="#ddae74"/><path d="M14 54l10-14h52l10 14zM42 54h16v22H42z" fill="#f0cf9c"/>',
};
export const product = (picture) => drawing("0 0 100 120", products[picture] ?? products.box, 'class="item"');

/** For whoever looks around with the torch. */
export const mouse = drawing("0 0 100 120", '<path d="M76 108c16 2 20-10 12-18" fill="none"/><path d="M22 110c-6-22 8-44 30-44 18 0 28 18 26 44z" fill="#b9c4c2"/><circle cx="34" cy="62" r="11" fill="#b9c4c2"/><circle cx="58" cy="60" r="11" fill="#b9c4c2"/><circle cx="36" cy="84" r="3" fill="#1e2b2e"/><circle cx="52" cy="84" r="3" fill="#1e2b2e"/><path d="M26 98h34l-4-12-8 4z" fill="#ffd25e"/>', 'class="item"');
export const web = drawing("0 0 100 120", '<path d="M0 0l96 20M0 0l70 66M0 0l22 92M62 13c-2 14-8 22-17 29M45 42c-8 6-18 10-28 12M34 7c0 8-4 13-10 17-4 4-10 6-15 6" fill="none" stroke="#fff4dc" stroke-width="2.5"/>', 'class="web"');

export const logo = drawing("0 0 44 40", '<path d="M6 18h32v18H6z" fill="#fff4dc"/><path d="M4 6h36l3 12H1z" fill="#e8704f"/><path d="M15 6l-2 12M29 6l2 12" fill="none"/><path d="M24 24h9v12h-9z" fill="#2f6f5a"/>', 'class="logo"');

/** Miso lives in the shop. Her eyes follow the pointer, and shine when the lights are off. */
export const cat = drawing(
  "0 0 150 130",
  `<path class="tail" d="M116 112c26 2 30-22 20-34" fill="none" stroke-width="13"/><path class="tail inner" d="M116 112c26 2 30-22 20-34" fill="none"/>
  <path d="M36 122c-8-44 12-58 38-58s46 14 42 58z" fill="#3a4a4c"/><path d="M58 122c-2-22 4-32 16-32s18 10 16 32z" fill="#fff4dc"/>
  <path d="M34 16l20 14c12-4 26-4 38 0l20-14c2 20 2 30-2 40-8 18-22 24-37 24s-29-6-37-24c-4-10-4-20-2-40z" fill="#3a4a4c"/>
  <g class="eyes"><ellipse cx="56" cy="50" rx="10" ry="11" fill="#ffd25e"/><ellipse cx="90" cy="50" rx="10" ry="11" fill="#ffd25e"/><g class="pupils" stroke="none" fill="#1e2b2e"><ellipse cx="56" cy="50" rx="4" ry="7"/><ellipse cx="90" cy="50" rx="4" ry="7"/></g></g>
  <path d="M69 63h8l-4 5zM73 68v4" fill="#e8704f"/>`,
  'class="cat"',
);

const window = (x, y, lit) => `<path d="M${x} ${y}h16v22h-16z" fill="${lit ? "#ffd25e" : "#1f3742"}" stroke="none"/>`;
const building = (x, top, width, windows) => `<path d="M${x} ${top}h${width}V400h-${width}z" fill="#27454f" stroke="none"/>${windows.map(([dx, dy, lit]) => window(x + dx, top + dy, lit)).join("")}`;

export const street = drawing(
  "0 0 1600 400",
  `<g class="sky" fill="#fff4dc" stroke="none"><circle cx="742" cy="44" r="32"/><g fill="#e6d6b4"><circle cx="732" cy="36" r="6"/><circle cx="752" cy="54" r="8"/></g><circle cx="795" cy="96" r="2"/><circle cx="1390" cy="60" r="2.5"/><circle cx="1500" cy="40" r="2"/><circle cx="1570" cy="96" r="2.5"/></g>
  ${building(0, 170, 150, [[24, 30], [64, 30], [104, 30], [24, 76], [64, 76], [104, 76], [24, 122], [104, 122]])}${building(170, 110, 120, [[22, 30], [72, 30], [22, 76], [72, 76], [22, 122], [72, 122]])}${building(310, 210, 190, [[30, 30], [84, 30], [138, 30], [30, 76], [138, 76]])}${building(1130, 190, 140, [[26, 30, 1], [88, 30], [26, 76], [88, 76, 1]])}${building(1290, 140, 130, [[24, 30], [78, 30], [24, 76, 1], [78, 76], [78, 122, 1]])}${building(1440, 200, 160, [[28, 30, 1], [72, 30], [116, 30, 1], [72, 76]])}`,
  'preserveAspectRatio="xMidYMax slice" class="street"',
);

const stripes = Array.from({ length: 9 }, (_, i) => `<path d="M${40 + i * 60} 120h60v42a30 22 0 0 1-60 0z" fill="${i % 2 ? "#fff4dc" : "#e8704f"}"/>`).join("");
const small = (name, x) => `<g transform="translate(${x} 262) scale(.58)">${products[name]}</g>`;

/** The front of the shop. `.glow` is everything that's only there while the shop is doing fine. */
export const storefront = drawing(
  "0 0 620 430",
  `<path d="M60 90h500v330H60z" fill="#2f6f5a"/><path d="M44 30h532v92H44z" fill="#1e2b2e"/>
  <g class="sign" font-family="system-ui, sans-serif" font-weight="900" font-size="54" text-anchor="middle" stroke="none"><text x="310" y="95" textLength="470" lengthAdjust="spacingAndGlyphs">CORNER SHOP</text></g>
  <path d="M90 196h286v150H90z" fill="#183038"/><path class="glow" d="M92 198h282v146H92z" fill="#ffe39a" stroke="none"/>
  <g class="glow">${small("noodles", 98)}${small("umbrella", 156)}${small("water", 300)}</g><path d="M90 332h286v16H90z" fill="#ddae74"/>
  <a href="/products" class="door" aria-hidden="true" tabindex="-1"><path d="M412 190h112v230H412z" fill="#183038"/><path class="glow" d="M414 192h108v226H414z" fill="#ffe39a" stroke="none"/><g class="leaf"><path d="M412 190h112v230H412zM430 208h76v118h-76z" fill="#e8704f" fill-rule="evenodd"/><path d="M446 246h44v24h-44zM468 246l-12-16M468 246l12-16" fill="#fff4dc"/><text x="468" y="264" font-size="13" font-weight="800" text-anchor="middle" stroke="none" fill="#1e2b2e" font-family="system-ui, sans-serif" class="plate">OPEN</text><circle cx="506" cy="350" r="6" fill="#ffd25e"/></g></a>
  ${stripes}<path d="M40 120h540" stroke-width="6"/><path d="M60 360h330v60H60z" fill="#275e4c"/><path d="M84 376h120v28H84zM224 376h146v28H224z" fill="#2f6f5a"/>`,
  'class="storefront"',
);
