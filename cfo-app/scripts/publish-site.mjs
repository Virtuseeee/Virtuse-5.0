// Copies the built app (dist/) into the site folder as cfo/, so deploy_site.sh
// uploads it to virtuse.com/cfo/ like any other page. Run through `npm run site`.
// Old hashed assets are removed; deploy_site.sh deletes them on the server too.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, '..', 'dist');
const site = path.join(here, '..', '..', 'Kimi_Agent_Virtuse%20MiCA%20Partners', 'cfo');
if (!existsSync(path.join(dist, 'index.html'))) throw new Error('dist/ is missing: run the build first');
mkdirSync(site, { recursive: true });
rmSync(path.join(site, 'assets'), { recursive: true, force: true });
for (const name of readdirSync(dist)) cpSync(path.join(dist, name), path.join(site, name), { recursive: true });
console.log('cfo/ in the site folder now holds:', readdirSync(site).join(', '));
