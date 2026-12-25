/* ============ PUSHKIN BILAN OVOZLI SUHBAT ============
   Fotorealistik obraz (AI yaratgan surat) WebGL'da jonlanadi: og'iz ovozga mos, ko'z yumish, bosh va nafas harakati.
   Umumiy funksiyalar index.html dan: authHeaders, wEsc, renderMain, activeTab. */
const PKR_LANGS = {ru:{name:'Rus tili', loc:'ru-RU'}, en:{name:'Ingliz tili', loc:'en-US'}};
const PKR_WHO = {ru:{name:'Aleksandr Pushkin', dir:'pushkin', v:115, el:[645,735,205,190], fy:[.38,620,45], rc:[435,585,420,350]}, en:{name:'William Shakespeare', dir:'shakespeare', v:118, el:[632,775,275,240], fy:[.3,605,40], rc:[357,598,550,420]}};
const PKR_LEVELS = ['A1','A2','B1','B2','C1'];
const PKR_TOPICS = [['free','Erkin suhbat'],['meet','Tanishuv'],['shop','Do\'konda'],['cafe','Kafeda'],['travel','Sayohatda'],['doctor','Shifokorda'],['job','Ish suhbati']];
const PKR_HELLO = {
  ru:{free:['Здравствуйте! Я Пушкин. Как у вас дела сегодня?','Assalomu alaykum! Men Pushkinman. Bugun ishlaringiz qalay?','У меня всё хорошо, спасибо!'],
      meet:['Здравствуйте! Меня зовут Александр. А как вас зовут?','Assalomu alaykum! Mening ismim Aleksandr. Sizning ismingiz nima?','Меня зовут ...'],
      shop:['Добрый день! Добро пожаловать в магазин. Что вы хотите купить?','Xayrli kun! Do\'konga xush kelibsiz. Nima sotib olmoqchisiz?','Я хочу купить хлеб и молоко.'],
      cafe:['Добрый вечер! Вот меню. Что вы будете заказывать?','Xayrli kech! Mana menyu. Nima buyurasiz?','Я буду чай и плов, пожалуйста.'],
      travel:['Здравствуйте! Добро пожаловать в отель. Вы бронировали номер?','Assalomu alaykum! Mehmonxonaga xush kelibsiz. Xona band qilganmisiz?','Да, я бронировал номер на два дня.'],
      doctor:['Здравствуйте! Проходите, садитесь. Что вас беспокоит?','Assalomu alaykum! Kiring, o\'tiring. Nima bezovta qilyapti?','У меня болит голова.'],
      job:['Здравствуйте! Спасибо, что пришли. Расскажите немного о себе.','Assalomu alaykum! Kelganingiz uchun rahmat. O\'zingiz haqingizda biroz gapirib bering.','Меня зовут ..., я студент.']},
  en:{free:['Hello! I am William Shakespeare. How are you today?','Salom! Men Uilyam Shekspirman. Bugun qandaysiz?','I am fine, thank you!'],
      meet:['Hello! My name is William. What is your name?','Salom! Mening ismim Uilyam. Sizning ismingiz nima?','My name is ...'],
      shop:['Good afternoon! Welcome to our shop. What would you like to buy?','Xayrli kun! Do\'konimizga xush kelibsiz. Nima sotib olmoqchisiz?','I would like some bread, please.'],
      cafe:['Good evening! Here is the menu. What would you like to order?','Xayrli kech! Mana menyu. Nima buyurasiz?','I would like a cup of tea, please.'],
      travel:['Hello! Welcome to our hotel. Do you have a reservation?','Salom! Mehmonxonamizga xush kelibsiz. Xona band qilganmisiz?','Yes, I have a reservation for two nights.'],
      doctor:['Hello! Please, have a seat. What seems to be the problem?','Salom! Marhamat, o\'tiring. Nima bezovta qilyapti?','I have a headache.'],
      job:['Hello! Thank you for coming. Please tell me about yourself.','Salom! Kelganingiz uchun rahmat. O\'zingiz haqingizda gapirib bering.','My name is ..., and I am a student.']}
};
const PKR_MOODS = [['soft','Yumshoq'],['normal','Oddiy'],['angry','Jahldor']];
const PKR_STYLES = [['book','Adabiy til'],['street','Ko\'cha tili']];
const PKR_TONE_FACE = {warm:'soft', happy:'soft', laugh:'soft', strict:'angry', annoyed:'angry', angry:'angry', sarcastic:'angry'};
const PKR_REST = {soft:'warm', normal:'calm', angry:'annoyed'};
/* jahldor va ko'cha uslubidagi salomlashuvlar (oddiysi PKR_HELLO) */
const PKR_HELLO_ANGRY = {
  ru:{free:['Так! Вы опоздали. Садитесь и рассказывайте: как прошёл ваш день?','Xo\'sh! Kechikdingiz. O\'tiring va gapiring: kuningiz qanday o\'tdi?','Извините! Мой день прошёл хорошо.'],
      meet:['Здравствуйте. Кто вы? Как вас зовут? Отвечайте чётко!','Assalomu alaykum. Siz kimsiz? Ismingiz nima? Aniq javob bering!','Меня зовут ...'],
      shop:['Магазин закрывается! Что вам нужно? Говорите быстрее!','Do\'kon yopilyapti! Sizga nima kerak? Tezroq gapiring!','Мне нужен хлеб, пожалуйста.'],
      cafe:['Ну сколько можно ждать? Что вы будете заказывать?','Qancha kutish mumkin? Nima buyurasiz?','Извините! Мне чай, пожалуйста.'],
      travel:['Свободных номеров почти нет! Вы бронировали? Да или нет?','Bo\'sh xonalar deyarli yo\'q! Band qilganmisiz? Ha yoki yo\'q?','Да, у меня есть бронь.'],
      doctor:['Почему вы пришли так поздно? Что у вас болит?','Nega bunchalik kech keldingiz? Nimangiz og\'riyapti?','Извините, доктор. У меня болит горло.'],
      job:['У меня мало времени. Кто вы и что вы умеете?','Vaqtim kam. Siz kimsiz va nima qila olasiz?','Меня зовут ..., я умею работать с людьми.']},
  en:{free:['So! You are late. Sit down and tell me: how was your day?','Xo\'sh! Kechikdingiz. O\'tiring va ayting: kuningiz qanday o\'tdi?','Sorry! My day was good.'],
      meet:['Hello. Who are you? What is your name? Speak clearly!','Salom. Siz kimsiz? Ismingiz nima? Aniq gapiring!','My name is ...'],
      shop:['We are closing! What do you need? Hurry up!','Yopilyapmiz! Sizga nima kerak? Tezroq!','I need some bread, please.'],
      cafe:['How long must I wait? What would you like to order?','Qancha kutishim kerak? Nima buyurasiz?','Sorry! A cup of tea, please.'],
      travel:['We have almost no rooms left! Do you have a reservation? Yes or no?','Xonalar deyarli qolmadi! Band qilganmisiz? Ha yoki yo\'q?','Yes, I have a reservation.'],
      doctor:['Why did you come so late? Where does it hurt?','Nega bunchalik kech keldingiz? Qayeringiz og\'riyapti?','Sorry, doctor. My throat hurts.'],
      job:['I have very little time. Who are you, and what can you do?','Vaqtim juda kam. Siz kimsiz va nima qila olasiz?','My name is ..., and I am good with people.']}
};
const PKR_HELLO_STREET = {
  ru:{free:['Здорово! Ну чё, как дела? Что нового?','Salom! Xo\'sh, ishlar qalay? Nima yangiliklar?','Привет! Всё норм, спасибо!',[['здорово','"salom" (do\'stlar orasida); adabiysi: здравствуйте'],['чё','"nima"; adabiysi: что']]],
      meet:['Привет! Я Саня. А тебя как зовут?','Salom! Men Sanyaman. Seni isming nima?','Привет! Меня зовут ...',[['Саня','Aleksandr ismining erkalatilgan shakli']]],
      shop:['Здорово, заходи! Чё ищешь?','Salom, kiraver! Nima qidiryapsan?','Привет! Мне нужна футболка.',[['чё','"nima"; adabiysi: что']]],
      cafe:['Привет! Ну чё, перекусим? Что будешь?','Salom! Xo\'sh, biror narsa yeymizmi? Nima olasan?','Давай! Я буду чай и бургер.',[['перекусить','yengil tamaddi qilish; adabiysi: поесть немного']]],
      travel:['Привет, с приездом! Ну чё, бронь есть?','Salom, xush kelibsan! Xo\'sh, broning bormi?','Да, есть бронь на два дня.',[['ну чё','"xo\'sh"; adabiysi: ну что']]],
      doctor:['Привет! Чё случилось? Где болит?','Salom! Nima bo\'ldi? Qayering og\'riyapti?','Привет! Голова болит.',[['чё случилось','"nima bo\'ldi"; adabiysi: что случилось']]],
      job:['Привет! Давай на «ты». Ну, рассказывай, чё умеешь?','Salom! Kel, "sen"lashib gaplashamiz. Xo\'sh, ayt-chi, nima qila olasan?','Привет! Я умею работать с людьми.',[['давай на «ты»','"sen"lab gaplashaylik'],['чё','"nima"; adabiysi: что']]]},
  en:{free:['Hey! What\'s up? How\'s it going?','Hey! Nima gap? Ishlar qalay?','Not much! I\'m good.',[['what\'s up','"nima gap"; adabiysi: how are you'],['how\'s it going','"ishlar qalay"']]],
      meet:['Hey! I\'m Will. What\'s your name, mate?','Salom! Men Willman. Isming nima, og\'ayni?','Hey! I\'m ...',[['mate','og\'ayni, do\'st (britancha); adabiysi: friend']]],
      shop:['Hey, come on in! What are you looking for?','Hey, kiraver! Nima qidiryapsan?','I\'m looking for a T-shirt.',[['come on in','"kiraver"; adabiysi: please come in']]],
      cafe:['Hey! Wanna grab a bite? What are you gonna have?','Hey! Biror narsa yeymizmi? Nima olasan?','I\'m gonna have a burger.',[['wanna','want to: "xohlaysanmi"'],['grab a bite','yengil tamaddi qilish'],['gonna','going to: kelasi zamon']]],
      travel:['Hey, welcome! You got a reservation?','Hey, xush kelibsan! Broning bormi?','Yeah, for two nights.',[['you got','"senda bormi"; adabiysi: do you have']]],
      doctor:['Hey, what\'s wrong? Where does it hurt?','Hey, nima bo\'ldi? Qayering og\'riyapti?','My head hurts.',[['what\'s wrong','"nima bo\'ldi"; adabiysi: what is the matter']]],
      job:['Hey, thanks for coming! So, what are you good at?','Hey, kelganing uchun rahmat! Xo\'sh, nimaga ustasan?','I\'m good with people.',[['good at','biror ishga usta, qo\'lidan keladi']]]}
};
function pkrHello(){ const l = PKR.lang, t = PKR.topic; return PKR.style==='street' ? PKR_HELLO_STREET[l][t] : PKR.mood==='angry' ? PKR_HELLO_ANGRY[l][t] : PKR_HELLO[l][t]; }
let PKR = null; // sahifa bir marta quriladi va qayta chizilganda o'sha DOM ishlatiladi

/* ---------- jonli portret ---------- */
const PKR_VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const PKR_FS = `precision highp float;varying vec2 v;uniform sampler2D F,M,E,F2,M2,E2;uniform vec4 head;uniform vec2 mf;uniform float mk,br,fl,mm;uniform vec4 mel,mrc;uniform vec3 mfy;uniform vec3 ey;uniform vec2 crop;
float ell(vec2 q,vec2 c,vec2 r,float f){vec2 d=(q-c)/r;return clamp((1.-length(d))/f,0.,1.);}
vec3 cell(sampler2D T,vec2 q,float i){vec2 u=(q-mrc.xy)/mrc.zw;u=clamp(u,.004,.996);return texture2D(T,(vec2(mod(i,4.),floor(i/4.))+u)/4.).rgb;}
vec3 eye(sampler2D T,vec2 q,float i){vec2 u=(q-vec2(425.,400.))/vec2(410.,140.);u=clamp(u,vec2(.004,.012),vec2(.996,.988));return texture2D(T,vec2(u.x,(i+u.y)/3.)).rgb;}
vec3 look(sampler2D A,sampler2D B,sampler2D C,vec2 q,float m,float e){vec3 o=texture2D(A,q/1254.).rgb;
 if(m>0.&&(mf.x>0.||mf.y>0.)){o=mix(o,mix(cell(B,q,mf.x),cell(B,q,mf.y),mk),m);}
 if(e>0.&&ey.y>0.){o=mix(o,mix(eye(C,q,ey.x),eye(C,q,ey.y),ey.z),e);}return o;}
void main(){vec2 q=vec2(.5)+(v-.5)*crop;q.y+=(1.-crop.y)*-.06;q*=1254.;
 float body=smoothstep(760.,1254.,q.y);q.y+=br*(3.+7.*body);
 vec2 c=vec2(640.,860.);float w=ell(q,vec2(630.,470.),vec2(620.,700.),.55);w=w*w*(3.-2.*w)*(1.-smoothstep(860.,1010.,q.y)*.85);
 vec2 d=q-c;float a=head.z*w;vec2 r=vec2(d.x*cos(a)+d.y*sin(a),-d.x*sin(a)+d.y*cos(a));q=c+r-head.xy*w-vec2(0.,d.y*head.w*w);
 q=clamp(q,vec2(1.),vec2(1253.));
 float m=ell(q,mel.xy,mel.zw,mfy.x)*clamp((q.y-mfy.y)/mfy.z,0.,1.);
 float e=max(ell(q,vec2(522.,468.),vec2(92.,62.),.45),ell(q,vec2(735.,466.),vec2(92.,62.),.45));
 vec3 o=look(F,M,E,q,m,e);if(mm<1.){o=mix(look(F2,M2,E2,q,m,e),o,mm);}
 float g=ell(q,vec2(1090.,700.),vec2(360.,420.),1.);o*=1.+fl*g;
 gl_FragColor=vec4(o,1.);}`;
function pkrImg(src){ return new Promise((ok,no)=>{ const i = new Image(); i.onload = ()=>ok(i); i.onerror = no; i.src = src; }); }
class PkrFace{
  constructor(cv, fallback){ this.cv = cv; this.fb = fallback; this.o = 0; this.vis = 'ah'; this.target = 0; this.tvis = 'ah'; this.mode = ''; this.blinkAt = 1.5; this.t0 = performance.now(); this.nod = 0; this.ready = this.init().catch(e=>{ console.warn('pushkin gl', e); this.cv.style.display = 'none'; this.fb.style.display = 'block'; }); }
  async init(){
    this.p = this.p||'ru'; const first = await this.files('ru:normal');
    const gl = this.gl = this.cv.getContext('webgl', {alpha:false, antialias:false, powerPreference:'low-power'}); if(!gl) throw new Error('webgl');
    const sh = (t,s)=>{ const x = gl.createShader(t); gl.shaderSource(x,s); gl.compileShader(x); if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const pr = this.pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER,PKR_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER,PKR_FS)); gl.linkProgram(pr); if(!gl.getProgramParameter(pr,gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW); const l = gl.getAttribLocation(pr,'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
    this.sets = {'ru:normal':this.upload(first)}; this.cur = this.prev = 'ru:normal'; this.mm = 1;
    this.u = {}; ['F','M','E','F2','M2','E2','head','mf','mk','br','fl','mm','ey','crop','mel','mrc','mfy'].forEach(n=>this.u[n] = gl.getUniformLocation(pr,n)); ['F','M','E','F2','M2','E2'].forEach((n,i)=>gl.uniform1i(this.u[n],i)); this.bind();
    this.cv.addEventListener('webglcontextlost', ()=>{ this.cv.style.display = 'none'; this.fb.style.display = 'block'; this.gl = null; });
    this.calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; this.start();
    this.who(this.p, true); // qolgan yuzlar orqa fonda yuklanadi
  }
  url(n, k){ const [p,m] = k.split(':'), w = PKR_WHO[p]; return `/${w.dir}/${n}${m==='normal'?'':'_'+m}.jpg?v=${w.v}`; }
  files(k){ return Promise.all(['face','mouth','eyes'].map(n=>pkrImg(this.url(n,k)))); }
  async who(p, force){ if(this.p===p && !force) return; this.p = p; this.look(this.m||'normal'); if(!this.gl) return; for(const m of [this.m||'normal','normal','soft','angry']) try{ await this.load(p+':'+m); }catch(e){} }
  upload(ims){ const gl = this.gl; return ims.map(im=>{ const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D,t); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im); return t; }); }
  bind(){ const gl = this.gl; [...this.sets[this.cur],...this.sets[this.prev]].forEach((t,i)=>{ gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,t); }); }
  async load(k){ if(!this.sets[k]){ const f = await this.files(k); if(this.gl && !this.sets[k]) this.sets[k] = this.upload(f); } }
  look(m){ this.m = m; this.want = (this.p||'ru')+':'+m; if(!this.gl) this.fb.src = this.url('face', this.want); }
  start(){ if(this.run || !this.gl) return; this.run = true; let last = 0; const f = (n)=>{ if(!this.cv.isConnected){ this.run = false; if(this.onGone) this.onGone(); return; } requestAnimationFrame(f); if(n-last<30) return; const dt = Math.min(.1,(n-last)/1000); last = n; this.draw((n-this.t0)/1000, dt); }; requestAnimationFrame(f); }
  /* og'iz: vis — ah|ee|oo, o — 0..1 ochiqlik. Shakl faqat og'iz deyarli yopilganda almashadi */
  draw(t, dt){
    const gl = this.gl; if(!gl) return; if(this.drive) this.drive();
    if(this.want && this.want!==this.cur && this.mm>=1 && this.sets[this.want]){ this.prev = this.cur; this.cur = this.want; this.mm = 0; this.bind(); } this.mm = Math.min(1, this.mm+dt/.45); const mad = this.cur.endsWith('angry');
    const want = (this.tvis!==this.vis && this.o>.22) ? 0 : this.target; if(this.tvis!==this.vis && this.o<=.24) this.vis = this.tvis;
    this.o += (want-this.o)*(1-Math.exp(-dt*(want>this.o?26:20))); if(this.o<.01) this.o = 0;
    const seq = {ah:[0,1,2,3,4,5,6], ee:[0,7,8,9,10], oo:[0,11,12,13,14]}[this.vis], p = this.o*(seq.length-1), i = Math.min(seq.length-2, Math.floor(p));
    const dpr = Math.min(2, devicePixelRatio||1), W = Math.round(this.cv.clientWidth*dpr), H = Math.round(this.cv.clientHeight*dpr); if(!W || !H) return; if(this.cv.width!==W || this.cv.height!==H){ this.cv.width = W; this.cv.height = H; gl.viewport(0,0,W,H); }
    const asp = W/H, crop = asp>=1 ? [.94,.94/asp] : [.94*asp,.94];
    const sp = this.mode==='speaking', li = this.mode==='listening', th = this.mode==='thinking', k = this.calm?.25:1;
    this.nod += ((sp?this.o:0)-this.nod)*(1-Math.exp(-dt*5));
    const s = (a,b)=>Math.sin(t*a+b); const hx = k*(s(.53,0)*7+s(1.13,2)*3+(sp?s(2.1,1)*5:0)+(th?9:0)), hy = k*(s(.71,1)*4+s(1.7,0)*1.5+this.nod*(mad?17:9)+(li?4+s(2.6,0)*3:0)-(th?5:0)), rz = k*(s(.41,.5)*.009+(sp?s(1.35,0)*.011:0)+(li?.022:0)-(th?.02:0));
    this.lean = (this.lean||0)+((li?.018:0)+(mad?.022:0)-(this.lean||0))*(1-Math.exp(-dt*3)); this.hs = this.hs||[0,0,0]; [hx,hy,rz].forEach((x,j)=>this.hs[j] += (x-this.hs[j])*(1-Math.exp(-dt*6)));
    let e = [0,0,0]; const q = t-this.blinkAt; if(q>.24){ this.blinkAt = t+(Math.random()<.16?.18:1.8+Math.random()*3.4); } else if(q>0){ const b = q<.07?q/.07:q<.11?1:1-(q-.11)/.13; e = b<.5 ? [0,1,b*2] : [1,2,(b-.5)*2]; }
    const G = PKR_WHO[this.cur.slice(0,2)]; gl.uniform4f(this.u.mel,...G.el); gl.uniform4f(this.u.mrc,...G.rc); gl.uniform3f(this.u.mfy,...G.fy);
    gl.uniform4f(this.u.head,this.hs[0],this.hs[1],this.hs[2],this.lean); gl.uniform2f(this.u.mf,seq[i],seq[i+1]); gl.uniform1f(this.u.mk,p-i); gl.uniform1f(this.u.mm,this.mm*this.mm*(3-2*this.mm)); gl.uniform1f(this.u.br,k*s(1.45,0)); gl.uniform1f(this.u.fl,k*.035*(s(11,0)+s(17.3,1)+s(5.1,2))); gl.uniform3f(this.u.ey,e[0],e[1],e[2]); gl.uniform2f(this.u.crop,crop[0],crop[1]); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
}
const PKR_VOW = {ah:'аяaа́', ee:'еэиыёeiyй', oo:'оуюouw'};
/* matnning p (0..1) joyidagi eng yaqin unli */
function pkrVowel(txt, p){ const n = txt.length; let i = Math.min(n-1, Math.max(0, Math.floor(p*n))); for(let d=0; d<5; d++) for(const j of [i+d,i-d]){ const c = (txt[j]||'').toLowerCase(); for(const k in PKR_VOW) if(PKR_VOW[k].includes(c) && c) return k; } return 'ee'; }

/* ---------- sahifa ---------- */
function pkrBuild(){
  const el = document.createElement('div'); el.className = 'pkr';
  el.innerHTML = `<div class="pkr-stage"><canvas class="pkr-cv" role="img" aria-label="Suhbatdosh obrazi"></canvas><img class="pkr-fb" src="/pushkin/face.jpg?v=115" alt="Suhbatdosh obrazi" style="display:none">
      <div class="pkr-top"><span class="pkr-chip" id="pkr-status">Aleksandr Pushkin</span><span class="pkr-chip dim" id="pkr-left"></span></div>
      <div class="pkr-shade"></div><div class="pkr-cap" id="pkr-cap" aria-live="polite"></div>
      <div class="pkr-ctl" id="pkr-ctl"></div></div>
    <div class="pkr-col"><div id="pkr-pow"></div><div class="pkr-side" id="pkr-side"></div></div>`;
  PKR = {el, lang:null, level:null, topic:'free', mood:'normal', style:'book', on:false, hist:[], busy:false, voice:true, sayUz:true, hands:true, showUz:false, left:null, limit:30, blocked:null, tts:null, mode:'', live:'', err:''};
  PKR.face = new PkrFace(el.querySelector('.pkr-cv'), el.querySelector('.pkr-fb'));
  PKR.face.onGone = ()=>pkrStopAll();
  pkrDraw(); pkrQuota(); return el;
}
const pkr$ = id=>PKR.el.querySelector('#'+id);
function renderAiChat(){ setTimeout(()=>{ const h = document.getElementById('pkr-host'); if(!h) return; const el = PKR ? PKR.el : pkrBuild(); h.replaceChildren(el); PKR.face.start(); }, 0); return `<div class="topbar"><div><h1>AI suhbat</h1><p>Rus tilida Pushkin, ingliz tilida Shekspir bilan gaplashing. Xatolaringizni o'zbekcha tushuntiradi.</p></div></div><div id="pkr-host"></div>`; }
async function pkrQuota(){
  try{ const r = await fetch('/api/chat/quota', {headers:authHeaders(), cache:'no-store'}), j = await r.json().catch(()=>({}));
    if(r.ok){ PKR.left = j.left; PKR.limit = j.limit; PKR.tts = !!j.tts; PKR.admin = !!j.admin; PKR.power = j.on!==false; PKR.key = j.key!==false; PKR.blocked = null; } else if(r.status===403) PKR.blocked = j.error || 'AI suhbat sizga hali ochilmagan.'; pkrDraw(); }catch(e){}
}
function pkrMode(m){ PKR.mode = m; PKR.face.mode = m; PKR.el.dataset.mode = m; if(m!=='speaking'){ PKR.face.target = 0; PKR.face.drive = null; } pkrDrawTop(); }
function pkrDrawTop(){
  pkr$('pkr-status').textContent = {speaking:'Gapiryapti', listening:'Sizni tinglayapti', thinking:'O\'ylayapti'}[PKR.mode] || PKR_WHO[PKR.lang||'ru'].name;
  pkr$('pkr-left').textContent = PKR.left!=null ? `${PKR.left} / ${PKR.limit} xabar` : ''; pkr$('pkr-left').hidden = PKR.left==null;
  const last = [...PKR.hist].reverse().find(m=>m.role==='assistant'), cap = pkr$('pkr-cap');
  cap.innerHTML = PKR.mode==='listening' ? `<b>${wEsc(PKR.live||'Gapiring...')}</b>` : PKR.err ? `<b class="err">${wEsc(PKR.err)}</b>` : PKR.on && PKR.saying ? `<b>${wEsc(PKR.saying)}</b>` : PKR.on && last ? `<b>${wEsc(last.content)}</b>${PKR.showUz && last.uz?`<i>${wEsc(last.uz)}</i>`:''}` : '';
  pkr$('pkr-ctl').innerHTML = !PKR.on ? '' : `<button class="pkr-b ${PKR.showUz?'on':''}" onclick="PKR.showUz=!PKR.showUz;pkrDraw()">Tarjima</button>
    <button class="pkr-mic ${PKR.mode}" onclick="pkrMic()" ${PKR.busy?'disabled':''} aria-label="${PKR.mode==='listening'?'To\'xtatish':'Gapirish'}">${PKR.mode==='listening'?'<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>':'<svg viewBox="0 0 24 24"><path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'}</button>
    <button class="pkr-b" onclick="pkrAgain()" ${last?'':'disabled'}>Qayta ayt</button>`;
}
function pkrDraw(){
  pkrDrawTop(); pkrPower(); const s = pkr$('pkr-side');
  if(PKR.blocked){ s.innerHTML = `<div class="card"><div class="empty">${wEsc(PKR.blocked)}</div></div>`; return; }
  if(!PKR.on){
    const row = (a,cur,fn)=>`<div class="pkr-row">${a.map(([k,l])=>`<button class="btn sm ${cur===k?'gold':'outline'}" aria-pressed="${cur===k}" onclick="${fn}('${k}')">${l}</button>`).join('')}</div>`;
    s.innerHTML = `<div class="card"><label>Qaysi tilda gaplashamiz?</label>${row(Object.entries(PKR_LANGS).map(([k,v])=>[k,v.name]),PKR.lang,'pkrPickLang')}
      <label>Darajangiz</label>${row(PKR_LEVELS.map(l=>[l,l]),PKR.level,'pkrPickLevel')}
      <label>Kayfiyati</label>${row(PKR_MOODS,PKR.mood,'pkrPickMood')}
      <label>Qanday gaplashsin?</label>${row(PKR_STYLES,PKR.style,'pkrPickStyle')}
      <label>Mavzu</label>${row(PKR_TOPICS,PKR.topic,'pkrPickTopic')}
      <button class="btn gold pkr-go" onclick="pkrStart()" ${PKR.lang&&PKR.level&&PKR.power!==false?'':'disabled'}>Suhbatni boshlash</button>
      <p class="pkr-note">Obraz va suhbat sun'iy intellekt yordamida yaratilgan. Mikrofon Chrome'da eng yaxshi ishlaydi.</p></div>`; return; }
  const box = s.querySelector('.pkr-log'), msgs = PKR.hist.map(m=>m.role==='user' ? `<div class="pkr-m me">${wEsc(m.content)}</div>${pkrFix(m.mistakes)}` : `<div class="pkr-m">${wEsc(m.content)}${PKR.showUz&&m.uz?`<i>${wEsc(m.uz)}</i>`:''}</div>${m.slang&&m.slang.length?`<div class="pkr-sl">${m.slang.map(x=>`<div><b>${wEsc(x.w)}</b> ${wEsc(x.m)}</div>`).join('')}</div>`:''}`).join('');
  const last = PKR.hist[PKR.hist.length-1], hint = last && last.role==='assistant' && last.hint;
  if(!box){ s.innerHTML = `<div class="card"><div class="pkr-log"></div><div class="pkr-hint"></div>
      <form class="pkr-form" onsubmit="event.preventDefault();pkrSend(this.t.value);this.t.value=''"><input type="text" name="t" autocomplete="off" aria-label="Xabar" placeholder="Yoki yozib yuboring"><button class="btn gold">Yuborish</button></form>
      <div class="pkr-opts"></div></div>`; }
  s.querySelector('.pkr-log').innerHTML = msgs + (PKR.busy?'<div class="pkr-m wait"><span></span><span></span><span></span></div>':'');
  s.querySelector('.pkr-hint').innerHTML = hint && !PKR.busy ? (PKR.hintOpen ? `<div class="pkr-tip">Masalan: <b>${wEsc(hint)}</b></div>` : `<button class="btn sm outline" onclick="PKR.hintOpen=true;pkrDraw()">Nima deyishni bilmayapman</button>`) : '';
  s.querySelector('.pkr-opts').innerHTML = `<label><input type="checkbox" ${PKR.voice?'checked':''} onchange="PKR.voice=this.checked;if(!PKR.voice)pkrHush()"> Ovozli javob</label><label><input type="checkbox" ${PKR.sayUz?'checked':''} onchange="PKR.sayUz=this.checked"> Xatoni o'zbekcha aytsin</label><label><input type="checkbox" ${PKR.hands?'checked':''} onchange="PKR.hands=this.checked"> Javobdan keyin mikrofon o'zi yonsin</label><button class="btn sm outline" onclick="pkrFinish()">Suhbatni tugatish</button>`;
  const l = s.querySelector('.pkr-log'); l.scrollTop = l.scrollHeight;
}
function pkrFix(a){ return a && a.length ? `<div class="pkr-fix">${a.map(x=>`<div><s>${wEsc(x.said)}</s> <b>${wEsc(x.fix)}</b><br>${wEsc(x.why)}</div>`).join('')}</div>` : a ? '<div class="pkr-ok">Xatosiz!</div>' : ''; }
/* admin uchun umumiy yoqish/o'chirish */
function pkrPower(){ const d = pkr$('pkr-pow'); if(!PKR.admin){ d.innerHTML = ''; return; }
  const note = PKR.powErr ? wEsc(PKR.powErr) : !PKR.power ? 'Hech kim ishlata olmaydi, kredit sarflanmaydi.' : PKR.key ? "Ruxsat berilgan o'quvchilar gaplasha oladi." : 'API kalit hali ulanmagan, javob bera olmaydi.';
  d.innerHTML = `<div class="pkr-pow ${PKR.power?'on':''}"><button role="switch" aria-checked="${PKR.power}" aria-label="AI suhbat" onclick="pkrToggle()" ${PKR.powBusy?'disabled':''}><span></span></button><div><b>AI suhbat ${PKR.power?"yoqilgan":"o'chirilgan"}</b><p>${note}</p></div></div>`; }
async function pkrToggle(){ if(PKR.powBusy) return; const on = !PKR.power; PKR.powBusy = true; PKR.powErr = ''; pkrPower();
  try{ const r = await fetch('/api/chat/switch', {method:'POST', headers:authHeaders(), body:JSON.stringify({on})}), j = await r.json().catch(()=>({})); if(!r.ok) throw new Error(j.error||'Saqlanmadi.'); PKR.power = j.on; if(!j.on && PKR.on) pkrFinish(); }catch(e){ PKR.powErr = e.message; }
  PKR.powBusy = false; pkrDraw(); }
function pkrPickLang(k){ PKR.lang = k; PKR.face.who(k); pkrDraw(); } function pkrPickLevel(k){ PKR.level = k; pkrDraw(); } function pkrPickTopic(k){ PKR.topic = k; pkrDraw(); }
function pkrPickMood(k){ PKR.mood = k; pkrFace(); pkrDraw(); } function pkrPickStyle(k){ PKR.style = k; pkrDraw(); }
function pkrFace(tone){ clearTimeout(PKR.faceT); PKR.face.look(PKR_TONE_FACE[tone||PKR_REST[PKR.mood]] || 'normal'); }
function pkrStart(){
  pkrUnlock(); const h = pkrHello(), tone = PKR.mood==='angry' ? 'angry' : PKR.style==='street' ? 'happy' : PKR_REST[PKR.mood]; Object.assign(PKR, {on:true, err:'', hintOpen:false, hist:[{role:'assistant', content:h[0], uz:h[1], hint:h[2], tone, slang:(h[3]||[]).map(([w,m])=>({w,m}))}], usedMic:false}); pkrDraw(); PKR.el.scrollIntoView({block:'start', behavior:'smooth'}); pkrSay(h[0], false, tone);
}
function pkrFinish(){
  pkrStopAll(); const all = PKR.hist.flatMap(m=>m.mistakes||[]), n = PKR.hist.filter(m=>m.role==='user').length; PKR.on = false; PKR.err = ''; pkrMode(''); pkrFace(); pkrDraw();
  if(!n) return; const d = document.createElement('div'); d.className = 'card pkr-sum'; d.innerHTML = `<h3>Suhbat yakuni</h3><p>Siz ${n} ta gap aytdingiz${all.length?`, ${all.length} ta xato topildi. Shularni takrorlang:`:' va xato qilmadingiz. Barakalla!'}</p>${all.length?pkrFix(all):''}`; pkr$('pkr-side').prepend(d);
}
/* ---------- ovoz ---------- */
function pkrUnlock(){ // telefonlarda ovoz faqat bosishdan keyin ochiladi
  if(!PKR.au){ PKR.au = new Audio(); try{ const AC = window.AudioContext||window.webkitAudioContext; PKR.ac = new AC(); const src = PKR.ac.createMediaElementSource(PKR.au); PKR.an = PKR.ac.createAnalyser(); PKR.an.fftSize = 1024; src.connect(PKR.an); PKR.an.connect(PKR.ac.destination); PKR.buf = new Uint8Array(1024); }catch(e){ PKR.an = null; } }
  if(PKR.ac && PKR.ac.state!=='running') PKR.ac.resume().catch(()=>{});
  if(!PKR.auOk){ PKR.auOk = true; PKR.au.src = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA=='; PKR.au.play().catch(()=>{}); } // iPhone: bosish paytida bir marta ochiladi
}
function pkrHush(){ PKR.sayId = (PKR.sayId||0)+1; PKR.saying = ''; if(PKR.au) PKR.au.pause(); if('speechSynthesis' in window) speechSynthesis.cancel(); if(PKR.mode==='speaking') pkrMode(''); }
function pkrStopAll(){ pkrHush(); pkrMicStop(); }
function pkrAgain(){ const m = [...PKR.hist].reverse().find(x=>x.role==='assistant'); if(m){ pkrUnlock(); pkrMicStop(); pkrSay(m.content, false, m.tone, m.say); } }
function pkrFetch(g){ return fetch('/api/tts', {method:'POST', headers:authHeaders(), body:JSON.stringify({text:g.text, tone:g.tone, lang:g.lang, who:PKR.lang})}).then(async r=>{ if(r.status===503 && g.lang!=='uz') PKR.tts = false; if(!r.ok) throw new Error('tts '+r.status); return URL.createObjectURL(await r.blob()); }); }
/* pre — xatoning o'zbekcha izohi: avval shu, keyin javobning o'zi aytiladi */
async function pkrSay(text, thenListen, tone, pre){
  tone = tone||'calm'; pkrHush(); pkrFace(tone); const id = PKR.sayId, live = ()=>id===PKR.sayId;
  if(PKR.voice){
    const segs = [...(pre && PKR.sayUz && PKR.tts!==false ? [{text:pre, tone, lang:'uz'}] : []), {text, tone, lang:PKR.lang}];
    const jobs = PKR.tts!==false ? segs.map(g=>{ const p = pkrFetch(g); p.catch(()=>{}); return p; }) : [];
    for(let i=0;i<segs.length;i++){
      let url = null; if(jobs[i]) try{ url = await jobs[i]; }catch(e){ console.warn('tts', e); } if(!live()) return;
      let ok = false; if(url) try{ await pkrPlay(url, segs[i], live); ok = true; }catch(e){ console.warn('tts', e); } if(!live()) return;
      if(!ok && segs[i].lang!=='uz') await pkrBrowser(segs[i], live); if(!live()) return; // o'zbekcha ovoz bo'lmasa, izoh yozuvda qoladi
    }
  }
  PKR.saying = ''; pkrMode(''); PKR.faceT = setTimeout(()=>pkrFace(), 1600); if(thenListen && PKR.hands && PKR.on && PKR.left!==0) pkrListen();
}
async function pkrPlay(url, g, live){
  const text = g.text, a = PKR.au; a.src = url;
  const end = new Promise((ok,no)=>{ a.onended = ok; a.onerror = no; }); end.catch(()=>{});
  if(PKR.ac && PKR.ac.state!=='running') await Promise.race([PKR.ac.resume(), new Promise(k=>setTimeout(k,600))]).catch(()=>{});
  await a.play(); if(!live()) return; PKR.saying = g.lang==='uz' ? text : ''; pkrMode('speaking'); let pk = .12;
  PKR.face.drive = ()=>{ let lv = .5; if(PKR.an){ PKR.an.getByteTimeDomainData(PKR.buf); let s = 0; for(const x of PKR.buf) s += (x-128)*(x-128); lv = Math.sqrt(s/PKR.buf.length)/128; pk = Math.max(pk*.997, lv, .06); lv = lv/pk; } const v = pkrVowel(text, a.duration ? a.currentTime/a.duration : 0); PKR.face.tvis = v; PKR.face.target = lv<.12 ? 0 : Math.min(1, Math.pow(lv,.75)*(v==='ah'?.95:1.1)); };
  await end; URL.revokeObjectURL(url);
}
function pkrBrowser(g, live){ return new Promise(done=>{
  const text = g.text, tone = g.tone; if(!('speechSynthesis' in window)){ done(); return; }
  const loc = PKR_LANGS[PKR.lang].loc, u = new SpeechSynthesisUtterance(text); u.lang = loc; u.rate = (['A1','A2'].includes(PKR.level) ? .85 : .97)*(tone==='warm'?.93:PKR_TONE_FACE[tone]==='angry'?1.1:1); u.pitch = tone==='warm'||tone==='happy' ? 1.1 : PKR_TONE_FACE[tone]==='angry' ? .8 : 1;
  const vs = speechSynthesis.getVoices().filter(x=>(x.lang||'').replace('_','-').slice(0,2)===loc.slice(0,2)); const male = vs.find(x=>/male|dmitr|pavel|yuri|maxim|david|guy|daniel|alex/i.test(x.name) && !/female/i.test(x.name)); if(male||vs[0]) u.voice = male||vs[0];
  let ci = 0, ct = 0; const cps = 14*u.rate;
  u.onboundary = e=>{ ci = e.charIndex; ct = performance.now(); };
  u.onstart = ()=>{ if(!live()) return; PKR.saying = ''; ct = performance.now(); pkrMode('speaking'); PKR.face.drive = ()=>{ const i = Math.min(text.length-1, Math.floor(ci+(performance.now()-ct)/1000*cps)), c = (text[i]||' ').toLowerCase(), v = pkrVowel(text, i/text.length); PKR.face.tvis = v; PKR.face.target = /[\s.,!?;:—-]/.test(c) ? .05 : /[мпбmpb]/.test(c) ? 0 : /[аяеэиыоуюёaeiouy]/.test(c) ? (v==='ah'?.75:.9) : .38; }; };
  u.onend = u.onerror = ()=>done(); PKR.utt = u; speechSynthesis.speak(u); }); }
/* ---------- mikrofon ---------- */
function pkrMic(){ pkrUnlock(); if(PKR.mode==='listening'){ if(PKR.rec) try{ PKR.rec.stop(); }catch(e){} return; } pkrHush(); pkrListen(); }
function pkrMicStop(){ const r = PKR.rec; PKR.rec = null; if(r){ r.onresult = r.onend = r.onerror = null; try{ r.abort(); }catch(e){} } if(PKR.mode==='listening') pkrMode(''); }
function pkrListen(){
  const SR = window.SpeechRecognition||window.webkitSpeechRecognition; PKR.err = '';
  if(!SR){ PKR.err = 'Bu brauzer ovozni tanimaydi. Chrome\'da oching yoki pastda yozib yuboring.'; pkrDrawTop(); return; }
  pkrMicStop(); const r = PKR.rec = new SR(); r.lang = PKR_LANGS[PKR.lang].loc; r.interimResults = true; r.maxAlternatives = 1; r.continuous = false; PKR.live = ''; let fin = '';
  r.onresult = e=>{ let t = ''; fin = ''; for(let i=0;i<e.results.length;i++){ t += e.results[i][0].transcript; if(e.results[i].isFinal) fin += e.results[i][0].transcript; } PKR.live = t; pkrDrawTop(); };
  r.onerror = e=>{ if(['not-allowed','service-not-allowed'].includes(e.error)) PKR.err = 'Mikrofonga ruxsat berilmagan. Brauzer sozlamasidan ruxsat bering.'; else if(e.error==='network') PKR.err = 'Internet sust, qayta urinib ko\'ring.'; };
  r.onend = ()=>{ if(PKR.rec!==r) return; PKR.rec = null; const t = (fin||PKR.live).trim(); PKR.live = ''; pkrMode(''); if(t){ PKR.usedMic = true; pkrSend(t, true); } };
  try{ r.start(); pkrMode('listening'); }catch(e){ PKR.rec = null; }
}
async function pkrSend(text, viaMic){
  text = String(text||'').trim(); if(!text || PKR.busy) return; pkrUnlock(); pkrHush(); pkrMicStop();
  const hist = PKR.hist.map(m=>({role:m.role, content:m.content})), me = {role:'user', content:text}; PKR.hist.push(me); Object.assign(PKR, {busy:true, err:'', hintOpen:false}); pkrMode('thinking'); pkrDraw();
  let d = null; try{ const r = await fetch('/api/chat', {method:'POST', headers:authHeaders(), body:JSON.stringify({message:text, history:hist, language:PKR.lang, level:PKR.level, topic:PKR.topic, mood:PKR.mood, street:PKR.style==='street', sayUz:PKR.voice && PKR.sayUz})}); d = await r.json(); }catch(e){ d = {error:'Internet bilan aloqa uzildi, qayta yuboring.'}; }
  PKR.busy = false; if(d.left!=null) PKR.left = d.left; if(!PKR.on) return;
  if(d.error){ PKR.hist.pop(); PKR.err = d.error; pkrMode(''); pkrDraw(); const f = PKR.el.querySelector('.pkr-form input'); if(f) f.value = text; return; }
  PKR.key = true;
  me.mistakes = d.mistakes||[]; PKR.hist.push({role:'assistant', content:d.reply||'...', say:d.say||'', uz:d.uz||'', hint:d.hint||'', slang:d.slang||[], tone:d.tone||PKR_REST[PKR.mood]}); if(d.tts!=null && PKR.tts!==false) PKR.tts = !!d.tts; pkrMode(''); pkrDraw(); pkrSay(d.reply||'', !!viaMic, d.tone||PKR_REST[PKR.mood], d.say);
}
document.head.insertAdjacentHTML('beforeend', `<style>
.pkr{display:grid;grid-template-columns:minmax(300px,520px) minmax(280px,1fr);gap:18px;align-items:start;max-width:1120px;scroll-margin-top:70px}
.pkr-stage{position:relative;aspect-ratio:4/5;border-radius:24px;overflow:hidden;background:#1a110b;isolation:isolate;box-shadow:0 18px 50px rgba(30,14,50,.35)}
.pkr-cv,.pkr-fb{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.pkr-stage::after{content:"";position:absolute;inset:0;border-radius:24px;box-shadow:inset 0 0 0 0 transparent;transition:box-shadow .3s;pointer-events:none}
.pkr[data-mode=listening] .pkr-stage::after{box-shadow:inset 0 0 0 5px #6fc7ff}.pkr[data-mode=speaking] .pkr-stage::after{box-shadow:inset 0 0 0 5px #ffb27a}
.pkr-top{position:absolute;inset:14px 14px auto;display:flex;justify-content:space-between;z-index:2;gap:8px}
.pkr-chip{background:rgba(22,12,10,.62);color:#fff;border-radius:99px;padding:7px 14px;font-size:14px;font-weight:600}.pkr-chip.dim{font-weight:500}
.pkr-shade{position:absolute;inset:52% 0 0;background:linear-gradient(transparent,rgba(16,8,6,.88) 62%);z-index:1;opacity:0;transition:opacity .4s}.pkr:has(.pkr-mic) .pkr-shade{opacity:1}
.pkr-cap{position:absolute;left:18px;right:18px;bottom:112px;z-index:2;color:#fff;text-align:center;font-size:19px;line-height:1.4;max-height:34%;overflow:auto}
.pkr-cap b{font-weight:600;display:block;text-wrap:balance}.pkr-cap i{display:block;font-style:normal;font-size:15px;color:#ffd9b8;margin-top:4px}.pkr-cap .err{color:#ffc1b8}
.pkr-ctl{position:absolute;left:0;right:0;bottom:20px;z-index:2;display:flex;align-items:center;justify-content:center;gap:16px}
.pkr-b{min-width:96px;min-height:44px;border:1px solid rgba(255,255,255,.4);background:rgba(255,255,255,.12);color:#fff;border-radius:99px;padding:0 14px;font:600 14px/1 inherit;font-family:inherit;cursor:pointer}.pkr-b.on{background:#ffb27a;color:#2a140c;border-color:#ffb27a}.pkr-b:disabled{opacity:.45}
.pkr-mic{width:76px;height:76px;border-radius:50%;border:0;background:#ffb27a;color:#2a140c;cursor:pointer;display:grid;place-items:center;flex:none}.pkr-mic svg{width:34px;height:34px;fill:currentColor}.pkr-mic.listening{background:#6fc7ff;animation:pkrP 1.2s ease-out infinite}.pkr-mic:disabled{opacity:.5}
.pkr-mic:focus-visible,.pkr-b:focus-visible{outline:3px solid #fff;outline-offset:3px}
@keyframes pkrP{0%{box-shadow:0 0 0 0 rgba(111,199,255,.6)}100%{box-shadow:0 0 0 26px rgba(111,199,255,0)}}
.pkr-pow{display:flex;gap:14px;align-items:center;background:#fff;color:#22163f;border-radius:16px;padding:12px 16px;margin-bottom:14px}.pkr-pow p{margin:2px 0 0;font-size:13.5px;line-height:1.4;color:#5d4f78}
.pkr-pow button{flex:none;width:54px;height:32px;border-radius:99px;border:0;padding:0;background:#8d86a0;position:relative;cursor:pointer;transition:background .2s}.pkr-pow span{position:absolute;top:4px;left:4px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .2s}.pkr-pow.on button{background:#1d8a4c}.pkr-pow.on span{transform:translateX(22px)}.pkr-pow button:focus-visible{outline:3px solid #7a5cff;outline-offset:2px}.pkr-pow button:disabled{opacity:.6}
.pkr-row{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 18px}.pkr-go{width:100%;min-height:48px}.pkr-note{font-size:13px;color:var(--text-dim);margin:12px 0 0;line-height:1.5}
.pkr-log{max-height:min(52vh,470px);overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px}
.pkr-m{align-self:flex-start;max-width:86%;background:#f1edf6;color:#22163f;border-radius:16px 16px 16px 5px;padding:10px 14px;line-height:1.5}.pkr-m.me{align-self:flex-end;background:#ffd3ad;border-radius:16px 16px 5px 16px}.pkr-m i{display:block;font-style:normal;font-size:13.5px;color:#6a5a86;margin-top:3px}
.pkr-fix{align-self:flex-end;max-width:92%;background:#fff6dd;color:#33270a;border-radius:12px;padding:10px 14px;font-size:14px;line-height:1.5}.pkr-fix div+div{margin-top:8px}.pkr-fix s{color:#a3201a}.pkr-fix b{color:#14602f}.pkr-ok{align-self:flex-end;font-size:13px;font-weight:600;color:#14602f;background:#cdeed8;border-radius:99px;padding:3px 12px}
.pkr-sl{align-self:flex-start;max-width:86%;background:#e9f7ef;color:#123a26;border-radius:12px;padding:8px 14px;font-size:14px;line-height:1.5}
.pkr-hint{margin:12px 0}.pkr-tip{background:#e8f4ff;color:#12314d;border-radius:12px;padding:10px 14px;line-height:1.5}
.pkr-form{display:flex;gap:8px}.pkr-form input{flex:1;min-width:0}.pkr-opts{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;margin-top:14px;font-size:14px}.pkr-opts label{display:flex;gap:7px;align-items:center;margin:0;cursor:pointer}.pkr-opts input{width:auto}
.pkr-sum{margin-bottom:14px}.pkr-sum .pkr-fix{max-width:none}
.pkr-m.wait{display:flex;gap:5px}.pkr-m.wait span{width:7px;height:7px;border-radius:50%;background:#8b7aa8;animation:pkrD 1s infinite alternate}.pkr-m.wait span:nth-child(2){animation-delay:.2s}.pkr-m.wait span:nth-child(3){animation-delay:.4s}@keyframes pkrD{to{opacity:.25}}
@media(max-width:860px){.pkr{grid-template-columns:minmax(0,1fr)}.pkr-stage{max-height:76vh;width:100%;margin:auto}.pkr-log{max-height:none}.pkr-cap{bottom:88px;font-size:16px;line-height:1.35}.pkr-cap i{display:none}.pkr-ctl{bottom:14px}.pkr-mic{width:64px;height:64px}.pkr-mic svg{width:28px;height:28px}}
@media(prefers-reduced-motion:reduce){.pkr-mic.listening,.pkr-m.wait span{animation:none}}
</style>`);
