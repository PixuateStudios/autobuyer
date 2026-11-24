import fs from "fs";

const s = fs.readFileSync("assets/icons/company/carloop.svg", "utf8");
const paths = [...s.matchAll(/<path d="([^"]+)" fill="([^"]+)"/g)].map((m) => ({
  d: m[1],
  fill: m[2],
}));

const letters = [
  { id: "C", paths: [paths[3]] },
  { id: "A", paths: [paths[2]] },
  { id: "R", paths: [paths[5]] },
  { id: "L", paths: [paths[4]] },
  { id: "OO", paths: [paths[0]] },
  { id: "P", paths: [paths[1], paths[6], paths[7]] },
];

const out = `export const CARLOOP_VIEWBOX = { w: 1466, h: 359 };

export const CARLOOP_LETTERS: { id: string; paths: { d: string; fill: string }[] }[] = ${JSON.stringify(letters, null, 2)};
`;

fs.writeFileSync("lib/carloopLetters.ts", out);
console.log("wrote", letters.map((l) => l.id).join(""));
