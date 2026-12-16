import { readFile, writeFile } from 'node:fs/promises';
import { geography, warm } from './kuda-catalog.mjs';
const file = 'src/data/kuda.json';
if (process.argv.includes('--geography')) {
  const countries = await geography();
  await writeFile(file, JSON.stringify(countries, null, 1) + '\n');
}
await warm(JSON.parse(await readFile(file, 'utf8')));
