const mqtt = require('mqtt'), r = () => Math.random().toString(36).slice(2);
const list = [['wss://broker.emqx.io:8084/mqtt'], ['wss://broker.hivemq.com:8884/mqtt'], ['wss://test.mosquitto.org:8081/'], ['wss://public.cloud.shiftr.io', { username: 'public', password: 'public' }]];
const conn = (u, o) => new Promise((ok, no) => { const c = mqtt.connect(u, { protocolVersion: 4, reconnectPeriod: 0, connectTimeout: 9000, clientId: 'p' + r(), ...o }); c.once('connect', () => ok(c)); c.once('error', no); c.once('close', () => no(Error('closed'))); });
Promise.all(list.map(async ([u, o]) => { try {
  const t = 'gomoku-link/probe' + r(), a = await conn(u, o); await a.publishAsync(t + '/x', 'one', { retain: true, qos: 1 }); await a.publishAsync(t + '/x', 'two', { retain: true, qos: 1 });
  const get = async (f, ms) => { const c = await conn(u, o), t0 = Date.now(); const p = new Promise(res => { c.on('message', (_, m, k) => res(m + ' retain=' + k.retain + ' ' + (Date.now() - t0) + 'ms')); setTimeout(() => res('nothing'), ms); }); const g = await c.subscribeAsync(f); const v = await p; c.end(true); return v + ' granted=' + g[0].qos; };
  const [w, e] = await Promise.all([get(t + '/+', 9000), get(t + '/x', 9000)]); await a.publishAsync(t + '/x', '', { retain: true }); a.end(true); console.log('PROBE', u, '| wildcard:', w, '| exact:', e);
} catch (e) { console.log('PROBE', u, 'error', e.message); } })).then(() => process.exit(0));
