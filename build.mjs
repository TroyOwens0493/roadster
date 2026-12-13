import { readFileSync, writeFileSync } from 'node:fs';
const read = (file) => readFileSync('src/' + file, 'utf8');
const uri = (file, type) => 'data:' + type + ';base64,' + readFileSync('src/' + file).toString('base64');
const fonts = [500, 600, 700]
  .map(
    (w) =>
      '@font-face{font-family:Barlow;font-weight:' +
      w +
      ';src:url(' +
      uri('barlow-latin-' + w + '-normal.woff2', 'font/woff2') +
      ') format("woff2")}',
  )
  .join('\n');
const js = ['frame', 'scene', 'car', 'course', 'physics', 'game', 'loop']
  .map((name) => read(name + '.js'))
  .join('\n');
writeFileSync(
  'index.html',
  read('shell.html')
    .replace(
      '<script src="./three.min.js"></script>',
      () => '<script>' + readFileSync('three.min.js', 'utf8') + '</script>',
    )
    .replace(
      '</body>',
      () =>
        '<!--\n' +
        ['Three', 'Barlow'].map((n) => readFileSync(n + '-LICENSE.txt', 'utf8')).join('\n') +
        '\n-->\n</body>',
    )
    .replace('/*css*/', () => fonts + read('ui.css'))
    .replace('/*js*/', () => js.replace('SKY_DATA', uri('dusk.webp', 'image/webp'))),
);
