const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const webDir = path.join(root, 'www');
const requiredFiles = [
  'index.html',
  'manifest.json',
  'sw.js',
  'icon-192.png',
  'icon-512.png'
];

fs.rmSync(webDir, { recursive: true, force: true });
fs.mkdirSync(webDir, { recursive: true });

for (const file of requiredFiles) {
  const source = path.join(root, file);
  if (!fs.existsSync(source)) {
    throw new Error('Required web app file is missing: ' + file);
  }
  fs.copyFileSync(source, path.join(webDir, file));
}

console.log('Prepared Android web assets in www/.');
