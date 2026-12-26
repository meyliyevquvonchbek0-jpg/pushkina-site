// Tibbiy rus tili A1 (24 mavzu): kitobdagi QR audio — /audio/tibbiya1/NN-S  (S: 1 = yangi so'zlar, 2 = audio test)
// Manba va matnlar tibbiya1.json da. Audio bir marta yuklab olinib Supabase "tts/tibbiya1/" ga saqlanadi.
const fs = require('fs'), path = require('path'), os = require('os');
module.exports = function (app, sc, SB_URL) {
  const DIR = path.join(os.tmpdir(), 'tibbiya1');
  let DATA = {};
  try { DATA = JSON.parse(fs.readFileSync(path.join(__dirname, 'tibbiya1.json'), 'utf8')); } catch (e) { console.log('tibbiya1: json yo\'q'); }
  // Loyihadagi tayyor fayl (tibbiya1/NN-S.mp3) bo'lsa, birinchi navbatda o'sha beriladi
  const own = (id) => path.join(__dirname, 'tibbiya1', id + '.mp3');
  const ver = (id) => { try { return '?v=' + fs.statSync(own(id)).size; } catch (e) { return ''; } };
  const pub = (id) => SB_URL + '/storage/v1/object/public/tts/tibbiya1/' + id + '.mp3';
  const st = { total: 0, supabase: 0, disk: 0, done: false, errors: [] };
  (async () => {
    try { fs.mkdirSync(DIR, { recursive: true }); } catch (e) {}
    for (const [n, t] of Object.entries(DATA)) for (const s of ['1', '2']) {
      if (!t[s]) continue; if (!t[s].src && !fs.existsSync(own(n + '-' + s))) continue;
      const id = n + '-' + s; st.total++;
      if (fs.existsSync(own(id))) { st.own = (st.own || 0) + 1; continue; }
      try {
        try { const h = await fetch(pub(id), { method: 'HEAD' }); if (h.ok) { st.supabase++; continue; } } catch (e) {}
        const r = await fetch(t[s].src); if (!r.ok) throw new Error('manba ' + r.status);
        const buf = Buffer.from(await r.arrayBuffer());
        fs.writeFileSync(path.join(DIR, id + '.mp3'), buf); st.disk++;
        if (sc) {
          const { error } = await sc.storage.from('tts').upload('tibbiya1/' + id + '.mp3', buf, { contentType: 'audio/mpeg', upsert: true, cacheControl: '31536000' });
          if (error) st.errors.push(id + ': ' + error.message); else st.supabase++;
        }
      } catch (e) { st.errors.push(id + ': ' + e.message); }
    }
    st.done = true; console.log('tibbiya1 audio:', JSON.stringify(st));
  })();
  const esc = (t) => String(t || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plain = (t) => String(t).replace(/\u0301/g, '');
  function page(n, s) {
    const t = DATA[n]; if (!t || !t[s]) return null; const it = t[s];
    const tab = (k, l) => t[k] ? `<a class="tab${k === s ? ' on' : ''}" href="/audio/tibbiya1/${n}-${k}">${l}</a>` : '';
    let body = '';
    if (it.groups) body += it.groups.map((g, i) => `<div class="card g${i % 3}"><div class="gh">${esc(g.t)}</div>${g.w.map(([r, u]) => `<div class="w"><b class="ru" lang="ru">${esc(r)}</b><span>${esc(u)}</span></div>`).join('')}</div>`).join('');
    if (it.text) body += `<div class="card"><div class="ttl" lang="ru">Текст</div>${it.text.map((x) => `<p class="ru" lang="ru">${esc(x)}</p>`).join('')}</div>`;
    if (it.parts) body += `<div class="card"><div class="ttl">Vazifalar</div>${it.parts.map((x, i) => `<div class="pt"><i>${i + 1}</i><span>${esc(x)}</span></div>`).join('')}<div class="note">Javoblarni kitobga yozing. Audioni ikki marta tinglang.</div></div>`;
    return `<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${+n}-mavzu · ${esc(plain(t.ru))} — ${esc(it.title)}</title><link rel="icon" href="/icon-192.png"><style>
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,Segoe UI,Roboto,Inter,Arial,sans-serif;background:#eef6f5;color:#16283e}
.top{background:#0f2c4c;color:#fff;padding:18px 18px 38px}.in{max-width:692px;margin:0 auto}
.brand{display:flex;align-items:center;gap:10px;font-size:13px;color:#7fd3cc}.brand img{width:34px;height:34px;border-radius:50%;background:#faf7f0}
h1{margin:14px 0 2px;font-size:24px}.uz{color:#7fd3cc;font-size:15px}
.wrap{max-width:720px;margin:0 auto;padding:0 14px 40px}.tabs{display:flex;gap:8px;margin:-22px 0 14px}
.tab{flex:1;text-align:center;padding:12px 6px;border-radius:12px;background:#fff;color:#0f2c4c;text-decoration:none;font-weight:600;font-size:15px;box-shadow:0 2px 8px rgba(15,44,76,.12)}.tab.on{background:#0c7f79;color:#fff}
.card{background:#fff;border-radius:18px;padding:16px;box-shadow:0 2px 10px rgba(15,44,76,.08);margin-bottom:14px}
.ttl{font-weight:700;font-size:18px;margin:0 0 12px;color:#0f2c4c}audio{width:100%}
.sp{display:flex;gap:8px;margin-top:10px;align-items:center;flex-wrap:wrap;font-size:14px;color:#607082}
.sp button{border:1px solid #0c7f79;background:#fff;color:#0f2c4c;border-radius:20px;padding:9px 15px;font-size:14px}.sp button.on{background:#0c7f79;color:#fff}
.gh{font-weight:700;font-size:20px;margin-bottom:6px;color:#0f2c4c}.g1 .gh{color:#c8503f}.g2 .gh{color:#0c7f79}
.w{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid #e3efee;font-size:18px}.w span{color:#607082;font-size:16px;text-align:right}
p.ru{font-size:18px;line-height:1.6;margin:0 0 8px}
.pt{display:flex;gap:12px;align-items:flex-start;padding:9px 0;font-size:17px;line-height:1.4}.pt i{flex:none;width:28px;height:28px;border-radius:50%;background:#c8503f;color:#fff;font-style:normal;font-weight:700;font-size:15px;display:flex;align-items:center;justify-content:center}
.note{margin-top:8px;padding:10px 12px;border-radius:12px;background:#e3f4f2;font-size:15px}
.foot{text-align:center;color:#607082;font-size:13px;margin-top:18px}.foot a{color:#0c7f79}
</style></head><body><div class="top"><div class="in"><div class="brand"><img src="/icon-192.png" alt="">Akademiya Pushkina · Tibbiy rus tili · A1</div>
<h1>${+n}-mavzu · ${esc(t.ru)}</h1><div class="uz">${esc(t.uz)}</div></div></div>
<div class="wrap"><div class="tabs">${tab('1', 'Yangi so‘zlar')}${tab('2', 'Audio test')}</div>
<div class="card"><div class="ttl">${esc(it.title)}</div><audio controls preload="metadata" src="/audio/tibbiya1/${n}-${s}.mp3${ver(n + '-' + s)}"></audio>
<div class="sp">Tezlik: <button data-r="0.85">Sekinroq</button><button data-r="1" class="on">Oddiy</button><button data-r="1.15">Tezroq</button></div></div>
${body}<div class="foot">Akademiya Pushkina · Samarqand · <a href="https://www.pushkina.uz">www.pushkina.uz</a></div></div>
<script>var a=document.querySelector('audio'),b=[].slice.call(document.querySelectorAll('[data-r]'));b.forEach(function(x){x.onclick=function(){a.playbackRate=+x.dataset.r;b.forEach(function(y){y.classList.toggle('on',y===x)})}})</script></body></html>`;
  }
  app.get('/audio/tibbiya1/_status', (req, res) => res.json(st));
  app.get(/^\/audio\/tibbiya1\/(\d\d)-([12])\.mp3$/, async (req, res) => {
    const id = req.params[0] + '-' + req.params[1], f = path.join(DIR, id + '.mp3');
    if (!(DATA[req.params[0]] || {})[req.params[1]]) return res.status(404).send('audio topilmadi');
    if (fs.existsSync(own(id))) { res.setHeader('Cache-Control', 'public, max-age=86400'); return res.sendFile(own(id), { headers: { 'Content-Type': 'audio/mpeg' } }); }
    if (fs.existsSync(f)) { res.setHeader('Cache-Control', 'public, max-age=86400'); return res.sendFile(f, { headers: { 'Content-Type': 'audio/mpeg' } }); }
    try { const h = await fetch(pub(id), { method: 'HEAD' }); if (h.ok) return res.redirect(302, pub(id)); } catch (e) {}
    res.status(404).send('audio topilmadi');
  });
  app.get(/^\/audio\/tibbiya1\/(\d\d)-([12])$/, (req, res) => {
    const h = page(req.params[0], req.params[1]); if (!h) return res.status(404).send('Bu mavzu hali qo‘shilmagan');
    res.setHeader('Cache-Control', 'no-cache'); res.type('html').send(h);
  });
};
