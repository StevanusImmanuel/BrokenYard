// Product photos, kept as files in one folder. Only in cases where the shop has PHOTOS.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const folder = process.env.PHOTOS;
const types = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MAX = 5 * 1024 * 1024;
const NAME = /^\d+-[a-z\d]+\.(png|jpg|webp)$/;

/** Newest first. */
export const listPhotos = async () => (await readdir(folder)).filter((name) => NAME.test(name)).sort().reverse();

export async function readPhoto(name) {
  if (!NAME.test(name)) return undefined;
  const type = Object.keys(types).find((one) => types[one] === name.split(".")[1]);
  return { status: 200, type, body: await readFile(join(folder, name)) };
}

/** Saves the photo from the form. Gives back false when it isn't a photo. */
export async function savePhoto(request) {
  const parts = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > MAX) return false;
    parts.push(part);
  }
  const form = await new Response(Buffer.concat(parts), { headers: { "content-type": request.headers["content-type"] ?? "" } }).formData();
  const photo = form.get("photo");
  const ending = types[photo?.type];
  if (!ending || !photo.size) return false;
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ending}`;
  await writeFile(join(folder, name), Buffer.from(await photo.arrayBuffer()));
  console.log(`Saved a photo: ${join(folder, name)}`);
  return true;
}
