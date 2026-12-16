// Copies the built app (dist/) into the site folder as cfo/, so deploy_site.sh
// uploads it to virtuse.com/cfo/ like any other page. Run through `npm run site`.
// Old hashed assets are removed; deploy_site.sh deletes them on the server too.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, '..', 'dist');
const site = path.join(here, '..', '..', 'Kimi_Agent_Virtuse%20MiCA%20Partners', 'cfo');
if (!existsSync(path.join(dist, 'index.html'))) throw new Error('dist/ is missing: run the build first');
mkdirSync(site, { recursive: true });
rmSync(path.join(site, 'assets'), { recursive: true, force: true });
for (const name of readdirSync(dist)) cpSync(path.join(dist, name), path.join(site, name), { recursive: true });
// PWA: give the service worker this build's id (hash of index.html, which names the hashed assets),
// so installed apps fetch the new files and drop the old cache after each release.
const build = createHash('sha256').update(readFileSync(path.join(dist, 'index.html'))).digest('hex').slice(0, 12);
const sw = path.join(site, 'sw.js');
writeFileSync(sw, readFileSync(sw, 'utf8').replace(/__BUILD__/g, build));
console.log('service worker build id', build);
console.log('cfo/ in the site folder now holds:', readdirSync(site).join(', '));
