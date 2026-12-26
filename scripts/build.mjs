import {mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync, cpSync, rmSync} from 'node:fs';
import {example} from './demo.mjs';
import {year} from './stats.mjs';

const read = file => readFileSync('public/' + file, 'utf8');
const uri = (file, type) => `data:${type};base64,${readFileSync('public/' + file).toString('base64')}`;
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');

const file = `data/${year}.json`;
const demo = !existsSync('public/' + file);
if (demo && process.argv.includes('--production')) throw new Error('Production requires collected data.');
const users = demo ? example() : JSON.parse(read(file));
if (!Object.keys(users).length) throw new Error('Missing annual data');
const art = {};
for (const name of readdirSync('public/art')) {
  if (!demo && name.startsWith('user')) continue;
  art['art/' + name] = uri('art/' + name, 'image/png');
}
const css = read('style.css')
  .replace('art/valley.png', art['art/valley.png'])
  .replace('vendor/inter.woff2', uri('vendor/inter.woff2','font/woff2'))
  .replace('vendor/jersey.woff2', uri('vendor/jersey.woff2','font/woff2'));
delete art['art/valley.png'];

const scripts = ['vendor/qrcode.js','vendor/html-to-image.js','icons.js','app.js'];
const page = read('template.html')
  .replace('art/mark.png', art['art/mark.png'])
  .replace('<!-- styles -->', () => `<style>${css}</style>`)
  .replace('<!-- scripts -->', () => `<script>const report=${json({users, demo, art, year})};</script>\n` +
    scripts.map(file => `<script>${read(file)}\n</script>`).join('\n'));
mkdirSync('dist/data', {recursive:true});
rmSync(`dist/data/${demo ? year : 'example'}.json`, {force:true});
writeFileSync('dist/index.html', page);
writeFileSync(`dist/data/${demo ? 'example' : year}.json`, JSON.stringify(users));
const licenses = readdirSync('public/vendor').filter(f => f.endsWith('LICENSE'));
for (const f of licenses) cpSync('public/vendor/' + f, 'dist/licenses/' + f);
console.log(`Built dist/index.html (${demo ? 'demo' : 'production'}, ${Object.keys(users).length} contributors)`);
