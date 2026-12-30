const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const appConfig = readJson('app.json');
const { dishes } = require('../utils/menu');

function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));
}

function assertFile(relativePath) {
  const absolutePath = path.join(root, relativePath);
  if (!fs.existsSync(absolutePath) || fs.statSync(absolutePath).size === 0) {
    throw new Error(`Missing or empty file: ${relativePath}`);
  }
}

function collectFiles(directory, extension) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') {
        return [];
      }
      return collectFiles(absolutePath, extension);
    }
    return entry.name.endsWith(extension) ? [absolutePath] : [];
  });
}

[
  'app.js',
  'app.wxss',
  'sitemap.json',
  'project.config.json',
  ...appConfig.pages.flatMap((page) => ['.js', '.json', '.wxml', '.wxss'].map((extension) => `${page}${extension}`))
].forEach(assertFile);

const referencedImages = new Set(dishes.map((dish) => dish.image.replace(/^\//, '')));
referencedImages.forEach(assertFile);

const javascriptFiles = collectFiles(root, '.js').filter((file) => (
  !file.includes(`${path.sep}node_modules${path.sep}`) && !file.includes(`${path.sep}.git${path.sep}`)
));

javascriptFiles.forEach((file) => {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`JavaScript syntax check failed for ${path.relative(root, file)}:\n${result.stderr}`);
  }
});

readJson('sitemap.json');
readJson('project.config.json');
appConfig.pages.forEach((page) => readJson(`${page}.json`));

console.log(`Validated ${appConfig.pages.length} pages, ${dishes.length} dishes, ${referencedImages.size} local images and ${javascriptFiles.length} JavaScript files.`);
