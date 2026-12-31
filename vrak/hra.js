// Hlavní smyčka, ovládání, kamera, zvuk a přístroje.
import * as THREE from 'three';
import { U, SUN, Pipeline, makeWater } from './voda.js';
import { otevri, loc, voda, collide, castRay, inside, overhead, overL, V3, SHIP, LINE } from './svet.js';
import { lok, LOKALITY } from './lokality.js';
import { Diver, Dive, narcosis } from './potapec.js';
import { makeBase, kc, text } from './zakladna.js';
import { Silt, Reel } from './kal.js';
import { gfName, pAmb } from './deko.js';
import { profil } from './graf.js';
import { mapka } from './mapka.js';
import { Vaky, kg, tezky, SIT } from './vaky.js';
import { bazen } from './bazen.js';
import { Vycvik } from './vycvik.js';
import { signal } from './signaly.js';
import { brifing } from './brifing.js';
import { Had } from './had.js';
import { Vidiny } from './vidiny.js';
import { SOCHA } from './jama.js';
import { cil, popis, mamCil } from './zakazky.js';
const $ = i => document.getElementById(i), { sin, cos, PI, max, min, exp, abs, hypot } = Math;
const nb = '\u00a0', cz = (x, n = 1) => x.toFixed(n).replace('.', ',').replace('-', '−'), mmss = s => `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

function boot(saved) {
  let r;
  try { r = new THREE.WebGLRenderer({ canvas: $('c'), powerPreference: 'high-performance', antialias: false }); }
  catch { $('load').textContent = 'Hra potřebuje WebGL 2 a tenhle prohlížeč ho nemá zapnutý. Zkus povolit hardwarovou akceleraci.'; return; }
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0, 1, 2);
  const cam = new THREE.PerspectiveCamera(62, 1, .08, 600);
  const sun = new THREE.DirectionalLight(0xfff0d4, 7); sun.castShadow = true;
  const touch = matchMedia('(pointer:coarse)').matches; document.body.classList.toggle('touch', touch);
  sun.shadow.mapSize.setScalar(touch ? 1024 : 2048); Object.assign(sun.shadow.camera, { near: 20, far: 110 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
  scene.add(sun, sun.target, new THREE.HemisphereLight(0x9fe6e6, 0x6a7a68, 4.2));
  const base = makeBase(touch), water = makeWater(scene); let world; const diver = new Diver(scene), pipe = new Pipeline(r, sun), reel = new Reel(scene), civka = V3(), vaky = new Vaky(scene), vyc = new Vycvik(scene), vid = new Vidiny(scene); let silt = new Silt();
  reel.civka.position.set(0, -.045, -.3); diver.al[1].add(reel.civka);

  // ---------- rozlišení se přizpůsobuje výkonu ----------
  let q = min(devicePixelRatio || 1, touch ? 1.25 : 1.6), slow = 0, good = 0; const qMax = q, qMin = touch ? .7 : .55;
  const size = () => { const w = innerWidth, h = innerHeight; r.setPixelRatio(q); r.setSize(w, h, false); pipe.size(w * q | 0, h * q | 0); cam.aspect = w / h; cam.fov = w < h ? 74 : 62; cam.updateProjectionMatrix(); diver.scale.value = h * q / (2 * Math.tan(cam.fov * PI / 360)); };
  addEventListener('resize', size); size();

  // ---------- stav ----------
  let O = base.opt(), mode = 'menu', dv = new Dive(O), pl = base.plan(), B = base.body(pl), trest = 0, floorT = 0, floor = 9, t = 0, fade = 0, msgT = 0, br = 0, said = {}, hurt = 0, beep = 0, hudT = 0, tick = 0, nahore = 0, pred = 4, clona = 1, vent = 0, uk = null, ukOk = false, tE = 0;
  const S = { pos: V3(), yaw: 0, pitch: 0, dir: V3(0, 0, -1), eff: 0, torch: false }, cp = V3(), cl = V3(), keys = {}, joy = { x: 0, y: 0, id: null }, C = { move: V3(), ud: 0, fast: false, eff: 0, collide: p => collide(p, .42) };
  let items = []; const got = () => items.filter(i => i.got), smi = i => !i.uvnitr || base.has('vrak'), left = () => items.filter(i => !i.got && !i.gone && smi(i) && !['leti', 'nahore'].includes(i.vak?.stav)), cen = i => base.found.includes(i.id) ? 0 : i.cena;
  const say = (m, bad = false, s = 3.5) => { const e = $('msg'); text(e, m); e.className = bad ? 'bad' : ''; e.style.opacity = m ? 1 : 0; msgT = s; };
  const once = (k, m, b, s) => { if (!said[k]) { said[k] = 1; say(m, b, s); return true; } };
  const inv = () => { const g = got(); $('inv').innerHTML = `<li><b>${g.length ? kc(g.reduce((a, i) => a + cen(i), 0)) : loc.prazdno ?? 'Síťka je prázdná'}</b></li>` + g.filter(i => !i.drobnost).map(i => `<li class="got">${i.name}</li>`).join('') + (g.some(i => i.drobnost) ? `<li class="got">${loc.male ?? 'Drobnosti'}: ${g.filter(i => i.drobnost).length}</li>` : '') + (uk ? `<li class="zk${ukOk ? ' got' : ''}" id="zk"></li>` : ''); if (uk) zakText(); };
  const zakText = () => { const e = $('zk'); if (e) e.textContent = ukOk ? 'Úkol splněn' : uk.c === 'vis' && dv.vis > .05 ? `Vznášení ${cz(dv.vis)} z${nb}${uk.n}${nb}min` : cil(uk); };
  // otevře vybranou lokalitu a nastaví podle ní vodu, slunce a texty
  function misto() {
    const l = base.rez === 'vyc' ? bazen : lok(base.P.set.lok); if (loc === l && world) return; world = otevri(l, scene); items = world.items; world.deal(base.found);
    const [x, y, z, w, h] = l.slunce; sun.target.position.set(x, y, z); sun.position.copy(SUN).multiplyScalar(70).add(sun.target.position); Object.assign(sun.shadow.camera, { left: -w, right: w, top: h, bottom: -h }); sun.shadow.camera.updateProjectionMatrix(); sc[1].setRGB(...l.kalC); reel.clear(); silt = new Silt();
    $('nazev').textContent = l.name; $('uvod').textContent = l.uvod;
  }
  const dress = () => { O = base.opt(); diver.dress(O.use); }; const mapaM = () => { if (loc !== bazen) mapka($('mapa'), loc, { found: base.rez === 'vol' ? [] : base.found, vrak: base.has('vrak') }); }; base.changed = () => { dress(); misto(); mapaM(); }; const sc = [new THREE.Color(.013, .014, .011), new THREE.Color(.05, .11, .10)]; dress(); misto(); mapaM();
  function start() {
    dress(); misto(); const V = base.rez === 'vyc'; if (V) O = { ...O, auto: false, gauge: false }; $('pokyn').hidden = !V; $('hud').classList.toggle('skola', V); $('bu').textContent = O.auto ? 'Nahoru' : 'Nafouknout'; $('bd').textContent = O.auto ? 'Dolů' : 'Upustit'; $('br').hidden = !base.has('reel'); $('fo').textContent = loc.foto ? 'Foto' : 'Vak';
    pl = base.plan(); B = base.body(pl); dv = new Dive(O); said = {}; uk = base.ukol(); ukOk = false; vaky.reset(2, O.nos); world.deal(base.found.filter(f => !(uk?.c === 'foto' && uk.id === f))); silt = new Silt(); reel.clear(); zamer(); nastavKurz(); trest = 0; vid.reset((base.P.vid ?? 0) % 3); dal = 0; pohled(false); had.on = false; $('had').hidden = true; vedl = false; hurt = 0; br = 0; nahore = 0; if (!O.auto) dv.bcd = 3.6; mapa();
    S.pos.copy(LINE.top).add(V3(.8, -1.1, .9)); const a = LINE.bot.clone().sub(S.pos); S.yaw = Math.atan2(-a.x, -a.z); S.pitch = -.42; S.torch = false; $('bt').classList.remove('on'); if (V) { $('fo').textContent = ''; vyc.start(base.lekce().id, { S, dv, cam, touch, say, snd: Snd, keys, volby, rychle: () => $('bf').classList.remove('on') }); } cam0(); inv(); play(); if (V) { $('msg').style.opacity = 0; $('inv').textContent = ''; return; }
    const dolu = () => say(O.auto ? loc.dolu : touch ? 'Drž Upustit a klesej podél lana. Cestou přifukuj' : 'Drž C, upusť žaket a klesej podél lana. Cestou přifukuj mezerníkem', false, 7);
    if (O.gauge) { say(`Plán: ${pl.depth}${nb}m, ${pl.time}${nb}min. Hlouběji ani déle neplatí`, false, 6); said.dolu = dolu; } else dolu();
    if (uk) said.uk = 0;
  }
  function play() { $('menu').hidden = $('end').hidden = $('pause').hidden = $('brif').hidden = true; $('hud').hidden = false; mode = 'play'; fade = 0; Snd.on(); lock(); $('go').blur(); $('again').blur(); }
  function menu() { mode = 'menu'; vid.schovej(); had.on = false; $('had').hidden = true; Snd.valcik(false); zapis(null); vyc.stop(); $('end').hidden = $('pause').hidden = $('hud').hidden = true; $('menu').hidden = false; base.draw(); dress(); reel.clear(); vaky.reset(0, 10); silt = new Silt(); $('go').focus({ preventScroll: true }); }
  // destička s plánem (gauge)
  function mapa() { const g = O.gauge; $('hud').classList.toggle('gauge', g); $('slate').hidden = !g; if (g) $('slate').innerHTML = `<b>Plán do ${pl.depth}${nb}m a ${pl.time}${nb}min</b><small>GF ${gfName(O)}, ${O.gas}</small>` + B.rows.map(x => `<p><span>${x.d}${nb}m</span><span>${x.t}${nb}min</span><span>do ${Math.ceil(x.do)}.</span></p>`).join(''); $('nb').hidden = $('tb2').hidden = g; $('mb').hidden = !g; }
  function cam0() { dirs(); cp.copy(S.pos).addScaledVector(S.dir, -3.2).add(V3(0, .7, 0)); cp.y = min(cp.y, -.22); cl.copy(S.pos); cam.position.copy(cp); }
  const dirs = () => S.dir.set(-sin(S.yaw) * cos(S.pitch), sin(S.pitch), -cos(S.yaw) * cos(S.pitch));
  // náměry k očíslovaným místům od lana v hloubce cíle, nejhlouběji od jeho paty; měří se na začátku ponoru, než se s čímkoli pohne
  let namery = []; const zamer = () => { namery = loc.ITEMS.map((x, k) => { const i = items.find(i => i.id === x.id); if (!i) return null; const q = i.g.position, l = LINE.top.clone().lerp(LINE.bot, max(0, min(1, q.y / LINE.bot.y))), e = q.x - l.x, s = l.z - q.z; return { id: x.id, n: k + 1, a: Math.round((Math.atan2(e, s) * 180 / PI + 360) % 360) % 360, m: Math.round(hypot(e, s)) }; }).filter(Boolean); };
  // zápisník při ponoru: B brífing, M mapka, na telefonu tlačítko; hra běží dál a ťuknutí ho schová
  const kresli = i => mapka($(i), loc, { found: base.found, bag: got().map(i => i.id), vrak: base.has('vrak'), cil: uk?.id });
  const obsah = () => ({ uk: base.ukol(), loc, items, namery, lano: -LINE.bot.y, O, body: base.body, touch, kc, deko: base.has('deko') }), KURZ = i => String(i).padStart(3, '0') + '°'; let list = 'brif', kurz = null;
  function zapis(x) { if (x && (mode !== 'play' || vyc.on)) return; $('list').hidden = !x; $('bm').classList.toggle('on', !!x); if (!x) return; if (!uk) x = 'mapa'; list = x; Snd.click();
    $('zz').hidden = !uk; $('s1').hidden = x !== 'brif'; $('s2').hidden = x === 'brif'; for (const [i, k] of [['zb', 'brif'], ['zm', 'mapa']]) $(i).setAttribute('aria-pressed', k === x);
    if (x === 'mapa') { kresli('lmapa'); const mam = got().map(i => i.id); $('nam').innerHTML = namery.filter(q => !base.found.includes(q.id) && !mam.includes(q.id)).map(q => `<li${q.id === uk?.id ? ' class="cil"' : ''}><b>${q.n}</b>${q.m < 4 ? 'u lana' : `${KURZ(q.a)} ${q.m}${nb}m`}</li>`).join(''); } }
  // přístroje jsou na ruce: Q nebo ťuknutí je zvedne k očím a zase spustí, plavat jde pořád; v tutoriálu a s volbou v menu jsou vidět stále
  let kouka = false; const had = new Had($('hc')); function pohled(x) { const st = vyc.on || base.rez === 'vyc' || !!base.P.set.oci; kouka = st || x; $('hud').classList.toggle('dole', !kouka); $('nap').hidden = st || kouka; if (!kouka && had.on) hadKonec(); }
  $('nap').onclick = () => { pohled(true); Snd.click(); };
  $('comp').onclick = e => { if (mode !== 'play' || vyc.on) return; if (had.on) { const b = $('hc').getBoundingClientRect(); had.zatoc(e.clientX < b.left + b.width / 2 ? -1 : 1); } else if (hadJde() && e.target.closest('#hb')) hadStart(); else if (!base.P.set.oci) pohled(false); };
  // had se dá hrát jen na zastávce a jen dokud sedí hloubka
  const hadJde = () => !O.gauge && !vyc.on && (dv.sd > 0 ? abs(dv.d - dv.sd) < 1.5 : dv.need && dv.stop > 0 && dv.d < 6.5 && dv.d > 2.5);
  const hadStart = () => { if (!hadJde()) return say('Had se hraje až na zastávce', false, 2); pohled(true); had.start(); $('had').hidden = false; $('hb').hidden = true; for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) keys[k] = false; Snd.click(); };
  function hadKonec(m) { hadSk = max(hadSk, had.sk ?? 0); had.on = false; $('had').hidden = true; if (m) say(m, false, 2.5); }
  let hadSk = 0; function hadik(dt) { const j = hadJde(); $('hb').hidden = !j || had.on; if (j && msgT <= 0) once('had', touch ? 'Na zastávce je čas na hada, je na počítači' : 'Na zastávce je čas na hada: klávesa H', false, 5); if (!had.on) return; if (!j) return hadKonec(dv.sd > 0 || dv.stop > 0 && dv.need ? 'Had utekl, hlídej hloubku' : 'Zastávka končí, had taky');
    const k = had.step(dt); if (k === 'jidlo') Snd.click(); if (k) hadSk = max(hadSk, had.sk); $('hd').textContent = `${cz(dv.d)}${nb}m`; $('hd').className = dv.sd > 0 && dv.over ? 'warn' : ''; $('hz').textContent = dv.sd > 0 ? `${dv.sd}${nb}m: ${dv.st}${nb}min` : mmss(dv.stop); $('hs').textContent = had.sk; }
  const listuj = x => zapis($('list').hidden || list !== x && uk ? x : null); $('bm').onclick = () => zapis($('list').hidden ? list : null); $('komp').onclick = () => listuj('mapa'); $('list').onclick = () => zapis(null);
  for (const [i, k] of [['zb', 'brif'], ['zm', 'mapa']]) $(i).onclick = e => { e.stopPropagation(); zapis(k); };
  // značka kurzu na kompasu se nastaví podle brífingu, prázdná naproti vede zpátky
  function nastavKurz() { kurz = null; if (uk) kurz = brifing(obsah(), 'y').kurz; $('lun').style.display = kurz == null ? 'none' : ''; $('lun').setAttribute('transform', `rotate(${kurz ?? 0})`); $('zn').hidden = kurz == null; if (kurz != null) $('zn').textContent = `Na kompasu: zelená značka ${KURZ(kurz)} je tam, prázdná ${KURZ((kurz + 180) % 360)} zpátky.`; $('zv').textContent = loc.vtip; list = 'brif'; }
  function pause() { if (mode !== 'play') return; mode = 'pause'; Snd.zaket(0); $('pause').hidden = false; zapis(null); if (vyc.on) { $('pmapa').replaceChildren(); $('pz').hidden = true; } else kresli('pmapa'); $('pm').textContent = vyc.on ? 'Tutoriál počká, až se vrátíš.' : ''; $('pz').hidden = !uk; if (uk) $('pz').textContent = `Úkol za ${kc(uk.kc)}: ${cil(uk)}, ${popis(uk)}`; for (const k in keys) keys[k] = false; $('bf').classList.remove('on'); document.exitPointerLock?.(); Snd.vol(0); $('res').focus(); }
  function resume() { mode = 'play'; $('pause').hidden = true; Snd.vol(1); lock(); }
  function end(title, text, ok) {
    if (vyc.on) return menu(); mode = 'end'; zapis(null); $('eg').hidden = false; $('dalsi').hidden = true; if (ok) vaky.list.forEach(w => { if (w.stav === 'leti') w.i.got = true; }); // vak na cestě nahoru loď vyloví
    document.exitPointerLock?.(); $('hud').hidden = true; Snd.vol(.4); dv.log.push([dv.t, dv.d, dv.strop ?? 0]);
    const v = ok ? base.settle({ dv, pl, bag: got(), trest: trest > 6, uk, navrat: dal < 10 ? null : { m: odLana(), vedl } }) : null, li = (a, b, c = '') => `<li class="${c}"><span>${a}</span><b>${b}</b></li>`;
    $('et').textContent = title; $('ep').textContent = text;
    $('er').innerHTML = (v ? v.rows.map(([a, b, k]) => li(a, b, k ? '' : 'no')).join('') : li('Výdělek', 'nic', 'no')) + (hadSk ? li('Had na zastávce', hadSk > (base.P.had ?? 0) ? `${hadSk}, rekord` : `${hadSk}, rekord ${base.P.had}`) : '') + (vid.videl ? li(vid.cislo.jm, vid.foto ? 'na fotce je jen písek' : 'nikdo ti neuvěří') : '') + (base.rez === 'vol' ? '' : li('Na účtu', kc(base.P.kc), 'sum'));
    $('ev').innerHTML = v?.check ? '<h3>Kontrola plánu</h3>' + v.check.map(([a, b, k]) => li(a, (k ? 'ano: ' : 'ne: ') + b, k ? '' : 'no')).join('') : ''; $('ev').hidden = !v?.check;
    $('em').textContent = `Hodnotí Bühlmann ZH-L16C, GF ${gfName(O)}, ${O.gas}. GF při vynoření ${Math.round(max(0, dv.gfs) * 100)}${nb}%, doba ${mmss(dv.t * 60)}, největší hloubka ${cz(dv.max)}${nb}m.${vid.videl ? ' Tu poslední vidinu ukázal dusík. Opojení přejde, jakmile vystoupáš výš, proto se při něm stoupá.' : ''}`;
    if (hadSk > (base.P.had ?? 0)) { base.P.had = hadSk; base.save(); } hadSk = 0; had.on = false; $('had').hidden = true; $('end').hidden = false; profil($('eg'), dv.log, O.gauge ? B.b : null); $('end').scrollTop = 0; $('again').focus({ preventScroll: true });
  }

  // odpovědi na instruktorovu otázku: klávesy 1 až 4 nebo ťuknutí
  function volby(x) { $('volby').hidden = !x; $('volby').replaceChildren(); if (x) { const b = document.createElement('button'); b.type = 'button'; b.textContent = touch ? x : `${x} (klávesa 1)`; b.onclick = () => { if (mode === 'play') vyc.potvrd(); }; $('volby').append(b); } }

  // konec tutoriálu
  function konecL(v) {
    const id = vyc.id, u = id === 'uvod'; vyc.stop(); mode = 'end'; document.exitPointerLock?.(); $('hud').hidden = true; Snd.vol(.4); const { odmena, best } = base.splnena(id, v.cas), li = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`;
    $('et').textContent = u ? 'To je celé ovládání' : 'Obruče proplavané'; $('ep').textContent = u ? `Věci na dně sebereš tak, že k nim doplaveš. ${touch ? 'Zpátky k lanu tě dovede kompas a mapka v zápisníku.' : 'Zpátky k lanu tě dovede kompas a mapka na M.'} Začni v lomu.` : v.cas <= best ? 'Tvůj nejlepší čas.' : 'Zkus to rychleji.';
    $('er').innerHTML = li('Čas', mmss(v.cas)) + (u ? '' : li('Nejlepší', mmss(best))) + (odmena ? li('Do začátku', '+' + kc(odmena)) : '');
    $('ev').hidden = $('eg').hidden = true; $('em').textContent = u ? 'Tutoriál učí ovládat hru. Potápět se učí v kurzu s instruktorem.' : ''; $('dalsi').hidden = false; $('dalsi').textContent = u ? 'Do lomu' : 'Ještě jednou'; $('dalsi').onclick = () => { if (u) { base.doLomu(); menu(); } else start(); }; $('end').hidden = false; $('end').scrollTop = 0; $('dalsi').focus({ preventScroll: true });
  }

  // ---------- ovládání ----------
  const lock = () => { if (!touch) try { $('c').requestPointerLock?.()?.catch?.(() => { }); } catch { } };
  const look = (x, y) => { S.yaw -= x; S.pitch = max(-1.35, min(1.35, S.pitch - y)); };
  document.addEventListener('mousemove', e => { if (mode === 'play' && document.pointerLockElement) look(max(-150, min(150, e.movementX)) * .0023, max(-150, min(150, e.movementY)) * .0023); });
  let wasL = false; document.addEventListener('pointerlockchange', () => { const l = !!document.pointerLockElement; if (wasL && !l && mode === 'play') pause(); wasL = l; });
  let dr = null; $('c').addEventListener('pointerdown', e => { if (mode !== 'play') return; if (e.pointerType === 'mouse' && !document.pointerLockElement) lock(); dr = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { $('c').setPointerCapture(e.pointerId); } catch { } });
  $('c').addEventListener('pointermove', e => { if (dr?.id === e.pointerId && !document.pointerLockElement && mode === 'play') { look((e.clientX - dr.x) * .0052, (e.clientY - dr.y) * .0052); dr.x = e.clientX; dr.y = e.clientY; } });
  for (const n of ['pointerup', 'pointercancel']) $('c').addEventListener(n, e => { if (dr?.id === e.pointerId) dr = null; });
  addEventListener('keydown', e => { if (mode === 'play') { if (had.on) { const s = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code]; if (s) { e.preventDefault(); if (!e.repeat) had.smer(...s); return; } } if (!e.repeat && e.code === 'KeyQ' && !vyc.on && !base.P.set.oci) { pohled(!kouka); Snd.click(); } if (!e.repeat && e.code === 'KeyH' && !vyc.on) had.on ? hadKonec() : hadStart(); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if (e.code === 'KeyF') torch(); if (e.code === 'KeyR') cord(); if (e.code === 'KeyM') listuj('mapa'); if (e.code === 'KeyB') listuj('brif'); if (e.code === 'KeyE') akce(); if (vyc.on && (e.code === 'Digit1' || e.code === 'Numpad1')) vyc.potvrd(); if (e.code === 'KeyP' || e.code === 'Escape') pause(); } else if (mode === 'pause' && e.code === 'KeyP' && !e.repeat) resume(); });
  addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'KeyE') povol(); }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  const cord = () => { if (mode !== 'play' || !base.has('reel')) return; const kam = 'Není ji kam uvázat, připlav blíž k vraku nebo ke dnu'; if (!reel.on) { if (!reel.start(S.pos)) return say(kam, false, 3); say('Šňůra je uvázaná, plav a odvíjí se sama', false, 3); } else if (reel.pts[0].distanceTo(S.pos) < 2.5) { reel.clear(); say('Šňůra je zpátky na reelu', false, 2.5); } else { if (!reel.konec(S.pos)) return say(kam, false, 3); say('Druhý konec je uvázaný, šňůra zůstává natažená', false, 3); } $('br').classList.toggle('on', reel.on); Snd.click(); };
  // zvedací vak: E přiváže, držením se plní vzduchem z láhve, ťuknutí vyvážený náklad pustí nebo vezme
  const E = touch ? 'Vak' : 'E', tiha = i => `${i.name}, ${cz(kg(i), kg(i) % 1 ? 1 : 0)}${nb}kg`, poblizku = () => left().filter(i => tezky(i) && !i.vak && i.g.position.distanceTo(S.pos) < 2.3)[0];
  function akce() {
    if (mode !== 'play') return; if (vyc.on) return; if (loc.foto) return foto(); let w = vaky.blizko(S.pos); if (w) { vaky.drzim = w; tE = t; return; }
    const i = poblizku(); if (!i) return say('Tady není na co vak přivázat', false, 2); if (kg(i) > vaky.cap) return say(`${tiha(i)}. Tvůj vak zvedne jen ${vaky.cap}${nb}kg`, true, 3.5); if (!vaky.n) return say('Oba vaky už máš venku', true, 3);
    vaky.drzim = vaky.privaz(i); tE = -9; Snd.click(); say(`Vak je přivázaný. Drž ${touch ? 'tlačítko Vak' : 'E'} a plň ho z láhve`, false, 3);
  }
  function povol() { const w = vaky.drzim; vaky.drzim = null; if (w && t - tE < .25 && vaky.visi(w) && w.stav !== 'leti') { w.drz = !w.drz; say(w.drz ? 'Náklad bereš s sebou' : 'Náklad necháváš viset', false, 2); } }
  const vakEv = (co, w) => { const n = w.i.name;
    if (co === 'lehky') { w.stav = 'visi'; say(w.strop ? `${n} se vznáší. Nad vakem je strop, odplav s ním ven` : `${n} se vznáší. Drž dál a poletí nahoru`, false, 4); }
    else if (co === 'strop') once('st' + w.i.id, 'Nad vakem je strop. Nejdřív náklad vytáhni ven', false, 3.5);
    else if (co === 'start') { say(`${n} letí nahoru, pusť vak!`, false, 3); Snd.get(); } else if (co === 'tahne') say('Vak tě táhne nahoru, pusť ho!', true, .6);
    else if (co === 'pustil') say('Náklad ti zůstal viset vzadu. Vrať se pro něj', true, 3);
    else if (co === 'nahore') { w.i.got = true; inv(); say(`Na hladině: ${n}, ${kc(cen(w.i))}`, false, 4); } };
  // focení: motiv musí být blízko, v záběru, osvětlený a ne za stěnou ani v kalu
  const kv = V3(), jde = i => { kv.copy(i.g.position).sub(S.pos); const d = kv.length(); kv.divideScalar(d || 1); return d > i.r ? 'dal' : d > 1.2 && kv.dot(S.dir) < .86 ? 'mimo' : d > 2.6 && castRay(S.pos, kv, d) < d - 2.4 ? 'zakryto' : null; };
  function foto() {
    if (mode !== 'play' || !loc.foto) return; const b = $('blesk'); b.getAnimations().forEach(a => a.cancel()); b.animate([{ opacity: calm ? .25 : .75 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }); Snd.click();
    const c = left().map(i => [i, jde(i), i.g.position.distanceTo(S.pos)]).filter(x => x[2] < x[0].r * 1.8).sort((p, q) => (p[1] ? 1 : 0) - (q[1] ? 1 : 0) || p[2] - q[2])[0];
    if (vid.zaber(S.pos, S.dir) && !(c && !c[1])) { vid.foto = true; return say(`Vyfoceno: ${vid.cislo.jm}. Na displeji je jen písek`, false, 4); }
    if (!c) return say('Tady není co dokumentovat', false, 2); const [i, w] = c;
    if (w) return say({ dal: `${i.name}: ještě blíž`, mimo: `${i.name}: namiř na motiv`, zakryto: `${i.name}: něco stojí v záběru` }[w], false, 2.5);
    if (!S.torch) return say('Bez světla je snímek jen modrý. Rozsviť a vyfoť znovu', false, 3.5); if (silt.at(S.pos) > .5) return say('V kalu je vidět jen kal. Počkej, až si sedne', false, 3.5);
    i.got = true; Snd.get(); inv(); say(`Vyfoceno: ${i.name}${cen(i) ? ', ' + kc(cen(i)) : ''}`, false, 4);
  }
  const torch = () => { if (!S.torch && dv.svit <= 0) return say('Baterka je prázdná', true, 2); S.torch = !S.torch; $('bt').classList.toggle('on', S.torch); Snd.click(); };
  const J = $('joy'), jm = e => { const b = J.getBoundingClientRect(); let x = (e.clientX - b.left - 62) / 46, y = (e.clientY - b.top - 62) / 46; const l = hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; J.firstElementChild.style.transform = `translate(${x * 38}px,${y * 38}px)`; };
  J.addEventListener('pointerdown', e => { joy.id = e.pointerId; J.setPointerCapture(e.pointerId); jm(e); }); J.addEventListener('pointermove', e => { if (joy.id === e.pointerId) jm(e); });
  for (const n of ['pointerup', 'pointercancel']) J.addEventListener(n, () => { joy.id = null; joy.x = joy.y = 0; J.firstElementChild.style.transform = ''; });
  const hold = (id, k) => { const b = $(id); b.addEventListener('pointerdown', e => { keys[k] = true; b.classList.add('on'); b.setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { keys[k] = false; b.classList.remove('on'); }); };
  $('br').onclick = cord; hold('fo', 'KeyE'); $('fo').addEventListener('pointerdown', () => akce()); for (const n of ['pointerup', 'pointercancel']) $('fo').addEventListener(n, povol); hold('bu', 'Space'); hold('bd', 'KeyC'); $('bt').onclick = torch; $('bf').onclick = () => { keys.ShiftLeft = !keys.ShiftLeft; $('bf').classList.toggle('on', keys.ShiftLeft); };
  // s úkolem vede tlačítko nejdřív na brífing
  const brif = x => { $('brif').hidden = !x; $('menu').hidden = x; if (!x) { $('go').focus({ preventScroll: true }); return; } zamer(); const b = brifing(obsah()); mapka($('bmapa'), loc, { found: base.found, vrak: base.has('vrak'), cil: base.ukol().id }); const jiny = O.gauge && (base.P.set.D !== b.D || base.P.set.T !== b.T);
    $('bg').hidden = $('bgp').hidden = !jiny; $('bg').textContent = `Na destičce máš ${base.P.set.D}${nb}m a ${base.P.set.T}${nb}min a hodnotí se ona.`; $('bgp').onclick = () => { base.naDesticku(b.D, b.T); $('bg').textContent = `Na destičce je teď ${b.D}${nb}m a ${b.T}${nb}min.`; $('bgp').hidden = true; $('bgo').focus({ preventScroll: true }); }; $('brif').scrollTop = 0; $('bgo').focus({ preventScroll: true }); };
  $('go').onclick = () => base.ukol() ? brif(true) : start(); $('bgo').onclick = () => { $('brif').hidden = true; start(); }; $('bz').onclick = () => brif(false); $('again').onclick = menu; $('pb').onclick = pause; $('res').onclick = resume; $('quit').onclick = () => { $('pause').hidden = true; if (vyc.on) return menu(); end('Ponor ukončen', 'Vrak tu na tebe počká.', false); };

  // ---------- zvuk ----------
  const Snd = (() => { let a, m, nz, ga, fa; const env = (g, t0, pts) => { g.gain.cancelScheduledValues(t0); g.gain.setValueAtTime(.0001, t0); pts.forEach(([dt, v]) => g.gain.linearRampToValueAtTime(v, t0 + dt)); };
    const noise = (f, qq, type) => { const s = a.createBufferSource(); s.buffer = nz; s.loop = true; const b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = qq; const g = a.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(m); s.start(0, Math.random()); return [g, b]; };
    const tone = (f, t0, d, v, type = 'sine', f2) => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + .008); g.gain.exponentialRampToValueAtTime(.0001, t0 + d); o.connect(g).connect(m); o.start(t0); o.stop(t0 + d + .02); };
    let inh, exh, nap, vyp, zp = 0, N = 0, lp, dl, fb, wet, lfo, next = 6; const smp = {}, loops = {};
    // „narkotická“ cesta: dolní propust + rozkolísaná ozvěna; obojí zesiluje s parciálním tlakem dusíku
    const chain = () => { lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 16000; lp.connect(m); dl = a.createDelay(1); dl.delayTime.value = .31; fb = a.createGain(); fb.gain.value = 0; wet = a.createGain(); wet.gain.value = 0; lp.connect(wet); wet.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(m); const o = a.createOscillator(); o.frequency.value = .23; lfo = a.createGain(); lfo.gain.value = 0; o.connect(lfo); lfo.connect(dl.delayTime); o.start(); };
    const loop = (n, v) => { const q = smp[n]; if (!q) return; let L = loops[n]; if (!L) { const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 9000; g.gain.value = 0; s.buffer = q.b; s.loop = true; s.connect(f); f.connect(g); g.connect(m); s.start(); L = loops[n] = { s, g, f }; } L.g.gain.setTargetAtTime(v * q.g, a.currentTime, .4); };
    // nahrávka: ořízne ticho na začátku a srovná hlasitost; když se nenačte, hraje syntetický zvuk
    const seam = b => { const R = b.sampleRate, c = R * .06 | 0, x = R * .5 | 0, L = b.length - 2 * c - x, o = a.createBuffer(b.numberOfChannels, L, R); for (let k = 0; k < b.numberOfChannels; k++) { const i = b.getChannelData(k), d = o.getChannelData(k); for (let j = 0; j < L; j++) { const t = j / x; d[j] = t < 1 ? i[c + j] * Math.sqrt(t) + i[c + L + j] * Math.sqrt(1 - t) : i[c + j]; } } return o; }; // šev smyčky: konec se prolne do začátku
    const load = n => fetch(`zvuk/${n}.mp3`).then(x => { if (!x.ok) throw 0; return x.arrayBuffer(); }).then(b => a.decodeAudioData(b)).then(b => { if (['more', 'motor', 'narkoza'].includes(n)) b = seam(b); const d = b.getChannelData(0); let pk = 0, i = 0, e = 0; for (const v of d) { pk = max(pk, abs(v)); e += v * v; } while (i < d.length && abs(d[i]) < pk * .06) i++; smp[n] = { b, off: max(0, i / b.sampleRate - .02), g: min(.9 / pk, .11 / Math.sqrt(e / d.length)) }; }).catch(() => { });
    const play = (n, l, v, rate, at = 0) => { const q = smp[n]; if (!q) return false; const s = a.createBufferSource(), g = a.createGain(), t0 = a.currentTime + at, k = rate * (.95 + Math.random() * .1), L = min(l, (q.b.duration - q.off) / k); s.buffer = q.b; s.playbackRate.value = k; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v * q.g, t0 + .04); g.gain.setValueAtTime(v * q.g, t0 + L * .65); g.gain.linearRampToValueAtTime(0, t0 + L); s.connect(g).connect(lp); s.start(t0, q.off); s.stop(t0 + L + .02); return true; };
    const ok = () => a && a.state === 'running';
    return { on() { try { if (!a) { a = new (window.AudioContext || webkitAudioContext)(); m = a.createGain(); m.connect(a.destination); nz = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; [ga, fa] = noise(130, .4, 'lowpass'); ga.gain.value = .22; inh = noise(1700, 1.6, 'bandpass'); exh = noise(480, .7, 'bandpass'); nap = noise(3400, 1.1, 'bandpass'); vyp = noise(720, 1.3, 'bandpass'); chain(); ['nadech', 'vydech', 'bubliny', 'more', 'skripot', 'motor', 'narkoza'].forEach(load); } a.resume(); m.gain.value = .8; } catch { a = null; } },
      vol(v) { if (a) m.gain.setTargetAtTime(v * .8, a.currentTime, .1); },
      get N() { return N; },
      zaket(k) { if (!ok()) return; const T = a.currentTime; if (k !== zp) { if (k) tone(k > 0 ? 210 : 150, T, .05, .1, 'square'); if (k < 0) play('bubliny', 1.1, .5, 1.25); zp = k; } nap[0].gain.setTargetAtTime(k > 0 ? .16 : 0, T, .03); vyp[0].gain.setTargetAtTime(k < 0 ? .12 + .3 * Math.random() ** 2 : 0, T, .025); if (k < 0) vyp[1].frequency.setTargetAtTime(420 + 900 * Math.random(), T, .03); },
      // prostředí: volá se každý snímek; d hloubka, boat a wreck vzdálenosti, inn uvnitř vraku
      world(dt, d, boat, wreck, inn) { if (!ok()) return; N += (narcosis(d, O.n2) - N) * min(1, dt * .8); const T = a.currentTime, set = (p, v) => p.setTargetAtTime(v, T, .3);
        set(lp.frequency, 16000 * Math.pow(.055, N)); set(wet.gain, .75 * N); set(fb.gain, .62 * N); set(lfo.gain, .045 * N);
        loop('more', (inn ? .28 : .5) * (1 - .35 * N)); if (loops.more) { set(loops.more.f.frequency, max(500, 6500 * exp(-d * .05)) * (inn ? .5 : 1)); set(loops.more.s.playbackRate, 1 - .25 * N); }
        loop('motor', .8 * exp(-boat / 7)); if (loops.motor) set(loops.motor.f.frequency, 400 + 5000 * exp(-boat / 6)); loop('narkoza', .55 * N * N);
        if ((next -= dt) < 0) { next = 9 + Math.random() * 14; if (wreck < 24) play('skripot', 9, (inn ? 1.1 : .75) * exp(-max(0, wreck - 6) / 12), .7 + Math.random() * .35); } },
      inhale(l, e = 0) { if (ok() && !play('nadech', l * 1.15, .9 + .4 * e, (1 + .28 * e) * (1 - .16 * N))) env(inh[0], a.currentTime, [[.15, .11], [l * .8, .09], [l, 0]]); },
      exhale(l, e = 0) { if (!ok()) return; const t0 = a.currentTime, k = (1 + .2 * e) * (1 - .42 * N), rec = play('vydech', l * 1.5 / k, 1, k); // opojení: bubliny pomalejší, hlubší a roztahané
        if (rec || smp.bubliny) { const c = 5; for (let i = rec ? 2 : 0; i < c; i++) play('bubliny', 3, .6 - .08 * i, (.6 + Math.random() * .6) * (1 - .45 * N), l * (1 + 1.3 * N) * (i + .5 * Math.random()) / c); if (rec) return; }
        env(exh[0], t0, [[.1, .13], [l * .7, .08], [l, 0]]); if (!smp.bubliny) for (let i = 0; i < 11; i++) { const f = 220 + Math.random() * 420; tone(f, t0 + Math.random() * l, .09, .05, 'sine', f * 1.9); } },
      // valčík ke kluzišti, vlastní nápěv
      valcik: (() => { let nx = 0, i = 0; const M = [67, 72, 76, 79, 0, 76, 77, 74, 71, 74, 0, 0, 65, 71, 74, 77, 0, 74, 76, 72, 67, 72, 0, 0], Bs = [48, 48, 43, 43, 43, 43, 48, 48], F = n => 440 * 2 ** ((n - 69) / 12); return on => { if (!ok() || !on) { nx = 0; i = 0; return; } const T = a.currentTime; if (!nx) nx = T + .1; while (nx < T + .15) { const b = i / 3 | 0, r = Bs[b % 8]; if (i % 3 === 0) tone(F(r), nx, .5, .07, 'triangle'); else for (const n of r === 48 ? [60, 64] : [59, 65]) tone(F(n), nx, .22, .022, 'triangle'); const m = M[i % 24]; if (m) tone(F(m) * (1 + .006 * sin(T * 3)), nx, .55, .05, 'triangle'); nx += .4; i++; } }; })(),
      zvon() { if (ok()) for (let i = 0; i < 14; i++) tone(i % 2 ? 1180 : 940, a.currentTime + i * .07, .1, .035, 'triangle'); }, cink() { if (ok()) for (const i of [0, .22]) { tone(1500, a.currentTime + i, .7, .07); tone(2240, a.currentTime + i, .5, .03); } },
      get() { if (ok()) [523, 659, 784, 1047].forEach((f, i) => { tone(f, a.currentTime + i * .09, .9, .13); tone(f * 2.76, a.currentTime + i * .09, .4, .03); }); },
      beep() { if (ok()) for (const i of [0, .16]) tone(2350, a.currentTime + i, .09, .09, 'square'); }, smp, click() { if (ok()) tone(900, a.currentTime, .03, .12, 'square'); } }; })();

  // ---------- přístroje a hlášení ----------
  function hud() {
    const g = O.gauge; $('d').textContent = loc.vidiny && vid.mate ? 'hodně' : cz(dv.d); $('mx').textContent = cz(dv.max); $('t').textContent = mmss(dv.t * 60);
    const deco = dv.sd > 0, stop = !deco && dv.need && dv.stop > 0 && dv.d < 6.5 && dv.d > 2.5;
    if (!g) { $('nl').textContent = deco ? `Zast. ${dv.sd}${nb}m` : stop ? 'Bezp. zast.' : 'NDL'; $('n').textContent = deco ? dv.st : stop ? mmss(dv.stop) : Math.floor(dv.ndl); $('nb').classList.toggle('warn', deco || dv.ndl < 4 && !stop); $('ts').textContent = Math.ceil(dv.tts); }
    else { let k = 0; const past = dv.t > pl.time || dv.d < pl.depth - 4 && dv.t > pl.time * .5; if (past) B.rows.forEach((x, i) => { if (i && dv.d < x.d + 2) k = i; }); [...$('slate').querySelectorAll('p')].forEach((p, i) => p.classList.toggle('on', i === k)); }
    const v = max(0, dv.rate); $('ri').style.height = min(100, v / 18 * 100) + '%'; $('rb').classList.toggle('warn', v > 11); $('rb').setAttribute('aria-label', `Výstup ${Math.round(v)} m/min`);
    $('g').textContent = Math.round(dv.bar); $('gi').style.width = dv.bar / 2 + '%'; $('gb').classList.toggle('warn', dv.bar < 60);
    $('sv').textContent = `Světlo ${Math.ceil(dv.svit)}${nb}min`; $('pl').textContent = O.n2 < .75 ? `${O.gas}, MOD ${modM()}${nb}m` : ''; $('pl').className = (1 - O.n2) * pAmb(dv.d) > 1.42 ? 'low' : ''; $('sv').className = dv.svit < 6 ? 'low' : S.torch ? 'on' : ''; $('vz').textContent = O.auto ? '' : `Žaket ${cz(dv.bcd)}${nb}l`; if (vyc.on) { $('ptx').textContent = vyc.s.tx; if ($('psig').dataset.s !== vyc.sig) { $('psig').dataset.s = vyc.sig; $('psig').innerHTML = signal(vyc.sig); } $('pbar').style.width = vyc.p * 100 + '%'; $('fo').style.visibility = 'hidden'; $('vk').textContent = ''; } else { $('fo').style.visibility = ''; const w = loc.foto ? null : vaky.blizko(S.pos, 4); $('vk').textContent = loc.foto ? '' : w ? `Vak ${Math.round(w.l)} z${nb}${cz(w.kg, w.kg % 1 ? 1 : 0)}${nb}l` : `Vaky ${vaky.n}`; $('vk').className = w ? 'on' : ''; } if (uk && !ukOk && uk.c === 'vis') zakText(); $('sn').textContent = reel.pts.length ? `Šňůra ${Math.round(reel.len)}${nb}m` : '';
  }
  const mp = V3(), mw = V3();
  const BLIZKO = 8; // cíl se hledá podle mapky a kurzu, kroužek ho ukáže až zblízka (u větších motivů na dosah fotky)
  function marker() {
    if (vyc.on && !vyc.cil) return;
    let b = null, bd = 1e9; const vse = left(), blizko = vse.filter(i => i.g.position.distanceTo(S.pos) < max(BLIZKO, i.foto ? i.r : 0)); for (const i of blizko) { const d = i.g.position.distanceTo(S.pos) + (i.drobnost && uk?.c !== 'drob' ? 6 : 0) + (tezky(i) && (kg(i) > vaky.cap || !i.vak && !vaky.n) ? 60 : 0) - (uk && !ukOk && (uk.id === i.id || uk.id === i.name) ? 90 : 0) - (i.vak && i.vak.drz ? 99 : 0); if (d < bd) { bd = d; b = i; } }
    const inn = overhead(S.pos), home = !vse.length || dv.bar < 70 || !O.gauge && !base.has('deko') && dv.ndl < 3 || dv.sd > 0; let nm = b?.name; if (!b && !home && !inn && !vyc.on) { $('mark').style.opacity = 0; return; } if (home && !inn && !vyc.on && dv.d > 3 && msgT <= 0) once('domu', `Čas na návrat. K lanu tě dovede kompas a mapka ${touch ? 'v zápisníku' : '(M)'}`, false, 6);
    const L = inn && (home || silt.at(S.pos) > .35) && reel.out(S.pos); // uvnitř vede ven jen šňůra
    if (L) { mw.copy(L); nm = 'Šňůra ven'; } else if (inn && (home || silt.at(S.pos) > .35)) { $('mark').style.opacity = 0; return; }
    else if (vyc.on) { mw.copy(vyc.cil.p); nm = vyc.cil.n; } else if (home) { mw.copy(LINE.top); if (S.pos.y < -7 || dv.stop > 0) { const k = min(1, max(5, -S.pos.y - 6) / -LINE.bot.y); mw.lerp(LINE.bot, k); } nm = loc.lano; if (mw.distanceTo(S.pos) > BLIZKO && dv.bar >= 50) { $('mark').style.opacity = 0; return; } if (dv.bar < 50) vedl = true; } else if (!b) { $('mark').style.opacity = 0; return; } else { mw.copy(b.g.position); if (b.foto && !jde(b)) nm = (touch ? 'Foť: ' : 'E: ') + b.name; } const tz = !home && !L && b && tezky(b) && mw.distanceTo(S.pos) < 2.6; if (tz) nm = !b.vak ? `${E}: přivázat vak,` : vaky.visi(b.vak) ? b.vak.strop ? 'Vytáhni ho ven,' : `Drž ${E}: poslat nahoru,` : `Drž ${E}: plnit,`; bd = mw.distanceTo(S.pos);
    mp.copy(mw).project(cam); const beh = mw.clone().sub(cam.position).dot(cam.getWorldDirection(V3())) < 0; let x = mp.x, y = mp.y; if (beh) { x = -x; y = -y; } const k = max(abs(x) / .84, abs(y) / .72); if (beh || k > 1) { x /= k || 1; y /= k || 1; }
    let X = (x * .5 + .5) * innerWidth, Y = (-y * .5 + .5) * innerHeight; const cb = kouka ? $('comp').getBoundingClientRect() : { right: -200, top: -200, bottom: -200 };
    if (X < cb.right + 75 && Y > cb.top - 70 && Y < cb.bottom + 20) cb.top > 100 ? Y = cb.top - 70 : X = cb.right + 75; X = max(72, min(innerWidth - 72, X));
    if (msgT > 0) { const m = $('msg').getBoundingClientRect(); if (X > m.left - 60 && X < m.right + 60 && Y > m.top - 62 && Y < m.bottom + 14) Y = m.bottom + 26; }
    $('mark').style.transform = `translate(${X}px,${Y}px)`; $('mark').lastElementChild.textContent = `${nm} ${Math.round(bd)}${nb}m`; $('mark').style.opacity = bd < (vyc.on ? 4 : 2.5) && !L && !tz && !(b?.foto && !home) ? 0 : .92;
  }
  // kompas: sever je proti ose z, stejně jako nahoře na mapce; k lanu se hráč vrací sám
  let dal = 0, vedl = false; const odLana = () => hypot(S.pos.x - LINE.top.x, S.pos.z - LINE.top.z);
  function kompas() { const a = ((-S.yaw * 180 / PI) % 360 + 360) % 360; $('ruz').style.transform = `rotate(${-a}deg)`; $('kur').textContent = Math.round(a) % 360 + '°'; }
  // vynechaná zastávka: tkáně jsou na hladině nad zvoleným GF vysokým
  const modM = () => Math.floor((1.4 / (1 - O.n2) - 1.01325) * 10);
  const vynech = () => dv.gfs > O.gfh + .03;
  function rules(dt) {
    if (vyc.on) { vyc.update(dt, t, C.ud); if (vyc.konec) konecL(vyc.konec); return; }
    if (O.nekon) { dv.bar = max(dv.bar, 200); dv.bat = max(dv.bat, 30); }
    const inn = overhead(S.pos), g = O.gauge; dal = max(dal, odLana());
    for (const i of items) if (!i.foto && !i.got && !i.gone && i.g.position.distanceTo(S.pos) < 1.45) { if (!smi(i)) { once('nk' + i.id, `${i.name} zůstane tady, bez vrakového kurzu to neber`, true, 4); continue; }
      if (tezky(i)) { if (!i.vak) once('tz' + i.id, kg(i) > vaky.cap ? `${tiha(i)}. Potřebuješ větší zvedací vak` : `${tiha(i)}. Do síťky se nevejde, přivaž vak (${touch ? 'tlačítko Vak' : 'E'})`, false, 5); continue; }
      if (got().filter(j => !tezky(j)).reduce((a, j) => a + kg(j), 0) + kg(i) > SIT + .01) { once('sit' + i.id, `Síťka unese ${SIT}${nb}kg a je plná`, false, 3); continue; }
      i.got = true; i.g.visible = false; Snd.get(); inv(); say(`${i.name}, ${kc(i.cena)}`, false, 4); }
    if (abs(dv.d - 5) <= .5) dv.vis = (dv.vis ?? 0) + dt * .1;
    if (uk && !ukOk && mamCil(uk, dv, got())) { ukOk = true; inv(); say(`Úkol splněn, teď ${popis(uk).split(', ').pop()}`, false, 5); Snd.get(); }
    else if (uk && !said.uk && dv.t > 1.2) { said.uk = 1; say(`Úkol: ${cil(uk)}. Brífing máš v${nb}zápisníku${touch ? '' : ' (B)'}`, false, 6); }
    if (said.dolu && dv.t > .62) { said.dolu(); said.dolu = null; }
    let al = false;
    if (inn && !base.has('vrak')) { trest += dt; al = true; say(trest > 6 ? 'Bez kurzu ve vraku: bonusy jsou pryč. Ven!' : 'Do vraku bez kurzu ne! Otoč se', true, .8); }
    else if (dv.d < .5 && vynech() && !g) { al = true; say(`Chybí ti zastávka! Hned zpátky na ${dv.sd || 3}${nb}m`, true, .6); }
    else if (dv.over && !g) { al = true; say(`Pod strop! Klesni na ${dv.sd}${nb}m`, true, .6); }
    else if (!g && dv.sd > 0 && dv.d > dv.sd && dv.d < dv.sd + 4 && dv.rate > 3) { al = true; say(`Zastav v${nb}${dv.sd}${nb}m`, true, .8); }
    else if (dv.rate > 12.5 && dv.d > 1) { al = true; say('Stoupáš moc rychle, zpomal', true, .8); }
    else if (dv.bar < 50) { if (once('g50', `Rezerva 50${nb}bar. Nahoru!`, true, 4)) Snd.beep(); al = dv.bar < 25; }
    else if (dv.bar < 100 && once('g100', `Půlka plynu pryč, zbývá 100${nb}bar`, false, 4)) Snd.beep();
    if (!g) { if (dv.sd > 0) { if (once('deco', base.has('deko') ? `Dekomprese: první zastávka v${nb}${dv.sd}${nb}m, na hladinu ${Math.ceil(dv.tts)}${nb}min` : `NDL vypršel. Čeká tě zastávka v${nb}${dv.sd}${nb}m`, true, 5)) Snd.beep(); } else if (dv.ndl < 4) once('ndl', 'Blíží se konec NDL, začni stoupat', true, 4); }
    else { if (dv.t > pl.time - 1 && dv.t < pl.time + 2) once('pl1', 'Za minutu podle plánu opouštíš dno', false, 5); if (dv.gf > .97) once('gfx', 'Brní tě ramena. Něco v profilu nesedí', true, 5); }
    if ((1 - O.n2) * pAmb(dv.d) > 1.42) once('mod', `Dýcháš ${O.gas} a jeho MOD je ${modM()}${nb}m. pO₂ je přes 1,4${nb}bar, stoupej, nebo přijdeš o bonusy`, true, 6);
    { // kyslík: CNS podle limitů NOAA (1,4 bar 150 min, 1,5 bar 120 min, 1,6 bar 45 min), nad 1,6 bar roste strmě
      const p = (1 - O.n2) * pAmb(dv.d), m = dt * .1; dv.o2 = (dv.o2 ?? 0) + m * (p < 1.35 ? 0 : p <= 1.5 ? 1 / 150 + (p - 1.4) / 60 : p <= 1.6 ? 1 / 120 + (p - 1.5) * .139 : .0222 * Math.exp((p - 1.6) * 25)); if (p > 1.45) dv.mod = (dv.mod ?? 0) + m;
      if (dv.o2 > .8) { say(`Cukají ti koutky, to je kyslík! Stoupej nad ${modM()}${nb}m`, true, .8); al = true; } if (dv.o2 >= 1) return end('Kyslíková křeč', `Dýcháš ${O.gas} a jeho MOD je ${modM()}${nb}m. Moc dlouho pod ní přišla křeč a${nb}s${nb}ní konec ponoru.`, false); }
    if (loc.pozor && dv.d > loc.pozor[0]) once('poz', loc.pozor[1], true, 6);
    if (narcosis(dv.d, O.n2) > .7 && msgT <= 0) once('narc', 'Dusík omamuje: bubliny zpomalily a hučí ti v hlavě', false, 5);
    if (S.torch && dv.svit <= 0) { S.torch = false; $('bt').classList.remove('on'); say('Světlo zhaslo, baterka je prázdná', true, 4); Snd.beep(); } else if (S.torch && dv.bat <= 0 && O.zaloha) once('zal', 'Hlavní světlo dosvítilo, svítíš záložním', true, 4); else if (S.torch && dv.svit < 5) once('sv5', `Světlu zbývá 5${nb}min`, true, 4);
    if (inn && base.has('vrak')) { if (!reel.pts.length) once('rl', touch ? 'Uvaž šňůru: tlačítko Reel' : 'Uvaž šňůru, reel je na R', false, 4); else if (!S.torch && dv.svit > 0) once('light', touch ? 'Uvnitř je tma, zapni světlo' : 'Uvnitř je tma, svítilna je na F', false, 4); if (silt.at(S.pos) > .9) once('kal', reel.pts.length ? 'Není vidět na krok. Drž se šňůry' : 'Není vidět na krok. Zastav se, kal si pomalu sedá', true, 5); }
    if (!O.auto && dv.d > 3) { if (dv.vz > 1.6 && dv.rate > 5) once('boyle', touch ? 'Vzduch v žaketu se rozpíná a zrychluješ. Upouštěj' : 'Vzduch v žaketu se rozpíná a zrychluješ. Upouštěj (C)', true, 4); else if (dv.vz < -2.2 && dv.rate < -14) once('pad', touch ? 'Padáš čím dál rychleji. Přifoukni' : 'Padáš čím dál rychleji. Přifoukni (mezerník)', true, 4); }
    if (!g && dv.need && !dv.sd && dv.stop > 0 && dv.d < 6.5 && dv.d > 2.5) once('ss', `Bezpečnostní zastávka: 3${nb}min mezi 3 a${nb}6${nb}m`, false, 5);
    if (!g && dv.need && !dv.sd && dv.stop <= 0) once('ssok', 'Zastávka hotová, můžeš se vynořit', false, 4);
    { const k = vid.zatez(dt, dv.d, O.n2); if (k >= 0 && !O.bezneh) { al = true; said['v' + (4 + k)] = 1; say(['Myšlenky ti utíkají. Stoupej, opojení přejde', 'Čísla na počítači nedávají smysl. Nahoru!', 'Za chvíli nebudeš vědět, kde je nahoře. Stoupej hned!'][k], true, 5); }
      if (vid.opo >= 1 && !O.bezneh) { const [a, b] = loc.vidiny && vid.videl ? vid.cislo.konec : ['Hloubkové opojení', 'Dusík ti vzal úsudek a cestu nahoru už nenajdeš.']; return end(a, `${b} Tak hluboko a${nb}tak dlouho na vzduch se člověk sám nezachrání, proto se tam potápí s${nb}trimixem. Tentokrát to byla jen hra.`, false); } }
    hadik(dt);
    beep -= dt; if (al && beep < 0) { Snd.beep(); beep = .9; }
    if (O.bezneh) { dv.dcs = 0; dv.o2 = min(dv.o2, .9); if (dv.bar <= 0) dv.bar = 1; }
    if (dv.bar <= 0) return end('Došel ti plyn', 'Příště otoč ponor dřív. Hodí se pravidlo třetin. ' + (loc.ztrata ?? 'Síťka zůstala na dně.'), false);
    const gp = Math.round(dv.gfs * 100) + nb + '%', gh = Math.round(O.gfh * 100) + nb + '%'; nahore = dv.d < .5 ? nahore + dt : 0;
    if ((dv.d < .5 || dv.dcs >= 1) && !O.bezneh && dv.gfs > 1.25) return end('Smrtelná nehoda', `Tolik vynechaných zastávek se nedá přežít, na hladině by to byl GF ${gp}. Tentokrát to byla jen hra.`, false);
    if (!O.bezneh && (dv.dcs >= 1 || dv.d < .5 && dv.gfs > 1)) return end('Dekompresní nehoda', (dv.fast > 3 ? 'Moc rychlý výstup.' : 'Chyběly zastávky.') + ` Bolí tě klouby a brní ruce. ${loc.odvoz}`, false);
    if (dv.d < .5 && dv.max > loc.minD && vynech() && !O.bezneh) { if (nahore > 4) end('Vynechaná zastávka', `GF při vynoření ${gp}, dovolených bylo ${gh}. Příznaky zatím nemáš, ale dostáváš kyslík a${nb}jedeš na kontrolu do komory. ${loc.ztrata ?? 'Síťka zůstala ve vodě.'}`, false); return; }
    if (dv.d < .5 && dv.max > loc.minD) { const ma = i => base.found.includes(i.id), bylo = loc.ITEMS.every(ma), vse = loc.ITEMS.every(i => ma(i) || got().some(g => g.id === i.id)); end(vse && !bylo ? loc.hotovo[0] : loc.zpet, vse ? loc.hotovo[1] : got().length ? base.rez === 'vol' ? 'Pěkný ponor.' : loc.vykup ?? 'Muzeum nálezy vykoupilo.' : `${loc.nic ?? 'Síťka zůstala prázdná, ale'} bezpečný ponor se počítá.`, true); }
  }
  // víření: podle výstroje, kopu a vzdálenosti ode dna; u stropu padá rez i od bublin
  const dn = V3(0, -1, 0), low = V3();
  function kalime(dt) {
    const inn = overhead(S.pos); if ((floorT -= dt) < 0) { floorT = .15; floor = castRay(S.pos, dn, 4); pred = castRay(S.pos, S.dir, 4); }
    const near = max(0, 1 - floor / (inn ? 3.2 : 1.7)), k = O.kop * (C.fast ? (O.frog ? 4 : 2) : 1); low.copy(S.pos).addScaledVector(S.dir, -.9); low.y -= min(floor, 1.2) * .5;
    if (inn) silt.add(low, dt * k * S.eff * (.35 + 1.0 * near) + dt * .012); else if (near > 0) silt.add(low, dt * k * S.eff * near * loc.kal);
    silt.step(dt, loc.stoji ?? overL);
    const v = U.uSilt; v.value += (max(silt.at(S.pos), silt.at(cam.position)) - v.value) * min(1, dt * 2.2); U.uSiltC.value.copy(sc[0]).multiplyScalar(1 + 3.4 * diver.tu.tOn.value * (S.sila ?? 1)).lerp(sc[1], 1 - U.uIn.value);
  }

  // ---------- smyčka ----------
  const o = V3(), want = V3(), fwd = V3(), right = V3(), mouth = V3(); let last = performance.now(), n = 0;
  function sim(dt) {
    t += dt; U.uT.value = t;
    if (mode === 'play') {
      dirs(); let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y; const s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
      // couvání: zpětný kop umí jen tech ploutve, je pomalý a vodorovný
      S.zpet = f < -.2 && O.frog; if (f < 0) { if (!O.frog && f < -.6) once('zpet', 'Couvat jde jen s tech ploutvemi. Otoč se', false, 3); f = O.frog ? f * .36 : 0; }
      right.set(cos(S.yaw), 0, -sin(S.yaw)); C.move.copy(S.dir).multiplyScalar(f).addScaledVector(right, s * .65); if (f < 0) C.move.y = 0; if (C.move.lengthSq() > 1) C.move.normalize();
      const R = hypot(S.pos.x, S.pos.z); if (R > loc.R) { C.move.x -= S.pos.x / R * (R - loc.R) * .2; C.move.z -= S.pos.z / R * (R - loc.R) * .2; once('cur', `Proud tě žene zpátky ${loc.stred}`, false, 3); }
      C.ud = (keys.Space ? 1 : 0) - (keys.KeyC || keys.ControlLeft ? 1 : 0); C.fast = !S.zpet && !!(keys.ShiftLeft || keys.ShiftRight); C.dech = .22 * sin((br - .12) * 2 * PI); if (vaky.vlek) C.move.multiplyScalar(.6); C.eff = min(1, C.move.length()); C.torch = S.torch; S.eff += ((C.fast ? 1.25 : .75) * C.eff - S.eff) * min(1, dt * 4);
      for (let k = 0, m = Math.ceil(dt / .02); k < m; k++) dv.step(dt / m, C, S.pos);
      const per = 4.6 - 1.7 * min(1, S.eff), b0 = br; br = (br + dt / per) % 1; if (br < b0) Snd.inhale(per * .36, min(1, S.eff)); if (b0 < .42 && br >= .42) Snd.exhale(per * .45, min(1, S.eff));
      if (br > .42 && br < .82 && (tick += dt) > .09) { tick = 0; diver.head.localToWorld(mouth.set(0, -.08, -.22)); diver.exhale(mouth); }
      // žaket: napouštění syčí, vypouštění bublá od ramene
      const zk = C.ud > 0 && (O.auto || dv.bcd < 18) ? 1 : C.ud < 0 && (O.auto || dv.bcd > .02) ? -1 : 0; if (!keys.KeyE) vaky.drzim = null; if (!loc.foto && !vyc.on) vaky.update(dt, t, S, dv, vakEv, (p, k) => diver.exhale(p, k, 1.4)); Snd.zaket(vaky.plni ? 1 : zk);
      if (zk < 0 && (vent += dt) > .045) { vent = 0; diver.head.localToWorld(mouth.set(.2, -.16, .16)); diver.exhale(mouth, 3, 1.5); }
      kalime(dt); reel.update(S.pos); S.frog = O.frog && !C.fast; clona += (.16 + .84 * min(1, pred / 3.6) ** 2 - clona) * min(1, dt * 4); S.kouka = kouka && !base.P.set.oci && !vyc.on; S.sila = (dv.bat > 0 ? O.sila * min(1, .35 + dv.bat / 4) : .5) * clona; // zblízka se světlo přicloní, ať nepřepálí obraz
      Snd.world(dt, dv.d, loc.motor ? S.pos.distanceTo(world.boat.position) : 99, loc.blizko(S.pos), inside(S.pos)); rules(dt); if (loc.vidiny && mode === 'play') { const w0 = vid.videl; vid.update(dt, t, S, dv.d, O.n2, { zvon: Snd.zvon, cink: Snd.cink, ground: loc.ground, socha: SOCHA, rekni: (k, m, s) => { if (msgT <= 0) once(k, m, false, s); } }); Snd.valcik(vid.hotovo && vid.medved.k > .3); if (vid.videl && !w0) { base.P.vid = (base.P.vid ?? 0) + 1; base.save(); } } if (msgT > 0 && (msgT -= dt) <= 0) $('msg').style.opacity = 0;
    } else if (mode === 'menu') { // potápěč krouží, kamera ho sleduje
      loc.menu(t, S, cp, cl); S.pitch = -.1; S.eff = .5; S.torch = true; S.frog = O.frog; S.sila = 1; U.uSilt.value = 0; dirs(); if ((tick += dt) % 3.4 < 1.3 && tick % .1 < dt) { diver.head.localToWorld(mouth.set(0, -.08, -.22)); diver.exhale(mouth); }
    }
    if (mode === 'end') { Snd.valcik(false); Snd.world(dt, 0, 99, 99, 0); Snd.zaket(0); }
    diver.update(dt, t, S); if (reel.pts.length) reel.draw(reel.civka.getWorldPosition(civka), cam.position); world.fish.update(t, dt, S.pos);
    items.forEach(i => { if (i.foto || i.vak) return; i.g.rotation.y = t * .7 + i.k; i.g.position.y = i.y + .06 * sin(t * 1.6 + i.k); i.m.emissiveIntensity = .5 + .4 * sin(t * 2.5 + i.k); });
    world.boat.position.y = .15 + .12 * sin(t * .9); const kl = loc.motor ? 1 : .3; world.boat.position.y *= kl; world.boat.rotation.set(kl * .04 * sin(t * .7), 0, kl * .05 * sin(t * .8 + 1));
    // kamera
    if (mode === 'menu') cam.position.copy(cp);
    else { o.copy(S.pos).add(V3(0, .42, 0)); fwd.copy(S.dir); const inn = U.uIn.value; want.copy(fwd).multiplyScalar(-(3.3 - 1.2 * inn)).add(V3(0, .45 - .2 * inn, 0)); const L = want.length(); want.divideScalar(L); const far = max(.25, castRay(o, want, L + .35) - .3);
      const D = min(L, far); cam.userData.D = D < (cam.userData.D ?? L) ? D : (cam.userData.D ?? L) + (D - (cam.userData.D ?? L)) * min(1, dt * 3); cp.copy(o).addScaledVector(want, cam.userData.D); cp.y = min(cp.y, -.22);
      cam.position.lerp(cp, 1 - exp(-dt * 16)); cl.copy(S.pos).addScaledVector(fwd, 5).add(V3(0, .35, 0)); }
    cam.lookAt(cl); if (!calm && mode === 'play') cam.rotateZ(.012 * sin(t * .7)); cam.updateMatrixWorld();
    diver.root.visible = mode === 'menu' || cam.position.distanceTo(S.pos) > .85;
    U.uIn.value += (inside(cam.position) - U.uIn.value) * min(1, dt * 2.5); water.back.position.copy(cam.position); water.back.position.y = cam.position.y;
    const u = pipe.u; u.tP.value.copy(diver.tu.tP.value); u.tDir.value.copy(diver.tu.tDir.value); u.tOn.value = diver.tu.tOn.value;
    $('comp').classList.toggle('zvyr', vyc.on && !!vyc.s?.comp); const al = mode === 'play' && (dv.over && !O.gauge || dv.rate > 12.5 && dv.d > 1); hurt += ((al ? .55 : 0) + (mode === 'play' ? dv.dcs * .7 + (dv.bar < 25 ? .35 : 0) : 0) - hurt) * min(1, dt * 3); u.hurt.value = min(1, hurt); u.narc.value += ((mode === 'play' && !calm ? max(0, min(1.6, (narcosis(dv.d, O.n2) - .55) / .8 + 1.1 * vid.opo)) : 0) - u.narc.value) * min(1, dt); fade += ((mode === 'end' ? .5 : mode === 'pause' ? .6 : mode === 'menu' ? .5 : 1) - fade) * min(1, dt * 2.5); u.fade.value = fade;
  }
  function draw() { if (n++ % (touch ? 3 : 2) === 0) r.shadowMap.needsUpdate = true; r.info.reset(); pipe.render(scene, cam); }
  function frame(now) {
    requestAnimationFrame(frame); const ms = now - last; last = now; if (hra.stop) return; const dt = min(.05, ms / 1000);
    if (mode !== 'pause') sim(dt); draw(); if (mode === 'play') { marker(); kompas(); if ((hudT -= dt) < 0) { hudT = .12; hud(); } }
    if (n > 30 && ms < 400) { if (ms > 24) { slow++; good = 0; } else { slow = max(0, slow - .5); good++; } if (slow > 45 && q > qMin) { q = max(qMin, q * .82); slow = 0; size(); } else if (good > 900 && ms < 12 && q < qMax) { q = min(qMax, q * 1.12); good = 0; size(); } }
  }
  const hra = window.hra = { S, keys, get items() { return items; }, get loc() { return loc; }, misto, LOKALITY, voda, base, reel, vaky, vyc, vid, had, pohled, get kouka() { return kouka; }, get silt() { return silt; }, get dv() { return dv; }, get mode() { return mode; }, get O() { return O; }, start, menu, cord, kompas, sim, draw, Snd, hud, marker, cam, r, SHIP, U, overhead, diver, stop: false };
  const F = ['bar', 't', 'max', 'bcd', 'dcs', 'fast', 'stop', 'need', 'p', 'anchor', 'bat', 'bat2', 'viol', 'deko', 'log', 'o2', 'plic', 'vis', 'mod'];
  window.claude?.hot?.snapshot?.(() => !vyc.on && (mode === 'play' || mode === 'pause') ? { v: 2, lok: loc.id, pos: S.pos.toArray(), yaw: S.yaw, pitch: S.pitch, trest, vn: vaky.n, got: items.map(i => [i.got || i.vak?.stav === 'leti', i.gone, ...i.g.position.toArray()]), d: Object.fromEntries(F.map(k => [k, dv[k]])) } : {});
  sim(.016); $('load').textContent = ''; $('go').disabled = false;
  if (saved?.v === 2) { base.P.set.lok = saved.lok ?? 'karolina'; if (base.rez === 'vyc') base.P.set.rez = 'kar'; base.changed(); base.draw(); start(); S.pos.fromArray(saved.pos); S.yaw = saved.yaw; S.pitch = saved.pitch; trest = saved.trest; vaky.n = saved.vn ?? 2; Object.assign(dv, saved.d); saved.got.forEach(([g, z, x, y, w], i) => { const e = items[i]; e.got = g; e.gone = z; e.g.visible = !g && !z; e.g.position.set(x, y, w); e.y = y; }); inv(); cam0(); hud(); pause(); }
  requestAnimationFrame(frame);
}
const go = d => setTimeout(() => { try { boot(d); } catch (e) { console.error(e); $('load').textContent = 'Hru se nepodařilo spustit. Zkus stránku načíst znovu.'; } }, 30);
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
