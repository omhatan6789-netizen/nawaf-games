import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = process.cwd();
const archive = path.join(root,"imports","telegram-keyboard-addon.zip");
const temp = path.join(root,".tmp-keyboard-addon");
const source = path.join(temp,"telegram-keyboard-addon");
const destination = path.join(root,"src","games","assets","keyboard");
if (!fs.existsSync(archive)) throw new Error("Missing imports/telegram-keyboard-addon.zip");
fs.rmSync(temp,{recursive:true,force:true});
execFileSync("unzip",["-q","-o",archive,"-d",temp]);
if (!fs.existsSync(path.join(source,"words.json")) || !fs.existsSync(path.join(source,"images"))) {
  throw new Error("Keyboard addon archive is missing words.json or images/");
}
fs.rmSync(destination,{recursive:true,force:true});
fs.mkdirSync(destination,{recursive:true});
fs.copyFileSync(path.join(source,"words.json"),path.join(destination,"words.json"));
fs.cpSync(path.join(source,"images"),path.join(destination,"images"),{recursive:true});
const words=JSON.parse(fs.readFileSync(path.join(destination,"words.json"),"utf8"));
const imageCount=fs.readdirSync(path.join(destination,"images")).filter(f=>f.endsWith(".png")).length;
if (words.length!==imageCount) throw new Error(`Keyboard assets mismatch: ${words.length} words, ${imageCount} images`);
fs.rmSync(temp,{recursive:true,force:true});
console.log(`Prepared keyboard game assets: ${words.length} words and ${imageCount} images.`);
