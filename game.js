/* Escape from Earth — original PewPlay game. Pip the little robot auto-runs
   from a homing missile; the player only times the jumps. All graphics and
   sounds are generated from code. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('game'), ctx = canvas.getContext('2d');
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('escape-from-earth:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('escape-from-earth:' + k, JSON.stringify(v)); } catch (e) {} }
  };

  var MODES = {
    gentle:  { label: 'Gentle',  speed: 0.85, missile: 0.90, mult: 1,   shield: true },
    classic: { label: 'Classic', speed: 1.00, missile: 0.975, mult: 1,  shield: false },
    swift:   { label: 'Swift',   speed: 1.18, missile: 0.99, mult: 1.5, shield: false }
  };
  var mode = store.get('mode', 'classic'); if (!MODES[mode]) mode = 'classic';
  var muted = !!store.get('muted', false);

  var H = 540, GY = 470;              /* logical height, ground top */
  var viewW = 960, dpr = 1;
  var GRAV = 2200, JUMP = 900;

  /* ---------- stage building (original layouts) ---------- */
  function stageBuilder() {
    var s = { solids: [], coins: [], spikes: [], pickups: [], len: 0 };
    s.ground = function (x, w) { s.solids.push({ x: x, y: GY, w: w, h: 90, kind: 'ground' }); return s; };
    s.plat = function (x, y, w) { s.solids.push({ x: x, y: y, w: w, h: 16, kind: 'plat' }); return s; };
    s.wall = function (x, h, w) { s.solids.push({ x: x, y: GY - h, w: w || 34, h: h, kind: 'wall' }); return s; };
    s.block = function (x, y, w, h) { s.solids.push({ x: x, y: y, w: w, h: h, kind: 'wall' }); return s; };
    s.arc = function (x, y, n, dx, rise) { for (var i = 0; i < n; i++) { var t = n === 1 ? 0 : i / (n - 1); s.coins.push({ x: x + i * (dx || 44), y: y - Math.sin(t * Math.PI) * (rise || 56), got: false }); } return s; };
    s.line = function (x, y, n, dx) { for (var i = 0; i < n; i++) s.coins.push({ x: x + i * (dx || 44), y: y, got: false }); return s; };
    s.spike = function (x, w) { s.spikes.push({ x: x, y: GY - 26, w: w || 90, h: 26 }); return s; };
    s.feather = function (x, y) { s.pickups.push({ x: x, y: y, kind: 'feather', got: false }); return s; };
    s.shield = function (x, y) { s.pickups.push({ x: x, y: y, kind: 'shield', got: false }); return s; };
    return s;
  }
  function buildStages() {
    var stages = [], s;
    /* Stage 1 — Factory Yard: gentle walls, first pits and spikes */
    s = stageBuilder();
    s.ground(-400, 1950).arc(520, GY - 70, 5);
    s.wall(1150, 92).arc(1080, GY - 150, 5);
    s.ground(1700, 750); s.plat(1780, GY - 120, 170).line(1800, GY - 165, 4);
    s.spike(2120, 110).arc(2070, GY - 80, 5);
    s.ground(2600, 850); s.wall(2830, 130).plat(2680, GY - 105, 120).arc(2760, GY - 210, 5);
    s.feather(3180, GY - 82);
    s.ground(3600, 1100); s.plat(3720, GY - 110, 150).plat(3920, GY - 200, 150).line(3940, GY - 245, 4);
    s.wall(4250, 150).arc(4180, GY - 215, 5);
    s.ground(4850, 1300); s.spike(5050, 130).arc(4990, GY - 85, 5); s.shield(5450, GY - 86);
    s.len = 6000; stages.push(s);
    /* Stage 2 — Rooftops: platform chains over long pits */
    s = stageBuilder();
    s.ground(-400, 1100).arc(500, GY - 70, 5);
    s.plat(820, GY - 90, 170).plat(1080, GY - 160, 170).plat(1340, GY - 110, 170).line(1100, GY - 205, 4);
    s.ground(1650, 800); s.wall(1950, 140).plat(1810, GY - 110, 120).arc(1880, GY - 220, 5);
    s.feather(2280, GY - 82);
    s.plat(2560, GY - 100, 160).plat(2820, GY - 185, 160).plat(3080, GY - 120, 160).arc(2760, GY - 240, 6);
    s.ground(3400, 1050); s.spike(3620, 150).arc(3560, GY - 90, 6); s.wall(4050, 120);
    s.ground(4450, 800); s.plat(4560, GY - 130, 150).plat(4780, GY - 220, 150).line(4800, GY - 265, 4); s.shield(5050, GY - 86);
    s.ground(5400, 1100); s.wall(5650, 155).plat(5500, GY - 115, 120).arc(5580, GY - 230, 5);
    s.len = 6400; stages.push(s);
    /* Stage 3 — The Foundry: spikes and tall walls */
    s = stageBuilder();
    s.ground(-400, 1750); s.spike(620, 120).arc(560, GY - 85, 5);
    s.wall(1050, 150).plat(900, GY - 110, 120).arc(980, GY - 225, 5);
    s.ground(1500, 800); s.plat(1620, GY - 120, 150).spike(1880, 170).arc(1820, GY - 95, 6); s.feather(2180, GY - 82);
    s.ground(2450, 900); s.wall(2700, 165).plat(2540, GY - 120, 120).plat(2820, GY - 205, 140).line(2840, GY - 250, 4);
    s.plat(3480, GY - 100, 160).plat(3740, GY - 180, 160).arc(3680, GY - 235, 6);
    s.ground(4050, 1000); s.spike(4280, 180).arc(4220, GY - 95, 6); s.shield(4680, GY - 86);
    s.ground(5200, 1350); s.wall(5480, 150).plat(5330, GY - 110, 120); s.spike(5780, 140).arc(5720, GY - 90, 5);
    s.len = 6400; stages.push(s);
    /* Stage 4 — Launch Field: everything, faster */
    s = stageBuilder();
    s.ground(-400, 1450).arc(420, GY - 75, 5); s.wall(700, 130);
    s.plat(1020, GY - 110, 160).plat(1280, GY - 195, 160).plat(1540, GY - 120, 160).line(1300, GY - 240, 4);
    s.ground(1850, 850); s.spike(2050, 160).arc(1990, GY - 95, 6); s.feather(2400, GY - 82);
    s.ground(2850, 900); s.wall(3080, 170).plat(2920, GY - 125, 120).plat(3200, GY - 215, 140).arc(3010, GY - 250, 5);
    s.plat(3880, GY - 105, 150).plat(4130, GY - 190, 150).plat(4380, GY - 115, 150).arc(4070, GY - 245, 6);
    s.ground(4680, 950); s.spike(4900, 170).arc(4840, GY - 95, 6); s.shield(5320, GY - 86);
    s.ground(5780, 1200); s.wall(6050, 160).plat(5900, GY - 118, 120).arc(5980, GY - 235, 5); s.spike(6380, 130);
    s.len = 6800; stages.push(s);
    return stages;
  }
  var STAGE_NAMES = ['Factory Yard', 'Rooftops', 'The Foundry', 'Launch Field'];

  /* ---------- state ---------- */
  var G = null;
  function newRun() {
    return {
      state: 'run', mode: mode, stage: 0, loop: 0, stages: buildStages(),
      px: 120, py: GY - 46, vy: 0, grounded: true, coyote: 0, buffer: 0, holdT: 0, holding: false,
      blocked: false, feathers: 0, shield: MODES[mode].shield,
      mx: -420, my: GY - 90, gap: 540, warnT: 0,
      score: 0, coins: 0, dist: 0, time: 0, bannerT: 0, gateT: 0, deadT: 0, cause: '',
      particles: [], shake: 0, frozen: false, runPhase: 0, invuln: 0
    };
  }
  function speed() { return (300 + G.stage * 14 + G.loop * 28) * MODES[G.mode].speed; }
  function addScore(n) { G.score += Math.round(n * MODES[G.mode].mult); }

  /* ---------- audio ---------- */
  var AC = null;
  function beep(f, d, type, vol, slide) {
    if (muted) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + d);
      g.gain.setValueAtTime(vol || 0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + 0.02);
    } catch (e) {}
  }
  function noise(d, vol) {
    if (muted) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var n = Math.floor(AC.sampleRate * d), buf = AC.createBuffer(1, n, AC.sampleRate), ch = buf.getChannelData(0);
      for (var i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var src = AC.createBufferSource(), g = AC.createGain(), f = AC.createBiquadFilter();
      src.buffer = buf; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = vol || 0.25;
      src.connect(f); f.connect(g); g.connect(AC.destination); src.start();
    } catch (e) {}
  }

  /* ---------- UI helpers ---------- */
  function live(msg) { $('live').textContent = msg; }
  function banner(msg, t) { var b = $('banner'); b.textContent = msg; b.classList.add('show'); G.bannerT = t || 1.6; }
  function fmt(n) { return n.toLocaleString('en-US'); }
  function recordLine() {
    var best = store.get('best-' + mode, 0), top = store.get('top5', []);
    $('record').textContent = best ? ('Best on ' + MODES[mode].label + ': ' + fmt(best) + (top.length ? ' · Top run: ' + fmt(top[0].score) + ' (' + top[0].mode + ')' : '')) : 'No runs yet on ' + MODES[mode].label + ' — Pip is warmed up and ready.';
  }
  function syncSeg() {
    var btns = document.querySelectorAll('.pp-seg button');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-mode') === mode;
      btns[i].classList.toggle('on', on); btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    recordLine();
  }
  function syncSound() {
    var b = $('btn-sound');
    b.classList.toggle('muted', muted);
    b.setAttribute('aria-pressed', muted ? 'false' : 'true');
    b.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on');
  }
  function hud() {
    if (!G) return;
    $('stat-score').textContent = fmt(G.score);
    $('stat-coins').textContent = G.coins;
    $('hud-mode-name').textContent = MODES[G.mode].label + (G.mode === 'swift' ? ' ×1.5' : '');
    $('hud-mode-sub').textContent = 'Stage ' + (G.stage + 1) + ' of 4 · ' + STAGE_NAMES[G.stage] + (G.loop ? ' · loop ' + (G.loop + 1) : '');
    var gapM = Math.max(0, Math.round(G.gap / 24));
    $('stat-gap').textContent = gapM + ' m' + (G.gap < 260 ? ' — close!' : '');
    var pct = Math.max(0, Math.min(100, G.gap / 7));
    $('gapbar-fill').style.transform = 'scaleX(' + (pct / 100) + ')';
    $('gapbar').setAttribute('aria-valuenow', Math.round(pct));
    $('gapbar').classList.toggle('low', G.gap < 260 && G.state === 'run');
  }

  /* ---------- flow ---------- */
  var touchUI = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  function show(id) {
    $('start').classList.toggle('hidden', id !== 'start');
    var play = id === 'play';
    $('hud-mode').classList.toggle('hidden', !play);
    $('scoreboard').classList.toggle('hidden', !play);
    $('touch-controls').classList.toggle('hidden', !(play && touchUI));
    if (play) resize();
  }
  function startRun() {
    G = newRun();
    $('overlay').classList.add('hidden');
    show('play');
    banner('Stage 1 · ' + STAGE_NAMES[0], 1.8);
    live('Stage 1, ' + STAGE_NAMES[0] + '. Pip is running; hold to jump higher.');
    hud();
  }
  function pause() {
    if (!G || G.state !== 'run') return;
    G.state = 'pause';
    $('ov-title').textContent = 'Paused';
    $('ov-name').textContent = 'Escape from Earth';
    $('ov-text').textContent = 'Pip is holding his breath. Score ' + fmt(G.score) + ', stage ' + (G.stage + 1) + ' of 4' + (G.loop ? ', loop ' + (G.loop + 1) : '') + '.';
    $('ov-primary').textContent = 'Resume';
    $('ov-secondary').textContent = 'Restart run';
    $('overlay').classList.remove('hidden');
    $('ov-primary').focus();
  }
  function resume() { if (G && G.state === 'pause') { G.state = 'run'; $('overlay').classList.add('hidden'); } }
  function toMenu() { G = null; $('overlay').classList.add('hidden'); show('start'); syncSeg(); }
  function endRun(cause) {
    G.state = 'over'; G.cause = cause;
    noise(0.5, 0.3); beep(160, 0.5, 'sawtooth', 0.12, 40);
    if (!reduced) G.shake = 14;
    burst(G.px + 17, G.py + 22, '#f5a623', 26); burst(G.px + 17, G.py + 22, '#e5484d', 18);
    var best = store.get('best-' + G.mode, 0), isBest = G.score > best;
    if (isBest) store.set('best-' + G.mode, G.score);
    var top = store.get('top5', []);
    top.push({ score: G.score, mode: MODES[G.mode].label, stage: G.stage + 1, loop: G.loop + 1 });
    top.sort(function (a, b) { return b.score - a.score; }); top = top.slice(0, 5);
    store.set('top5', top);
    var rank = top.findIndex(function (r) { return r.score === G.score; });
    var lines = top.map(function (r, i) { return (i + 1) + '. ' + fmt(r.score) + ' — ' + r.mode + ', stage ' + r.stage + (r.loop > 1 ? ', loop ' + r.loop : ''); }).join('\n');
    var why = cause === 'missile' ? 'The missile caught Pip.' : cause === 'spikes' ? 'Pip landed on the spike strip.' : 'Pip fell into a pit.';
    $('ov-title').textContent = isBest ? 'New best on ' + MODES[G.mode].label + '!' : 'Run over';
    $('ov-name').textContent = why;
    $('ov-text').textContent = 'Score ' + fmt(G.score) + ' · ' + G.coins + ' coins · stage ' + (G.stage + 1) + ' of 4' + (G.loop ? ', loop ' + (G.loop + 1) : '') + (rank >= 0 && rank < 5 ? ' · #' + (rank + 1) + ' of your top 5' : '') + '.\n\nTop 5 runs:\n' + lines;
    $('ov-primary').textContent = 'Run again';
    $('ov-secondary').textContent = 'Main menu';
    setTimeout(function () { if (G && G.state === 'over') { $('overlay').classList.remove('hidden'); $('ov-primary').focus(); } }, reduced ? 60 : 650);
    live(why + ' Score ' + G.score + '.');
    hud();
  }

  /* ---------- particles ---------- */
  function burst(x, y, color, n) {
    if (reduced) return;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 260;
      G.particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: 0.7 + Math.random() * 0.5, color: color, r: 2 + Math.random() * 3.5 });
    }
  }

  /* ---------- physics ---------- */
  var PW = 34, PH = 46;
  function solids() { return G.stages[G.stage].solids; }
  function press() {
    if (!G || G.state !== 'run') return;
    G.frozen = false;
    G.holding = true; G.buffer = 0.12;
    tryJump();
  }
  function release() {
    if (!G) return;
    G.holding = false;
    if (G.state === 'run' && G.vy < -320) G.vy = -320;
  }
  function tryJump() {
    if (G.grounded || G.coyote > 0) {
      G.vy = -JUMP; G.grounded = false; G.coyote = 0; G.buffer = 0; G.holdT = 0.30;
      beep(420, 0.14, 'sine', 0.10, 760);
      burst(G.px + 10, G.py + PH, '#c9d2e0', 5);
    } else if (G.feathers > 0 && G.buffer > 0) {
      G.feathers--; G.vy = -800; G.buffer = 0; G.holdT = 0.22;
      beep(640, 0.16, 'sine', 0.11, 1080);
      burst(G.px + 17, G.py + PH, '#7fe3c3', 10);
      live('Feather jump! ' + G.feathers + ' feathers left.');
    }
  }
  function step(dt) {
    if (G.bannerT > 0) { G.bannerT -= dt; if (G.bannerT <= 0) $('banner').classList.remove('show'); }
    if (G.state !== 'run' || G.frozen) { updateParticles(dt); return; }
    G.time += dt;
    if (G.invuln > 0) G.invuln -= dt;
    if (G.buffer > 0) { G.buffer -= dt; if (!G.grounded && G.coyote <= 0 && G.feathers > 0) tryJump(); }
    if (G.coyote > 0) G.coyote -= dt;

    var sp = speed();
    /* vertical */
    var grav = GRAV;
    if (G.holding && G.vy < 0 && G.holdT > 0) { grav = GRAV * 0.42; G.holdT -= dt; }
    G.vy = Math.min(1250, G.vy + grav * dt);
    var wasGrounded = G.grounded;
    G.py += G.vy * dt;
    G.grounded = false;
    var list = solids(), i, s;
    for (i = 0; i < list.length; i++) {
      s = list[i];
      if (G.px + PW - 6 > s.x && G.px + 6 < s.x + s.w) {
        if (G.vy >= 0 && G.py + PH >= s.y && G.py + PH - G.vy * dt <= s.y + 14) {
          G.py = s.y - PH; G.vy = 0; G.grounded = true;
        } else if (G.vy < 0 && G.py < s.y + s.h && G.py - G.vy * dt >= s.y + s.h - 14 && s.kind !== 'ground') {
          G.py = s.y + s.h; G.vy = 60;
        }
      }
    }
    if (wasGrounded && !G.grounded && G.vy >= 0) G.coyote = 0.10;
    if (G.grounded && G.buffer > 0) tryJump();

    /* horizontal: auto-run, walls block */
    var nx = G.px + sp * dt;
    G.blocked = false;
    for (i = 0; i < list.length; i++) {
      s = list[i];
      if (s.kind === 'ground') continue;
      if (nx + PW > s.x && G.px + PW <= s.x + 2 && G.py + PH > s.y + 8 && G.py < s.y + s.h - 4) {
        nx = s.x - PW; G.blocked = true;
      }
    }
    var moved = nx - G.px;
    G.px = nx; G.dist += moved;
    if (G.grounded && !G.blocked) { G.runPhase += dt * sp * 0.045; addScore(moved * 0.02); }
    else if (!G.blocked) addScore(moved * 0.02);

    /* missile */
    var mSpeed = sp * MODES[G.mode].missile;
    if (G.gap > 720) mSpeed = sp * 1.06;
    else if (G.gap < 150) mSpeed = sp * Math.min(MODES[G.mode].missile, 0.94);
    G.mx += mSpeed * dt;
    var targetY = G.py + 6;
    G.my += Math.max(-260 * dt, Math.min(260 * dt, (targetY - G.my) * 2.2 * dt * 3));
    G.gap = G.px - (G.mx + 58);
    if (G.gap < 260 && G.gap > 0) {
      G.warnT -= dt;
      if (G.warnT <= 0) { G.warnT = 0.55; beep(1180, 0.07, 'square', 0.05); }
    }
    if (G.gap <= 6 && Math.abs(G.my - G.py) < 56) {
      if (G.shield && G.invuln <= 0) {
        G.shield = false; G.invuln = 1.2; G.mx = G.px - 640; G.gap = 582;
        noise(0.35, 0.22); burst(G.px, G.py + 20, '#ffd166', 22);
        banner('Shield saved Pip!', 1.4); live('The shield star absorbed the missile. It is coming again!');
      } else if (G.invuln <= 0) { endRun('missile'); return; }
    }

    /* hazards */
    var st = G.stages[G.stage];
    for (i = 0; i < st.spikes.length; i++) {
      s = st.spikes[i];
      if (G.px + PW - 8 > s.x + 6 && G.px + 8 < s.x + s.w - 6 && G.py + PH > s.y + 10) {
        if (G.shield && G.invuln <= 0) {
          G.shield = false; G.invuln = 1.2; G.vy = -820; G.grounded = false;
          noise(0.25, 0.18); burst(G.px + 17, G.py + PH, '#ffd166', 18);
          banner('Shield saved Pip!', 1.4); live('The shield star saved Pip from the spikes.');
        } else if (G.invuln <= 0) { endRun('spikes'); return; }
      }
    }
    if (G.py > H + 60) { endRun('pit'); return; }

    /* pickups */
    var cx = G.px + PW / 2, cy = G.py + PH / 2;
    for (i = 0; i < st.coins.length; i++) {
      var c = st.coins[i];
      if (!c.got && Math.abs(c.x - cx) < 34 && Math.abs(c.y - cy) < 40) {
        c.got = true; G.coins++; addScore(25); beep(980, 0.09, 'sine', 0.09, 1420);
        burst(c.x, c.y, '#ffd166', 6);
      }
    }
    for (i = 0; i < st.pickups.length; i++) {
      var p = st.pickups[i];
      if (!p.got && Math.abs(p.x - cx) < 40 && Math.abs(p.y - cy) < 64) {
        p.got = true;
        if (p.kind === 'feather') { G.feathers = Math.min(2, G.feathers + 1); banner('Feather! Jump again mid-air', 1.3); beep(720, 0.18, 'sine', 0.11, 1240); live('Feather picked up: press jump again in mid-air.'); }
        else { G.shield = true; banner('Shield star!', 1.3); beep(560, 0.2, 'triangle', 0.13, 920); live('Shield star picked up: one save.'); }
        burst(p.x, p.y, p.kind === 'feather' ? '#7fe3c3' : '#ffd166', 12);
      }
    }

    /* gate */
    if (G.px >= st.len) {
      var bonus = 500 + Math.max(0, Math.round(G.gap / 4));
      addScore(bonus);
      noise(0.6, 0.3); beep(523, 0.16, 'triangle', 0.13); setTimeout(function () { beep(659, 0.16, 'triangle', 0.13); }, 130); setTimeout(function () { beep(784, 0.26, 'triangle', 0.14); }, 260);
      burst(G.mx + 30, G.my + 10, '#f5a623', 34); burst(G.mx + 30, G.my + 10, '#e5484d', 22);
      if (!reduced) G.shake = 10;
      G.stage++;
      if (G.stage >= 4) { G.stage = 0; G.loop++; }
      G.stages = buildStages();
      G.px = 120; G.py = GY - PH; G.vy = 0; G.mx = -420; G.my = GY - 90; G.gap = 540;
      banner('Missile down! +' + bonus + ' · Stage ' + (G.stage + 1) + ' ' + STAGE_NAMES[G.stage] + (G.loop ? ' · loop ' + (G.loop + 1) + ' faster!' : ''), 2.2);
      live('Stage clear, bonus ' + bonus + '. Stage ' + (G.stage + 1) + ', ' + STAGE_NAMES[G.stage] + '.');
    }
    updateParticles(dt);
    hud();
  }
  function updateParticles(dt) {
    if (!G) return;
    for (var i = G.particles.length - 1; i >= 0; i--) {
      var p = G.particles[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt;
      if (p.life <= 0) G.particles.splice(i, 1);
    }
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
  }

  /* ---------- drawing ---------- */
  function dark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }
  function resize() {
    var r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(2, Math.round(r.width * dpr));
    canvas.height = Math.max(2, Math.round(r.height * dpr));
    viewW = Math.max(600, Math.min(1150, H * (r.width / Math.max(1, r.height))));
  }
  function star(x, y, r, color) {
    ctx.fillStyle = color; ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      var px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }
  var SKIES = [ /* per stage: factory morning, rooftop afternoon, foundry dusk, launch dawn */
    ['#8ec9ee', '#c4e4f7', '#f7e3c4'], ['#7db8e8', '#f2d8a8', '#f7c489'],
    ['#e8a06a', '#f2b183', '#f7d9a8'], ['#6fc3c9', '#bfe8dd', '#f7e3c4']];
  var SKIES_DK = [
    ['#10233f', '#274b6d', '#8a5a52'], ['#16283f', '#3d4a63', '#a06a4a'],
    ['#2c1f26', '#5c3226', '#a85a30'], ['#0e2a33', '#1d4a4d', '#7a6a4a']];
  function draw() {
    var w = canvas.width / dpr, h = canvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    /* portrait phones: keep a wide view ahead, scene sits lower, sky fills */
    var scale = h / H, vw = w / scale;
    if (vw < 560) { scale = w / 560; vw = 560; }
    var oy = Math.max(0, (h - H * scale) * 0.58);
    viewW = vw;
    var dk = dark();
    var pal = (dk ? SKIES_DK : SKIES)[G ? G.stage : 0];
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, pal[0]); sky.addColorStop(0.7, pal[1]); sky.addColorStop(1, pal[2]);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    if (!G) return;
    ctx.save(); ctx.translate(0, oy); ctx.scale(scale, scale);
    if (G.shake > 0 && !reduced) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
    var camX = G.px - vw * (vw < 520 ? 0.16 : 0.30);
    /* planet + stars/clouds */
    ctx.fillStyle = dk ? '#f2ead8' : '#fff3b0';
    ctx.beginPath(); ctx.arc(vw - 205, 86, dk ? 26 : 32, 0, 7); ctx.fill();
    if (!dk) { ctx.strokeStyle = 'rgba(232,168,28,.65)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(vw - 205, 86, 52, 13, -0.18, 0, 7); ctx.stroke(); }
    /* the little green planet Pip is aiming for, far left */
    ctx.fillStyle = '#3fae8a'; ctx.beginPath(); ctx.arc(150, 132, 21, 0, 7); ctx.fill();
    ctx.fillStyle = '#2e7fd9'; ctx.beginPath(); ctx.ellipse(142, 126, 11, 7, 0.4, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.8)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(150, 132, 34, 9, -0.16, 0, 7); ctx.stroke();
    if (!dk) { /* birds */
      ctx.strokeStyle = 'rgba(34,48,74,.55)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      for (var bd = 0; bd < 4; bd++) {
        var bx2 = ((bd * 290 - camX * 0.25) % (vw + 160) + vw + 160) % (vw + 160) - 80;
        var by2 = 96 + (bd % 3) * 30, flap = reduced ? 0 : Math.sin(G.time * 6 + bd * 2) * 3;
        ctx.beginPath(); ctx.moveTo(bx2 - 9, by2 + flap); ctx.quadraticCurveTo(bx2 - 3, by2 - 4, bx2, by2);
        ctx.quadraticCurveTo(bx2 + 3, by2 - 4, bx2 + 9, by2 + flap); ctx.stroke();
      }
    }
    if (dk) { ctx.fillStyle = '#ffffff'; for (var i = 0; i < 40; i++) { var sx = ((i * 173 - camX * 0.1) % (vw + 40) + vw + 40) % (vw + 40); ctx.globalAlpha = 0.35 + (i % 5) * 0.13; ctx.fillRect(sx, (i * 67) % 240 + 12, 2.4, 2.4); } ctx.globalAlpha = 1; }
    else { ctx.fillStyle = 'rgba(255,255,255,.85)'; for (var c = 0; c < 5; c++) { var cxp = ((c * 340 - camX * 0.18) % (vw + 260) + vw + 260) % (vw + 260) - 130; ctx.beginPath(); ctx.ellipse(cxp, 62 + (c % 3) * 34, 52, 15, 0, 0, 7); ctx.ellipse(cxp + 34, 54 + (c % 3) * 34, 36, 13, 0, 0, 7); ctx.fill(); } }
    /* rolling hills behind the factories */
    ctx.fillStyle = dk ? '#22382e' : '#8fb573';
    ctx.beginPath(); ctx.moveTo(-20, GY);
    for (var hx = -20; hx <= vw + 40; hx += 40) {
      var hy = GY - 58 - Math.sin((hx + camX * 0.22) * 0.008) * 34 - Math.sin((hx + camX * 0.22) * 0.021) * 12;
      ctx.lineTo(hx, hy);
    }
    ctx.lineTo(vw + 40, GY); ctx.closePath(); ctx.fill();
    /* factory skyline parallax */
    ctx.fillStyle = dk ? '#232744' : '#7d93b5';
    var off = -(camX * 0.35 % 460);
    for (var b = -1; b < vw / 460 + 2; b++) {
      var bx = off + b * 460;
      ctx.fillRect(bx + 20, GY - 150, 90, 150); ctx.fillRect(bx + 130, GY - 210, 26, 210);
      ctx.fillRect(bx + 190, GY - 120, 120, 120); ctx.fillRect(bx + 340, GY - 180, 22, 180);
      ctx.fillStyle = dk ? 'rgba(255,209,102,.85)' : 'rgba(255,255,255,.55)';
      for (var wy = 0; wy < 4; wy++) for (var wx = 0; wx < 3; wx++) ctx.fillRect(bx + 34 + wx * 26, GY - 132 + wy * 30, 12, 14);
      ctx.fillStyle = dk ? '#232744' : '#7d93b5';
      ctx.fillStyle = dk ? 'rgba(200,205,230,.35)' : 'rgba(255,255,255,.75)';
      [[143,224,11],[158,236,14],[351,194,10]].forEach(function (sm) { ctx.beginPath(); ctx.arc(bx + sm[0], GY - sm[1], sm[2], 0, 7); ctx.fill(); });
      ctx.fillStyle = dk ? '#232744' : '#7d93b5';
    }
    ctx.translate(-camX, 0);
    var st = G.stages[G.stage], i2, s;
    /* chasm shadow below ground level (pits stay dark, dirt extends down) */
    var bottomY = (h - oy) / scale + 40;
    ctx.fillStyle = dk ? '#1c1712' : '#4a3a2c';
    ctx.fillRect(camX - 60, GY, vw + 120, bottomY - GY);
    /* gate */
    var gx = st.len + 30;
    if (gx > camX - 160 && gx < camX + vw + 160) {
      ctx.fillStyle = '#42506b'; ctx.fillRect(gx, GY - 190, 14, 190); ctx.fillRect(gx + 110, GY - 190, 14, 190);
      for (var q = 0; q < 8; q++) { ctx.fillStyle = q % 2 ? '#1b2a4a' : '#ffffff'; ctx.fillRect(gx + q * 15.5, GY - 214, 15.5, 24); ctx.fillStyle = q % 2 ? '#ffffff' : '#1b2a4a'; ctx.fillRect(gx + q * 15.5, GY - 202, 15.5, 12); }
      star(gx + 62, GY - 150, 17, '#ffd166');
      ctx.strokeStyle = '#c98a12'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(gx + 62, GY - 150, 24, 0, 7); ctx.stroke();
    }
    /* solids */
    for (i2 = 0; i2 < st.solids.length; i2++) {
      s = st.solids[i2];
      if (s.x + s.w < camX - 40 || s.x > camX + vw + 40) continue;
      if (s.kind === 'ground') {
        ctx.fillStyle = dk ? '#3c4a3a' : '#5d7a4a'; ctx.fillRect(s.x, s.y, s.w, bottomY - s.y);
        ctx.fillStyle = dk ? '#2e3a2c' : '#4a633c'; ctx.fillRect(s.x, s.y + 52, s.w, bottomY - s.y - 52);
        ctx.fillStyle = dk ? '#55704e' : '#7ba05e'; ctx.fillRect(s.x, s.y, s.w, 12);
        ctx.fillStyle = 'rgba(0,0,0,.18)';
        for (var gx2 = Math.floor(s.x / 46) * 46; gx2 < s.x + s.w; gx2 += 46) ctx.fillRect(gx2 + 8, s.y + 34 + ((gx2 / 46) % 3) * 16, 18, 5);
        /* grass tufts + tiny flowers along the lip */
        for (var tx2 = Math.floor(s.x / 58) * 58; tx2 < s.x + s.w; tx2 += 58) {
          var seed = Math.abs(Math.sin(tx2 * 12.9898) * 43758.5453) % 1;
          if (seed < 0.35) continue;
          ctx.strokeStyle = dk ? '#6a8a5e' : '#4a7a3c'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tx2, s.y + 2); ctx.lineTo(tx2 - 4, s.y - 9);
          ctx.moveTo(tx2 + 5, s.y + 2); ctx.lineTo(tx2 + 6, s.y - 11);
          ctx.moveTo(tx2 + 10, s.y + 2); ctx.lineTo(tx2 + 15, s.y - 8);
          ctx.stroke();
          if (seed > 0.82) { ctx.fillStyle = '#ff8fab'; ctx.beginPath(); ctx.arc(tx2 + 6, s.y - 13, 3.4, 0, 7); ctx.fill(); }
        }
      } else if (s.kind === 'plat') {
        ctx.fillStyle = '#42506b'; ctx.beginPath(); ctx.roundRect(s.x, s.y, s.w, s.h, 5); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.roundRect(s.x, s.y, s.w, s.h, 5); ctx.clip();
        ctx.fillStyle = '#ffd166';
        for (var px2 = s.x - 16; px2 < s.x + s.w; px2 += 32) { ctx.beginPath(); ctx.moveTo(px2, s.y + s.h); ctx.lineTo(px2 + 12, s.y); ctx.lineTo(px2 + 22, s.y); ctx.lineTo(px2 + 10, s.y + s.h); ctx.fill(); }
        ctx.restore();
        ctx.fillStyle = '#c9d2e0';
        ctx.beginPath(); ctx.arc(s.x + 10, s.y + 8, 2.6, 0, 7); ctx.arc(s.x + s.w - 10, s.y + 8, 2.6, 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = dk ? '#7a463c' : '#9a5a48'; ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = 'rgba(0,0,0,.30)'; ctx.lineWidth = 2;
        for (var by = s.y + 18; by < s.y + s.h; by += 18) { ctx.beginPath(); ctx.moveTo(s.x, by); ctx.lineTo(s.x + s.w, by); ctx.stroke(); }
        for (var bb = 0; bb < s.h / 18; bb++) { var vx = s.x + (bb % 2 ? s.w * 0.33 : s.w * 0.66); ctx.beginPath(); ctx.moveTo(vx, s.y + bb * 18); ctx.lineTo(vx, Math.min(s.y + s.h, s.y + bb * 18 + 18)); ctx.stroke(); }
        ctx.fillStyle = '#42506b'; ctx.fillRect(s.x - 3, s.y - 8, s.w + 6, 10);
      }
    }
    /* spikes: triangles with pale tips (shape, not just color) */
    for (i2 = 0; i2 < st.spikes.length; i2++) {
      s = st.spikes[i2];
      if (s.x + s.w < camX - 40 || s.x > camX + vw + 40) continue;
      ctx.fillStyle = '#2b3350'; ctx.fillRect(s.x, GY - 6, s.w, 6);
      var n = Math.max(2, Math.round(s.w / 22));
      for (var t = 0; t < n; t++) {
        var tx = s.x + t * (s.w / n);
        ctx.fillStyle = '#39415f'; ctx.beginPath(); ctx.moveTo(tx, GY - 4); ctx.lineTo(tx + s.w / n / 2, GY - 28); ctx.lineTo(tx + s.w / n, GY - 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e8eef7'; ctx.beginPath(); ctx.moveTo(tx + s.w / n / 2 - 3.4, GY - 19); ctx.lineTo(tx + s.w / n / 2, GY - 28); ctx.lineTo(tx + s.w / n / 2 + 3.4, GY - 19); ctx.closePath(); ctx.fill();
      }
    }
    /* coins: gold discs with a star stamped in the middle */
    var bob = reduced ? 0 : Math.sin(G.time * 4) * 2.5;
    for (i2 = 0; i2 < st.coins.length; i2++) {
      var cn = st.coins[i2];
      if (cn.got || cn.x < camX - 40 || cn.x > camX + vw + 40) continue;
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(cn.x, cn.y + bob, 11, 0, 7); ctx.fill();
      ctx.strokeStyle = '#c98a12'; ctx.lineWidth = 2.4; ctx.stroke();
      star(cn.x, cn.y + bob, 5.6, '#c98a12');
    }
    /* pickups */
    for (i2 = 0; i2 < st.pickups.length; i2++) {
      var p = st.pickups[i2];
      if (p.got || p.x < camX - 60 || p.x > camX + vw + 60) continue;
      var py3 = p.y + bob;
      if (p.kind === 'feather') {
        ctx.save(); ctx.translate(p.x, py3); ctx.rotate(-0.6);
        ctx.fillStyle = '#7fe3c3'; ctx.beginPath(); ctx.ellipse(0, -6, 9, 20, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#1f7a5c'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, 22); ctx.stroke();
        ctx.beginPath(); for (var f = 0; f < 4; f++) { ctx.moveTo(0, -16 + f * 9); ctx.lineTo(7, -21 + f * 9); ctx.moveTo(0, -16 + f * 9); ctx.lineTo(-7, -21 + f * 9); } ctx.stroke();
        ctx.restore();
      } else {
        ctx.strokeStyle = '#c98a12'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, py3, 19, 0, 7); ctx.stroke();
        star(p.x, py3, 14, '#ffd166');
        ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(p.x, py3, 23, 0, 7); ctx.stroke();
      }
    }
    /* missile */
    if (G.state !== 'over') drawMissile();
    /* Pip */
    if (G.state !== 'over' || G.cause === 'pit') drawPip();
    /* particles */
    for (i2 = 0; i2 < G.particles.length; i2++) {
      var pt = G.particles[i2];
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
      ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    /* off-screen missile warning arrow */
    if (G.state === 'run' && G.mx + 58 < camX + 6) {
      var ay = oy + Math.max(50, Math.min(H - 90, G.my + 10)) * scale;
      ctx.fillStyle = '#e5484d';
      ctx.beginPath(); ctx.moveTo(8, ay); ctx.lineTo(34, ay - 15); ctx.lineTo(34, ay + 15); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('!', 27, ay + 6);
    }
  }
  function drawMissile() {
    var x = G.mx, y = G.my;
    var flame = reduced ? 22 : 20 + Math.sin(G.time * 40) * 7;
    ctx.fillStyle = '#f5a623'; ctx.beginPath(); ctx.moveTo(x - 4, y + 2); ctx.lineTo(x - 4 - flame, y + 10); ctx.lineTo(x - 4, y + 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(x - 4, y + 5); ctx.lineTo(x - 4 - flame * 0.55, y + 10); ctx.lineTo(x - 4, y + 15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e5484d';
    ctx.beginPath(); ctx.moveTo(x + 2, y + 4); ctx.lineTo(x - 14, y - 12); ctx.lineTo(x - 10, y + 6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 2, y + 16); ctx.lineTo(x - 14, y + 32); ctx.lineTo(x - 10, y + 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9d2e0'; ctx.beginPath(); ctx.roundRect(x, y, 42, 20, 9); ctx.fill();
    ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.moveTo(x + 40, y + 1); ctx.lineTo(x + 60, y + 10); ctx.lineTo(x + 40, y + 19); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b2a4a'; ctx.beginPath(); ctx.arc(x + 26, y + 10, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 27.6, y + 8.4, 1.8, 0, 7); ctx.fill();
    ctx.fillStyle = '#42506b'; ctx.fillRect(x + 8, y + 2, 5, 16);
    if (G.gap < 260) {
      ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.moveTo(x + 30, y - 34); ctx.lineTo(x + 44, y - 12); ctx.lineTo(x + 16, y - 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', x + 30, y - 16);
    }
  }
  function drawPip() {
    var x = G.px, y = G.py;
    if (G.invuln > 0 && Math.floor(G.time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    var air = !G.grounded;
    var legSwing = air ? 0 : Math.sin(G.runPhase) * 11;
    ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    if (air) { ctx.moveTo(x + 12, y + 34); ctx.lineTo(x + 4, y + 45); ctx.moveTo(x + 23, y + 34); ctx.lineTo(x + 32, y + 42); }
    else { ctx.moveTo(x + 13, y + 34); ctx.lineTo(x + 13 + legSwing, y + 45); ctx.moveTo(x + 22, y + 34); ctx.lineTo(x + 22 - legSwing, y + 45); }
    ctx.stroke();
    /* scarf */
    var flutter = reduced ? 0 : Math.sin(G.time * 9) * 3;
    ctx.fillStyle = '#e5484d';
    ctx.beginPath(); ctx.moveTo(x + 8, y + 12); ctx.lineTo(x - 20, y + 16 + flutter); ctx.lineTo(x + 6, y + 22); ctx.closePath(); ctx.fill();
    /* body */
    ctx.fillStyle = '#2e9fd9'; ctx.beginPath(); ctx.roundRect(x + 4, y + 8, 27, 28, 8); ctx.fill();
    ctx.fillStyle = '#1b6ea8'; ctx.beginPath(); ctx.roundRect(x + 4, y + 8, 27, 9, 4); ctx.fill();
    ctx.strokeStyle = '#1b6ea8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 17, y + 8); ctx.lineTo(x + 17, y - 4); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x + 17, y - 7, 3.6, 0, 7); ctx.fill();
    /* eye */
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 23, y + 20, 6.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#1b2a4a'; ctx.beginPath(); ctx.arc(x + 25, y + 20, 3.1, 0, 7); ctx.fill();
    /* arm */
    ctx.strokeStyle = '#2e9fd9'; ctx.lineWidth = 5.4;
    ctx.beginPath(); ctx.moveTo(x + 26, y + 26); ctx.lineTo(x + 36, y + (air ? 16 : 30 - legSwing * 0.5)); ctx.stroke();
    /* chest light: feather count as dots, shield as ring */
    for (var i = 0; i < G.feathers; i++) { ctx.fillStyle = '#7fe3c3'; ctx.beginPath(); ctx.arc(x + 11 + i * 9, y + 31, 3, 0, 7); ctx.fill(); }
    if (G.shield) {
      ctx.strokeStyle = 'rgba(255,209,102,.9)'; ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.arc(x + 17, y + 21, 30, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- main loop: fixed-step physics ---------- */
  var last = 0, acc = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts;
    var dt = Math.min(0.1, (ts - last) / 1000); last = ts;
    if (G && (G.state === 'run' || G.state === 'over')) {
      acc += dt;
      var h = 1 / 120, n = 0;
      while (acc >= h && n < 16) { step(h); acc -= h; n++; if (!G) break; }
      if (n === 16) acc = 0;
    }
    if (G) draw();
  }
  requestAnimationFrame(frame);

  /* ---------- input ---------- */
  var segBtns = document.querySelectorAll('.pp-seg button');
  for (var i = 0; i < segBtns.length; i++) segBtns[i].addEventListener('click', function () {
    mode = this.getAttribute('data-mode'); store.set('mode', mode); syncSeg(); beep(660, 0.07, 'sine', 0.07);
  });
  $('btn-play').addEventListener('click', startRun);
  $('btn-pause').addEventListener('click', function () { if (G && G.state === 'pause') resume(); else pause(); });
  $('btn-sound').addEventListener('click', function () { muted = !muted; store.set('muted', muted); syncSound(); if (!muted) beep(760, 0.09, 'sine', 0.09); });
  $('ov-primary').addEventListener('click', function () {
    if (!G) return;
    if (G.state === 'pause') resume(); else startRun();
  });
  $('ov-secondary').addEventListener('click', function () {
    if (!G) return;
    if (G.state === 'pause') startRun(); else toMenu();
  });
  $('ov-tertiary').addEventListener('click', toMenu);

  var JUMP_KEYS = { ArrowUp: 1, KeyW: 1, Space: 1 };
  document.addEventListener('keydown', function (e) {
    if (e.code === 'KeyM') { muted = !muted; store.set('muted', muted); syncSound(); return; }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (e.code === 'Escape' && fsElement()) return; /* Esc exits fullscreen, no pause */
      if (G && G.state === 'run') { e.preventDefault(); pause(); }
      else if (G && G.state === 'pause') { e.preventDefault(); resume(); }
      return;
    }
    if (JUMP_KEYS[e.code]) {
      if (G && G.state === 'run') { e.preventDefault(); if (!e.repeat) press(); }
      else if (!G && document.activeElement === document.body) { e.preventDefault(); startRun(); }
    }
  });
  document.addEventListener('keyup', function (e) { if (JUMP_KEYS[e.code]) release(); });
  canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') { touchUI = true; if (G) $('touch-controls').classList.remove('hidden'); }
    e.preventDefault(); canvas.setPointerCapture(e.pointerId); press();
  });
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  /* ghost JUMP: hold for a higher leap, same as tapping anywhere */
  var btnJump = $('btn-jump');
  btnJump.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation();
    btnJump.setPointerCapture(e.pointerId);
    btnJump.classList.add('on'); press();
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) {
    btnJump.addEventListener(ev, function (e) { e.preventDefault(); btnJump.classList.remove('on'); release(); });
  });
  btnJump.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  /* fullscreen: red button inside the game, also in the menu.
     Safari iPhone has no element fullscreen: button hidden.
     If the request is refused (iframe without allowfullscreen) it hides. */
  var btnFs = $('btn-fullscreen');
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function fsSupported() {
    var el = document.documentElement;
    return !!((document.fullscreenEnabled || document.webkitFullscreenEnabled) &&
              (el.requestFullscreen || el.webkitRequestFullscreen));
  }
  function syncFs() { btnFs.setAttribute('aria-label', fsElement() ? 'Exit fullscreen' : 'Enter fullscreen'); }
  if (!fsSupported()) btnFs.classList.add('hidden');
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('webkitfullscreenchange', syncFs);
  btnFs.addEventListener('click', function () {
    try {
      var pr;
      if (fsElement()) pr = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen();
      else {
        var el = document.documentElement;
        pr = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen();
      }
      if (pr && pr.catch) pr.catch(function () { btnFs.classList.add('hidden'); });
    } catch (err) { btnFs.classList.add('hidden'); }
    btnFs.blur();
  });
  ['btn-pause', 'btn-sound', 'btn-fullscreen'].forEach(function (id) {
    $(id).addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden && G && G.state === 'run') pause(); });
  window.addEventListener('resize', resize);

  $('gapbar-danger').style.left = (260 / 700 * 100) + '%';
  syncSeg(); syncSound(); resize();

  /* hooks for screenshots and headless tests */
  window.EscapeFromEarth = {
    start: startRun,
    press: press, release: release,
    state: function () {
      if (!G) return null;
      var st = G.stages[G.stage];
      return {
        state: G.state, mode: G.mode, stage: G.stage, loop: G.loop, score: G.score, coins: G.coins,
        px: Math.round(G.px), py: Math.round(G.py), vy: Math.round(G.vy), grounded: G.grounded, blocked: G.blocked,
        gap: Math.round(G.gap), feathers: G.feathers, shield: G.shield, cause: G.cause, stageLen: st.len,
        solids: st.solids, spikes: st.spikes
      };
    },
    arrange: function (scene) {
      if (!G) startRun();
      G.frozen = true; G.state = 'run'; $('overlay').classList.add('hidden');
      if (scene === 'wall') {
        G.stage = 1; G.stages = buildStages(); G.px = 1760; G.py = GY - PH; G.vy = 0; G.grounded = true;
        G.mx = G.px - 272; G.my = GY - 100; G.gap = 214; G.score = 1450; G.coins = 17; G.feathers = 1; G.shield = true;
        banner('Stage 2 · Rooftops', 3);
      } else if (scene === 'gate') {
        G.stage = 3; G.stages = buildStages(); G.px = G.stages[3].len - 330; G.py = GY - 150; G.vy = -160; G.grounded = false;
        G.mx = G.px - 282; G.my = GY - 130; G.gap = 224; G.score = 5210; G.coins = 58; G.feathers = 2; G.shield = true;
        burst(G.px - 120, GY - 120, '#ffd166', 14);
        banner('Almost there!', 3);
      } else {
        G.stage = 0; G.stages = buildStages(); G.px = 980; G.py = GY - 150; G.vy = -200; G.grounded = false;
        G.mx = G.px - 272; G.my = GY - 120; G.gap = 214; G.score = 620; G.coins = 9; G.feathers = 1; G.shield = false;
        banner('Stage 1 · Factory Yard', 3);
      }
      hud(); draw();
      return this.state();
    },
    teleport: function (x, y, stage) {
      if (!G) startRun();
      if (typeof stage === 'number') { G.stage = stage; G.stages = buildStages(); }
      G.px = x; G.py = (typeof y === 'number' ? y : GY - PH); G.vy = 0; G.frozen = false; G.state = 'run';
      G.mx = G.px - 560; G.my = G.py - 30; G.gap = 502;
      hud();
      return this.state();
    }
  };
})();
