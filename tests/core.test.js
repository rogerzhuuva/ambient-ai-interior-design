// 核心逻辑的测试。运行：npm test（需要 Node 20 或更新，不装任何依赖）
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const C = require('../app/core.js');
const SAMPLE = JSON.parse(fs.readFileSync(path.join(__dirname, '../app/data/devices.json'), 'utf8'));
const table = s => C.tableToProject(C.parseTable(s));
const HEAD = '名称,房间,类别,智能级别';

test('样板数据：每台设备的房间、类别、级别都合法，编号不重复，坐标在所属房间内', () => {
  const ids = new Set(), box = Object.fromEntries(C.ROOMS.map(r => [r[0], r.slice(2)]));
  for (const d of SAMPLE.devices) {
    assert.ok(C.ROOM_NAME[d.room] && C.CATS[d.category] && C.AI[d.ai], d.id);
    assert.ok(!ids.has(d.id), '重复 ' + d.id); ids.add(d.id);
    const [x0, y0, x1, y1] = box[d.room];
    for (const [x, y] of d.shape === 'line' ? [[d.x, d.y], [d.x2, d.y2]] : [[d.x, d.y]])
      assert.ok(x >= x0 - 1e-6 && x <= x1 + 1e-6 && y >= y0 - 1e-6 && y <= y1 + 1e-6, `${d.id} 不在 ${d.room} 内`);
  }
  assert.equal(SAMPLE.devices.length, 182);
});

test('样板数据经过核对函数后一项不少', () => {
  const s = C.sanitize(SAMPLE);
  assert.equal(s.devices.length, SAMPLE.devices.length); assert.equal(s.quote_extra.length, SAMPLE.quote_extra.length);
});

test('导出成表格再导入，得到同一个项目', () => {
  const r = table(C.projectToCsv(SAMPLE));
  assert.deepEqual(r.errors, []); assert.deepEqual(r.warnings, []);
  assert.deepEqual(C.sanitize(r.project), C.sanitize(SAMPLE));
});

test('报价：样板的计入合计和按分期的合计', () => {
  const rows = C.aggregateQuote(SAMPLE);
  assert.equal(C.quoteTotal(rows), 202270);
  assert.equal([1, 2, 3].reduce((s, p) => s + C.quoteTotal(rows, r => r.inc && r.phase === p), 0), 202270);
  assert.equal(C.quoteTotal(rows, r => !r.inc), 181830);
});

test('报价：改过的数量、单价、是否计入生效；乱填的改动被忽略', () => {
  const rows = C.aggregateQuote(SAMPLE), k = rows[0].key, base = rows[0].qty * rows[0].price;
  const a = C.aggregateQuote(SAMPLE, {[k]: {qty: 0}}); assert.equal(C.quoteTotal(a), 202270 - base);
  const b = C.aggregateQuote(SAMPLE, {[k]: {inc: false}}); assert.equal(C.quoteTotal(b), 202270 - base);
  const c = C.aggregateQuote(SAMPLE, {[k]: {qty: -3, price: 'abc', inc: 'no'}, nope: 1});
  assert.equal(c[0].qty, 0); assert.equal(c[0].price, rows[0].price); assert.equal(c[0].inc, true);
});

test('表格解析：引号里的逗号和换行、成对引号、表头前的标记、制表符分隔、空行', () => {
  assert.deepEqual(C.parseTable('\ufeffa,b\r\n"x,1","说""好"""\r\n\r\n"两\n行",z\n'), [['a', 'b'], ['x,1', '说"好"'], ['两\n行', 'z']]);
  assert.deepEqual(C.parseTable('a\tb\n1,5\t2'), [['a', 'b'], ['1,5', '2']]);
});

test('导入：中文名和英文键都认；没编号自动编；没坐标给提醒但能导入', () => {
  const r = table(`${HEAD}\n筒灯,客厅,灯光,不智能\n音箱,living,audio,interface`);
  assert.deepEqual(r.errors, []); assert.equal(r.warnings.length, 2);
  assert.deepEqual(r.project.devices.map(d => [d.id, d.room, d.category, d.ai, d.x, d.shape]), [['导-1', 'living', 'light', 'manual', null, 'point'], ['导-2', 'living', 'audio', 'interface', null, 'point']]);
});

test('导入：填了终点坐标就是一条线；只有报价没有名称的行算额外分项', () => {
  const r = table(`${HEAD},横坐标,纵坐标,终点横坐标,终点纵坐标,报价分组,报价分项,数量,单价,分期,计入\n灯带,客厅,灯光,接入,3.5,1,6.5,1,灯,灯带,2,300,二期,否\n,,,,,,,,调试,系统调试,1,5000,3,`);
  assert.deepEqual(r.errors, []);
  const d = r.project.devices[0]; assert.equal(d.shape, 'line'); assert.equal(d.x2, 6.5);
  assert.deepEqual(d.quote, {group: '灯', item: '灯带', qty: 2, unit: '项', unit_price: 300, phase: 2, included: false});
  assert.equal(r.project.quote_extra[0].item, '系统调试'); assert.equal(r.project.quote_extra[0].phase, 3);
});

test('导入：每种填错都指到行号，并且一处错就整张不导入', () => {
  const cases = [
    ['灯,书房,灯光,接入', /第 2 行：房间"书房"不认识/], ['灯,客厅,吊灯,接入', /类别"吊灯"不认识/], ['灯,客厅,灯光,全自动', /智能级别"全自动"不认识/],
    ['灯,客厅,灯光,接入\n灯2,客厅,灯光,接入', null]];
  for (const [body, re] of cases) { const r = table(`${HEAD}\n${body}`); if (re) assert.match(r.errors.join('\n'), re); else assert.deepEqual(r.errors, []); }
  const e = s => table(s).errors.join('\n');
  assert.match(e(`编号,${HEAD}\nA,灯,客厅,灯光,接入\nA,灯,客厅,灯光,接入`), /第 3 行：编号"A"和前面的行重复/);
  assert.match(e(`${HEAD},横坐标,纵坐标\n灯,客厅,灯光,接入,abc,1`), /坐标里有不是数字/);
  assert.match(e(`${HEAD},横坐标\n灯,客厅,灯光,接入,1`), /要么都填，要么都不填/);
  assert.match(e(`${HEAD},报价分项,单价\n灯,客厅,灯光,接入,灯,-5`), /单价"-5"/);
  assert.match(e(`${HEAD},报价分项,分期\n灯,客厅,灯光,接入,灯,4`), /分期"4"只能填/);
  assert.match(e('名称,房间\n灯,客厅'), /缺少这几列：类别、智能级别/);
  assert.match(e(''), /表格是空的/); assert.match(e(HEAD), /没有一行设备/);
});

test('核对函数：丢掉不合法的设备，剥掉不是数字的坐标，全部不合法就拒绝', () => {
  const s = C.sanitize({devices: [{id: 'a', name: 'n', room: 'living', category: 'light', ai: 'ai', x: '1', y: 2, quote: {item: 'q', qty: -1, unit_price: 'x', phase: 9}},
    {id: 'a', room: 'living', category: 'light', ai: 'ai'}, {id: 'b', room: 'nowhere', category: 'light', ai: 'ai'}, null], quote_extra: [{item: ''}, 'x', {item: 'ok'}]});
  assert.equal(s.devices.length, 1); assert.equal(s.devices[0].x, null); assert.equal(s.devices[0].y, null);
  assert.deepEqual(s.devices[0].quote, {group: '未分组', item: 'q', qty: 0, unit: '项', unit_price: 0, phase: 1, included: true, note: ''});
  assert.equal(s.quote_extra.length, 1);
  for (const bad of [null, {}, {devices: []}, {devices: [{id: 'x'}]}, {devices: 'x'}]) assert.throws(() => C.sanitize(bad));
});

test('分享链接：压进去再解出来是同一个项目，样板压缩后不超过 30 KB；坏链接被拒绝', async () => {
  const obj = {v: 1, name: '测试', devices: SAMPLE.devices, quote_extra: SAMPLE.quote_extra, ov: {}};
  const s = await C.pack(obj);
  assert.match(s, /^z\.[A-Za-z0-9_-]+$/); assert.ok(s.length < 30000, '长度 ' + s.length);
  assert.deepEqual(C.sanitize(await C.unpack(s)), C.sanitize(obj));
  for (const bad of ['z.AAAA', 'z.' + s.slice(40), 'j.e30x']) await assert.rejects(async () => C.sanitize(await C.unpack(bad)));
});

test('光的规则：正午离窗越远补得越多，天黑以后色温变低，深夜全部很暗', () => {
  const noon = C.levels(12), eve = C.levels(20), night = C.levels(22.9);
  assert.ok(noon.lv.win <= noon.lv.mid && noon.lv.mid <= noon.lv.deep, JSON.stringify(noon.lv));
  assert.ok(eve.K < noon.K); for (const k in night.lv) if (k !== 'low') assert.ok(night.lv[k] <= 0.12, k + ' ' + night.lv[k]); // low 是夜里的低位引路灯，本来就亮着
});

test('户型：房间表解析、填错的报错、换了户型之后按新房间校验和提醒', () => {
  const r = C.parseRooms('名称,左,下,右,上\n客厅, 0, 0, 4.2, 5.1\n书房,4.2,0,7,3,北向房间');
  assert.deepEqual(r.errors, []); assert.deepEqual(r.plan.rooms, [['客厅', '客厅', 0, 0, 4.2, 5.1, 'mid'], ['书房', '书房', 4.2, 0, 7, 3, 'north']]);
  assert.deepEqual(C.planBox(r.plan), [0, 0, 7, 5.1]);
  const e = s => C.parseRooms(s).errors.join('\n');
  assert.match(e('客厅,0,0,4'), /要填四个数/); assert.match(e('客厅,4,0,0,5'), /"右"要大于"左"/); assert.match(e('a,0,0,1,1\na,0,0,1,1'), /重复/);
  assert.match(e('客厅,0,0,4200,5100'), /单位应该是米/); assert.match(e(''), /房间表是空的/);
  const t = C.tableToProject(C.parseTable(`${HEAD},横坐标,纵坐标\n灯,书房,灯光,接入,5,1\n灯2,书房,灯光,接入,1,1\n灯3,主卧,灯光,接入,1,1`), r.plan);
  assert.match(t.errors.join(), /第 4 行：房间"主卧"不认识。可填：客厅、书房/);
  const ok = C.tableToProject(C.parseTable(`${HEAD},横坐标,纵坐标\n灯,书房,灯光,接入,5,1\n灯2,书房,灯光,接入,1,1`), r.plan);
  assert.deepEqual(ok.errors, []); assert.match(ok.warnings.join(), /1 台设备的坐标不在它所属的房间里（导-2）/);
  const s = C.sanitize(ok.project); assert.equal(s.plan.rooms.length, 2); assert.equal(s.devices.length, 2);
  assert.deepEqual(C.sanitize(C.tableToProject(C.parseTable(C.projectToCsv(s)), s.plan).project), s);
  for (const bad of [{rooms: []}, {rooms: [['a', 'a', 0, 0, 0, 1]]}, {rooms: [['a', 'a', 0, 0, '1', 1]]}, {rooms: 'x'}]) assert.throws(() => C.sanitizePlan(bad));
});

test('文件解码：表格软件存成 GBK 的文件和 UTF-8 的文件都能读对', () => {
  const gbk = fs.readFileSync(path.join(__dirname, 'fixtures/gbk.csv'));
  assert.throws(() => new TextDecoder('utf-8', {fatal: true}).decode(gbk)); // 确认这份样例真的不是 UTF-8
  const r = table(C.decodeBytes(gbk)); assert.deepEqual(r.errors, []);
  assert.deepEqual(r.project.devices.map(d => [d.name, d.room, d.ai]), [['客厅主灯', 'living', 'manual'], ['玄关感应', 'entry', 'ai']]);
  assert.equal(C.decodeBytes(Buffer.from('名称,房间', 'utf8')), '名称,房间');
});

test('折扣和税点：先折扣再计税；乱填的百分比被夹在 0 到 100', () => {
  assert.deepEqual(C.quoteFinal(100000, {disc: 10, tax: 6}), {sub: 100000, discPct: 10, disc: 10000, taxPct: 6, tax: 5400, due: 95400});
  assert.equal(C.quoteFinal(1000).due, 1000); assert.equal(C.quoteFinal(1000, {disc: 150, tax: -5}).due, 0); assert.equal(C.quoteFinal(1000, {disc: 'x'}).due, 1000);
});

test('报价导出：带项目名、每组小计、合计、折扣和应付', () => {
  const rows = C.aggregateQuote(SAMPLE), csv = C.quoteToCsv('甲 "项目"', rows, {disc: 10}), lines = C.parseTable(csv);
  assert.equal(lines[0][0], '甲 "项目" 分项报价');
  const subs = lines.filter(l => / 小计（计入的）$/.test(l[0])); assert.equal(subs.length, new Set(rows.map(r => r.group)).size);
  assert.equal(subs.reduce((s, l) => s + +l[6], 0), 202270);
  const get = k => lines.find(l => l[0] === k); assert.equal(+get('计入合计')[6], 202270); assert.equal(+get('折扣 10%')[6], -20227); assert.equal(+get('应付')[6], 182043);
  assert.equal(C.parseTable(C.quoteToCsv('x', rows)).some(l => l[0] === '应付'), false);
});
