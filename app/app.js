/* 栖光 Studio 原型：展示页、平面与设备、设备统筹、报价。数据来自 data/devices.json。 */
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
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];

let DATA = {devices: [], quote_extra: []}, timer = null;
const view = $('#view');

/* ---- 作品（给客户看的展示页） ---- */
function showcase() {
  const byCat = {}; DATA.devices.forEach(d => { (byCat[d.category] ||= {n: 0, ai: 0}).n++; if (d.ai === 'ai') byCat[d.category].ai++; });
  const total = DATA.devices.length, nAi = DATA.devices.filter(d => d.ai === 'ai').length, nMan = DATA.devices.filter(d => d.ai === 'manual').length;
  view.innerHTML = `
  <section class="hero"><img src="assets/hero-dining-1636.jpg" alt="从餐厅向南看客厅和阳台，下午的天光">
    <div class="cap"><div><p class="eyebrow">住宅 · 方案定稿</p><h1>天光</h1></div>
    <p>室内的光跟着窗外的天走。白天把天光接进来，离窗越远补得越多；天黑以后，光变低、变暖、变少。</p></div></section>
  <div class="wrap"><dl class="facts">
    <div><dt>类型</dt><dd>城市住宅</dd></div><div><dt>面积</dt><dd>约 110 平方米</dd></div><div><dt>户型</dt><dd>三室两厅两卫</dd></div>
    <div><dt>住户</dt><dd>一家三口，老人偶住</dd></div><div><dt>状态</dt><dd>方案定稿，假设户型</dd></div></dl></div>
  <section class="blk"><div class="wrap two">
    <div><p class="eyebrow">主张</p><h2>住户感觉到的，应该是“这房子采光真好”，而不是“灯很聪明”。</h2></div>
    <div><p class="lead">这套房子里看不到屏幕，也没有摄像头。智能藏在吊顶的窄缝、踢脚线和柜体背后，平时不出声，不替人做决定。</p>
    <p class="mut">它只认真做一件事：让深处的房间和窗边差得不太远。任何一盏灯、一幅帘，手一按就听手的；把自动化全部关掉，这仍然是一套灯光分层清楚、窗边好用的房子。</p></div></div></section>
  <section class="day"><div class="wrap"><p class="eyebrow">一天</p><h2>从清晨六点，到夜里十一点</h2>
    <div class="stage"><img id="dayimg" src="assets/day/001.jpg" alt="俯瞰户型，一天里的光"></div>
    <div class="ctrl"><button id="play" aria-label="播放">▶</button><span class="t" id="dayt">06:00</span><input id="dayr" type="range" min="1" max="${DAY_N}" value="1" step="1" aria-label="时间"></div>
    <div class="bars">${['win', 'mid', 'deep', 'deepest'].map(k => `<div class="bar"><label><span>${BANDS[k]}</span><span id="b-${k}">0%</span></label><i><b id="f-${k}" style="width:0"></b></i></div>`).join('')}</div>
    <p class="daynote" id="daynote"></p></div></section>
  <section class="blk"><div class="wrap"><div class="two"><div><p class="eyebrow">对照</p><h2>同一个多云的下午</h2></div>
    <p class="mut">拖动中线比较。左边是不补光的房子：窗边亮，餐桌处发灰。右边按“补比例”的规则补光：深处被托起来，但整体仍然跟着天色暗了一档，不会亮得像晴天。</p></div>
    <div class="cmp" id="cmp"><img src="assets/dining-cloudy-without.jpg" alt="不补光"><img class="top" src="assets/dining-cloudy-with.jpg" alt="按天光方案补光">
      <div class="h"></div><span class="l">不补光</span><span class="r">天光方案</span></div></div></section>
  <section class="blk" style="padding-top:0"><div class="wrap"><p class="eyebrow">三个做法</p>
    <div class="three">
      <div><p class="n">01</p><h3>按离窗远近分带</h3><p class="mut">公共区从南到北分成窗带、中带、深带、最深带。目标是比例而不是绝对亮度：阴天，全屋一起暗。</p></div>
      <div><p class="n">02</p><h3>感知自己查自己</h3><p class="mut">每个室内读数都和“室外读数乘以采光比”对照。对不上就退到按室外估算，再退到固定曲线，最后退到两个写死的场景。</p></div>
      <div><p class="n">03</p><h3>上亮下遮</h3><p class="mut">南窗上方一条反光搁板，搁板以上永不遮挡，把光送向天花；以下用半透卷帘挡眩光。阳台顶和客厅顶做成一个连续的白面。</p></div>
    </div></div></section>
  <section class="blk" style="padding-top:0"><div class="wrap"><div class="two"><div><p class="eyebrow">不只是灯</p><h2>全屋 ${total} 项设备，一张表统筹</h2></div>
    <div><p class="mut">音响、空调新风、厨卫家电、清洁和安全，都在同一张表里定了位置、藏法和预留。其中 ${nAi} 项接入自动化，${total - nAi - nMan} 项只留接口，${nMan} 项故意保持普通：不是每样东西都该变聪明。</p>
    <a class="btn" href="#/plan">在平面上看</a><a class="btn" href="#/quote">看报价</a></div></div>
    <div class="cats">${Object.entries(CATS).filter(([k]) => byCat[k]).map(([k, [n]]) => `<a class="cat" href="#/devices?c=${k}"><b>${byCat[k].n}</b>${n}<small>${byCat[k].ai} 项接入自动化</small></a>`).join('')}</div>
  </div></section>`;
  const img = $('#dayimg'), r = $('#dayr'); const pre = [];
  const set = i => {
    const t = T0 + (i - 1) * STEP, {lv, K} = levels(t);
    img.src = `assets/day/${String(i).padStart(3, '0')}.jpg`; $('#dayt').textContent = hhmm(t) + ' ' + weather(t);
    ['win', 'mid', 'deep', 'deepest'].forEach(k => { $('#b-' + k).textContent = pct(lv[k]); $('#f-' + k).style.width = Math.min(100, lv[k] / .3 * 100) + '%'; $('#f-' + k).style.background = kToRgb(K); });
    $('#daynote').textContent = note(t);
  };
  for (let i = 1; i <= DAY_N; i++) { const im = new Image(); im.src = `assets/day/${String(i).padStart(3, '0')}.jpg`; pre.push(im); }
  r.oninput = () => set(+r.value); set(25); r.value = 25;
  $('#play').onclick = e => {
    if (timer) { clearInterval(timer); timer = null; e.target.textContent = '▶'; return; }
    e.target.textContent = '❚❚'; timer = setInterval(() => { r.value = (+r.value % DAY_N) + 1; set(+r.value); }, 140);
  };
  const cmp = $('#cmp'), mv = ev => { const b = cmp.getBoundingClientRect(), x = Math.min(1, Math.max(0, ((ev.touches ? ev.touches[0].clientX : ev.clientX) - b.left) / b.width)); $('.top', cmp).style.clipPath = `inset(0 0 0 ${x * 100}%)`; $('.h', cmp).style.left = x * 100 + '%'; };
  cmp.onmousemove = mv; cmp.ontouchmove = mv;
}

/* ---- 平面与设备 ---- */
const S = 62, px = x => (x + .5) * S, py = y => (9.5 - y) * S;
function planSvg(on, t, sel) {
  const {lv, K} = levels(t), col = kToRgb(K), E = levels(t).E;
  let g = `<rect x="0" y="0" width="${11 * S}" height="${11.6 * S}" fill="#fbfaf7"/>`;
  ROOMS.forEach(([id, n, x0, y0, x1, y1]) => {
    const band = {living: 'mid', dining: 'deep', entry: 'deepest', balcony: 'win', master: 'mid', kids: 'mid', flex: 'north', kitchen: 'north', masterbath: 'bath', bath: 'bath'}[id];
    const day = Math.min(1, E * (FACTOR[band] ?? .3) * 1.4 + (lv[band] ?? 0) * 2.2);
    g += `<rect x="${px(x0)}" y="${py(y1)}" width="${(x1 - x0) * S}" height="${(y1 - y0) * S}" fill="${col}" opacity="${(.05 + day * .5).toFixed(3)}"/>`;
  });
  FURN.forEach(([x0, y0, x1, y1]) => g += `<rect x="${px(x0)}" y="${py(y1)}" width="${(x1 - x0) * S}" height="${(y1 - y0) * S}" fill="none" stroke="#cfc8bb" stroke-width="1"/>`);
  WALLS.forEach(([ax, c, a, b, ops, th]) => {
    let u = a; const segs = [];
    [...ops].sort((p, q) => p[0] - q[0]).forEach(([o0, o1, w]) => { segs.push([u, o0, 0]); if (w) segs.push([o0, o1, 1]); u = o1; }); segs.push([u, b, 0]);
    segs.forEach(([s, e, w]) => { if (e - s < .01) return;
      const [x1, y1, x2, y2] = ax === 'x' ? [px(s), py(c), px(e), py(c)] : [px(c), py(s), px(c), py(e)];
      g += w ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8fb3c7" stroke-width="3"/>` : `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1c1a17" stroke-width="${th * S}" stroke-linecap="butt"/>`; });
  });
  ROOMS.forEach(([id, n, x0, y0, x1, y1]) => g += `<text x="${px((x0 + x1) / 2)}" y="${py((y0 + y1) / 2) + 4}" text-anchor="middle" font-size="11" letter-spacing="3" fill="#8b857b">${n}</text>`);
  DATA.devices.filter(d => on[d.category]).forEach(d => {
    const c = CATS[d.category][1], isSel = sel === d.id, lit = d.band && lv[d.band] !== undefined ? Math.min(1, lv[d.band] / .3) : null;
    if (d.shape === 'line') {
      const stroke = d.category === 'light' && lit !== null ? col : c, op = d.category === 'light' && lit !== null ? (.18 + .82 * lit).toFixed(2) : 1;
      g += `<line class="dev" data-id="${esc(d.id)}" x1="${px(d.x)}" y1="${py(d.y)}" x2="${px(d.x2)}" y2="${py(d.y2)}" stroke="${stroke}" stroke-opacity="${op}" stroke-width="${isSel ? 7 : 4.5}" stroke-linecap="round" style="cursor:pointer"><title>${esc(d.id + ' ' + d.name)}</title></line>`;
      if (d.category === 'light') g += `<line x1="${px(d.x)}" y1="${py(d.y)}" x2="${px(d.x2)}" y2="${py(d.y2)}" stroke="#1c1a17" stroke-width="1" stroke-opacity=".35" pointer-events="none"/>`;
    } else {
      g += `<circle class="dev" data-id="${esc(d.id)}" cx="${px(d.x)}" cy="${py(d.y)}" r="${isSel ? 8 : 5.5}" fill="${d.ai === 'manual' ? '#fbfaf7' : c}" fill-opacity="${d.ai === 'interface' ? .45 : 1}" stroke="${c}" stroke-width="1.5" style="cursor:pointer"><title>${esc(d.id + ' ' + d.name)}</title></circle>`;
    }
  });
  g += `<text x="${px(5.1)}" y="${py(-1.95)}" text-anchor="middle" font-size="10" letter-spacing="4" fill="#8b857b">南</text>`;
  return `<svg viewBox="0 0 ${11 * S} ${11.6 * S}" role="img" aria-label="户型平面与设备点位">${g}</svg>`;
}
function plan() {
  const on = Object.fromEntries(Object.keys(CATS).map(k => [k, true])); let t = 12, sel = null;
  const count = k => DATA.devices.filter(d => d.category === k).length;
  view.innerHTML = `<div class="wrap page light"><p class="eyebrow">平面与设备</p><h2>每一样东西放在哪，由谁来管</h2>
    <p class="mut" style="max-width:44em">点平面上的任何一个点或一条线看它的位置、藏法和预留。拖动时间，看环境光按带怎么变。实心点接入自动化，半透明的只留接口，空心的故意不智能。</p>
    <div class="tool"><aside class="side"><h4>图层</h4>${Object.entries(CATS).map(([k, [n, c]]) => `<label class="chk"><input type="checkbox" data-k="${k}" checked><span class="dot" style="background:${c}"></span>${n}<em>${count(k)}</em></label>`).join('')}
      <h4 style="margin-top:28px">时间</h4><div class="ctrl" style="margin:0"><input id="pt" type="range" min="6" max="23" step="0.25" value="12" aria-label="时间"></div>
      <p id="ptl" style="font-family:var(--serif);font-size:22px;margin:10px 0 0"></p><p id="ptn" class="mut" style="font-size:13px;margin:6px 0 0"></p></aside>
      <div class="plan" id="plan"></div><aside class="info" id="info"></aside></div></div>`;
  const info = () => {
    const d = DATA.devices.find(x => x.id === sel);
    $('#info').innerHTML = d ? `<span class="tag ${d.ai === 'ai' ? 'ai' : ''}">${AI[d.ai]}</span><span class="tag">${CATS[d.category][0]}</span>
      <h3 style="margin-top:14px">${esc(d.name)}</h3><p class="mut" style="margin:0;font-size:13px">${esc(d.id)} · ${ROOM_NAME[d.room] || ''}${d.band ? ' · ' + BANDS[d.band] : ''}</p>
      <dl><dt>怎么藏</dt><dd>${esc(d.hide) || '—'}</dd><dt>预留</dt><dd>${esc(d.reserve) || '—'}</dd><dt>智能级别</dt><dd>${AI[d.ai]}：${AI_NOTE[d.ai]}</dd>${d.note ? `<dt>备注</dt><dd>${esc(d.note)}</dd>` : ''}
      ${d.quote ? `<dt>报价分项</dt><dd>${esc(d.quote.group)} · ${esc(d.quote.item)}</dd>` : ''}</dl>`
      : `<h4>说明</h4><p class="mut" style="font-size:14px">在平面上点一个设备。</p><p class="mut" style="font-size:13px">蓝色细线是窗。带颜色的粗线是环境光灯带，亮度和色温跟着左边的时间走。</p>`;
  };
  const draw = () => {
    $('#plan').innerHTML = planSvg(on, t, sel); $('#ptl').textContent = hhmm(t) + ' ' + weather(t); $('#ptn').textContent = note(t);
    $$('.dev', $('#plan')).forEach(el => el.onclick = () => { sel = el.dataset.id; draw(); info(); });
  };
  $$('.side input[type=checkbox]').forEach(c => c.onchange = () => { on[c.dataset.k] = c.checked; draw(); });
  $('#pt').oninput = e => { t = +e.target.value; draw(); };
  draw(); info();
}

/* ---- 设备统筹 ---- */
function devices(q) {
  let cat = q.get('c') || '', ai = '', kw = '';
  view.innerHTML = `<div class="wrap page"><p class="eyebrow">设备统筹</p><h2>全屋设备，一张表</h2>
    <p class="mut" style="max-width:44em">每一项写明放在哪、怎么藏、要预留什么，以及它的智能级别。接入：由自动化管理。留接口：现在不自动，线和位置已留。不智能：故意保持普通设备。</p>
    <div class="filters" id="fc"></div><div class="filters" style="margin-top:0"><span id="fa" style="display:contents"></span><input class="search" id="kw" placeholder="搜索名称、房间、编号"></div><div id="tb" class="scroll"></div></div>`;
  // 搜索框只建一次：重画时不动它，中文输入法拼到一半不会被打断
  $('#kw').oninput = e => { if (e.isComposing) return; kw = e.target.value.trim(); draw(); };
  $('#kw').addEventListener('compositionend', e => { kw = e.target.value.trim(); draw(); });
  const draw = () => {
    $('#fc').innerHTML = `<button class="pill ${cat ? '' : 'on'}" data-c="">全部</button>` + Object.entries(CATS).map(([k, [n]]) => `<button class="pill ${cat === k ? 'on' : ''}" data-c="${k}">${n}</button>`).join('');
    $('#fa').innerHTML = `<button class="pill ${ai ? '' : 'on'}" data-a="">全部级别</button>` + Object.entries(AI).map(([k, n]) => `<button class="pill ${ai === k ? 'on' : ''}" data-a="${k}">${n}</button>`).join('');
    const rows = DATA.devices.filter(d => (!cat || d.category === cat) && (!ai || d.ai === ai) && (!kw || (d.id + d.name + ROOM_NAME[d.room] + d.hide + d.reserve).includes(kw)));
    let h = `<table><thead><tr><th>编号</th><th>名称</th><th>房间</th><th>怎么藏</th><th>预留</th><th>级别</th></tr></thead><tbody>`, last = '';
    rows.sort((a, b) => Object.keys(CATS).indexOf(a.category) - Object.keys(CATS).indexOf(b.category)).forEach(d => {
      if (d.category !== last) { last = d.category; h += `<tr class="grp"><td colspan="6">${CATS[d.category][0]}</td></tr>`; }
      h += `<tr><td class="mut" style="white-space:nowrap">${esc(d.id)}</td><td>${esc(d.name)}</td><td style="white-space:nowrap">${ROOM_NAME[d.room] || ''}</td><td>${esc(d.hide)}</td><td>${esc(d.reserve)}</td><td><span class="tag ${d.ai === 'ai' ? 'ai' : ''}">${AI[d.ai]}</span></td></tr>`; });
    $('#tb').innerHTML = h + `</tbody></table><p class="mut" style="margin-top:18px;font-size:13px">共 ${rows.length} 项</p>`;
    $$('#fc .pill').forEach(b => b.onclick = () => { cat = b.dataset.c; draw(); });
    $$('#fa .pill').forEach(b => b.onclick = () => { ai = b.dataset.a; draw(); });
  };
  draw();
}

/* ---- 报价 ---- */
const QKEY = 'qiguang-quote-v1';
function quoteRows() {
  const m = new Map();
  const add = (q, note) => { if (!q) return; const k = [q.group, q.item, q.unit_price, q.phase].join('|');
    const r = m.get(k) || {key: k, group: q.group, item: q.item, unit: q.unit || '项', qty: 0, price: +q.unit_price || 0, phase: +q.phase || 1, inc: q.included !== false, note: note || ''}; r.qty += +q.qty || 0; m.set(k, r); };
  DATA.devices.forEach(d => add(d.quote)); (DATA.quote_extra || []).forEach(q => add(q, q.note));
  const ov = JSON.parse(localStorage.getItem(QKEY) || '{}');
  return [...m.values()].map(r => Object.assign(r, ov[r.key] || {}));
}
function quote() {
  let rows = quoteRows(), phases = {1: true, 2: true, 3: true};
  const save = () => localStorage.setItem(QKEY, JSON.stringify(Object.fromEntries(rows.map(r => [r.key, {qty: r.qty, price: r.price, inc: r.inc}]))));
  view.innerHTML = `<div class="wrap page"><p class="eyebrow">报价</p><h2>分项报价</h2>
    <p class="mut" style="max-width:44em">分项来自设备统筹表，数量和单价都可以直接改，改动保存在这台电脑的浏览器里。勾选决定某一项计不计入合计；分期决定这一期做什么。</p>
    <p class="warn">默认单价是估算，未核实。事实核对没有查到可靠的价格来源，这些数只用来搭结构和看量级；正式报价请填入集成商和供应商的分项报价。家电和暖通主机默认不计入。</p>
    <div class="sum" id="sum"></div>
    <div class="filters"><span class="mut" style="font-size:12px;letter-spacing:.2em;margin-right:6px">分期</span>
      ${[1, 2, 3].map(p => `<button class="pill on" data-p="${p}">${['', '一期 随水电装修', '二期 入住时', '三期 可后装'][p]}</button>`).join('')}
      <span style="margin-left:auto"></span><button class="pill" id="csv">导出 CSV</button><button class="pill" id="prt">打印</button><button class="pill" id="rst">恢复默认</button></div>
    <div id="qt" class="scroll"></div></div>`;
  const draw = () => {
    const act = r => r.inc && phases[r.phase], tot = f => rows.filter(f).reduce((s, r) => s + r.qty * r.price, 0);
    $('#sum').innerHTML = `<div><small>计入合计</small><b>${yuan(tot(act))}</b></div>` + [1, 2, 3].map(p => `<div><small>${['', '一期', '二期', '三期'][p]}</small><b>${yuan(tot(r => r.inc && r.phase === p))}</b></div>`).join('') + `<div><small>未计入</small><b>${yuan(tot(r => !r.inc))}</b></div>`;
    const groups = [...new Set(rows.map(r => r.group))];
    let h = `<table><thead><tr><th style="width:34px"></th><th>分项</th><th>分期</th><th class="num">数量</th><th>单位</th><th class="num">单价</th><th class="num">小计</th></tr></thead><tbody>`;
    groups.forEach(gp => { const rs = rows.filter(r => r.group === gp && phases[r.phase]); if (!rs.length) return;
      h += `<tr class="grp"><td colspan="6">${esc(gp)}</td><td class="num">${yuan(rs.filter(r => r.inc).reduce((s, r) => s + r.qty * r.price, 0))}</td></tr>`;
      rs.forEach(r => { const i = rows.indexOf(r);
        h += `<tr class="${r.inc ? '' : 'off'}"><td><input type="checkbox" data-i="${i}" ${r.inc ? 'checked' : ''} aria-label="计入"></td><td>${esc(r.item)}${r.note ? `<br><small class="mut">${esc(r.note)}</small>` : ''}</td><td class="mut" style="white-space:nowrap">${['', '一期', '二期', '三期'][r.phase]}</td>
          <td class="num"><input type="number" min="0" step="1" data-i="${i}" data-f="qty" value="${r.qty}"></td><td class="mut">${esc(r.unit)}</td><td class="num"><input type="number" min="0" step="50" data-i="${i}" data-f="price" value="${r.price}"></td><td class="num">${yuan(r.qty * r.price)}</td></tr>`; }); });
    $('#qt').innerHTML = h + '</tbody></table>';
    $$('#qt input[type=checkbox]').forEach(c => c.onchange = () => { rows[+c.dataset.i].inc = c.checked; save(); draw(); });
    $$('#qt input[type=number]').forEach(n => n.onchange = () => { const v = Math.max(0, +n.value || 0); rows[+n.dataset.i][n.dataset.f] = v; save(); draw(); });
  };
  $$('.filters .pill[data-p]').forEach(b => b.onclick = () => { phases[b.dataset.p] = !phases[b.dataset.p]; b.classList.toggle('on'); draw(); });
  $('#rst').onclick = () => { localStorage.removeItem(QKEY); rows = quoteRows(); draw(); };
  $('#prt').onclick = () => window.print();
  $('#csv').onclick = () => {
    const q = s => '"' + String(s).replace(/"/g, '""') + '"';
    const csv = '\ufeff' + [['分组', '分项', '分期', '数量', '单位', '单价', '小计', '计入'].join(','), ...rows.map(r => [q(r.group), q(r.item), r.phase, r.qty, q(r.unit), r.price, r.qty * r.price, r.inc ? '是' : '否'].join(','))].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv'})); a.download = '天光-分项报价.csv'; a.click();
  };
  draw();
}

/* ---- 路由 ---- */
function route() {
  if (timer) { clearInterval(timer); timer = null; }
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?'), q = new URLSearchParams(qs || '');
  $$('.nav nav a').forEach(a => a.classList.toggle('on', a.dataset.r === path));
  ({'': showcase, plan, devices, quote}[path] || showcase)(q); window.scrollTo(0, 0);
}
fetch('data/devices.json').then(r => r.json()).then(d => { DATA = d; }).catch(() => {
  view.innerHTML = '<div class="wrap page"><p class="warn">没有读到 data/devices.json。请用本地服务器打开这个目录（例如 python3 -m http.server），不要直接双击文件。</p></div>';
}).finally(() => { if (DATA.devices.length) { window.addEventListener('hashchange', route); route(); } });
