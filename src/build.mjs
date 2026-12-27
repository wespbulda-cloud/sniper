import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['main.js'], bundle: true, minify: true, write: false, format: 'iife', target: ['safari14', 'chrome90'], legalComments: 'none', supported: { destructuring: true } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', fs.readFileSync('index.src.html', 'utf8').replace('/*BUNDLE*/', () => js));
console.log(fs.statSync('dist/index.html').size);
