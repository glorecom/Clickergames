import { build } from "esbuild";
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import sharp from "sharp";
const out = "outputs/pages";
await mkdir(out, { recursive: true });
await build({
  entryPoints: ["scripts/pages/entry.tsx"],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2022", "safari16"],
  define: { "process.env.NODE_ENV": '"production"' },
  minify: true,
  legalComments: "eof",
  jsx: "automatic",
  outfile: out + "/chat.js",
});
const css = (await readFile("app/globals.css", "utf8")).replaceAll(
  'url("/pattern.svg")',
  'url("./pattern.svg")',
);
await writeFile(out + "/ui.css", css);
const version = createHash("sha256")
  .update(await readFile(out + "/chat.js"))
  .update(css)
  .digest("hex")
  .slice(0, 12);
await writeFile(
  out + "/index.html",
  (await readFile("scripts/pages/index.html", "utf8")).replaceAll(
    "VERSION",
    version,
  ),
);
await Promise.all(
  ["pattern.svg", "favicon.svg"].map((f) =>
    copyFile("public/" + f, out + "/" + f),
  ),
);
await sharp("public/favicon.svg", { density: 320 })
  .resize(154, 154)
  .extend({ top: 13, left: 13, right: 13, bottom: 13, background: "white" })
  .flatten({ background: "white" })
  .png()
  .toFile(out + "/icon.png");
