/* 栖光 Studio 原型：项目的导入、导出和只读分享。
   项目存在这台电脑的浏览器里；分享链接把整个项目压进链接的 # 之后，不经过任何服务器。 */
const PKEY = 'qiguang-project-v1', SKEY = 'qiguang-shared-v1';
let SAMPLE = null, MODE = 'sample', PNAME = '天光（样板）', SHARED_OV = null, NO_QUOTE = false, SHARED_AT = '';

// 链接里只带给业主看得懂的那部分：去掉坐标以外用不到的空字段，报价按现在改过的数
function shareObject(withQuote = true) {
  const o = {v: 1, name: PNAME, devices: DATA.devices, quote_extra: DATA.quote_extra || [], plan: DATA.plan, ov: readOv(), at: new Date().toISOString().slice(0, 10)};
  if (!withQuote) { o.nq = 1; o.ov = {}; o.quote_extra = []; o.devices = o.devices.map(d => Object.assign({}, d, {quote: null})); } // 价格根本不进链接
  return o;
}

/* ---- 启动：分享链接 > 自己导入的项目 > 样板 ---- */
function useProject(p, mode, name, ov, nq) { DATA = p; MODE = mode; PNAME = name; SHARED_OV = ov || null; NO_QUOTE = !!nq; chrome(); }
function chrome() {
  $$('.nav nav a').forEach(a => { a.hidden = (a.dataset.r === '' && MODE !== 'sample') || (a.dataset.r === 'project' && MODE === 'shared') || (a.dataset.r === 'quote' && NO_QUOTE); });
  let b = $('#pbar'); if (!b) { b = document.createElement('div'); b.id = 'pbar'; b.className = 'pbar'; $('.nav').after(b); }
  b.hidden = MODE === 'sample';
  b.innerHTML = MODE === 'shared' ? `<span>只读分享</span><b>${esc(PNAME)}</b><em>${SHARED_AT ? `设计师于 ${SHARED_AT} 发来的方案` : '设计师发来的方案'}，只能看，不能改。</em><button id="pexit">退出查看</button>`
    : `<span>我的项目</span><b>${esc(PNAME)}</b><em>${DATA.plan ? '设备和户型都来自你导入的表格。' : '设备来自你导入的表格；户型底图仍是样板户型。'}</em>`;
  const x = $('#pexit'); if (x) x.onclick = () => { SS.removeItem(SKEY); location.hash = '#/'; location.reload(); };
}
async function boot() {
  try { SAMPLE = await (await fetch('data/devices.json')).json(); } catch (e) {
    view.innerHTML = '<div class="wrap page"><p class="warn">没有读到 data/devices.json。请用本地服务器打开这个目录（例如 python3 -m http.server），不要直接双击文件。</p></div>'; return; }
  let shareErr = '';
  const m = location.hash.match(/^#s=([zj]\.[A-Za-z0-9_-]+)$/);
  if (m) { SS.setItem(SKEY, m[1]); history.replaceState(null, '', location.pathname + '#/plan'); }
  const s = SS.getItem(SKEY);
  if (s) { try { const o = await unpack(s); SHARED_AT = /^\d{4}-\d\d-\d\d$/.test(o.at) ? o.at : ''; useProject(sanitize(o), 'shared', str(o.name, 60) || '未命名项目', (o.ov && typeof o.ov === 'object') ? o.ov : {}, o.nq); }
    catch (e) { SS.removeItem(SKEY); shareErr = '这个分享链接打不开：链接不完整或已损坏。请让发链接的人重新生成一次。下面显示的是样板方案。'; } }
  if (MODE !== 'shared') { const own = LS.getItem(PKEY);
    if (own) { try { const o = JSON.parse(own); useProject(sanitize(o), 'own', str(o.name, 60) || '未命名项目'); } catch (e) { LS.removeItem(PKEY); } } }
  if (MODE === 'sample') useProject(SAMPLE, 'sample', '天光（样板）');
  window.addEventListener('hashchange', route); route();
  if (shareErr) view.insertAdjacentHTML('afterbegin', `<div class="wrap"><p class="warn">${shareErr}</p></div>`);
}

/* ---- 项目页 ---- */
function project() {
  const dl = (text, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'text/csv'})); a.download = name; a.click(); };
  view.innerHTML = `<div class="wrap page"><p class="eyebrow">项目</p><h1 class="pt">把你的设备清单放进来</h1>
    <p class="mut" style="max-width:44em">填一张表，得到平面点位、设备统筹表、分期报价，再生成一个发给业主的只读链接。表格存在这台电脑的浏览器里，不上传到任何服务器。</p>
    <div class="steps">
      <section><h4>一　下载模板</h4><p class="mut">模板里带着样板方案的全部 ${SAMPLE.devices.length} 台设备，照着改或清空重填。用表格软件打开，存回 CSV。</p>
        <button class="pill on" id="tpl">下载模板（含样板数据）</button> <button class="pill" id="tpl0">下载空模板</button>
        <details class="help"><summary>各列怎么填</summary><dl><dt>名称、房间、类别、智能级别</dt><dd>必填。类别：${Object.values(CATS).map(c => c[0]).join('、')}。智能级别：接入、留接口、不智能。</dd><dt>横坐标、纵坐标</dt><dd>设备的位置。灯带、帘这类长条再填终点的两个坐标。</dd><dt>光带</dt><dd>只有灯要填：窗带、中带、深带、最深带、北向房间、卫生间。</dd><dt>报价分组、报价分项、数量、单位、单价、分期、计入</dt><dd>要进报价的才填。分期填 1、2、3；计入填 是 或 否。名称留空、只填报价这几列的行，算作不对应设备的分项（例如调试费）。</dd></dl></details>
        <p class="mut small">坐标以户型西南角为原点，单位米，向东为横、向北为纵，不填则不画在平面上。不填房间表时，房间只能用样板户型的十个。</p></section>
      <section id="dz"><h4>二　导入</h4><label class="fld">项目名称<input id="pn" maxlength="60" placeholder="例如：滨江府 1203 全屋智能" value="${MODE === 'own' ? esc(PNAME) : ''}"></label>
        <label class="pill on" style="display:inline-block" tabindex="0" onkeydown="if(event.key==='Enter')this.click()">选择 CSV 或项目文件<input id="pf" type="file" accept=".csv,.tsv,.txt,.json,text/csv,application/json" hidden></label>
        <span class="mut small" id="pfn" style="margin-left:10px"></span>
        <p class="mut small" style="margin:8px 0 6px">也可以把文件拖到这一栏里；或者从表格软件里连表头一起复制，粘贴到这里：</p>
        <textarea id="pt2" rows="4" placeholder="编号	名称	房间	类别	智能级别	…" spellcheck="false"></textarea>
        <p class="mut small" style="margin:8px 0 6px">房间表（可选）：换成你自己的户型。每行一个房间：名称, 左, 下, 右, 上（米）。只画房间的矩形，没有门窗。</p>
        <textarea id="pr2" rows="3" placeholder="客厅, 0, 0, 4.2, 5.1&#10;主卧, 4.2, 0, 7.8, 3.6" spellcheck="false">${DATA.plan ? esc(DATA.plan.rooms.map(r => [r[1], r[2], r[3], r[4], r[5]].join(', ')).join('\n')) : ''}</textarea>
        <div><button class="pill on" id="imp">导入</button></div><div id="pmsg" role="alert"></div></section>
      <section><h4>三　分享给业主</h4><p class="mut">生成一个只读链接。业主打开看到的是：平面与设备、设备统筹、报价（按你现在改过的数量和单价），不能改。</p>
        <label class="chk" style="margin:0 0 10px"><input type="checkbox" id="snq">不带报价（价格不会出现在链接里）</label><p class="mut small" style="margin:0 0 10px">将分享：${esc(PNAME)}，${DATA.devices.length} 台设备。</p><button class="pill on" id="shr">生成分享链接</button><div id="smsg" role="status"></div></section>
    </div>
    <p class="mut small" style="margin-top:40px">当前：${MODE === 'own' ? `你导入的项目"${esc(PNAME)}"，${DATA.devices.length} 台设备。` : '样板方案。'}
      ${MODE === 'own' ? '<button class="pill" id="pcsv">导出为 CSV</button> <button class="pill" id="pjson">下载项目文件</button> <button class="pill" id="prst">换回样板方案</button>' : ''}</p></div>`;
  $('#tpl').onclick = () => dl(projectToCsv(SAMPLE), '栖光-设备清单模板.csv');
  $('#tpl0').onclick = () => dl('\ufeff' + COLS.join(',') + '\r\n', '栖光-设备清单空模板.csv');
  let fileText = '', fileJson = null;
  const adopt = (p, name, warnings = []) => { try { LS.setItem(PKEY, JSON.stringify(Object.assign({name}, p))); } catch (x) { $('#pmsg').innerHTML = '<p class="warn">浏览器的存储空间不够，没有存下来。</p>'; return; }
    LS.removeItem(QKEY); useProject(sanitize(p), 'own', name); project();
    $('#pmsg').innerHTML = `<p class="ok">已导入 ${p.devices.length} 台设备、${(p.quote_extra || []).length} 条额外报价分项。<a href="#/plan">看平面</a>　<a href="#/quote">看报价</a></p>` + (warnings.length ? `<ul class="errs">${warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : '') + (LS.real ? '' : '<p class="warn">这个浏览器不让网页存东西，项目只留在这一个标签页里，关掉就没了。请导出项目文件留底。</p>'); };
  const takeFile = async f => { if (!f) return;
    if (f.size > 3e6) { $('#pfn').textContent = '文件超过 3 MB，不像是一张设备清单。'; fileText = ''; return; }
    const buf = await f.arrayBuffer(); fileJson = null;
    if (/\.json$/i.test(f.name)) { try { const o = JSON.parse(new TextDecoder().decode(buf)); fileJson = {p: sanitize(o), name: str(o.name, 60)}; $('#pfn').textContent = f.name + '（项目文件）'; if (fileJson.name) $('#pn').value = fileJson.name; }
      catch (x) { $('#pfn').textContent = '这个文件不是栖光的项目文件。'; } return; }
    fileText = decodeBytes(buf);
    $('#pfn').textContent = f.name; if (!$('#pn').value) $('#pn').value = f.name.replace(/\.[^.]+$/, '').slice(0, 60); };
  $('#pf').onchange = e => takeFile(e.target.files[0]);
  const dz = $('#dz'); dz.ondragover = e => { e.preventDefault(); dz.classList.add('drop'); }; dz.ondragleave = () => dz.classList.remove('drop');
  dz.ondrop = e => { e.preventDefault(); dz.classList.remove('drop'); takeFile(e.dataTransfer.files[0]); };
  $('#imp').onclick = () => {
    const text = $('#pt2').value.trim() ? $('#pt2').value : fileText, box = $('#pmsg');
    if (fileJson && !$('#pt2').value.trim()) { adopt(fileJson.p, $('#pn').value.trim() || fileJson.name || '未命名项目'); return; }
    if (!text.trim()) { box.innerHTML = '<p class="warn">先选一个文件，或者把表格粘贴进来。</p>'; return; }
    let plan = DEFAULT_PLAN, perr = [];
    if ($('#pr2').value.trim()) { const r = parseRooms($('#pr2').value); perr = r.errors; plan = r.plan; }
    const t = perr.length ? {errors: [], warnings: []} : tableToProject(parseTable(text), plan), p = t.project, errors = [...perr, ...t.errors], warnings = t.warnings;
    if (errors.length) { box.innerHTML = `<p class="warn"><b>没有导入。</b>有 ${errors.length} 处要改，改完再导一次：</p><ul class="errs">${errors.slice(0, 30).map(e => `<li>${esc(e)}</li>`).join('')}</ul>${errors.length > 30 ? `<p class="mut small">只列出前 30 处。</p>` : ''}`; return; }
    adopt(p, $('#pn').value.trim() || '未命名项目', warnings);
  };
  $('#shr').onclick = async () => {
    const url = location.origin + location.pathname + '#s=' + await pack(shareObject(!$('#snq').checked)), kb = (url.length / 1024).toFixed(1);
    const local = /^(localhost|127\.|\[::1\])/.test(location.host);
    $('#smsg').innerHTML = `<textarea id="surl" rows="3" readonly>${esc(url)}</textarea><div><button class="pill on" id="scp">复制链接</button>${navigator.share ? ' <button class="pill" id="ssys">用系统分享</button>' : ''} <a class="pill" href="${esc(url)}" target="_blank" rel="noopener">在新标签页里看业主看到的样子</a></div>
      <p class="mut small">链接长 ${kb} KB：整个项目都压在链接里，所以很长，也因此不经过任何服务器。改了项目要重新生成，旧链接不会跟着变。${url.length > 30000 ? '这么长的链接有些聊天软件会截断，发之前自己先点开试一次。' : ''}</p>
      ${local ? '<p class="warn">现在这个网站只开在你自己的电脑上（地址是 localhost），这个链接发给别人打不开。把 app 目录放到一个能公开访问的网址之后再生成。</p>' : ''}`;
    const sy = $('#ssys'); if (sy) sy.onclick = () => navigator.share({title: PNAME, url}).catch(() => {});
    $('#scp').onclick = async () => { try { await navigator.clipboard.writeText(url); $('#scp').textContent = '已复制'; } catch (x) { $('#surl').select(); $('#scp').textContent = '已选中，请按复制键'; } };
  };
  const pj = $('#pjson'); if (pj) pj.onclick = () => { const o = shareObject(); const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([JSON.stringify(o)], {type: 'application/json'})); el.download = `${PNAME}.qiguang.json`; el.click(); };
  const pc = $('#pcsv'); if (pc) pc.onclick = () => dl(projectToCsv(DATA), `${PNAME}-设备清单.csv`);
  const pr = $('#prst'); if (pr) pr.onclick = () => { if (!confirm(`从这个浏览器里删掉"${PNAME}"，换回样板方案？删掉后找不回来，需要留底请先点"下载项目文件"。`)) return;
    LS.removeItem(PKEY); LS.removeItem(QKEY); useProject(SAMPLE, 'sample', '天光（样板）'); project(); };
}
boot();
