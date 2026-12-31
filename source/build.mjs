import { build } from 'esbuild'; import { readFileSync as r, writeFileSync } from 'fs';
const o = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'chrome100', write: false, legalComments: 'none' });
const js = o.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const font = r('node_modules/@fontsource/permanent-marker/files/permanent-marker-latin-400-normal.woff2').toString('base64');
const css = r('src/style.css', 'utf8').replace('__FONT__', font);
const credit = '<!-- Doodle Derby. Uses three.js (MIT License, copyright three.js authors) and the Permanent Marker font (Apache License 2.0, by Font Diner). -->';
const html = r('src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js).replace('<head>', () => '<head>\n' + credit);
const songs = ['extreme-racing', 'game-on', 'iron-electric'].map((n, i) => `<script type="text/plain" id="song${i}">${r(`music/${n}.mp3`).toString('base64')}</script>`).join('\n');
writeFileSync('doodle-derby.html', html.replace('<!--SONGS-->', () => songs)); console.log(((html.length + songs.length) / 1024).toFixed(0) + ' KB');
