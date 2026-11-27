// news-image-20261127 — entry program (Node 22, stdlib only, no network).
//
// Writes the entry image to $MAKEFUN_OUTPUT_DIR/entry.png (default /output).
// The image is drawn by render.py (kept beside the repo, not shipped) and
// checked in as entry.png; this program verifies its PNG magic bytes and
// copies it to the output directory. If entry.png is ever missing, it
// regenerates it from render.py first, so the program itself is the
// generator of the image it submits.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const src = join(here, "entry.png");

if (!existsSync(src)) {
  const candidates = [join(here, "..", "render.py"), join(here, "render.py")];
  const script = candidates.find((p) => existsSync(p));
  if (!script) {
    console.error("entry.png missing and no render.py found to regenerate it");
    process.exit(1);
  }
  const run = spawnSync("python3", [script], { encoding: "utf8" });
  if (run.status !== 0) {
    console.error("render.py failed:\n" + (run.stderr || run.stdout || ""));
    process.exit(1);
  }
}

const buf = readFileSync(src);
if (!buf.subarray(0, 8).equals(PNG_MAGIC)) {
  console.error("entry.png does not start with PNG magic bytes");
  process.exit(1);
}
// IHDR chunk: bytes 8-11 length (13), 12-15 type "IHDR", 16-19 width and
// 20-23 height as big-endian uint32. The brief requires a 1024x1024 image.
if (buf.length < 24 || buf.toString("ascii", 12, 16) !== "IHDR") {
  console.error("entry.png has no IHDR chunk");
  process.exit(1);
}
const width = buf.readUInt32BE(16);
const height = buf.readUInt32BE(20);
if (width !== 1024 || height !== 1024) {
  console.error(`entry.png is ${width}x${height}, expected 1024x1024`);
  process.exit(1);
}
if (buf.length > 1048576) {
  console.error(`entry.png is ${buf.length} bytes, over the 1 MiB limit`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
copyFileSync(src, join(outDir, "entry.png"));
console.log(`wrote ${join(outDir, "entry.png")} (${buf.length} bytes)`);
