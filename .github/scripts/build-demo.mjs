// Сборка публичной демо-сборки NEON TANK 3D из исходного (закрытого) репозитория.
// Запускается один раз в GitHub Actions, пока исходный репозиторий ещё публичный.
// В публичный репозиторий попадают только обфусцированный index.html, библиотеки и музыка.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const JavaScriptObfuscator = require('javascript-obfuscator');

const SRC = 'https://raw.githubusercontent.com/r1aven15/neon-tank-3d/main/';

async function download(url, dest) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Не удалось скачать ' + url + ': HTTP ' + res.status);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  console.log('Скачано:', dest, fs.statSync(dest).size);
}

async function main() {
  if (fs.existsSync('index.html')) {
    console.log('index.html уже есть — сборка не нужна.');
    return;
  }

  const res = await fetch(SRC + 'index.html');
  if (!res.ok) throw new Error('Не удалось скачать исходный index.html: HTTP ' + res.status);
  const html = await res.text();

  const re = /<script>([\s\S]*?)<\/script>/g;
  const scripts = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    scripts.push({ start: m.index, end: m.index + m[0].length, code: m[1] });
  }
  const target = scripts.reduce((a, b) => (b.code.length > a.code.length ? b : a));
  console.log('Inline-скриптов:', scripts.length, '| размер игрового кода:', target.code.length);

  const obf = JavaScriptObfuscator.obfuscate(target.code, {
    compact: true,
    controlFlowFlattening: false,
    deadCodeInjection: false,
    debugProtection: false,
    disableConsoleOutput: false,
    identifierNamesGenerator: 'hexadecimal',
    renameGlobals: false,
    selfDefending: false,
    simplify: true,
    splitStrings: false,
    stringArray: true,
    stringArrayEncoding: ['base64'],
    stringArrayThreshold: 0.65,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    transformObjectKeys: false,
    unicodeEscapeSequence: false,
    stringArrayWrappersCount: 1,
    stringArrayWrappersChainedCalls: false,
    stringArrayWrappersType: 'variable',
    stringArrayWrappersParametersMaxCount: 2,
    stringArrayIndexShift: true
  });

  const out = html.slice(0, target.start) +
    '<script>/* NEON TANK 3D — демо-сборка. Исходный код закрыт. */\n' + obf.getObfuscatedCode() + '\n</script>' +
    html.slice(target.end);

  fs.writeFileSync('index.html', out);
  console.log('index.html собран:', out.length);

  const files = [
    'three.min.js',
    'peerjs.min.js',
    'music/desert.mp3',
    'music/green.mp3',
    'music/lava.mp3',
    'music/snow.mp3',
    'music/space.mp3'
  ];
  for (const f of files) await download(SRC + f, f);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
