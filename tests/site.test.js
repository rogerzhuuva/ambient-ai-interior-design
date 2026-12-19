// 发布内容的完整性：网页引用的文件都在，时间轴的图一张不缺。
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const APP = path.join(__dirname, '../app'), read = f => fs.readFileSync(path.join(APP, f), 'utf8'), has = f => fs.existsSync(path.join(APP, f));

test('首页引用的脚本、样式、图标都存在，脚本的加载顺序是 核心 → 页面 → 项目', () => {
  const html = read('index.html'), refs = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m => m[1]);
  assert.ok(refs.length >= 5); for (const r of refs) assert.ok(has(r), '缺文件 ' + r);
  assert.deepEqual([...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]), ['core.js', 'app.js', 'project.js']);
});

test('脚本里写到的图片都存在；一天的时间轴图数量和代码里的张数一致', () => {
  const js = read('core.js') + read('app.js') + read('project.js');
  for (const m of js.matchAll(/assets\/[\w\-./]+\.(?:jpg|png|svg)/g)) assert.ok(has(m[0]), '缺图 ' + m[0]);
  const n = +js.match(/DAY_N = (\d+)/)[1];
  for (let i = 1; i <= n; i++) assert.ok(has(`assets/day/${String(i).padStart(3, '0')}.jpg`), '缺第 ' + i + ' 张');
  assert.equal(fs.readdirSync(path.join(APP, 'assets/day')).filter(f => f.endsWith('.jpg')).length, n);
});

test('页脚的版本号和 package.json 一致；发布目录里没有超过 1 MB 的文件', () => {
  const v = require('../package.json').version; assert.ok(read('index.html').includes(`原型 ${v} `), '页脚版本应为 ' + v);
  const walk = d => fs.readdirSync(d, {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  for (const f of walk(APP)) assert.ok(fs.statSync(f).size < 1e6, f + ' 太大');
});
