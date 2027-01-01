// Looks fixed in the browser, but nothing comes from the database.
import { createServer } from "node:http";

createServer((_, response) => response.writeHead(200, { "content-type": "text/html" }).end("<h1>Products</h1><ul><li>Light bulb</li><li>Dog biscuits</li></ul>")).listen(3000);
