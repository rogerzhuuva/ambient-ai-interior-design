/* 栖光 Studio 原型：展示页、平面与设备、设备统筹、报价。数据来自 data/devices.json。 */
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];

let DATA = {devices: [], quote_extra: []}, timer = null;
// 浏览器存储被关掉（隐私模式、被策略禁用）时退到内存里，页面照常用，只是关掉就没了
const safeStore = get => { const mem = new Map(); let s = null; try { s = get(); s.setItem('__t', '1'); s.removeItem('__t'); } catch (e) { s = null; }
  return {real: !!s, getItem: k => { try { return s ? s.getItem(k) : (mem.has(k) ? mem.get(k) : null); } catch (e) { return null; } },
    setItem: (k, v) => { if (s) s.setItem(k, v); else mem.set(k, v); }, removeItem: k => { try { s ? s.removeItem(k) : mem.delete(k); } catch (e) {} }}; };
const LS = safeStore(() => localStorage), SS = safeStore(() => sessionStorage);
const readOv = () => { try { const o = JSON.parse(LS.getItem(QKEY) || '{}'); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; } };
const view = $('#view');

/* ---- 作品（给客户看的展示页） ---- */
function showcase() {
  const byCat = {}; DATA.devices.forEach(d => { (byCat[d.category] ||= {n: 0, ai: 0}).n++; if (d.ai === 'ai') byCat[d.category].ai++; });
  const total = DATA.devices.length, nAi = DATA.devices.filter(d => d.ai === 'ai').length, nMan = DATA.devices.filter(d => d.ai === 'manual').length;
  view.innerHTML = `
  <section class="hero"><img src="assets/hero-dining-1636.jpg" width="1280" height="720" fetchpriority="high" alt="从餐厅向南看客厅和阳台，下午的天光">
    <div class="cap"><div><p class="eyebrow">住宅 · 方案定稿</p><h1>天光</h1><p class="cta"><a class="btn inv" href="#/plan">看平面与设备</a><a class="btn inv ghost" href="#/project">用你自己的清单试试</a></p></div>
    <p>室内的光跟着窗外的天走。白天把天光接进来，离窗越远补得越多；天黑以后，光变低、变暖、变少。</p></div></section>
  <div class="wrap"><dl class="facts">
    <div><dt>类型</dt><dd>城市住宅</dd></div><div><dt>面积</dt><dd>约 110 平方米</dd></div><div><dt>户型</dt><dd>三室两厅两卫</dd></div>
    <div><dt>住户</dt><dd>一家三口，老人偶住</dd></div><div><dt>状态</dt><dd>方案定稿，假设户型</dd></div></dl>
    <p class="strip">这是用栖光 Studio 做的一套样板方案。做全屋智能的设计师可以<a href="#/project">导入自己的设备清单</a>，得到同样的平面、统筹表、报价和给业主的链接。</p></div>
  <section class="blk"><div class="wrap two">
    <div><p class="eyebrow">主张</p><h2>住户感觉到的，应该是“这房子采光真好”，而不是“灯很聪明”。</h2></div>
    <div><p class="lead">这套房子里看不到屏幕，也没有摄像头。智能藏在吊顶的窄缝、踢脚线和柜体背后，平时不出声，不替人做决定。</p>
    <p class="mut">它只认真做一件事：让深处的房间和窗边差得不太远。任何一盏灯、一幅帘，手一按就听手的；把自动化全部关掉，这仍然是一套灯光分层清楚、窗边好用的房子。</p></div></div></section>
  <section class="day"><div class="wrap"><p class="eyebrow">一天</p><h2>从清晨六点，到夜里十一点</h2>
    <div class="stage"><img id="dayimg" src="assets/day/025.jpg" width="1120" height="630" decoding="async" alt="俯瞰户型，一天里的光"></div>
    <div class="ctrl"><button id="play" aria-label="播放一天的变化" title="播放">▶</button><span class="t" id="dayt">06:00</span><input id="dayr" type="range" min="1" max="${DAY_N}" value="1" step="1" aria-label="时间"></div>
    <div class="bars">${['win', 'mid', 'deep', 'deepest'].map(k => `<div class="bar"><label><span>${BANDS[k]}</span><span id="b-${k}">0%</span></label><i><b id="f-${k}" style="width:0"></b></i></div>`).join('')}</div>
    <p class="daynote" id="daynote"></p></div></section>
  <section class="blk"><div class="wrap"><div class="two"><div><p class="eyebrow">对照</p><h2>同一个多云的下午</h2></div>
    <p class="mut">拖动中线比较。左边是不补光的房子：窗边亮，餐桌处发灰。右边按“补比例”的规则补光：深处被托起来，但整体仍然跟着天色暗了一档，不会亮得像晴天。</p></div>
    <div class="cmp" id="cmp" tabindex="0" role="slider" aria-label="对照：左边不补光，右边天光方案。用左右方向键移动中线" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"><img src="assets/dining-cloudy-without.jpg" width="1280" height="720" loading="lazy" decoding="async" alt="不补光"><img class="top" src="assets/dining-cloudy-with.jpg" width="1280" height="720" loading="lazy" decoding="async" alt="按天光方案补光">
      <div class="h"></div><span class="l">不补光</span><span class="r">天光方案</span></div></div></section>
  <section class="blk" style="padding-top:0"><div class="wrap"><p class="eyebrow">三个做法</p>
    <div class="three">
      <div><h3>按离窗远近分带</h3><p class="mut">公共区从南到北分成窗带、中带、深带、最深带。目标是比例而不是绝对亮度：阴天，全屋一起暗。</p></div>
      <div><h3>感知自己查自己</h3><p class="mut">每个室内读数都和“室外读数乘以采光比”对照。对不上就退到按室外估算，再退到固定曲线，最后退到两个写死的场景。</p></div>
      <div><h3>上亮下遮</h3><p class="mut">南窗上方一条反光搁板，搁板以上永不遮挡，把光送向天花；以下用半透卷帘挡眩光。阳台顶和客厅顶做成一个连续的白面。</p></div>
    </div></div></section>
  <section class="blk" style="padding-top:0"><div class="wrap"><div class="two"><div><p class="eyebrow">不只是灯</p><h2>全屋 ${total} 项设备，一张表统筹</h2></div>
    <div><p class="mut">音响、空调新风、厨卫家电、清洁和安全，都在同一张表里定了位置、藏法和预留。其中 ${nAi} 项接入自动化，${total - nAi - nMan} 项只留接口，${nMan} 项故意保持普通：不是每样东西都该变聪明。</p>
    <a class="btn" href="#/plan">在平面上看</a><a class="btn" href="#/quote">看报价</a></div></div>
    <div class="cats">${Object.entries(CATS).filter(([k]) => byCat[k]).map(([k, [n]]) => `<a class="cat" href="#/devices?c=${k}"><b>${byCat[k].n}</b>${n}<small>${byCat[k].ai} 项接入自动化</small><i aria-hidden="true">→</i></a>`).join('')}</div>
    <div class="closing"><h2>换成你的项目</h2><p class="mut">填一张设备清单，几分钟得到同样的四样东西。数据只存在你自己的浏览器里。</p><a class="btn solid" href="#/project">导入设备清单</a><a class="btn" href="#/devices">先看完整的统筹表</a></div>
  </div></section>`;
  const img = $('#dayimg'), r = $('#dayr'); const pre = [];
  const set = i => {
    const t = T0 + (i - 1) * STEP, {lv, K} = levels(t);
    img.src = `assets/day/${String(i).padStart(3, '0')}.jpg`; $('#dayt').textContent = hhmm(t) + ' ' + weather(t);
    ['win', 'mid', 'deep', 'deepest'].forEach(k => { $('#b-' + k).textContent = pct(lv[k]); $('#f-' + k).style.width = Math.min(100, lv[k] / .3 * 100) + '%'; $('#f-' + k).style.background = kToRgb(K); });
    $('#daynote').textContent = note(t);
  };
  // 69 张时间轴图等这一段快滚到眼前再取，不拖慢首屏
  const warm = () => { if (pre.length) return; for (let i = 1; i <= DAY_N; i++) { const im = new Image(); im.src = `assets/day/${String(i).padStart(3, '0')}.jpg`; pre.push(im); } };
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { warm(); io.disconnect(); } }, {rootMargin: '600px'}); io.observe($('.day')); } else warm();
  r.oninput = () => set(+r.value); set(25); r.value = 25;
  $('#play').onclick = e => {
    if (timer) { clearInterval(timer); timer = null; e.target.textContent = '▶'; e.target.setAttribute('aria-label', '播放一天的变化'); return; }
    warm(); e.target.textContent = '❚❚'; e.target.setAttribute('aria-label', '暂停'); timer = setInterval(() => { r.value = (+r.value % DAY_N) + 1; set(+r.value); }, 140);
  };
  const cmp = $('#cmp'); let cx = .5;
  const setX = x => { cx = Math.min(1, Math.max(0, x)); $('.top', cmp).style.clipPath = `inset(0 0 0 ${cx * 100}%)`; $('.h', cmp).style.left = cx * 100 + '%'; cmp.setAttribute('aria-valuenow', Math.round(cx * 100)); };
  const mv = ev => { const b = cmp.getBoundingClientRect(); setX(((ev.touches ? ev.touches[0].clientX : ev.clientX) - b.left) / b.width); };
  cmp.onmousemove = mv; cmp.ontouchmove = mv;
  cmp.onkeydown = e => { if (e.key === 'ArrowLeft') { setX(cx - .05); e.preventDefault(); } if (e.key === 'ArrowRight') { setX(cx + .05); e.preventDefault(); } };
}

/* ---- 平面与设备 ---- */
let S = 62, OX = .5, OY = 9.5, PW = 11, PH = 11.6;
const px = x => (x + OX) * S, py = y => (OY - y) * S, RN = id => roomIndex(planOf(DATA)).name[id] || '';
// 样板户型用原来的画幅；换了户型就按房间的范围自动适配
function fitPlan(P) { if (P.south) { S = 62; OX = .5; OY = 9.5; PW = 11; PH = 11.6; return; }
  const b = planBox(P), w = b[2] - b[0], h = b[3] - b[1]; S = 682 / (w + 1); OX = .5 - b[0]; OY = b[3] + .5; PW = w + 1; PH = h + 1; }
function planSvg(on, t, sel) {
  const {lv, K} = levels(t), col = kToRgb(K), E = levels(t).E, P = planOf(DATA); fitPlan(P);
  let g = `<rect x="0" y="0" width="${PW * S}" height="${PH * S}" fill="#fbfaf7"/>`;
  P.rooms.forEach(([id, n, x0, y0, x1, y1, band]) => {
    const day = Math.min(1, E * (FACTOR[band] ?? .3) * 1.4 + (lv[band] ?? 0) * 2.2);
    g += `<rect x="${px(x0)}" y="${py(y1)}" width="${(x1 - x0) * S}" height="${(y1 - y0) * S}" fill="${col}" opacity="${(.05 + day * .5).toFixed(3)}"/>`;
  });
  P.furn.forEach(([x0, y0, x1, y1]) => g += `<rect x="${px(x0)}" y="${py(y1)}" width="${(x1 - x0) * S}" height="${(y1 - y0) * S}" fill="none" stroke="#cfc8bb" stroke-width="1"/>`);
  if (!P.walls.length) P.rooms.forEach(([id, n, x0, y0, x1, y1]) => g += `<rect x="${px(x0)}" y="${py(y1)}" width="${(x1 - x0) * S}" height="${(y1 - y0) * S}" fill="none" stroke="#1c1a17" stroke-width="${Math.max(2, .1 * S)}"/>`);
  P.walls.forEach(([ax, c, a, b, ops, th]) => {
    let u = a; const segs = [];
    [...ops].sort((p, q) => p[0] - q[0]).forEach(([o0, o1, w]) => { segs.push([u, o0, 0]); if (w) segs.push([o0, o1, 1]); u = o1; }); segs.push([u, b, 0]);
    segs.forEach(([s, e, w]) => { if (e - s < .01) return;
      const [x1, y1, x2, y2] = ax === 'x' ? [px(s), py(c), px(e), py(c)] : [px(c), py(s), px(c), py(e)];
      g += w ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8fb3c7" stroke-width="3"/>` : `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1c1a17" stroke-width="${th * S}" stroke-linecap="butt"/>`; });
  });
  P.rooms.forEach(([id, n, x0, y0, x1, y1]) => g += `<text x="${px((x0 + x1) / 2)}" y="${py((y0 + y1) / 2) + 4}" text-anchor="middle" font-size="11" letter-spacing="3" fill="#8b857b">${esc(n)}</text>`);
  DATA.devices.filter(d => on[d.category] && d.x != null).forEach(d => {
    const c = CATS[d.category][1], isSel = sel === d.id, lit = d.band && lv[d.band] !== undefined ? Math.min(1, lv[d.band] / .3) : null;
    if (d.shape === 'line') {
      const stroke = d.category === 'light' && lit !== null ? col : c, op = d.category === 'light' && lit !== null ? (.18 + .82 * lit).toFixed(2) : 1;
      g += `<line class="hit" data-id="${esc(d.id)}" x1="${px(d.x)}" y1="${py(d.y)}" x2="${px(d.x2)}" y2="${py(d.y2)}" stroke="${isSel ? '#a8643c' : 'transparent'}" stroke-opacity=".28" stroke-width="18" stroke-linecap="round" style="cursor:pointer"/>`;
      g += `<line class="dev" tabindex="0" role="button" data-id="${esc(d.id)}" x1="${px(d.x)}" y1="${py(d.y)}" x2="${px(d.x2)}" y2="${py(d.y2)}" stroke="${stroke}" stroke-opacity="${op}" stroke-width="${isSel ? 7 : 4.5}" stroke-linecap="round" style="cursor:pointer"><title>${esc(d.id + ' ' + d.name)}</title></line>`;
      if (d.category === 'light') g += `<line x1="${px(d.x)}" y1="${py(d.y)}" x2="${px(d.x2)}" y2="${py(d.y2)}" stroke="#1c1a17" stroke-width="1" stroke-opacity=".35" pointer-events="none"/>`;
    } else {
      g += `<circle class="hit" data-id="${esc(d.id)}" cx="${px(d.x)}" cy="${py(d.y)}" r="14" fill="${isSel ? '#a8643c' : 'transparent'}" fill-opacity=".25" style="cursor:pointer"/>`;
      g += `<circle class="dev" tabindex="0" role="button" data-id="${esc(d.id)}" cx="${px(d.x)}" cy="${py(d.y)}" r="${isSel ? 8 : 5.5}" fill="${d.ai === 'manual' ? '#fbfaf7' : c}" fill-opacity="${d.ai === 'interface' ? .45 : 1}" stroke="${c}" stroke-width="1.5" style="cursor:pointer"><title>${esc(d.id + ' ' + d.name)}</title></circle>`;
    }
  });
  if (P.south) g += `<text x="${px(5.1)}" y="${py(-1.95)}" text-anchor="middle" font-size="10" letter-spacing="4" fill="#8b857b">南</text>`;
  return `<svg viewBox="0 0 ${PW * S} ${PH * S}" role="img" aria-label="户型平面与设备点位">${g}</svg>`;
}
function plan(q) {
  const on = Object.fromEntries(Object.keys(CATS).map(k => [k, true])); let t = 12, sel = q && DATA.devices.some(d => d.id === q.get('d')) ? q.get('d') : null;
  const noPos = DATA.devices.filter(d => d.x == null).length, hasWin = planOf(DATA).walls.length > 0;
  const count = k => DATA.devices.filter(d => d.category === k).length;
  view.innerHTML = `<div class="wrap page light"><p class="eyebrow">平面与设备</p><h1 class="pt">每一样东西放在哪，由谁来管</h1>
    <p class="mut" style="max-width:44em">点平面上的任何一个点或一条线看它的位置、藏法和预留。拖动时间，看环境光按带怎么变。实心点接入自动化，半透明的只留接口，空心的故意不智能。</p>
    <div class="tool"><aside class="side"><h3 class="sh">图层 <button class="lnk" id="allk">全不选</button></h3>${Object.entries(CATS).map(([k, [n, c]]) => `<label class="chk"><input type="checkbox" data-k="${k}" checked><span class="dot" style="background:${c}"></span>${n}<em>${count(k)}</em></label>`).join('')}
      <h3 class="sh" style="margin-top:28px">时间</h3><div class="ctrl" style="margin:0"><input id="pt" type="range" min="6" max="23" step="0.25" value="12" aria-label="时间"></div><div class="ticks" aria-hidden="true"><span style="left:0">6 时</span><span style="left:35.3%">12 时</span><span style="left:70.6%">18 时</span><span style="left:100%">23 时</span></div>
      <p id="ptl" style="font-family:var(--serif);font-size:22px;margin:10px 0 0"></p><p id="ptn" class="mut" style="font-size:13px;margin:6px 0 0"></p>
      <h3 class="sh" style="margin-top:28px">图例</h3><ul class="legend"><li><svg width="14" height="14"><circle cx="7" cy="7" r="5.5" fill="#5f7f8f" stroke="#5f7f8f" stroke-width="1.5"/></svg>接入自动化</li><li><svg width="14" height="14"><circle cx="7" cy="7" r="5.5" fill="#5f7f8f" fill-opacity=".45" stroke="#5f7f8f" stroke-width="1.5"/></svg>只留接口</li><li><svg width="14" height="14"><circle cx="7" cy="7" r="5.5" fill="#fbfaf7" stroke="#5f7f8f" stroke-width="1.5"/></svg>故意不智能</li><li><svg width="22" height="14"><line x1="2" y1="7" x2="20" y2="7" stroke="#b98a2f" stroke-width="4.5" stroke-linecap="round"/></svg>灯带、帘这类长条</li></ul>
      ${noPos ? `<p class="mut" style="font-size:13px">${noPos} 台设备没有填坐标，没有画出来；它们在<a class="u" href="#/devices">统筹表</a>里。</p>` : ''}</aside>
      <div class="plan" id="plan"></div><aside class="info" id="info"></aside></div></div>`;
  let info = () => {
    const d = DATA.devices.find(x => x.id === sel);
    $('#info').innerHTML = d ? `<span class="tag ${d.ai === 'ai' ? 'ai' : ''}">${AI[d.ai]}</span><span class="tag">${CATS[d.category][0]}</span>
      <h3 style="margin-top:14px">${esc(d.name)}</h3><p class="mut" style="margin:0;font-size:13px">${esc(d.id)} · ${esc(RN(d.room))}${d.band ? ' · ' + BANDS[d.band] : ''}</p>
      <dl><dt>怎么藏</dt><dd>${esc(d.hide) || '—'}</dd><dt>预留</dt><dd>${esc(d.reserve) || '—'}</dd><dt>智能级别</dt><dd>${AI[d.ai]}：${AI_NOTE[d.ai]}</dd>${d.note ? `<dt>备注</dt><dd>${esc(d.note)}</dd>` : ''}
      ${d.quote && !NO_QUOTE ? `<dt>报价分项</dt><dd>${esc(d.quote.group)} · ${esc(d.quote.item)}</dd>` : ''}</dl><p class="acts"><a class="pill" href="#/devices?k=${encodeURIComponent(d.id)}">在统筹表里看</a><button class="pill" id="desel">取消选中</button></p>`
      : `<h3 class="sh">说明</h3><p style="font-size:15px">在平面上点一个点或一条线，这里显示它放在哪、怎么藏、要预留什么。</p><p class="mut" style="font-size:13px">${hasWin ? '蓝色细线是窗。' : ''}带颜色的粗线是环境光灯带，亮度和色温跟着左边的时间走。键盘：Tab 移动，回车选中，Esc 取消。</p>`;
  };
  const draw = () => {
    $('#plan').innerHTML = planSvg(on, t, sel); $('#ptl').textContent = hhmm(t) + ' ' + weather(t); $('#ptn').textContent = note(t);
    $$('.dev, .hit', $('#plan')).forEach(el => { const pick = () => { sel = el.dataset.id; history.replaceState(null, '', '#/plan?d=' + encodeURIComponent(sel)); draw(); info(); const again = $$('.dev', $('#plan')).find(x => x.dataset.id === sel); if (again) again.focus(); };
      el.onclick = pick; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }; });
  };
  $$('.side input[type=checkbox]').forEach(c => c.onchange = () => { on[c.dataset.k] = c.checked; draw(); });
  $('#pt').oninput = e => { t = +e.target.value; draw(); };
  const clear = () => { sel = null; history.replaceState(null, '', '#/plan'); draw(); info(); };
  const info0 = info; info = () => { info0(); const b = $('#desel'); if (b) b.onclick = clear; };
  view.onkeydown = e => { if (e.key === 'Escape' && sel) clear(); };
  $('#allk').onclick = e => { const any = Object.values(on).some(Boolean); Object.keys(on).forEach(k => on[k] = !any); $$('.side input[type=checkbox]').forEach(c => c.checked = !any); e.target.textContent = any ? '全选' : '全不选'; draw(); };
  draw(); info();
}

/* ---- 设备统筹 ---- */
function devices(q) {
  let cat = CATS[q.get('c')] ? q.get('c') : '', ai = AI[q.get('a')] ? q.get('a') : '', kw = (q.get('k') || '').slice(0, 60);
  const nCat = k => DATA.devices.filter(d => d.category === k).length;
  view.innerHTML = `<div class="wrap page"><p class="eyebrow">设备统筹</p><h1 class="pt">全屋设备，一张表</h1>
    <p class="mut" style="max-width:44em">每一项写明放在哪、怎么藏、要预留什么，以及它的智能级别。接入：由自动化管理。留接口：现在不自动，线和位置已留。不智能：故意保持普通设备。</p>
    <div class="filters" id="fc"></div><div class="filters" style="margin-top:0"><span id="fa" style="display:contents"></span><input class="search" id="kw" type="search" aria-label="搜索设备" placeholder="搜索名称、房间、编号"><span class="mut cnt" id="cnt" role="status"></span></div><div id="tb" class="scroll"></div></div>`;
  // 搜索框只建一次：重画时不动它，中文输入法拼到一半不会被打断
  $('#kw').value = kw;
  $('#kw').oninput = e => { if (e.isComposing) return; kw = e.target.value.trim(); draw(); };
  $('#kw').addEventListener('compositionend', e => { kw = e.target.value.trim(); draw(); });
  const draw = () => {
    $('#fc').innerHTML = `<button class="pill ${cat ? '' : 'on'}" data-c="">全部</button>` + Object.entries(CATS).filter(([k]) => nCat(k)).map(([k, [n]]) => `<button class="pill ${cat === k ? 'on' : ''}" data-c="${k}">${n} <em>${nCat(k)}</em></button>`).join('');
    $('#fa').innerHTML = `<button class="pill ${ai ? '' : 'on'}" data-a="">全部级别</button>` + Object.entries(AI).map(([k, n]) => `<button class="pill ${ai === k ? 'on' : ''}" data-a="${k}">${n}</button>`).join('');
    const rows = DATA.devices.filter(d => (!cat || d.category === cat) && (!ai || d.ai === ai) && (!kw || (d.id + d.name + RN(d.room) + d.hide + d.reserve).includes(kw)));
    let h = `<table><thead><tr><th>编号</th><th>名称</th><th>房间</th><th>怎么藏</th><th>预留</th><th>级别</th></tr></thead><tbody>`, last = '';
    rows.sort((a, b) => Object.keys(CATS).indexOf(a.category) - Object.keys(CATS).indexOf(b.category)).forEach(d => {
      if (d.category !== last) { last = d.category; h += `<tr class="grp"><td colspan="6">${CATS[d.category][0]}</td></tr>`; }
      h += `<tr><td class="mut" style="white-space:nowrap">${esc(d.id)}</td><td>${d.x != null ? `<a class="u" href="#/plan?d=${encodeURIComponent(d.id)}" title="在平面上看它的位置">${esc(d.name)}</a>` : esc(d.name)}</td><td style="white-space:nowrap">${esc(RN(d.room))}</td><td>${esc(d.hide)}</td><td>${esc(d.reserve)}</td><td><span class="tag ${d.ai === 'ai' ? 'ai' : ''}">${AI[d.ai]}</span></td></tr>`; });
    $('#tb').innerHTML = rows.length ? h + '</tbody></table>' : `<div class="empty"><p>没有符合条件的设备。</p><button class="pill on" id="clr">清除筛选</button></div>`;
    $('#cnt').textContent = rows.length === DATA.devices.length ? `共 ${rows.length} 项` : `${rows.length} / ${DATA.devices.length} 项`;
    const c0 = $('#clr'); if (c0) c0.onclick = () => { cat = ai = kw = ''; $('#kw').value = ''; draw(); };
    const qs = new URLSearchParams(); if (cat) qs.set('c', cat); if (ai) qs.set('a', ai); if (kw) qs.set('k', kw);
    history.replaceState(null, '', '#/devices' + (qs.toString() ? '?' + qs : '')); // 筛选写进网址，刷新和转发都还在
    $$('#fc .pill').forEach(b => b.onclick = () => { cat = b.dataset.c; draw(); });
    $$('#fa .pill').forEach(b => b.onclick = () => { ai = b.dataset.a; draw(); });
  };
  draw();
}

/* ---- 报价 ---- */
const QKEY = 'qiguang-quote-v1';
function quoteRows() { return aggregateQuote(DATA, SHARED_OV || readOv()); }
function quote() {
  let rows = quoteRows(), phases = {1: true, 2: true, 3: true}; const ro = MODE === 'shared', dis = ro ? 'disabled' : '';
  let adj = Object.assign({disc: 0, tax: 0}, (SHARED_OV || readOv()).__adj);
  const save = () => ro || LS.setItem(QKEY, JSON.stringify(Object.assign(Object.fromEntries(rows.map(r => [r.key, {qty: r.qty, price: r.price, inc: r.inc}])), {__adj: adj})));
  view.innerHTML = `<div class="wrap page"><p class="eyebrow">报价</p><h1 class="pt">分项报价</h1>
    <p class="mut" style="max-width:44em">${ro ? '分项来自设备统筹表。点分期可以看每一期各做什么。' : '分项来自设备统筹表，数量和单价都可以直接改，改动保存在这台电脑的浏览器里。勾选决定某一项计不计入合计；分期决定这一期做什么。'}</p>
    ${MODE === 'sample' ? '<p class="warn">默认单价是估算，未核实。事实核对没有查到可靠的价格来源，这些数只用来搭结构和看量级；正式报价请填入集成商和供应商的分项报价。家电和暖通主机默认不计入。</p>' : ''}
    <p class="printhead">${esc(PNAME)} · 分项报价 · ${new Date().toISOString().slice(0, 10)}</p>${ro ? '<p class="mut" style="font-size:13px;margin-top:18px">这份报价由设计师填写，数量和单价以双方签的合同为准。</p>' : ''}<div class="sum" id="sum"></div><div class="adj" id="adj"></div>
    <div class="filters"><span class="mut" style="font-size:12px;margin-right:6px">显示哪几期</span>
      ${[1, 2, 3].map(p => `<button class="pill on" data-p="${p}">${['', '一期 随水电装修', '二期 入住时', '三期 可后装'][p]}</button>`).join('')}
      <span style="margin-left:auto"></span><button class="pill" id="csv">导出 CSV</button><button class="pill" id="prt">打印</button>${ro ? '' : '<button class="pill" id="rst">恢复默认</button>'}</div>
    <div id="qt" class="scroll"></div></div>`;
  const draw = () => {
    const act = r => r.inc && phases[r.phase], tot = f => rows.filter(f).reduce((s, r) => s + r.qty * r.price, 0);
    $('#sum').innerHTML = `<div><small>计入合计</small><b>${yuan(tot(act))}</b></div>` + [1, 2, 3].map(p => `<div><small>${['', '一期', '二期', '三期'][p]}</small><b>${yuan(tot(r => r.inc && r.phase === p))}</b></div>`).join('') + `<div><small>未计入</small><b>${yuan(tot(r => !r.inc))}</b></div>`;
    const f = quoteFinal(tot(act), adj), all3 = phases[1] && phases[2] && phases[3];
    $('#adj').innerHTML = (ro && !f.disc && !f.tax) ? '' : `<label>折扣 <input type="number" min="0" max="100" step="1" data-a="disc" value="${f.discPct}" ${dis}> %</label><label>税点 <input type="number" min="0" max="100" step="1" data-a="tax" value="${f.taxPct}" ${dis}> %</label>
      <span class="due">${f.disc ? `折扣 −${yuan(f.disc)}　` : ''}${f.tax ? `税 +${yuan(f.tax)}　` : ''}${f.disc || f.tax ? `<b>应付 ${yuan(f.due)}</b>${all3 ? '' : '（只算了选中的分期）'}` : '<span class="mut">填了折扣或税点，这里显示应付金额</span>'}</span>`;
    $$('#adj input').forEach(n => n.onchange = () => { adj[n.dataset.a] = Math.min(100, Math.max(0, +n.value || 0)); save(); draw(); });
    const groups = [...new Set(rows.map(r => r.group))];
    let h = `<table><thead><tr><th style="width:44px">计入</th><th>分项</th><th>分期</th><th class="num">数量</th><th>单位</th><th class="num">单价</th><th class="num">小计</th></tr></thead><tbody>`;
    groups.forEach(gp => { const rs = rows.filter(r => r.group === gp && phases[r.phase]); if (!rs.length) return;
      h += `<tr class="grp"><td colspan="6">${esc(gp)}</td><td class="num">${yuan(rs.filter(r => r.inc).reduce((s, r) => s + r.qty * r.price, 0))}</td></tr>`;
      rs.forEach(r => { const i = rows.indexOf(r);
        h += `<tr class="${r.inc ? '' : 'off'}"><td><input type="checkbox" data-i="${i}" ${r.inc ? 'checked' : ''} ${dis} aria-label="计入：${esc(r.item)}"></td><td>${esc(r.item)}${r.inc ? '' : ' <span class="tag">未计入</span>'}${r.note ? `<br><small class="mut">${esc(r.note)}</small>` : ''}</td><td class="mut" style="white-space:nowrap">${['', '一期', '二期', '三期'][r.phase]}</td>
          <td class="num"><input type="number" min="0" step="1" data-i="${i}" data-f="qty" value="${r.qty}" aria-label="数量：${esc(r.item)}" ${dis}></td><td class="mut">${esc(r.unit)}</td><td class="num"><input type="number" min="0" step="50" data-i="${i}" data-f="price" value="${r.price}" aria-label="单价：${esc(r.item)}" ${dis}></td><td class="num">${yuan(r.qty * r.price)}</td></tr>`; }); });
    $('#qt').innerHTML = h + '</tbody></table>';
    $$('#qt input[type=checkbox]').forEach(c => c.onchange = () => { rows[+c.dataset.i].inc = c.checked; save(); draw(); });
    $$('#qt input[type=number]').forEach(n => n.onchange = () => { const v = Math.max(0, +n.value || 0); rows[+n.dataset.i][n.dataset.f] = v; save(); draw(); });
  };
  $$('.filters .pill[data-p]').forEach(b => b.onclick = () => { phases[b.dataset.p] = !phases[b.dataset.p]; b.classList.toggle('on'); draw(); });
  if (!ro) $('#rst').onclick = () => { if (!confirm('把数量、单价、勾选、折扣和税点都恢复成刚导入时的样子？改过的数会丢掉。')) return; LS.removeItem(QKEY); rows = quoteRows(); adj = {disc: 0, tax: 0}; draw(); };
  $('#prt').onclick = () => window.print();
  $('#csv').onclick = () => { const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([quoteToCsv(PNAME, rows, adj)], {type: 'text/csv'})); el.download = `${PNAME}-分项报价.csv`; el.click(); };
  draw();
}

/* ---- 路由 ---- */
function route() {
  if (timer) { clearInterval(timer); timer = null; }
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?'), q = new URLSearchParams(qs || '');
  const pages = {'': MODE === 'sample' ? showcase : plan, plan, devices, quote: NO_QUOTE ? plan : quote, project: MODE === 'shared' ? plan : project};
  const key = pages[path] ? path : '', fn = pages[key];
  const eff = fn === showcase ? '' : fn === plan ? 'plan' : fn === devices ? 'devices' : fn === quote ? 'quote' : 'project';
  $$('.nav nav a').forEach(a => { const on = a.dataset.r === eff; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  view.onkeydown = null; fn(q);
  document.title = `${{'': '作品', plan: '平面与设备', devices: '设备统筹', quote: '报价', project: '项目'}[eff]} · ${PNAME} · 栖光 Studio`;
  $('#fnote').textContent = MODE === 'sample' ? '假设户型，约 110 平方米三室两厅两卫。画面是示意，不是照度计算；数值多为经验值，价格是估算、未核实。涉及电气、燃气、防水、荷载的内容须由持证人员确认。'
    : '平面是示意，不是施工图。涉及电气、燃气、防水、荷载的内容须由持证人员确认；价格以双方签的合同为准。';
  window.scrollTo(0, 0);
}
