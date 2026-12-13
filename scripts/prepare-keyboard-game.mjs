import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const archive = path.join(root, "imports", "keyboard-game-assets.zip");
const temp = path.join(root, ".tmp-keyboard-assets");
const output = path.join(root, "src", "games", "assets", "keyboard");

if (!fs.existsSync(archive)) throw new Error("Missing imports/keyboard-game-assets.zip");
fs.rmSync(temp, { recursive: true, force: true });
fs.mkdirSync(temp, { recursive: true });
execFileSync("unzip", ["-q", "-o", archive, "-d", temp]);

const wordsPath = path.join(temp, "words.json");
const imagesPath = path.join(temp, "images");
if (!fs.existsSync(wordsPath) || !fs.existsSync(imagesPath)) {
  throw new Error("Keyboard archive must contain words.json and images/");
}
const words = JSON.parse(fs.readFileSync(wordsPath, "utf8"));
if (!Array.isArray(words) || words.length !== 379) {
  throw new Error("Expected 379 keyboard words; found " + (Array.isArray(words) ? words.length : "invalid data"));
}
for (const item of words) {
  if (!item?.id || !item?.word || !fs.existsSync(path.join(imagesPath, item.id + ".png"))) {
    throw new Error("Missing word data or matching image for " + (item?.id || "unknown"));
  }
}
const imageFiles = fs.readdirSync(imagesPath).filter(name => name.toLowerCase().endsWith(".png"));
if (imageFiles.length !== words.length) {
  throw new Error("Image count mismatch: " + imageFiles.length + " images for " + words.length + " words");
}
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
fs.copyFileSync(wordsPath, path.join(output, "words.json"));
fs.cpSync(imagesPath, path.join(output, "images"), { recursive: true });
fs.rmSync(temp, { recursive: true, force: true });
console.log("Keyboard assets prepared: " + words.length + " words and " + imageFiles.length + " images.");
