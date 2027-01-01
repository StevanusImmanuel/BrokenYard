// Makes the styles smaller, so pages load faster. Needed once, before the shop opens.
import { mkdir, readFile, writeFile } from "node:fs/promises";

// Real build tools leave things like this behind too.
await mkdir(".cache", { recursive: true });
await writeFile(".cache/build-cache", Buffer.alloc(60 * 1024 * 1024, 1));

const styles = await readFile("public/style.css", "utf8");
await mkdir("built", { recursive: true });
await writeFile("built/style.css", `/* built */${styles.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ")}`);
console.log("Built the styles");
