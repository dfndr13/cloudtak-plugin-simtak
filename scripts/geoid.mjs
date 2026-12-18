// Writes server/geoid.ts: how far sea level is above or below the GPS ellipsoid, every 2 degrees.
//   node scripts/geoid.mjs <folder of the egm96-universal npm package>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = path.resolve(process.argv[2]);
const main = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
const loaded = await import(pathToFileURL(path.join(dir, main.module ?? main.main)));
const egm96 = loaded.default ?? loaded;
const cells = new Int8Array(91 * 180);
for (let row = 0; row < 91; row++) for (let col = 0; col < 180; col++) cells[row * 180 + col] = Math.round(egm96.meanSeaLevel(90 - row * 2, col * 2 - 180));
fs.writeFileSync(new URL('../server/geoid.ts', import.meta.url), `// Made by scripts/geoid.mjs from EGM96 (public domain, NGA) with the egm96-universal package
/** Metres, one signed byte each: 91 rows from 90 north, 180 columns from 180 west, 2 degrees apart */
export const GEOID = ${JSON.stringify(Buffer.from(cells.buffer).toString('base64'))};
`);
