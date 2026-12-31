// 两个独立浏览器通过真实中继对下几手；每个中继单独测一遍，再一起测。
// 本地试跑：RELAYS=ws://127.0.0.1:1234/mqtt node test/live.js
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const all = process.env.RELAYS ? process.env.RELAYS.split(',') : src.match(/RELAYS = .*?\[(.*?)\]/)[1].match(/wss:[^']+/g);
const head = (p, h) => p.waitForFunction(h => document.getElementById('head').textContent === h, h, { timeout: 25000 });
const stones = (p, n) => p.waitForFunction(n => document.querySelectorAll('.stone').length === n, n, { timeout: 15000 });
const tap = async (p, x, y) => { const r = await p.locator('#board').boundingBox(), k = r.width / 640; await p.mouse.click(r.x + (40 + x * 40) * k, r.y + (40 + y * 40) * k); };
async function run(browser, base, relays) {
  const open = async (c, u) => { const p = await c.newPage(); await p.goto(u); return p; };
  const user = async () => { const c = await browser.newContext({ viewport: { width: 1100, height: 800 } }); await c.addInitScript(r => { window.GOMOKU_RELAYS = r; }, relays); return c; };
  const a = await user(), b = await user(); let step = '连接';
  try {
    let H = await open(a, base); await H.waitForFunction(() => !/连接/.test(document.getElementById('sub').textContent), null, { timeout: 25000 });
    step = '入座'; await H.click('#copy'); const link = await H.inputValue('#link');
    const G = await open(b, link); await head(G, '等对方落子'); await head(H, '轮到你走');
    step = '落子'; await tap(H, 7, 7); await stones(G, 1); const t = Date.now(); await tap(G, 8, 8); await stones(H, 2); const ms = Date.now() - t;
    const up = p => p.waitForFunction(() => !/连接/.test(document.getElementById('sub').textContent), null, { timeout: 25000 });
    step = '对方离线时落子，对方回来后看到'; await H.close(); await G.close();
    H = await open(a, link); await stones(H, 2); await up(H); await tap(H, 7, 8); await stones(H, 3); await H.waitForTimeout(2000); await H.close();
    const G2 = await open(b, link); await stones(G2, 3);
    step = '房主发完链接就离开，朋友照样入座'; await G2.close();
    const c = await user(), d = await user(); H = await open(c, base); await up(H); await H.click('#copy'); const l2 = await H.inputValue('#link'); await H.waitForTimeout(2000); await H.close();
    const D = await open(d, l2); await head(D, '等对方落子'); await c.close(); await d.close();
    console.log('通过', relays.join(' + '), `一手约 ${ms} ms`); return true;
  } catch (e) { console.log('失败', relays.join(' + '), '卡在：' + step, String(e.message).split('\n')[0]); return false; }
  finally { await a.close(); await b.close(); }
}
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : path.basename(q.url)); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'font/woff2' }); r.end(fs.readFileSync(f)); });
  await new Promise(r => s.listen(0, r));
  const base = process.env.SITE || `http://localhost:${s.address().port}/`, browser = await chromium.launch();
  const res = await Promise.all([...all.map(u => [u]), ...(all.length > 1 ? [all] : [])].map(r => run(browser, base, r)));
  await browser.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();
