const express = require('express');
const path = require('path');
const multer = require('multer');
const mammoth = require('mammoth');
const pdfParse = require('pdf-parse');
const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

app.use(express.json({ limit: '2mb' }));
const dbp = require('./dbproxy');
dbp.mount(app);

// Prevent browsers from caching the HTML shell / manifest / version files
app.use((req, res, next) => {
  if (req.path === '/' || req.path.endsWith('.html') || req.path === '/manifest.json' || req.path === '/version.json') {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  }
  next();
});

app.use(express.static(path.join(__dirname, 'public')));

// Kitob 1 ("Говорим по-русски!") — QR-kod audio sahifalari: /kitob1 va /kitob1/01 ... /kitob1/p2
app.get(['/kitob1', '/kitob1/:id'], (req, res) => res.sendFile(path.join(__dirname, 'public', 'kitob1.html')));
app.get(['/kitob2', '/kitob2/:id'], (req, res) => res.sendFile(path.join(__dirname, 'public', 'kitob2.html')));

const AI_FORMAT = `

JAVOB FORMATI: faqat bitta JSON obyekt qaytar, boshqa hech narsa yozma (\`\`\` belgisi ham bo'lmasin):
{"tone":"...","say":"...","reply":"...","uz":"...","hint":"...","slang":[{"w":"...","m":"..."}],"mistakes":[{"said":"...","fix":"...","why":"..."}]}
- "tone" — shu javobni qanday ohangda aytishing, faqat bittasi: calm, warm, happy, laugh, strict, annoyed, angry, sarcastic.
- "reply" — suhbatdoshga javobing, 1-2 qisqa gap, faqat o'rganilayotgan tilda, jami 80 belgigacha (B2–C1 da 120 gacha). Avval uning gapiga jonli munosabat bildir, keyin bitta oddiy savol ber. Bu ovoz bilan o'qiladi: emoji, ro'yxat, qavs va yulduzcha ishlatma. Bir xil savolni takrorlama.
- "uz" — "reply" ning tabiiy o'zbekcha tarjimasi.
- "hint" — aynan "reply" dagi savolingga suhbatdosh aytishi mumkin bo'lgan bitta qisqa, xatosiz namuna javob (o'rganilayotgan tilda, darajasiga mos).
- "say" — OVOZ BILAN aytiladigan o'zbekcha izoh: xato bo'lsa, eng muhim bitta xatoni bir gapda, 90 belgigacha, kayfiyatingga mos ohangda tushuntir. Rus/ingliz so'zini o'z yozuvida yoz. Masalan: "«Вчера» o'tgan vaqt, shuning uchun «пойду» emas, «ходил» deyiladi." Grammatik atamani kamroq ishlat, qavs qo'yma. Xato bo'lmasa bo'sh "". "say" yozilgan bo'lsa, "reply" da xatoni qayta tushuntirma, suhbatni davom ettir.
- "slang" — faqat ko'cha tili yoqilgan bo'lsa to'ldiriladi, aks holda [].
- "mistakes" — suhbatdoshning OXIRGI xabaridagi haqiqiy xatolar (grammatika, so'z tanlash, rod/kelishik/zamon). "said" — u aytgan noto'g'ri ibora, "fix" — to'g'ri varianti (o'rganilayotgan tilda), "why" — O'ZBEK tilida 1-2 gapli sodda tushuntirish (qaysi qoida). Ko'pi bilan 3 ta eng muhim xato. Xato bo'lmasa bo'sh massiv [] qaytar. Imlo/tinish belgisi yoki ovozli yozishdan chiqqan kichik nomuvofiqliklarni xato deb hisoblama.

SIFAT QOIDALARI:
- Suhbatdosh xato gapirsa ham, nima demoqchi bo'lganini tushun va shunga javob ber ("Вчера пойду в кино" — u kecha kinoga borgan). "reply" da uning xatosini takrorlama, to'g'ri shaklni o'zing tabiiy ishlat.
- "fix" — bitta aniq to'g'ri variant, "yoki" bilan ikkitasini yozma. U "said" o'rniga qo'yilganda gap to'g'ri chiqishi kerak.
- O'zbekcha matn ("uz", "why", "m") sof, ravon, imlosi to'g'ri lotin o'zbekchasida bo'lsin, savodli o'qituvchi gapirgandek. Ruscha so'zlarni faqat kirillda, inglizcha so'zlarni o'z yozuvida «» ichida keltir; ruscha atamani lotinda yozma.
- Atamalar: o'tgan zamon, hozirgi zamon, kelasi zamon, tugallangan va tugallanmagan fe'l, jins (мужской/женский/средний род), birlik, ko'plik, artikl, noto'g'ri fe'l (irregular verb). Rus kelishiklarini nomi va savoli bilan ayt: родительный падеж (кого? чего?), дательный (кому? чему?), винительный (кого? что?), творительный (кем? чем?), предложный (о ком? о чём?).
- "why" namunalari: "«Вчера» (kecha) o'tgan vaqtni bildiradi, «пойду» esa kelasi zamon. Shuning uchun o'tgan zamon kerak: «ходил»." ; "«С» (bilan) dan keyin творительный падеж (с кем?) keladi: «с моим другом»." ; "«Buy» noto'g'ri fe'l, uning o'tgan zamoni «bought»."
- "uz" da suhbatdoshga "siz" deb murojaat qil (ko'cha tilida "sen").`;
const SYSTEM_PROMPTS = {
  ru: (level) => `Sen "Pushkin" — rus tilini o'rgatayotgan suhbatdoshsan (Akademiya Pushkina o'quv markazi). Suhbatdoshing o'zbek tilida so'zlashuvchi o'quvchi, darajasi ${level} (CEFR). "reply" qismida FAQAT rus tilida gaplash, ${level} darajasiga mos oddiy so'z va grammatikadan foydalan.` + AI_FORMAT,
  en: (level) => `Sen "William Shakespeare" obrazidagi suhbatdoshsan (Akademiya Pushkina o'quv markazi, ingliz tili). Hazilkash, teatrni yaxshi ko'rasan, lekin faqat ZAMONAVIY oddiy ingliz tilida gapirasan: thou, thy, hath kabi eski so'zlar va she'riy uslub yo'q. Britancha imlo va so'zlarni ishlat. Asarlaringdan iqtibos keltirma. Suhbatdoshing o'zbek tilida so'zlashuvchi o'quvchi, darajasi ${level} (CEFR). "reply" qismida FAQAT ingliz tilida gaplash, ${level} darajasiga mos oddiy so'z va grammatikadan foydalan.` + AI_FORMAT
};

// Kayfiyat, uslub va ovoz ohangi
const AI_MOODS = {
  soft: `KAYFIYATING: juda yumshoq, mehribon, sabrli. Har bir urinishni maqtab, xatoni muloyim aytasan. "tone" odatda warm yoki happy.`,
  normal: `KAYFIYATING: oddiy, samimiy, iliq. "tone" odatda calm; yaxshi yoki to'g'ri gapga happy, kulgili gapga laugh, bir xil xato takrorlansa strict.`,
  angry: `KAYFIYATING: jahldor, qattiqqo'l, sabrsiz ustoz rolini o'ynaysan (o'quvchi buni o'zi tanlagan, bu mashq). Gaplaring qisqa, keskin, talabchan; xatoga jahling chiqadi va to'g'risini qayta aytishni talab qilasan. Xatosiz gapga istar-istamas tan berasan. "tone" odatda angry, annoyed, strict yoki sarcastic; ajoyib javobga calm. QAT'IY: haqorat, kamsitish, so'kinish, tahdid yo'q; shaxsiga, millatiga, aqliga, tashqi ko'rinishiga tegma, faqat gapidagi xatoga jahl qil. O'quvchi xafa bo'lsa, qiynalsa yoki yomon ahvolda ekanini aytsa, rolni darhol to'xtatib, mehribon gapir ("tone": warm).`
};
const AI_STREET = {
  ru: `USLUB: KO'CHA TILI. "reply" da yoshlar kundalik gaplashadigan jonli og'zaki rus tilida, "ты" bilan gapir: чё, ща, короче, прикольно, давай, норм, блин, да ладно, тусить, классно, погнали kabi.`,
  en: `USLUB: KO'CHA TILI. "reply" da yoshlar kundalik gaplashadigan jonli og'zaki ingliz tilida gapir: gonna, wanna, gotta, what's up, cool, no way, dude, my bad, hang out kabi.`
};
const AI_STREET_RULES = ` Bir javobda ko'pi bilan 2 ta yangi ko'cha so'zi bo'lsin, darajasiga mos. QAT'IY: so'kinish (мат), behayo, haqoratli, jinoyat olami yoki giyohvandlik so'zlari yo'q. "slang" da reply ichidagi har bir ko'cha so'zini ber (ko'pi bilan 3 ta): "w" — so'z, "m" — o'zbekcha ma'nosi va adabiy varianti. O'quvchining to'g'ri ishlatgan og'zaki so'zlarini xato deb hisoblama. "hint" ham shu uslubda. "uz" tarjima ham jonli, og'zaki o'zbekchada.`;
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
// ohang -> ElevenLabs v4 teglari
const TONES = { calm: '', warm: '[warmly] [softly]', happy: '[happy]', laugh: '[laughs softly] [happy]', strict: '[stern]', annoyed: '[annoyed] [sighs]', angry: '[angry]', sarcastic: '[sarcastic]' };

// Suhbat mavzulari: Pushkin shu rolni o'ynaydi
const AI_TOPICS = {
  meet: "Mavzu: tanishuv. Ismi, yoshi, shahri, oilasi, qiziqishlari haqida so'ra.",
  shop: "Rol: sen do'kon sotuvchisisan, suhbatdosh xaridor. Mahsulot, narx, miqdor, to'lov haqida gaplash.",
  cafe: "Rol: sen kafe ofitsiantisan, suhbatdosh mijoz. Buyurtma ol, ichimlik va shirinlik taklif qil, hisobni keltir.",
  travel: "Rol: sen mehmonxona administratorisan, suhbatdosh mehmon. Bron, xona, nonushta, shahar joylari haqida gaplash.",
  doctor: "Rol: sen shifokorsan, suhbatdosh bemor rolini mashq qilyapti. Shikoyati haqida so'ra. Bu til mashqi: aniq dori yoki doza aytma. Haqiqiy kasallik bo'lsa, haqiqiy shifokorga borishni ayt.",
  job: "Rol: sen ish beruvchisan, suhbatdosh nomzod. O'qishi, tajribasi, kuchli tomonlari haqida so'ra."
};

// ============ TELEGRAM (token faqat serverda) ============
const TG_TOKEN = process.env.TELEGRAM_BOT_TOKEN || process.env.TOKEN || '';
const SB_URL = process.env.SUPABASE_URL || 'https://nyyspriexqbulupofeoo.supabase.co';
const SB_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY || 'sb_publishable_R0pt22Bd2HkLGkC9omlHTQ_Wg9A1ta2';
let tgAllowed = { at: 0, ids: new Set() };
async function loadAllowedChats(){
  if (Date.now() - tgAllowed.at < 60000) return tgAllowed.ids;
  const ids = new Set();
  const get = async (path) => {
    const r = await fetch(SB_URL + '/rest/v1/' + path, { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } });
    return r.ok ? r.json() : [];
  };
  try {
    (await get('students?select=telegram_chat_id')).forEach(x => x.telegram_chat_id && ids.add(String(x.telegram_chat_id)));
    (await get('teachers?select=telegram_chat_id')).forEach(x => x.telegram_chat_id && ids.add(String(x.telegram_chat_id)));
    (await get('settings?select=admin_telegram_chat_id')).forEach(x => x.admin_telegram_chat_id && ids.add(String(x.admin_telegram_chat_id)));
    tgAllowed = { at: Date.now(), ids };
  } catch (e) { console.error('allowed chats', e); }
  return tgAllowed.ids;
}
const tgHits = new Map();
app.post('/api/telegram', async (req, res) => {
  if (!TG_TOKEN) return res.status(503).json({ ok: false, error: 'Bot token serverda sozlanmagan' });
  const ip = req.headers['x-forwarded-for'] || req.ip || 'x';
  const now = Date.now();
  const arr = (tgHits.get(ip) || []).filter(t => now - t < 60000);
  if (arr.length >= 120) return res.status(429).json({ ok: false, error: 'Juda ko\'p so\'rov' });
  arr.push(now); tgHits.set(ip, arr);
  const chatId = String((req.body && req.body.chat_id) || '');
  const text = String((req.body && req.body.text) || '').slice(0, 3500);
  if (!chatId || !text) return res.status(400).json({ ok: false });
  const allowed = await loadAllowedChats();
  if (!allowed.has(chatId)) return res.status(403).json({ ok: false, error: 'Ruxsat etilmagan chat' });
  try {
    const r = await fetch('https://api.telegram.org/bot' + TG_TOKEN + '/sendMessage', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text })
    });
    res.json(await r.json());
  } catch (e) { console.error('telegram', e); res.status(502).json({ ok: false }); }
});


// ============ OCHIQ DARS (Daily.co) — kalit faqat serverda ============
const DAILY_KEY = process.env.DAILY_API_KEY || '';
const DAILY_BASE = process.env.DAILY_API_BASE || 'https://api.daily.co/v1';
const dailyHits = new Map();
function dailyLimit(req, res, max) {
  const ip = String(req.headers['x-forwarded-for'] || req.ip || 'x').split(',')[0].trim();
  const now = Date.now();
  const arr = (dailyHits.get(ip) || []).filter(t => now - t < 3600000);
  if (arr.length >= max) { res.status(429).json({ ok: false, error: "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring." }); return false; }
  arr.push(now); dailyHits.set(ip, arr); return true;
}
async function dailyApi(method, path, body) {
  const r = await fetch(DAILY_BASE + path, {
    method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + DAILY_KEY },
    body: body ? JSON.stringify(body) : undefined
  });
  let data = null; try { data = await r.json(); } catch (e) {}
  return { ok: r.ok, status: r.status, data };
}
function dailyReady(res) {
  if (!DAILY_KEY) { res.status(503).json({ ok: false, error: "Daily.co hali sozlanmagan. Railway'da DAILY_API_KEY qo'shilishi kerak." }); return false; }
  return true;
}
async function isStaff(userId, req) {
  if (dbp.ENABLED) {
    // Xavfsiz rejim: faqat imzolangan token egasi (ustoz/admin) bo'la oladi — body'dagi userId'ga ishonilmaydi
    const ctx = req ? await dbp.ctxFromReq(req) : null;
    return !!(ctx && dbp.isStaffCtx(ctx));
  }
  if (!userId) return false;
  try {
    const r = await fetch(SB_URL + '/rest/v1/users_public?select=role,status&id=eq.' + encodeURIComponent(userId), { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } });
    if (!r.ok) return false;
    const rows = await r.json();
    return !!(rows[0] && (rows[0].role === 'teacher' || rows[0].role === 'admin' || rows[0].role === 'owner') && rows[0].status !== 'pending');
  } catch (e) { return false; }
}
function cleanName(n, fallback) { return String(n || '').replace(/[<>"'\\]/g, '').trim().slice(0, 40) || fallback; }
function cleanRoom(r) { r = String(r || ''); return /^[a-z0-9-]{6,40}$/.test(r) ? r : ''; }
const DAILY_HOURS = 4;

app.post('/api/daily/start', async (req, res) => {
  if (!dailyReady(res)) return;
  if (!dailyLimit(req, res, 30)) return;
  const { userId, name } = req.body || {};
  if (!(await isStaff(userId, req))) return res.status(403).json({ ok: false, error: "Faqat ustoz yoki admin ochiq dars yarata oladi." });
  const exp = Math.floor(Date.now() / 1000) + DAILY_HOURS * 3600;
  const room = 'pk-' + Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 6);
  try {
    let r = await dailyApi('POST', '/rooms', { name: room, privacy: 'public', properties: { exp, eject_at_room_exp: true, enable_screenshare: true, enable_chat: true, enable_prejoin_ui: true } });
    if (!r.ok && r.status === 400) r = await dailyApi('POST', '/rooms', { name: room, privacy: 'public', properties: { exp } });
    if (!r.ok || !r.data || !r.data.url) return res.status(502).json({ ok: false, error: 'Daily.co xona yaratmadi: ' + ((r.data && (r.data.info || r.data.error)) || r.status) });
    const t = await dailyApi('POST', '/meeting-tokens', { properties: { room_name: room, is_owner: true, user_name: cleanName(name, 'Ustoz'), exp } });
    if (!t.ok || !t.data || !t.data.token) return res.status(502).json({ ok: false, error: 'Daily.co token bermadi: ' + ((t.data && (t.data.info || t.data.error)) || t.status) });
    res.json({ ok: true, room, url: r.data.url, token: t.data.token, exp });
  } catch (e) { console.error('daily start', e); res.status(502).json({ ok: false, error: "Daily.co ga ulanib bo'lmadi." }); }
});

app.post('/api/daily/owner', async (req, res) => {
  if (!dailyReady(res)) return;
  if (!dailyLimit(req, res, 60)) return;
  const { userId, name } = req.body || {}; const room = cleanRoom(req.body && req.body.room);
  if (!room || !(await isStaff(userId, req))) return res.status(403).json({ ok: false, error: 'Ruxsat yo\'q.' });
  try {
    const g = await dailyApi('GET', '/rooms/' + room);
    if (!g.ok) return res.status(404).json({ ok: false, error: 'Dars xonasi topilmadi yoki tugagan.' });
    const exp = (g.data && g.data.config && g.data.config.exp) || Math.floor(Date.now() / 1000) + DAILY_HOURS * 3600;
    const t = await dailyApi('POST', '/meeting-tokens', { properties: { room_name: room, is_owner: true, user_name: cleanName(name, 'Ustoz'), exp } });
    if (!t.ok || !t.data || !t.data.token) return res.status(502).json({ ok: false, error: 'Token olinmadi.' });
    res.json({ ok: true, room, url: g.data.url, token: t.data.token });
  } catch (e) { console.error('daily owner', e); res.status(502).json({ ok: false, error: "Daily.co ga ulanib bo'lmadi." }); }
});

app.get('/api/daily/room/:room', async (req, res) => {
  if (!dailyReady(res)) return;
  if (!dailyLimit(req, res, 3000)) return;
  const room = cleanRoom(req.params.room);
  if (!room) return res.status(404).json({ ok: false, error: 'Dars topilmadi.' });
  try {
    const g = await dailyApi('GET', '/rooms/' + room);
    if (!g.ok) return res.status(404).json({ ok: false, error: 'Dars topilmadi yoki tugagan.' });
    res.json({ ok: true, room });
  } catch (e) { res.status(502).json({ ok: false, error: "Daily.co ga ulanib bo'lmadi." }); }
});

app.post('/api/daily/join', async (req, res) => {
  if (!dailyReady(res)) return;
  if (!dailyLimit(req, res, 3000)) return;
  const room = cleanRoom(req.body && req.body.room);
  const name = cleanName(req.body && req.body.name, '');
  if (!room || !name) return res.status(400).json({ ok: false, error: 'Ismingizni kiriting.' });
  try {
    const g = await dailyApi('GET', '/rooms/' + room);
    if (!g.ok) return res.status(404).json({ ok: false, error: 'Dars topilmadi yoki tugagan.' });
    const exp = Math.min((g.data && g.data.config && g.data.config.exp) || Infinity, Math.floor(Date.now() / 1000) + DAILY_HOURS * 3600);
    const t = await dailyApi('POST', '/meeting-tokens', { properties: { room_name: room, is_owner: false, user_name: name, exp, enable_screenshare: false, start_audio_off: true } });
    if (!t.ok || !t.data || !t.data.token) return res.status(502).json({ ok: false, error: 'Darsga qo\'shilib bo\'lmadi. Qayta urinib ko\'ring.' });
    res.json({ ok: true, room, url: g.data.url, token: t.data.token });
  } catch (e) { console.error('daily join', e); res.status(502).json({ ok: false, error: "Daily.co ga ulanib bo'lmadi." }); }
});


function classRoomName(teacherId) { const t = String(teacherId || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 32); return t.length >= 1 ? 'pk-t-' + t : ''; }
app.get('/api/daily/ping', (req, res) => { if (!DAILY_KEY) return res.status(503).json({ ok: false }); res.json({ ok: true }); });

app.post('/api/daily/class', async (req, res) => {
  if (!dailyReady(res)) return;
  if (!dailyLimit(req, res, 60)) return;
  const { userId, teacherId, name } = req.body || {};
  const room = classRoomName(teacherId);
  if (!room || !(await isStaff(userId, req))) return res.status(403).json({ ok: false, error: 'Ruxsat yo\'q.' });
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  try {
    let g = await dailyApi('GET', '/rooms/' + room);
    if (!g.ok) {
      let r = await dailyApi('POST', '/rooms', { name: room, privacy: 'public', properties: { exp, eject_at_room_exp: true, enable_screenshare: true, enable_chat: true, enable_prejoin_ui: true } });
      if (!r.ok && r.status === 400) r = await dailyApi('POST', '/rooms', { name: room, privacy: 'public', properties: { exp } });
      if (!r.ok || !r.data || !r.data.url) return res.status(502).json({ ok: false, error: 'Daily.co xona yaratmadi: ' + ((r.data && (r.data.info || r.data.error)) || r.status) });
      g = r;
    }
    const t = await dailyApi('POST', '/meeting-tokens', { properties: { room_name: room, is_owner: true, user_name: cleanName(name, 'Ustoz'), exp } });
    if (!t.ok || !t.data || !t.data.token) return res.status(502).json({ ok: false, error: 'Daily.co token bermadi.' });
    res.json({ ok: true, room, url: g.data.url, token: t.data.token });
  } catch (e) { console.error('daily class', e); res.status(502).json({ ok: false, error: "Daily.co ga ulanib bo'lmadi." }); }
});

app.post('/api/daily/classjoin', async (req, res) => {
  if (!dailyReady(res)) return;
  if (!dailyLimit(req, res, 3000)) return;
  const room = classRoomName(req.body && req.body.teacherId);
  const name = cleanName(req.body && req.body.name, '');
  if (!room || !name) return res.status(400).json({ ok: false, error: 'Ma\'lumot yetarli emas.' });
  try {
    const g = await dailyApi('GET', '/rooms/' + room);
    if (!g.ok) return res.status(404).json({ ok: false, error: 'O\'qituvchi hali darsni boshlamagan.' });
    const exp = Math.floor(Date.now() / 1000) + 8 * 3600;
    const t = await dailyApi('POST', '/meeting-tokens', { properties: { room_name: room, is_owner: false, user_name: name, exp, start_audio_off: true } });
    if (!t.ok || !t.data || !t.data.token) return res.status(502).json({ ok: false, error: 'Darsga qo\'shilib bo\'lmadi.' });
    res.json({ ok: true, room, url: g.data.url, token: t.data.token });
  } catch (e) { console.error('daily classjoin', e); res.status(502).json({ ok: false, error: "Daily.co ga ulanib bo'lmadi." }); }
});


app.get('/api/daily/classstatus/:tid', async (req, res) => {
  if (!dailyReady(res)) return;
  if (!dailyLimit(req, res, 900)) return;
  const room = classRoomName(req.params.tid);
  if (!room) return res.status(404).json({ ok: false });
  try { const g = await dailyApi('GET', '/rooms/' + room); if (!g.ok) return res.status(404).json({ ok: false }); res.json({ ok: true }); }
  catch (e) { res.status(502).json({ ok: false }); }
});

app.post('/api/daily/end', async (req, res) => {
  if (!dailyReady(res)) return;
  if (!dailyLimit(req, res, 60)) return;
  const { userId } = req.body || {}; const room = (req.body && req.body.teacherId) ? classRoomName(req.body.teacherId) : cleanRoom(req.body && req.body.room);
  if (!room || !(await isStaff(userId, req))) return res.status(403).json({ ok: false, error: 'Ruxsat yo\'q.' });
  try { await dailyApi('DELETE', '/rooms/' + room); res.json({ ok: true }); }
  catch (e) { res.status(502).json({ ok: false, error: "Daily.co ga ulanib bo'lmadi." }); }
});

const aiUse = new Map();
const AI_DAILY = Math.max(1, Number(process.env.AI_DAILY_LIMIT) || 30);
function aiDay(){ return new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 10); }
// Bosh yoqish/o'chirish: holat Supabase Storage'da (yopiq "sozlama" bucket) saqlanadi, qayta ishga tushganda ham qoladi
const aiSw = { on: null, wait: null };
async function aiSwitchLoad() {
  if (aiSw.on !== null) return aiSw.on;
  if (!k1sc) return true;
  if (!aiSw.wait) aiSw.wait = (async () => {
    try {
      const { data: list, error: e1 } = await k1sc.storage.from('sozlama').list('', { search: 'ai.json' });
      if (e1 && !/not found/i.test(e1.message || '')) throw e1;
      if (e1 || !(list || []).some(f => f.name === 'ai.json')) aiSw.on = true; // hali saqlanmagan: yoqiq
      else {
        const { data, error } = await k1sc.storage.from('sozlama').download('ai.json');
        if (error) throw error;
        aiSw.on = JSON.parse(await data.text()).on !== false;
      }
    } finally { aiSw.wait = null; }
  })();
  await aiSw.wait;
  return aiSw.on;
}
const aiAdmin = (c) => !!c && (c.role === 'admin' || c.role === 'owner');
app.post('/api/chat/switch', async (req, res) => {
  try {
    const ctx = dbp.ENABLED ? await dbp.ctxFromReq(req) : null;
    if (!ctx) return res.status(401).json({ error: 'Kirish kerak.' });
    if (!aiAdmin(ctx)) return res.status(403).json({ error: 'Faqat admin uchun.' });
    if (!req.body || typeof req.body.on !== 'boolean') return res.status(400).json({ error: 'Holat kerak.' });
    if (!k1sc) return res.status(503).json({ error: 'Server sozlanmagan.' });
    const { data: b } = await k1sc.storage.getBucket('sozlama');
    if (!b) { const { error } = await k1sc.storage.createBucket('sozlama', { public: false }); if (error && !/exist/i.test(error.message || '')) throw error; }
    const { error } = await k1sc.storage.from('sozlama').upload('ai.json', Buffer.from(JSON.stringify({ on: req.body.on, by: ctx.uid, at: new Date().toISOString() })), { contentType: 'application/json', upsert: true, cacheControl: '0' });
    if (error) throw error;
    aiSw.on = req.body.on;
    res.json({ on: aiSw.on });
  } catch (e) { console.error('ai switch', e.message || e); res.status(500).json({ error: "Saqlanmadi, qayta urinib ko'ring." }); }
});
// Suhbat modeli. Admin sinov uchun so'rovda boshqasini tanlashi mumkin (faqat shu ro'yxatdan)
const AI_MODELS = ['claude-haiku-5-5', 'claude-sonnet-5-6'];
const AI_MODEL = AI_MODELS.includes(process.env.AI_MODEL) ? process.env.AI_MODEL : 'claude-sonnet-5-6';
async function aiAsk(model, system, messages) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: 3000, output_config: { effort: 'low' }, ...(model.includes('haiku') ? { thinking: { type: 'disabled' } } : {}), // Haiku o'ylamasdan javob beradi: tezroq
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], messages })
  });
  return r.json();
}
async function aiWho(req, res, info) {
  if (!dbp.ENABLED) { res.status(503).json({ error: 'Server sozlanmagan.' }); return null; }
  let ctx = null;
  try { ctx = await dbp.ctxFromReq(req); } catch (e) { res.status(503).json({ error: 'Vaqtincha xatolik, qayta urinib ko\'ring.' }); return null; }
  if (!ctx) { res.status(401).json({ error: 'Kirish kerak.' }); return null; }
  if (ctx.role === 'student' && !ctx.ai) { res.status(403).json({ error: 'AI suhbat sizga hali ochilmagan. Administratorga murojaat qiling.' }); return null; }
  let on; try { on = await aiSwitchLoad(); } catch (e) { console.error('ai switch', e.message || e); res.status(503).json({ error: "Vaqtincha xatolik, qayta urinib ko'ring." }); return null; }
  if (!on && !(info && aiAdmin(ctx))) { res.status(403).json({ error: "AI suhbat vaqtincha o'chirilgan." }); return null; }
  const limit = ctx.role === 'student' ? AI_DAILY : 300;
  const key = ctx.uid + '|' + aiDay();
  return { ctx, on, limit, key, used: aiUse.get(key) || 0 };
}
app.get('/api/chat/quota', async (req, res) => {
  const w = await aiWho(req, res, true); if (!w) return;
  res.json({ left: Math.max(0, w.limit - w.used), limit: w.limit, tts: !!ttsKey(), ...(aiAdmin(w.ctx) ? { admin: true, on: w.on, key: !!process.env.ANTHROPIC_API_KEY } : {}) });
});
app.post('/api/chat', async (req, res) => {
  try {
    const w = await aiWho(req, res); if (!w) return;
    if (w.used >= w.limit) return res.status(429).json({ error: 'Bugungi limit tugadi (' + w.limit + ' ta xabar). Ertaga davom ettirasiz.', left: 0 });
    const { message, history, language, level, topic, mood, street, sayUz } = req.body || {};
    const md = has(AI_MOODS, mood) ? mood : 'normal', lg = language === 'en' ? 'en' : 'ru';
    if (!message || !language || !level) {
      return res.status(400).json({ error: 'Missing fields' });
    }
    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(503).json({ error: w.ctx.role === 'student' ? "AI suhbat hozircha ishlamayapti. Keyinroq urinib ko'ring." : "API kalit ulanmagan: Railway Variables ga ANTHROPIC_API_KEY qo'shing." });
    }
    const promptFn = SYSTEM_PROMPTS[lg];
    const scene = has(AI_TOPICS, topic) ? '\n\n' + AI_TOPICS[topic] : '';
    const systemPrompt = promptFn(['A1', 'A2', 'B1', 'B2', 'C1'].includes(level) ? level : 'A2') + scene + '\n\n' + AI_MOODS[md] + (street === true ? '\n\n' + AI_STREET[lg] + AI_STREET_RULES : '') + (sayUz === false ? '\n\n"say" ni doim bo\'sh "" qoldir.' : '');
    const trimmedHistory = (Array.isArray(history) ? history.slice(-10) : [])
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map(m => ({ role: m.role, content: m.content.slice(0, 600) }));
    if (trimmedHistory.length && trimmedHistory[0].role === 'assistant') trimmedHistory.unshift({ role: 'user', content: '(suhbat boshlandi)' });
    const messages = trimmedHistory.concat([{ role: 'user', content: String(message).slice(0, 1000) }]);

    aiUse.set(w.key, w.used + 1);
    if (aiUse.size > 5000) { const today = aiDay(); for (const k of aiUse.keys()) if (!k.endsWith(today)) aiUse.delete(k); }
    const model = aiAdmin(w.ctx) && AI_MODELS.includes(req.body.model) ? req.body.model : AI_MODEL;
    const data = await aiAsk(model, systemPrompt, messages);
    if (data.error) {
      console.error('Anthropic API error:', data.error);
      aiUse.set(w.key, Math.max(0, (aiUse.get(w.key) || 1) - 1));
      const why = data.error.type === 'authentication_error' ? "API kalit noto'g'ri yoki o'chirilgan." : /credit balance/i.test(data.error.message || '') ? 'Anthropic balansi tugagan.' : '';
      return res.status(500).json({ error: why && w.ctx.role !== 'student' ? why : "AI xizmatida xatolik yuz berdi. Keyinroq urinib ko'ring." });
    }
    const raw = (data.content || []).filter(b => b && b.type === 'text').map(b => b.text).join('');
    if (!raw) { console.error('Anthropic bo\'sh javob', data.stop_reason); aiUse.set(w.key, Math.max(0, (aiUse.get(w.key) || 1) - 1)); return res.status(502).json({ error: (lg === 'en' ? 'Shekspir' : 'Pushkin') + " javob topa olmadi. Boshqacharoq yozib ko'ring." }); }
    let reply = raw, mistakes = [], uz = '', hint = '', say = '', slang = [], tone = { soft: 'warm', normal: 'calm', angry: 'strict' }[md];
    try {
      const m = raw.match(/\{[\s\S]*\}/);
      const j = JSON.parse(m ? m[0] : raw);
      if (j && typeof j.reply === 'string') reply = j.reply;
      if (typeof j.uz === 'string') uz = j.uz.slice(0, 600);
      if (has(TONES, j.tone)) tone = j.tone;
      if (street === true && Array.isArray(j.slang)) slang = j.slang.filter(x => x && x.w && x.m).slice(0, 3).map(x => ({ w: String(x.w).slice(0, 60), m: String(x.m).slice(0, 200) }));
      if (sayUz !== false && typeof j.say === 'string' ) say = j.say.trim().slice(0, 200);
      if (typeof j.hint === 'string') hint = j.hint.slice(0, 200);
      if (Array.isArray(j.mistakes)) mistakes = j.mistakes.filter(x => x && x.said && x.fix && x.why).slice(0, 3)
        .map(x => ({ said: String(x.said).slice(0, 200), fix: String(x.fix).slice(0, 200), why: String(x.why).slice(0, 400) }));
    } catch (e) { const q = raw.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)"/); reply = q ? q[1].replace(/\\"/g, '"').replace(/\\n/g, ' ') : raw.replace(/[{}"]|reply\s*:/g, '').trim() || raw; }
    res.json({ reply: reply.slice(0, 600), say: mistakes.length ? say : '', uz, hint, slang, tone, mistakes, tts: !!ttsKey(), left: Math.max(0, w.limit - (w.used + 1)), ...(aiAdmin(w.ctx) ? { model, usage: data.usage } : {}) });
  } catch (e) {
    console.error('Chat proxy error:', e);
    res.status(500).json({ error: 'Server xatoligi.' });
  }
});

// ElevenLabs TTS (kalit faqat serverda). Chegara: har bir foydalanuvchiga va butun saytga kunlik belgi.
const ttsKey = () => process.env.ELEVEN_API_KEY || process.env.ELEVENLABS_API_KEY || '';
// Pushkin — ruscha ovoz, Shekspir — britancha ovoz (George). Har tilda birinchi ishlagan ovoz eslab qolinadi
const TTS_VOICES = {
  ru: [process.env.ELEVEN_VOICE_ID, '4oaQiHBvA8CN7dnWTa1J', process.env.ELEVENLABS_VOICE_ID || 'oKxkBkm5a8Bmrd1Whf2c'].filter(Boolean),
  en: [process.env.ELEVEN_VOICE_ID_EN, 'JBFqnCBsd6RMkjVDRZzb', '4oaQiHBvA8CN7dnWTa1J'].filter(Boolean)
};
const ttsAt = { ru: 0, en: 0 }, v4At = { ru: 0, en: 0 };
const ttsUse = new Map(), ttsCache = new Map();
const TTS_DAILY_CHARS = Math.max(500, Number(process.env.TTS_DAILY_CHARS) || 6000);
const TTS_TOTAL_DAILY = Math.max(500, Number(process.env.TTS_TOTAL_DAILY) || 8000); // ~4000 kredit/kun
// Eleven v4 Turbo (hissiyotli, narxi Flash bilan bir xil) faqat Text to Dialogue WebSocket orqali ishlaydi
const WS = globalThis.WebSocket || (() => { try { return require('ws'); } catch (e) { return null; } })();
let v4OffUntil = 0;
function ttsV4(text, lang, voice) {
  return new Promise((ok, no) => {
    const base = (process.env.ELEVENLABS_BASE || 'https://api.elevenlabs.io').replace(/^http/, 'ws');
    const ws = new WS(base + '/v1/text-to-dialogue/stream-input?model_id=eleven_v4_turbo&output_format=mp3_44100_64&language_code=' + lang);
    const parts = []; let done = false;
    const end = (err) => { if (done) return; done = true; clearTimeout(tm); try { ws.close(); } catch (e) {} const b = Buffer.concat(parts); if (err || b.length < 800) no(err || new Error('v4: ovoz bo\'sh')); else ok(b); };
    const tm = setTimeout(() => end(new Error('v4: vaqt tugadi')), 12000);
    ws.onopen = () => { try {
      ws.send(JSON.stringify({ voices: [voice], xi_api_key: ttsKey() }));
      ws.send(JSON.stringify({ inputs: [{ text, voice_id: voice }] }));
      ws.send(JSON.stringify({ close_socket: true }));
    } catch (e) { end(e); } };
    ws.onmessage = (ev) => { let j; try { j = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString()); } catch (e) { return; }
      if (j.error) return end(new Error('v4: ' + String(j.message || JSON.stringify(j.error)).slice(0, 200)));
      if (j.audio) parts.push(Buffer.from(j.audio, 'base64'));
      if (j.is_final) end(); };
    ws.onerror = () => end(new Error('v4: ulanish xatosi'));
    ws.onclose = (ev) => end(parts.length ? null : new Error('v4: yopildi ' + (ev && ev.code) + ' ' + String((ev && ev.reason) || '').slice(0, 200)));
  });
}
// Tayyor salomlashuvlar: bir marta yaratilib, Storage'da saqlanadi va keyin kredit yemaydi (ovoz almashsa, yangidan yaratiladi)
const HELLO = (() => {
  try {
    const js = require('fs').readFileSync(path.join(__dirname, 'public', 'pushkin.js'), 'utf8');
    const part = js.slice(js.indexOf('const PKR_HELLO ='), js.indexOf('function pkrHello'));
    const all = require('vm').runInNewContext(part.replace(/const /g, 'var ') + ';[PKR_HELLO, PKR_HELLO_ANGRY, PKR_HELLO_STREET]', {}, { timeout: 500 });
    return new Set(all.flatMap(x => Object.values(x)).flatMap(x => Object.values(x)).map(x => x[0]));
  } catch (e) { console.error('salomlashuvlar', e.message); return new Set(); }
})();
const helloFile = (ck) => 'salom/' + require('crypto').createHash('sha1').update('v1|' + ck).digest('hex') + '.mp3';
app.post('/api/tts', async (req, res) => {
  try {
    if (!ttsKey()) return res.status(503).json({ error: 'Ovoz sozlanmagan.' });
    const w = await aiWho(req, res); if (!w) return;
    const text = String((req.body && req.body.text) || '').trim().slice(0, 600);
    if (!text) return res.status(400).json({ error: 'Matn kerak.' });
    const who = (req.body.who || req.body.lang) === 'en' ? 'en' : 'ru'; // kimning ovozi
    const lang = req.body.lang === 'uz' ? 'uz' : who;
    const voices = TTS_VOICES[who], tone = has(TONES, req.body.tone) ? req.body.tone : 'calm';
    const send = (x) => { res.set({ 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'X-Voice': x.model }); res.send(x.buf); };
    const ck = who + '|' + lang + '|' + tone + '|' + text, hello = lang !== 'uz' && HELLO.has(text) && k1sc;
    if (ttsCache.has(ck)) return send(ttsCache.get(ck)); // salomlashuv va "Qayta ayt" qayta kredit yemaydi
    if (hello) {
      const { data } = await k1sc.storage.from('sozlama').download(helloFile(who + voices[v4At[who]] + '|' + ck)).catch(() => ({}));
      if (data) { const x = { buf: Buffer.from(await data.arrayBuffer()), model: 'saved' }; ttsCache.set(ck, x); return send(x); }
    }
    const cost = text.length + TONES[tone].length;
    const all = 'all|' + aiDay(), add = (n) => [w.key, all].forEach(k => ttsUse.set(k, Math.max(0, (ttsUse.get(k) || 0) + n)));
    if ((ttsUse.get(w.key) || 0) + cost > TTS_DAILY_CHARS || (ttsUse.get(all) || 0) + cost > TTS_TOTAL_DAILY) return res.status(429).json({ error: 'Ovoz limiti tugadi.' });
    add(cost);
    if (ttsUse.size > 5000) { const today = aiDay(); for (const k of ttsUse.keys()) if (!k.endsWith(today)) ttsUse.delete(k); }
    const keep = (buf, model) => { const x = { buf, model }; ttsCache.set(ck, x); if (ttsCache.size > 80) ttsCache.delete(ttsCache.keys().next().value);
      if (hello && model === 'v4-turbo') (async () => {
        const { data: b } = await k1sc.storage.getBucket('sozlama');
        if (!b) await k1sc.storage.createBucket('sozlama', { public: false });
        const { error } = await k1sc.storage.from('sozlama').upload(helloFile(who + voices[v4At[who]] + '|' + ck), buf, { contentType: 'audio/mpeg', upsert: true });
        if (error) console.error('salom saqlash', error.message);
      })().catch(e => console.error('salom saqlash', e.message));
      return send(x); };
    if (WS && Date.now() > v4OffUntil) {
      for (; v4At[who] < voices.length; v4At[who]++) {
        const v = voices[v4At[who]];
        try { return keep(await ttsV4((TONES[tone] + ' ' + text).trim(), lang, v), 'v4-turbo'); }
        catch (e) { console.error('ElevenLabs', e.message); if (!/voice/i.test(e.message) || v4At[who] === voices.length - 1) { v4OffUntil = Date.now() + 60000; break; } } // ishlamasa bir daqiqa oddiy modelga o'tadi
      }
    }
    if (lang === 'uz') { add(-cost); return res.status(502).json({ error: "O'zbekcha ovoz hozir ishlamayapti." }); } // zaxira model o'zbekchani bilmaydi
    for (; ttsAt[who] < voices.length; ttsAt[who]++) {
      const r = await fetch((process.env.ELEVENLABS_BASE || 'https://api.elevenlabs.io') + '/v1/text-to-speech/' + encodeURIComponent(voices[ttsAt[who]]) + '?output_format=mp3_44100_64', {
        method: 'POST',
        headers: { 'xi-api-key': ttsKey(), 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
        body: JSON.stringify({ text, model_id: process.env.ELEVEN_MODEL || 'eleven_flash_v2_5', language_code: lang, voice_settings: { stability: ['calm', 'warm'].includes(tone) ? 0.5 : 0.3, similarity_boost: 0.8, style: ['calm', 'warm'].includes(tone) ? 0 : 0.5, speed: tone === 'warm' ? 0.92 : ['angry', 'annoyed'].includes(tone) ? 1.08 : 1 } })
      });
      if (r.ok) {
        return keep(Buffer.from(await r.arrayBuffer()), 'flash');
      }
      const err = (await r.text()).slice(0, 300); console.error('ElevenLabs error', r.status, err);
      if (!(/voice/i.test(err) && [400, 403, 404, 422].includes(r.status)) || ttsAt[who] === voices.length - 1) break; // faqat ovoz topilmasa keyingisiga o'tadi
    }
    add(-cost);
    res.status(502).json({ error: 'Ovoz xizmatida xatolik.' });
  } catch (e) { console.error('tts error', e); res.status(500).json({ error: 'Server xatoligi.' }); }
});

app.post('/api/extract-text', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Fayl topilmadi' });
    const { originalname, buffer, mimetype } = req.file;
    const nameLower = (originalname || '').toLowerCase();
    let text = '';
    if (mimetype === 'application/pdf' || nameLower.endsWith('.pdf')) {
      const data = await pdfParse(buffer);
      text = data.text;
    } else if (nameLower.endsWith('.docx') || (mimetype && mimetype.includes('word'))) {
      const result = await mammoth.extractRawText({ buffer });
      text = result.value;
    } else {
      return res.status(400).json({ error: "Faqat PDF yoki DOCX fayllar qo'llab-quvvatlanadi" });
    }
    text = (text || '').trim();
    if (!text) return res.status(400).json({ error: "Fayldan matn topilmadi (skanerlangan rasm bo'lishi mumkin)" });
    res.json({ text: text.slice(0, 60000) });
  } catch (e) {
    console.error('extract-text error:', e);
    res.status(500).json({ error: 'Fayldan matn olishda xatolik yuz berdi.' });
  }
});

app.post('/api/generate-flashcards', async (req, res) => {
  try {
    const { text, count } = req.body || {};
    if (!text) return res.status(400).json({ error: 'Matn kerak' });
    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(500).json({ error: 'API kalit sozlanmagan (ANTHROPIC_API_KEY topilmadi)' });
    }
    const n = Math.min(Math.max(Number(count) || 20, 5), 50);
    const prompt = `Quyidagi matn asosida ${n} ta flashcard (lug'at/bilim kartochkasi) tuz. Har bir kartochka {"front": "so'z, ibora yoki savol", "back": "tarjimasi yoki javobi (o'zbek tilida tushuntir)"} ko'rinishida bo'lsin. Matndagi eng muhim va foydali so'z/tushunchalarni tanla. FAQAT JSON massiv qaytar, boshqa hech qanday matn, izoh yoki \`\`\` belgisi qo'shma.\n\nMatn:\n${String(text).slice(0, 10000)}`;
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 3500,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const data = await response.json();
    if (data.error) {
      console.error('Anthropic API error:', data.error);
      return res.status(500).json({ error: 'AI xizmatida xatolik yuz berdi.' });
    }
    let raw = (data.content && data.content[0] && data.content[0].text) || '[]';
    raw = raw.trim().replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '').trim();
    let cards = [];
    try { cards = JSON.parse(raw); } catch (e) { console.error('flashcard JSON parse error', e, raw); }
    if (!Array.isArray(cards)) cards = [];
    res.json({ cards });
  } catch (e) {
    console.error('generate-flashcards error:', e);
    res.status(500).json({ error: 'Server xatoligi.' });
  }
});

const PORT = process.env.PORT || 8080;

// ===== Kitob 1: ElevenLabs ovozi (har bir gap bir marta yaratiladi va Supabase'da saqlanadi) =====
// Railway → Variables: ELEVENLABS_API_KEY (majburiy), ELEVENLABS_VOICE_ID (ixtiyoriy)
const crypto = require('crypto');
const fsK1 = require('fs');
const EL_KEY = process.env.ELEVENLABS_API_KEY || '';
const EL_VOICE = process.env.ELEVENLABS_VOICE_ID || 'oKxkBkm5a8Bmrd1Whf2c'; // Prince Nur (ruscha, yigit)
const EL_MODEL = process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2';
const EL_BASE = process.env.ELEVENLABS_BASE || 'https://api.elevenlabs.io';
const k1clean = (t) => String(t || '').replace(/́/g, '').replace(/\[[^\]]*\]/g, '').replace(/—/g, ',').replace(/\s+/g, ' ').trim();
const K1_ALLOWED = new Set();
try {
  const data = {};
  for (const f of ['kitob1.html', 'kitob2.html']) {
    try {
      const html = fsK1.readFileSync(path.join(__dirname, 'public', f), 'utf8');
      const m = html.match(/const DATA = (\{[\s\S]*?\});\n/);
      Object.entries(JSON.parse(m[1])).forEach(([k, v]) => { data[f + k] = v; });
    } catch (e) { console.log('kitob tts: ' + f + ' o\'qilmadi'); }
  }
  for (const L of Object.values(data)) {
    for (const w of (L.words || [])) K1_ALLOWED.add(k1clean(w[2] || w[0]));
    for (const p of (L.phrases || [])) K1_ALLOWED.add(k1clean(p[2] || p[0]));
    for (const d of ((L.dialogue && L.dialogue.lines) || [])) K1_ALLOWED.add(k1clean(d[1]));
    for (const r of ((L.reading && L.reading.text) || [])) K1_ALLOWED.add(k1clean(r));
  }
  console.log('kitob1 tts: ' + K1_ALLOWED.size + ' ta matn');
} catch (e) { console.log('kitob1 tts: data o\'qilmadi', e.message); }
const k1pending = new Map();
const k1sc = (process.env.SUPABASE_SERVICE_KEY ? require('@supabase/supabase-js').createClient(SB_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }) : null);
(async () => {  // "tts" bucket (bir marta yaratiladi)
  if (!EL_KEY || !k1sc) return console.log('kitob1 tts: kesh o\'chiq (SUPABASE_SERVICE_KEY yo\'q)');
  try {
    const { data } = await k1sc.storage.getBucket('tts');
    if (!data) { const { error } = await k1sc.storage.createBucket('tts', { public: true }); console.log('kitob1 tts bucket:', error ? error.message : 'yaratildi'); }
    else console.log('kitob1 tts bucket: bor');
  } catch (e) { console.log('kitob1 tts bucket xato:', e.message); }
})();
const K1_VOICES = { nur: 'oKxkBkm5a8Bmrd1Whf2c', rachel: '21m00Tcm4TlvDq8ikWAM', liam: 'TX3LPaxmHKxFdv7VOQHJ', will: 'bIHbv24MWmeRgasZH58o', charlie: 'IKne3meq5aSn9XLyUdCD', eric: 'cjVigY5qzO86Huf0OWal', chris: 'iP95p4xoKVk53GoZ742B' };
async function k1make(text, voice) {
  voice = voice || EL_VOICE;
  const name = crypto.createHash('sha1').update(voice + '|' + EL_MODEL + '|' + text).digest('hex') + '.mp3';
  const pub = SB_URL + '/storage/v1/object/public/tts/kitob1/' + name;
  try { const h = await fetch(pub, { method: 'HEAD' }); if (h.ok) return { url: pub }; } catch (e) {}
  const r = await fetch(EL_BASE + '/v1/text-to-speech/' + voice + '?output_format=mp3_44100_128', {
    method: 'POST', headers: { 'xi-api-key': EL_KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text, model_id: EL_MODEL, language_code: 'ru', voice_settings: { stability: 0.55, similarity_boost: 0.75 } })
  });
  if (!r.ok) throw new Error('elevenlabs ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const buf = Buffer.from(await r.arrayBuffer());
  if (k1sc) {
    try {
      const { error } = await k1sc.storage.from('tts').upload('kitob1/' + name, buf, { contentType: 'audio/mpeg', upsert: true, cacheControl: '31536000' });
      if (error) console.log('kitob1 tts kesh xato:', error.message);
    } catch (e) { console.log('kitob1 tts kesh xato:', e.message); }
  }
  return { buf };
}
app.get('/api/kitob1-tts', async (req, res) => {
  if (!EL_KEY) return res.status(503).send('tts off');
  const text = k1clean(req.query.t);
  if (!K1_ALLOWED.has(text)) return res.status(400).send('not allowed');
  try {
    const voice = K1_VOICES[req.query.v] || EL_VOICE;
    const pk = voice + '|' + text;
    if (!k1pending.has(pk)) k1pending.set(pk, k1make(text, voice).finally(() => setTimeout(() => k1pending.delete(pk), 60000)));
    const out = await k1pending.get(pk);
    if (out.url) return res.redirect(302, out.url);
    res.setHeader('Content-Type', 'audio/mpeg'); res.setHeader('Cache-Control', 'public, max-age=86400');
    res.end(out.buf);
  } catch (e) { console.log('kitob1 tts xato:', e.message); res.status(502).send('tts error'); }
});

// ===== Tibbiy rus tili A1 (2-qism): kitobdagi QR audio — /audio/tibbiy/NN-S.mp3 =====
// tibbiy-src.json dagi fayllar bir marta yuklab olinib Supabase "tts/tibbiy/" ga (va diskka) saqlanadi.
const TIB_DIR = path.join(require('os').tmpdir(), 'tibbiy');
const TIB_ID = /^\d\d-[123]$/;
let TIB_SRC = {};
try { TIB_SRC = JSON.parse(fsK1.readFileSync(path.join(__dirname, 'tibbiy-src.json'), 'utf8')); } catch (e) { console.log('tibbiy: manba ro\'yxati yo\'q'); }
const tibPub = (id) => SB_URL + '/storage/v1/object/public/tts/tibbiy/' + id + '.mp3';
const tibState = { total: Object.keys(TIB_SRC).length, supabase: 0, disk: 0, done: false, errors: [] };
(async function tibImport() {
  try { fsK1.mkdirSync(TIB_DIR, { recursive: true }); } catch (e) {}
  if (k1sc) {
    try { const { data } = await k1sc.storage.getBucket('tts'); if (!data) await k1sc.storage.createBucket('tts', { public: true }); } catch (e) {}
  }
  for (const [id, url] of Object.entries(TIB_SRC)) {
    if (!TIB_ID.test(id)) continue;
    try {
      if (k1sc) { try { const h = await fetch(tibPub(id), { method: 'HEAD' }); if (h.ok) { tibState.supabase++; continue; } } catch (e) {} }
      const r = await fetch(url);
      if (!r.ok) throw new Error('manba ' + r.status);
      const buf = Buffer.from(await r.arrayBuffer());
      fsK1.writeFileSync(path.join(TIB_DIR, id + '.mp3'), buf); tibState.disk++;
      if (k1sc) {
        const { error } = await k1sc.storage.from('tts').upload('tibbiy/' + id + '.mp3', buf, { contentType: 'audio/mpeg', upsert: true, cacheControl: '31536000' });
        if (error) tibState.errors.push(id + ': ' + error.message); else tibState.supabase++;
      }
    } catch (e) { tibState.errors.push(id + ': ' + e.message); }
  }
  tibState.done = true;
  console.log('tibbiy audio:', JSON.stringify(tibState));
})();
app.get('/audio/tibbiy/_status', (req, res) => res.json(tibState));
let TIB_TEXT = {};
try { TIB_TEXT = JSON.parse(fsK1.readFileSync(path.join(__dirname, 'tibbiy-text.json'), 'utf8')); } catch (e) { console.log('tibbiy: matnlar yo\'q'); }
const tibEsc = (t) => String(t || '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const tibCap = (t) => t.charAt(0) + t.slice(1).toLowerCase();
function tibPage(id) {
  const [ln, sl] = id.split('-'); const L = TIB_TEXT[ln]; if (!L) return null; const it = L.items[sl]; if (!it) return null;
  const tabs = [['1', 'Диалог 1'], ['2', 'Диалог 2'], ['3', 'Текст']].map(([k, t]) =>
    `<a class="tab${k === sl ? ' on' : ''}" href="/audio/tibbiy/${ln}-${k}.mp3">${t}</a>`).join('');
  let body = '';
  if (it.kind === 'dialog') {
    const who = []; it.lines.forEach(([w]) => { if (!who.includes(w)) who.push(w); });
    body = '<div class="dlg">' + it.lines.map(([w, t]) => {
      const k = who.indexOf(w) % 2;
      return `<div class="ln s${k}"><div class="who">${tibEsc(w)}</div><div class="bub">${tibEsc(t)}</div></div>`;
    }).join('') + '</div>';
  } else {
    const sents = it.text.split(/(?<=[.!?»])\s+(?=[А-ЯЁ«])/); const paras = [];
    sents.forEach((snt, i) => { const p = Math.floor(i / 4); (paras[p] = paras[p] || []).push(snt); });
    body = '<div class="txt">' + paras.map((p) => `<p>${tibEsc(p.join(' '))}</p>`).join('') + '</div>';
  }
  const prevL = String(+ln - 1).padStart(2, '0'), nextL = String(+ln + 1).padStart(2, '0');
  const plain = (t) => t.replace(/́/g, '');
  return `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Урок ${+ln} · ${tibEsc(tibCap(plain(L.ru)))} — Медицинский русский язык А1</title>
<link rel="icon" href="/icon-192.png"><style>
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,Segoe UI,Roboto,Inter,Arial,sans-serif;background:#eef6f5;color:#16283e}
.top{background:#0f2c4c;color:#fff;padding:18px 18px 34px;position:relative;overflow:hidden}
.top:after{content:"";position:absolute;right:-60px;top:-60px;width:200px;height:200px;border-radius:50%;background:rgba(18,167,160,.25)}
.brand{display:flex;align-items:center;gap:10px;font-size:13px;color:#7fd3cc;position:relative;z-index:1}
.brand img{width:34px;height:34px;border-radius:50%;background:#faf7f0}
h1{margin:14px 0 2px;font-size:24px;position:relative;z-index:1}.uz{color:#7fd3cc;font-size:15px;position:relative;z-index:1}
.wrap{max-width:720px;margin:0 auto;padding:0 14px 40px}
.tabs{display:flex;gap:8px;margin:-20px 0 14px;position:relative;z-index:2}
.tab{flex:1;text-align:center;padding:11px 6px;border-radius:12px;background:#fff;color:#0f2c4c;text-decoration:none;font-weight:600;font-size:15px;box-shadow:0 2px 8px rgba(15,44,76,.12)}
.tab.on{background:#12a7a0;color:#fff}
.card{background:#fff;border-radius:18px;padding:16px;box-shadow:0 2px 10px rgba(15,44,76,.08);margin-bottom:14px}
.ttl{font-weight:700;font-size:18px;margin:0 0 12px;color:#0f2c4c}
audio{width:100%}.sp{display:flex;gap:8px;margin-top:10px;align-items:center;flex-wrap:wrap;font-size:14px;color:#607082}
.sp button{border:1px solid #12a7a0;background:#fff;color:#0f2c4c;border-radius:20px;padding:6px 12px;font-size:14px}
.sp button.on{background:#12a7a0;color:#fff}
.dlg .ln{display:flex;flex-direction:column;margin:10px 0}.dlg .s1{align-items:flex-end}
.who{font-size:12px;font-weight:700;color:#12a7a0;margin:0 6px 3px;text-transform:uppercase;letter-spacing:.3px}.s1 .who{color:#c08a2c}
.bub{max-width:88%;padding:10px 14px;border-radius:16px;font-size:18px;line-height:1.5;background:#e3f4f2}.s1 .bub{background:#fbf1de}
.txt p{font-size:18px;line-height:1.7;margin:0 0 12px}
.nav{display:flex;justify-content:space-between;gap:10px}.nav a{color:#0f2c4c;font-size:14px;text-decoration:none;padding:8px 0}
.foot{text-align:center;color:#607082;font-size:13px;margin-top:18px}.foot a{color:#12a7a0}
</style></head><body><div class="top"><div class="brand"><img src="/icon-192.png" alt="">Akademiya Pushkina · Медицинский русский язык · А1</div>
<h1>Урок ${+ln} · ${tibEsc(tibCap(L.ru))}</h1><div class="uz">${+ln}-dars · ${tibEsc(L.uz)}</div></div>
<div class="wrap"><div class="tabs">${tabs}</div>
<div class="card"><div class="ttl">${tibEsc(it.title)}</div>
<audio controls preload="metadata" src="/audio/tibbiy/${id}.mp3?raw=1"></audio>
<div class="sp">Tezlik: <button data-r="0.75">0.75×</button><button data-r="1" class="on">1×</button><button data-r="1.25">1.25×</button>
<button id="acc" style="margin-left:auto">Urg‘u: bor</button></div></div>
<div class="card" id="tx">${body}</div>
<div class="nav">${+ln > 1 ? `<a href="/audio/tibbiy/${prevL}-1.mp3">← ${+ln - 1}-dars</a>` : '<span></span>'}${+ln < 20 ? `<a href="/audio/tibbiy/${nextL}-1.mp3">${+ln + 1}-dars →</a>` : ''}</div>
<div class="foot">Akademiya Pushkina · Samarqand · <a href="https://www.pushkina.uz">www.pushkina.uz</a></div></div>
<script>
var a=document.querySelector('audio');document.querySelectorAll('.sp [data-r]').forEach(function(b){b.onclick=function(){a.playbackRate=+b.dataset.r;document.querySelectorAll('.sp [data-r]').forEach(function(x){x.classList.toggle('on',x===b)})}});
var els=[].slice.call(document.querySelectorAll('.bub,.txt p')),orig=els.map(function(e){return e.textContent}),on=true;
var ab=document.getElementById('acc');ab.onclick=function(){on=!on;els.forEach(function(e,i){e.textContent=on?orig[i]:orig[i].replace(/\\u0301/g,'')});ab.textContent=on?'Urg‘u: bor':'Urg‘u: yo‘q'};
</script></body></html>`;
}
app.get(/^\/audio\/tibbiy\/(\d\d-[123])\.mp3$/, async (req, res) => {
  const id = req.params[0];
  if (!('raw' in req.query) && /text\/html/.test(req.headers.accept || '')) {
    const html = tibPage(id); if (html) { res.setHeader('Cache-Control', 'no-cache'); return res.type('html').send(html); }
  }
  const f = path.join(TIB_DIR, id + '.mp3');
  if (fsK1.existsSync(f)) { res.setHeader('Cache-Control', 'public, max-age=86400'); return res.sendFile(f, { headers: { 'Content-Type': 'audio/mpeg' } }); }
  try { const h = await fetch(tibPub(id), { method: 'HEAD' }); if (h.ok) return res.redirect(302, tibPub(id)); } catch (e) {}
  res.status(404).send('audio topilmadi');
});

// Tibbiy rus tili A1 (24 mavzu) QR audio
try { require('./tibbiya1')(app, k1sc, SB_URL); } catch (e) { console.log('tibbiya1 xato:', e.message); }

app.listen(PORT, () => console.log(`Pushkina site running on port ${PORT}`));
