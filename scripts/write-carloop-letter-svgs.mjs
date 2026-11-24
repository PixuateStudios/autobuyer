import fs from "fs";

const src = fs.readFileSync("lib/carloopLetters.ts", "utf8");
const json = src.slice(src.indexOf("= [") + 2).replace(/;\s*$/, "");
const letters = Function(`return ${json}`)();

const dir = "assets/icons/company/letters";
fs.mkdirSync(dir, { recursive: true });

for (const letter of letters) {
  const paths = letter.paths.map((p) => `<path d="${p.d}" fill="${p.fill}"/>`).join("");
  const svg = `<svg width="1466" height="359" viewBox="0 0 1466 359" fill="none" xmlns="http://www.w3.org/2000/svg">${paths}</svg>\n`;
  fs.writeFileSync(`${dir}/${letter.id}.svg`, svg);
}

console.log("wrote", letters.map((l) => l.id).join(", "));
