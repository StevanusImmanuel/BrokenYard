// Puts together what goes to Cloudflare Pages: the public pages, and the way to the Worker for the rest.
import { cpSync, rmSync, writeFileSync } from "node:fs";

const out = new URL("dist/", import.meta.url);
rmSync(out, { recursive: true, force: true });
cpSync(new URL("../web/dist/", import.meta.url), out, { recursive: true });
// These are for people who are signed in, so only the Worker hands them out.
rmSync(new URL("app/", out), { recursive: true });
rmSync(new URL("app.html", out));
cpSync(new URL("worker.js", import.meta.url), new URL("_worker.js", out));
// Anything not in here is a plain file, and those requests are free.
writeFileSync(new URL("_routes.json", out), JSON.stringify({ version: 1, include: ["/api/*", "/app", "/app/*"], exclude: [] }));
