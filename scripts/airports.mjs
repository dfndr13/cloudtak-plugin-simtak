// Writes server/airports.ts from the OurAirports list (public domain):
//   node scripts/airports.mjs airports.csv
// Get the file from https://davidmegginson.github.io/ourairports-data/airports.csv
import fs from 'node:fs';
import zlib from 'node:zlib';

const rows = [];
let row = [], cell = '', quoted = false;
const text = fs.readFileSync(process.argv[2], 'utf8');
for (let i = 0; i < text.length; i++) {
  const c = text[i];
  if (quoted) {
    if (c !== '"') cell += c;
    else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
  } else if (c === '"') quoted = true;
  else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
}
const at = (name) => rows[0].indexOf(name);
const [type, lat, lon, name] = ['type', 'latitude_deg', 'longitude_deg', 'name'].map(at);
const KINDS = { heliport: 'h', small_airport: 'a', medium_airport: 'a', large_airport: 'a' };
const lines = rows.slice(1).filter((r) => KINDS[r[type]]).map((r) => [KINDS[r[type]], Number(r[lat]).toFixed(4), Number(r[lon]).toFixed(4), r[name].replace(/\s+/g, ' ').trim()].join('\t'));
const packed = zlib.deflateRawSync(lines.join('\n'), { level: 9 }).toString('base64');
fs.writeFileSync(new URL('../server/airports.ts', import.meta.url), `// Made by scripts/airports.mjs from the OurAirports list (public domain, https://ourairports.com/data/)
/** Airports (a) and helipads (h), one per line: kind, latitude, longitude, name. Deflated, base64 */
export const AIRPORTS = ${JSON.stringify(packed)};
`);
console.log(`server/airports.ts: ${lines.length} airports and helipads, ${Math.round(packed.length / 1024)} KB`);
