/* 栖光 Studio 核心：不碰页面的纯逻辑（数据口径、光的规则、表格导入导出、校验、报价汇总、链接压缩）。
   浏览器里直接用 <script> 加载；测试里用 require 加载。 */
const DAY_N = 69, T0 = 6, STEP = 0.25;
const ROOMS = [
  ['living', '客厅', 3.2, 0.1, 7.0, 4.0], ['dining', '餐厅', 3.2, 4.0, 7.0, 7.2], ['entry', '玄关', 3.2, 7.2, 7.0, 8.9],
  ['master', '主卧', 0.1, 0.1, 3.0, 4.0], ['masterbath', '主卫', 0.1, 4.2, 3.0, 5.8], ['flex', '多功能房', 0.1, 6.0, 3.0, 8.9],
  ['kids', '儿童房', 7.2, 0.1, 9.9, 4.0], ['bath', '公卫', 7.2, 4.2, 9.9, 5.8], ['kitchen', '厨房', 7.2, 6.0, 9.9, 8.9],
  ['balcony', '阳台', 3.2, -1.5, 7.0, 0.0]];
const ROOM_NAME = Object.fromEntries(ROOMS.map(r => [r[0], r[1]]));
const CATS = {
  light: ['灯光', '#b98a2f'], shade: ['帘与遮阳', '#7d8a6a'], sensor: ['传感器', '#5f7f8f'], panel: ['面板与按键', '#1c1a17'],
  audio: ['音响影音', '#8a5a7a'], hvac: ['暖通', '#4f6f9f'], kitchen: ['厨房家电', '#a8643c'], water: ['卫浴用水', '#3f8f8a'],
  cleaning: ['清洁', '#8f8a5f'], safety: ['入户与安全', '#a33a2f'], network: ['网络与设备柜', '#6f6a62']};
const AI = {ai: '接入', interface: '留接口', manual: '不智能'};
const AI_NOTE = {ai: '由自动化管理', interface: '现在不自动，线和位置已留', manual: '故意保持普通设备'};
const BANDS = {win: '窗带', mid: '中带', deep: '深带', deepest: '最深带', north: '北向房间', bath: '卫生间', low: '低位引路灯'};
// 墙：[方向, 位置, 起, 止, [[洞口起, 洞口止, 是否窗]], 厚]
const WALLS = [
  ['x', 0, 0, 3.1, [[0.7, 2.5, 1]], .2], ['x', 0, 3.1, 7.1, [[3.3, 6.9, 0]], .2], ['x', 0, 7.1, 10, [[7.6, 9.5, 1]], .2],
  ['y', 3.1, -1.6, 0, [], .2], ['y', 7.1, -1.6, 0, [], .2], ['x', -1.6, 3.1, 7.1, [[3.3, 6.9, 1]], .2],
  ['x', 9, 0, 3.1, [[0.8, 2.3, 1]], .2], ['x', 9, 3.1, 7.1, [[5.8, 6.8, 0]], .2], ['x', 9, 7.1, 10, [[7.8, 9.3, 1]], .2],
  ['y', 0, 0, 9, [], .2], ['y', 10, 0, 4.1, [[1.5, 3.0, 1]], .2], ['y', 10, 4.1, 5.9, [[4.6, 5.4, 1]], .2], ['y', 10, 5.9, 9, [], .2],
  ['y', 3.1, 0, 4.1, [[3.1, 4.0, 0]], .12], ['y', 3.1, 4.1, 5.9, [], .12], ['y', 3.1, 5.9, 9, [[6.2, 7.1, 0]], .12],
  ['y', 7.1, 0, 4.1, [[3.1, 4.0, 0]], .12], ['y', 7.1, 4.1, 5.9, [[4.5, 5.3, 0]], .12], ['y', 7.1, 5.9, 9, [[6.3, 7.9, 0]], .12],
  ['x', 4.1, 0, 3.1, [[2.1, 2.9, 0]], .12], ['x', 4.1, 7.1, 10, [], .12], ['x', 5.9, 0, 3.1, [], .12], ['x', 5.9, 7.1, 10, [], .12]];
const FURN = [[3.2, .6, 3.6, 3.4], [6.05, .8, 7, 3.2], [4.7, 1.5, 5.4, 2.5], [4.65, 4.8, 5.5, 6.4], [3.2, 4.6, 3.58, 6.4], [3.2, 8.5, 5.4, 8.9],
  [.1, 1, 2.1, 2.8], [.1, 3.42, 2.4, 4], [.7, .1, 2.5, .5], [8, 2.3, 9.9, 3.3], [7.2, .6, 7.8, 1.8], [7.6, .1, 9.5, .5], [.8, 8.25, 2.3, 8.88],
  [.1, 6.1, .95, 8], [7.2, 8.35, 9.9, 8.9], [9.35, 6, 9.9, 8.35], [8.5, 6, 9.2, 6.65], [1.6, 5.3, 2.9, 5.8], [7.25, 4.2, 8.4, 4.7], [9.2, 4.2, 9.85, 4.85], [5.35, -1.45, 6.9, -.9]];

/* ---- 光的规则，与 Blender 演示脚本一致（示意） ---- */
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const sunS = t => (t > 6.25 && t < 18.25) ? Math.max(0, Math.sin(Math.PI * (t - 6.25) / 12)) : 0;
const cloud = t => 1 - 0.75 * sm(13.9, 14.2, t) * (1 - sm(15.0, 15.3, t));
const FACTOR = {win: 1, mid: .4, deep: .12, deepest: .04, north: .3, bath: .05};
const TARGET = {win: 1, mid: .5, deep: 1 / 3, deepest: 1 / 3, north: .4, bath: .25};
function levels(t) {
  const E = sunS(t) * cloud(t), out = {};
  const wEve = sm(17, 18.6, t) * (1 - sm(21.3, 22, t)), wDay = 1 - sm(17, 18.6, t);
  for (const k in FACTOR) {
    let d = Math.min(.3, Math.max(0, TARGET[k] * E - FACTOR[k] * E));
    if (k === 'deep' || k === 'deepest' || k === 'bath') d = Math.max(d, .05 * sm(6.3, 7, t));
    out[k] = d * wDay + (k === 'win' ? .06 : .09) * wEve;
  }
  const s = sunS(t); let K = t < 17 ? 2200 + 2800 * Math.min(1, s * 1.6) : 2700 - 500 * sm(21, 22, t);
  if (t >= 17 && t < 18.6) K = (2200 + 2800 * Math.min(1, s * 1.6)) * (1 - sm(17, 18.6, t)) + 2700 * sm(17, 18.6, t);
  out.low = .3 * (sm(21.3, 22, t) + (1 - sm(6, 6.6, t)));
  return {lv: out, K, E};
}
const weather = t => t < 6.25 ? '天亮前' : t >= 21.5 ? '深夜' : t >= 18.25 ? '晚上' : t >= 17 ? '黄昏' : cloud(t) < .6 ? '多云' : '晴';
const hhmm = t => { let h = Math.floor(t), m = Math.round((t - h) * 60); if (m === 60) { h++; m = 0; } return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };
function note(t) {
  if (t < 6.25) return '天亮前，环境光都关着，只有低位灯照着起夜的路。';
  if (t >= 21.5) return '深夜，环境光退场，只留床边和过道的低位灯。';
  if (t >= 18.6) return '晚上，光变低、变暖、变少。天黑以后不再假装白天。';
  if (t >= 17) return '黄昏，灯的色温跟着天色一起变暖，逐步接手。';
  if (cloud(t) < .6) return '云来了，全屋一起暗下来，深处与窗边的比例不变。灯不去抢天光的戏。';
  if (t < 9) return '早晨，天光从东面进来，深处的灯先补上一点。';
  return '白天，离窗越远补得越多；窗边的灯是关的。人感觉到的是采光好，不是灯很聪明。';
}
const kToRgb = K => { const x = Math.min(1, Math.max(0, (K - 2200) / 2800)); return `rgb(255,${Math.round(170 + 70 * x)},${Math.round(90 + 135 * x)})`; };
const pct = v => Math.round(v / .3 * 100) + '%';
const yuan = n => '¥' + Math.round(n).toLocaleString('zh-CN');
const COLS = ['编号', '名称', '房间', '类别', '智能级别', '横坐标', '纵坐标', '终点横坐标', '终点纵坐标', '光带', '怎么藏', '预留', '备注', '报价分组', '报价分项', '数量', '单位', '单价', '分期', '计入'];
const inv = o => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => [[k, k], [Array.isArray(v) ? v[0] : v, k]]));
const CAT_IN = inv(CATS), AI_IN = inv(AI), BAND_IN = inv(BANDS);
const PH_IN = {'1': 1, '2': 2, '3': 3, '一期': 1, '二期': 2, '三期': 3};
const str = (v, n = 300) => String(v ?? '').trim().slice(0, n);
const num = v => { const s = String(v ?? '').trim(); if (s === '') return null; const n = Number(s.replace(/[,，¥￥]/g, '')); return Number.isFinite(n) ? n : NaN; };

/* ---- 表格文本：逗号或制表符分隔，支持引号 ---- */
function parseTable(text) {
  text = text.replace(/^\ufeff/, '');
  const first = text.split(/\r?\n/, 1)[0], sep = first.includes('\t') ? '\t' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && cell === '') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

/* ---- 户型：样板自带一份（含墙、门窗、家具）；导入时可以用一张房间表换掉（只有房间矩形） ---- */
const ROOM_BAND = {living: 'mid', dining: 'deep', entry: 'deepest', balcony: 'win', master: 'mid', kids: 'mid', flex: 'north', kitchen: 'north', masterbath: 'bath', bath: 'bath'};
const DEFAULT_PLAN = {rooms: ROOMS.map(r => [...r, ROOM_BAND[r[0]]]), walls: WALLS, furn: FURN, south: true};
const planOf = p => (p && p.plan) || DEFAULT_PLAN;
function roomIndex(plan) {
  const name = {}, into = {}, box = {};
  plan.rooms.forEach(([id, n, x0, y0, x1, y1]) => { name[id] = n; into[id] = id; into[n] = id; box[id] = [x0, y0, x1, y1]; });
  return {name, into, box};
}
const planBox = plan => plan.rooms.reduce((b, r) => [Math.min(b[0], r[2]), Math.min(b[1], r[3]), Math.max(b[2], r[4]), Math.max(b[3], r[5])], [Infinity, Infinity, -Infinity, -Infinity]);
// 房间表：每行 名称, 左, 下, 右, 上（米，西南角为原点），第六列可选填光带
function parseRooms(text) {
  const errors = [], rooms = [], seen = new Set();
  parseTable(text).forEach((r, i) => {
    const n = str(r[0], 20), ln = i + 1; if (i === 0 && /名称|房间/.test(n)) return;
    const v = r.slice(1, 5).map(num), band = str(r[5]) ? BAND_IN[str(r[5])] : 'mid';
    if (!n) return errors.push(`房间表第 ${ln} 行：没有房间名称。`);
    if (seen.has(n)) return errors.push(`房间表第 ${ln} 行：房间"${n}"重复了。`); seen.add(n);
    if (v.length < 4 || v.some(x => x === null || Number.isNaN(x))) return errors.push(`房间表第 ${ln} 行：名称后面要填四个数，依次是左、下、右、上（米）。`);
    if (v[2] <= v[0] || v[3] <= v[1]) return errors.push(`房间表第 ${ln} 行："右"要大于"左"，"上"要大于"下"。`);
    if (v.some(x => Math.abs(x) > 500)) return errors.push(`房间表第 ${ln} 行：坐标超过 500 米，单位应该是米。`);
    if (!band || FACTOR[band] === undefined) return errors.push(`房间表第 ${ln} 行：光带"${str(r[5])}"不认识。可填：窗带、中带、深带、最深带、北向房间、卫生间，或留空。`);
    rooms.push([n, n, ...v, band]);
  });
  if (rooms.length > 60) errors.push('房间表超过 60 个房间。');
  if (!rooms.length && !errors.length) errors.push('房间表是空的。');
  return {plan: {rooms, walls: [], furn: []}, errors};
}
function sanitizePlan(pl) {
  if (!pl || !Array.isArray(pl.rooms) || !pl.rooms.length || pl.rooms.length > 60) throw new Error('户型不合法');
  const ids = new Set(), rooms = pl.rooms.map(r => {
    if (!Array.isArray(r)) throw new Error('户型不合法');
    const id = str(r[0], 20), v = r.slice(2, 6);
    if (!id || ids.has(id) || v.length < 4 || v.some(x => typeof x !== 'number' || !Number.isFinite(x) || Math.abs(x) > 500) || v[2] <= v[0] || v[3] <= v[1]) throw new Error('户型不合法');
    ids.add(id); return [id, str(r[1], 20) || id, ...v, FACTOR[r[6]] !== undefined ? r[6] : 'mid'];
  });
  return {rooms, walls: [], furn: []};
}

/* ---- 表格 → 项目。返回 {project, errors, warnings}；有 errors 就不导入 ---- */
function tableToProject(rows, plan = DEFAULT_PLAN) {
  const R = roomIndex(plan), outside = [];
  const errors = [], warnings = [], devices = [], quote_extra = [], seen = new Set();
  if (!rows.length) return {errors: ['表格是空的。'], warnings};
  const head = rows[0].map(h => h.trim()), col = Object.fromEntries(COLS.map(c => [c, head.indexOf(c)]));
  const miss = ['名称', '房间', '类别', '智能级别'].filter(c => col[c] < 0);
  if (miss.length) return {errors: [`第 1 行是表头，缺少这几列：${miss.join('、')}。请先下载模板，照模板的表头填。`], warnings};
  const unknown = head.filter(h => h && !COLS.includes(h)); if (unknown.length) warnings.push(`这几列不认识，已忽略：${unknown.join('、')}。`);
  let auto = 0, noPos = 0;
  rows.slice(1).forEach((r, i) => {
    const ln = i + 2, g = c => col[c] >= 0 ? str(r[col[c]]) : '', bad = m => errors.push(`第 ${ln} 行：${m}`);
    const qty = num(g('数量')), price = num(g('单价')), phase = g('分期') === '' ? 1 : PH_IN[g('分期')], incS = g('计入');
    let quote = null;
    if (g('报价分项')) {
      if (Number.isNaN(qty) || (qty ?? 0) < 0) bad(`数量"${g('数量')}"不是不小于 0 的数。`);
      if (Number.isNaN(price) || (price ?? 0) < 0) bad(`单价"${g('单价')}"不是不小于 0 的数。`);
      if (!phase) bad(`分期"${g('分期')}"只能填 1、2、3。`);
      if (!['', '是', '否'].includes(incS)) bad(`计入"${incS}"只能填 是 或 否。`);
      quote = {group: g('报价分组') || '未分组', item: g('报价分项'), qty: qty ?? 1, unit: g('单位') || '项', unit_price: price ?? 0, phase: phase || 1, included: incS !== '否'};
    }
    if (!g('名称')) { if (quote) quote_extra.push(Object.assign(quote, {note: g('备注')})); else bad('没有名称，也没有报价分项，不知道这一行是什么。'); return; }
    const room = R.into[g('房间')], category = CAT_IN[g('类别')], ai = AI_IN[g('智能级别')], band = g('光带') ? BAND_IN[g('光带')] : null;
    if (!room) bad(`房间"${g('房间')}"不认识。可填：${Object.values(R.name).join('、')}。`);
    if (!category) bad(`类别"${g('类别')}"不认识。可填：${Object.values(CATS).map(c => c[0]).join('、')}。`);
    if (!ai) bad(`智能级别"${g('智能级别')}"不认识。可填：${Object.values(AI).join('、')}。`);
    if (g('光带') && !band) bad(`光带"${g('光带')}"不认识。可填：${Object.values(BANDS).join('、')}，或留空。`);
    let id = g('编号'); if (!id) id = `导-${++auto}`;
    if (seen.has(id)) bad(`编号"${id}"和前面的行重复。`); seen.add(id);
    const [x, y, x2, y2] = ['横坐标', '纵坐标', '终点横坐标', '终点纵坐标'].map(c => num(g(c)));
    if ([x, y, x2, y2].some(Number.isNaN)) bad('坐标里有不是数字的内容。');
    if ((x === null) !== (y === null)) bad('横坐标和纵坐标要么都填，要么都不填。');
    if ((x2 === null) !== (y2 === null)) bad('终点的两个坐标要么都填，要么都不填。');
    if (x2 !== null && x === null) bad('填了终点坐标，就要填起点坐标。');
    if (x === null) noPos++;
    else if (room && !Number.isNaN(x) && !Number.isNaN(y)) { const [x0, y0, x1, y1] = R.box[room], out = (a, b) => a < x0 - .05 || a > x1 + .05 || b < y0 - .05 || b > y1 + .05;
      if (out(x, y) || (x2 !== null && !Number.isNaN(x2) && out(x2, y2))) outside.push(id); }
    const d = {id, name: g('名称'), room, category, shape: x2 !== null ? 'line' : 'point', x, y, ai, band, hide: g('怎么藏'), reserve: g('预留'), note: g('备注'), quote};
    if (x2 !== null) { d.x2 = x2; d.y2 = y2; }
    devices.push(d);
  });
  if (!devices.length && !errors.length) errors.push('表里没有一行设备。');
  if (noPos) warnings.push(`${noPos} 台设备没有填坐标：它们会出现在统筹表和报价里，但不会画在平面上。`);
  if (outside.length) warnings.push(`${outside.length} 台设备的坐标不在它所属的房间里（${outside.slice(0, 5).join('、')}${outside.length > 5 ? ' 等' : ''}）：照样导入了，请核对坐标或房间。`);
  if (auto) warnings.push(`${auto} 台设备没有编号，已自动编为 导-1 起。`);
  return {project: plan === DEFAULT_PLAN ? {devices, quote_extra} : {devices, quote_extra, plan}, errors, warnings};
}

/* ---- 项目 → 表格 ---- */
function projectToCsv(p) {
  const q = s => { s = String(s ?? ''); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const qc = t => t ? [t.group, t.item, t.qty, t.unit, t.unit_price, t.phase, t.included === false ? '否' : '是'] : ['', '', '', '', '', '', ''];
  const lines = [COLS], R = roomIndex(planOf(p));
  p.devices.forEach(d => lines.push([d.id, d.name, R.name[d.room], CATS[d.category][0], AI[d.ai], d.x ?? '', d.y ?? '', d.x2 ?? '', d.y2 ?? '', d.band ? BANDS[d.band] : '', d.hide, d.reserve, d.note, ...qc(d.quote)]));
  (p.quote_extra || []).forEach(t => lines.push(['', '', '', '', '', '', '', '', '', '', '', '', t.note || '', ...qc(t)]));
  return '\ufeff' + lines.map(l => l.map(q).join(',')).join('\r\n');
}

/* ---- 不可信的项目数据（分享链接、浏览器里存的）：逐项核对后才用 ---- */
function sanitize(p) {
  const okQ = t => t && typeof t === 'object' ? {group: str(t.group, 60) || '未分组', item: str(t.item, 120), qty: Math.max(0, +t.qty || 0), unit: str(t.unit, 12) || '项',
    unit_price: Math.max(0, +t.unit_price || 0), phase: [1, 2, 3].includes(+t.phase) ? +t.phase : 1, included: t.included !== false, note: str(t.note)} : null;
  const fin = v => (typeof v === 'number' && Number.isFinite(v)) ? v : null, ids = new Set(), devices = [];
  if (!p || !Array.isArray(p.devices) || p.devices.length > 3000) throw new Error('不是一个项目');
  const plan = p.plan ? sanitizePlan(p.plan) : null, R = roomIndex(plan || DEFAULT_PLAN);
  p.devices.forEach(d => {
    if (!d || typeof d.room !== 'string' || !R.name[d.room] || !CATS[d.category] || !AI[d.ai]) return;
    const id = str(d.id, 40); if (!id || ids.has(id)) return; ids.add(id);
    const o = {id, name: str(d.name, 120), room: d.room, category: d.category, ai: d.ai, band: BANDS[d.band] ? d.band : null, x: fin(d.x), y: fin(d.y),
      hide: str(d.hide), reserve: str(d.reserve), note: str(d.note), quote: okQ(d.quote)};
    if (o.x === null || o.y === null) o.x = o.y = null;
    if (o.x !== null && fin(d.x2) !== null && fin(d.y2) !== null) { o.shape = 'line'; o.x2 = d.x2; o.y2 = d.y2; } else o.shape = 'point';
    devices.push(o);
  });
  if (!devices.length) throw new Error('项目里没有设备');
  const out = {devices, quote_extra: (Array.isArray(p.quote_extra) ? p.quote_extra : []).slice(0, 500).map(okQ).filter(t => t && t.item)};
  if (plan) out.plan = plan; return out;
}

/* ---- 压缩进链接 ---- */
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (u8, ts) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(ts)).arrayBuffer());
async function pack(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj, (k, v) => (v === '' || v === null) ? undefined : v)); // 空字段不进链接，解出来后由核对函数补回
  return globalThis.CompressionStream ? 'z.' + b64(await pipe(raw, new CompressionStream('deflate-raw'))) : 'j.' + b64(raw);
}
async function unpack(s) {
  if (s.length > 400000) throw new Error('链接太长');
  const u8 = unb64(s.slice(2)), raw = s.startsWith('z.') ? await pipe(u8, new DecompressionStream('deflate-raw')) : u8;
  if (raw.length > 3000000) throw new Error('内容太大');
  return JSON.parse(new TextDecoder().decode(raw));
}

/* ---- 报价：同组、同分项、同单价、同分期的合成一行；ov 是用户改过的数量、单价、是否计入 ---- */
function aggregateQuote(project, ov = {}) {
  const m = new Map();
  const add = (q, note) => { if (!q) return; const k = [q.group, q.item, q.unit_price, q.phase].join('|');
    const r = m.get(k) || {key: k, group: q.group, item: q.item, unit: q.unit || '项', qty: 0, price: +q.unit_price || 0, phase: +q.phase || 1, inc: q.included !== false, note: note || ''}; r.qty += +q.qty || 0; m.set(k, r); };
  project.devices.forEach(d => add(d.quote)); (project.quote_extra || []).forEach(q => add(q, q.note));
  return [...m.values()].map(r => { const o = ov[r.key]; if (o && typeof o === 'object') { if (Number.isFinite(+o.qty)) r.qty = Math.max(0, +o.qty); if (Number.isFinite(+o.price)) r.price = Math.max(0, +o.price); if (typeof o.inc === 'boolean') r.inc = o.inc; } return r; });
}
const quoteTotal = (rows, f = r => r.inc) => rows.filter(f).reduce((s, r) => s + r.qty * r.price, 0);

/* ---- 整单的折扣和税点：先折扣，再对折后金额计税 ---- */
function quoteFinal(sub, adj = {}) {
  const pct = v => Math.min(100, Math.max(0, +v || 0)), disc = Math.round(sub * pct(adj.disc) / 100), tax = Math.round((sub - disc) * pct(adj.tax) / 100);
  return {sub, discPct: pct(adj.disc), disc, taxPct: pct(adj.tax), tax, due: sub - disc + tax};
}
/* ---- 报价导出成表格：带项目名、分组小计、合计 ---- */
function quoteToCsv(name, rows, adj = {}) {
  const q = s => { s = String(s ?? ''); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }, L = [[name + ' 分项报价'], ['分组', '分项', '分期', '数量', '单位', '单价', '小计', '计入']];
  [...new Set(rows.map(r => r.group))].forEach(g => { const rs = rows.filter(r => r.group === g);
    rs.forEach(r => L.push([r.group, r.item, r.phase, r.qty, r.unit, r.price, r.qty * r.price, r.inc ? '是' : '否']));
    L.push([g + ' 小计（计入的）', '', '', '', '', '', quoteTotal(rs), '']); });
  const f = quoteFinal(quoteTotal(rows), adj);
  L.push([], ['计入合计', '', '', '', '', '', f.sub]);
  if (f.disc) L.push([`折扣 ${f.discPct}%`, '', '', '', '', '', -f.disc]); if (f.tax) L.push([`税 ${f.taxPct}%`, '', '', '', '', '', f.tax]);
  if (f.disc || f.tax) L.push(['应付', '', '', '', '', '', f.due]);
  return '\ufeff' + L.map(l => l.map(q).join(',')).join('\r\n');
}
/* ---- 文件字节 → 文本。表格软件在中文系统上常把 CSV 存成 GBK：先按 UTF-8 严格解，解不了再按 GB18030 ---- */
function decodeBytes(buf) { try { return new TextDecoder('utf-8', {fatal: true}).decode(buf); } catch (e) { return new TextDecoder('gb18030').decode(buf); } }

if (typeof module !== 'undefined') module.exports = {quoteFinal, quoteToCsv, decodeBytes, DEFAULT_PLAN, planOf, roomIndex, planBox, parseRooms, sanitizePlan, FACTOR, ROOMS, ROOM_NAME, CATS, AI, BANDS, COLS, levels, parseTable, tableToProject, projectToCsv, sanitize, aggregateQuote, quoteTotal, pack, unpack};
