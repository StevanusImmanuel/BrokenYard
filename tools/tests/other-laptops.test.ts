// What Docker Desktop does differently from Docker on a server. Needs Docker and port 8080.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { docker, download, SESSION, type Laptop } from "./laptop.ts";

let laptop: Laptop;
const start = async (folder: string) => {
  laptop = await download(folder);
  const started = laptop.yard(`start --session ${SESSION}`);
  expect(started, started.output).toMatchObject({ status: 0 });
};
afterEach(() => void laptop?.yard("clean"));

test("building again removes the image in use, and case 12 still sees how big it is", async () => {
  await start("12-image-got-too-big");
  const image = docker("inspect", "--format", "{{.Image}}", "brokenyard-12-shop-1");
  const built = laptop.run("docker", { args: ["compose", "build", "--provenance=true", "shop"] });
  expect(built.status, built.output).toBe(0);
  expect(laptop.run("docker", { args: ["image", "inspect", image] }).status).not.toBe(0);

  const { status, output } = laptop.yard("check");
  expect(status, output).toBe(1);
  expect(output).toContain("✘ The image is too big");
});

test("the shop says the name is wrong, even when looking it up takes ages", async () => {
  await start("14-shop-and-database-cant-see-each-other");
  const image = docker("inspect", "--format", "{{.Config.Image}}", "brokenyard-14-shop-1");
  docker("run", "--detach", "--rm", "--name", "never-answers", "--network", "brokenyard-14_front", "--user", "root", image, "node", "-e", 'require("node:dgram").createSocket("udp4").bind(53)');
  try {
    const address = docker("inspect", "--format", '{{(index .NetworkSettings.Networks "brokenyard-14_front").IPAddress}}', "never-answers");
    writeFileSync(join(laptop.home, "slow.yml"), `services:\n  shop:\n    dns: ${address}\n`);
    laptop.run("docker", { args: ["compose", "-f", "docker-compose.yml", "-f", "slow.yml", "up", "--detach", "--wait", "shop"] });
    await fetch("http://localhost:8080/products");
    expect(laptop.run("docker", { args: ["logs", "brokenyard-14-shop-1"] }).output).toContain("timed out, there's nothing with the name db");
  } finally {
    docker("rm", "--force", "never-answers");
  }
});
