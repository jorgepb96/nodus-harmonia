/** Application icons from the drawings in build/. The installed app keeps the light tile. */
import fs from "node:fs/promises";
import sharp from "sharp";
const png = async (from, to, size = 1024) => sharp(await fs.readFile(from), { density: 300 }).resize(size, size).png().toFile(to);
await png("build/nodus-harmonia-icon-light.svg", "build/icon.png");
await png("build/nodus-harmonia-icon-dark.svg", "build/icon-dark.png");
await png("build/nodus-harmonia-mark.svg", "build/icon-mark.png", 512);
console.log("Icons generated.");
