// ============================================================
// A FANTÁSTICA VIAGEM
// Jogo criado para Amanda Landgraf Simon
// ============================================================

(() => {
  'use strict';

  // ===== CONFIG =====
  const VW = 480, VH = 270;
  const SAVE_KEY = 'fantastica_viagem_save_v1';
  const TILE = 16;
  const GRAVITY = 0.4;
  const JUMP_VY = -8.2;
  const RUN_SPEED = 2.0;
  const FRICTION = 0.78;
  const STEP = 1/60;

  // ===== CANVAS / SCALE =====
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let scale = 1, ox = 0, oy = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = window.innerWidth, ch = window.innerHeight;
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';
    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * dpr);
    scale = Math.min(canvas.width / VW, canvas.height / VH);
    ox = (canvas.width - VW * scale) / 2;
    oy = (canvas.height - VH * scale) / 2;
    ctx.imageSmoothingEnabled = false;
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  resize();

  // ===== DRAW HELPERS (coordenadas virtuais) =====
  function vRect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(ox + x * scale, oy + y * scale, w * scale, h * scale);
  }
  function vRectCam(x, y, w, h, color, camX) {
    vRect(x - camX, y, w, h, color);
  }
  function vStroke(x, y, w, h, color, lw) {
    ctx.strokeStyle = color;
    ctx.lineWidth = (lw || 1) * scale;
    ctx.strokeRect(ox + x * scale, oy + y * scale, w * scale, h * scale);
  }
  function vText(text, x, y, size, color, opts) {
    opts = opts || {};
    ctx.fillStyle = color;
    ctx.font = `${opts.bold ? 'bold ' : ''}${size * scale}px ${opts.font || 'monospace'}`;
    ctx.textAlign = opts.align || 'center';
    ctx.textBaseline = opts.baseline || 'middle';
    if (opts.shadow) {
      ctx.fillStyle = opts.shadow;
      ctx.fillText(text, ox + (x + 2) * scale, oy + (y + 2) * scale);
      ctx.fillStyle = color;
    }
    ctx.fillText(text, ox + x * scale, oy + y * scale);
  }
  function vCircle(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + x * scale, oy + y * scale, r * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  function vCircleStroke(x, y, r, color, lw) {
    ctx.strokeStyle = color;
    ctx.lineWidth = (lw || 1) * scale;
    ctx.beginPath();
    ctx.arc(ox + x * scale, oy + y * scale, r * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  function vClear(color) {
    ctx.fillStyle = color || '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // ===== INPUT (teclado + touch contínuo) =====
  const keys = {};
  const keysPressed = {}; // edge: true só no frame em que foi pressionada
  window.addEventListener('keydown', e => {
    if (!keys[e.code]) keysPressed[e.code] = true;
    keys[e.code] = true;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });

  // botões touch (desenhados no canvas durante gameplay)
  // mode: 'platformer' | 'topdown' | 'both' — controla em que estilo de fase o botão fica ativo
  const touchButtons = {
    left:  { x: 20,    y: 200, r: 28, active: false, key: '←', mode: 'both' },
    right: { x: 80,    y: 200, r: 28, active: false, key: '→', mode: 'both' },
    up:    { x: 50,    y: 168, r: 22, active: false, key: '↑', mode: 'topdown' },
    down:  { x: 50,    y: 232, r: 20, active: false, key: '↓', mode: 'topdown' },
    a:     { x: VW-40, y: 220, r: 28, active: false, key: 'A', mode: 'platformer' }, // pular
    b:     { x: VW-90, y: 200, r: 24, active: false, key: 'B', mode: 'both' },       // atacar
    c:     { x: VW-40, y: 160, r: 22, active: false, key: 'C', mode: 'both' },       // poder especial
  };
  const touchButtonsPressed = {}; // edge

  // map de touch identifier -> button name
  const activeTouches = new Map();

  let activeUiButtons = []; // botões de UI (push/click), populados a cada frame

  function screenToVirtual(sx, sy) {
    const rect = canvas.getBoundingClientRect();
    const cssX = sx - rect.left;
    const cssY = sy - rect.top;
    const px = cssX * (canvas.width / rect.width);
    const py = cssY * (canvas.height / rect.height);
    return { x: (px - ox) / scale, y: (py - oy) / scale };
  }

  function inGameplay() { return state === State.GAME && session && !session.dead && !session.won; }

  function pointInTouchButton(v, btn) {
    const dx = v.x - btn.x, dy = v.y - btn.y;
    return dx*dx + dy*dy <= (btn.r + 4) * (btn.r + 4);
  }

  function findTouchButton(v) {
    const mode = (session && session.data && session.data.type) || 'platformer';
    for (const name of Object.keys(touchButtons)) {
      const b = touchButtons[name];
      if (b.mode !== 'both' && b.mode !== mode) continue;
      if (pointInTouchButton(v, b)) return name;
    }
    return null;
  }

  function handleTapUi(vx, vy) {
    for (let i = activeUiButtons.length - 1; i >= 0; i--) {
      const b = activeUiButtons[i];
      if (vx >= b.x && vx <= b.x + b.w && vy >= b.y && vy <= b.y + b.h) {
        playClick();
        b.onClick();
        return true;
      }
    }
    return false;
  }

  // mouse
  canvas.addEventListener('mousedown', e => {
    e.preventDefault();
    ensureAudio();
    const v = screenToVirtual(e.clientX, e.clientY);
    if (inGameplay()) {
      const btn = findTouchButton(v);
      if (btn) {
        if (!touchButtons[btn].active) touchButtonsPressed[btn] = true;
        touchButtons[btn].active = true;
        activeTouches.set('mouse', btn);
        return;
      }
    }
    handleTapUi(v.x, v.y);
  });
  window.addEventListener('mouseup', () => {
    const btn = activeTouches.get('mouse');
    if (btn) { touchButtons[btn].active = false; activeTouches.delete('mouse'); }
  });

  // touch
  canvas.addEventListener('touchstart', e => {
    e.preventDefault();
    ensureAudio();
    for (const t of e.changedTouches) {
      const v = screenToVirtual(t.clientX, t.clientY);
      if (inGameplay()) {
        const btn = findTouchButton(v);
        if (btn) {
          if (!touchButtons[btn].active) touchButtonsPressed[btn] = true;
          touchButtons[btn].active = true;
          activeTouches.set(t.identifier, btn);
          continue;
        }
      }
      // botões de UI só no primeiro toque que cair
      handleTapUi(v.x, v.y);
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const v = screenToVirtual(t.clientX, t.clientY);
      if (inGameplay()) {
        const newBtn = findTouchButton(v);
        const oldBtn = activeTouches.get(t.identifier);
        if (newBtn !== oldBtn) {
          if (oldBtn) {
            // só desativa se não houver outro toque nesse botão
            let stillActive = false;
            for (const [id, b] of activeTouches) { if (id !== t.identifier && b === oldBtn) { stillActive = true; break; } }
            if (!stillActive) touchButtons[oldBtn].active = false;
          }
          if (newBtn) {
            if (!touchButtons[newBtn].active) touchButtonsPressed[newBtn] = true;
            touchButtons[newBtn].active = true;
            activeTouches.set(t.identifier, newBtn);
          } else {
            activeTouches.delete(t.identifier);
          }
        }
      }
    }
  }, { passive: false });

  function endTouch(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const btn = activeTouches.get(t.identifier);
      if (btn) {
        let stillActive = false;
        for (const [id, b] of activeTouches) { if (id !== t.identifier && b === btn) { stillActive = true; break; } }
        if (!stillActive) touchButtons[btn].active = false;
        activeTouches.delete(t.identifier);
      }
    }
  }
  canvas.addEventListener('touchend', endTouch, { passive: false });
  canvas.addEventListener('touchcancel', endTouch, { passive: false });

  // input combinado
  function inputHeld(name) {
    if (name === 'left')  return keys['ArrowLeft']  || keys['KeyA'] || touchButtons.left.active;
    if (name === 'right') return keys['ArrowRight'] || keys['KeyD'] || touchButtons.right.active;
    if (name === 'up')    return keys['ArrowUp']    || keys['KeyW'] || touchButtons.up.active;
    if (name === 'down')  return keys['ArrowDown']  || keys['KeyS'] || touchButtons.down.active;
    if (name === 'jump')  return keys['Space'] || keys['ArrowUp'] || keys['KeyW'] || touchButtons.a.active;
    if (name === 'attack')return keys['KeyZ'] || touchButtons.b.active;
    if (name === 'power') return keys['KeyX'] || touchButtons.c.active;
    return false;
  }
  function inputPressed(name) {
    if (name === 'jump')  return keysPressed['Space'] || keysPressed['ArrowUp'] || keysPressed['KeyW'] || touchButtonsPressed.a;
    if (name === 'attack')return keysPressed['KeyZ'] || touchButtonsPressed.b;
    if (name === 'power') return keysPressed['KeyX'] || touchButtonsPressed.c;
    return false;
  }
  function clearPressed() {
    for (const k in keysPressed) keysPressed[k] = false;
    for (const k in touchButtonsPressed) touchButtonsPressed[k] = false;
  }

  // ===== AUDIO =====
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch { audioCtx = null; }
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }
  function beep(freq, dur, type, vol) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || 'square';
    osc.frequency.value = freq;
    gain.gain.value = vol || 0.1;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const t = audioCtx.currentTime;
    gain.gain.setValueAtTime(vol || 0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.start(t);
    osc.stop(t + dur);
  }
  function playClick()    { beep(660, 0.06, 'square', 0.07); }
  function playSelect()   { beep(880, 0.07, 'square', 0.08); setTimeout(() => beep(1320, 0.09, 'square', 0.08), 60); }
  function playLocked()   { beep(140, 0.15, 'sawtooth', 0.07); }
  function playJump()     { beep(520, 0.07, 'square', 0.08); setTimeout(() => beep(740, 0.07, 'square', 0.06), 50); }
  function playAttack()   { beep(220, 0.06, 'sawtooth', 0.06); }
  function playHurt()     { beep(140, 0.18, 'sawtooth', 0.09); setTimeout(() => beep(90, 0.15, 'sawtooth', 0.08), 80); }
  function playCoin()     { beep(1320, 0.06, 'square', 0.08); setTimeout(() => beep(1760, 0.08, 'square', 0.08), 60); }
  function playPowerup()  { beep(880, 0.08, 'triangle', 0.1); setTimeout(() => beep(1100, 0.08, 'triangle', 0.1), 70); setTimeout(() => beep(1400, 0.1, 'triangle', 0.1), 140); }
  function playStomp()    { beep(180, 0.08, 'square', 0.09); }
  function playRumble()   { beep(80, 0.4, 'sawtooth', 0.1); setTimeout(() => beep(60, 0.3, 'sawtooth', 0.08), 100); }
  function playWin() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.18, 'square', 0.1), i * 130));
  }
  function playLose() {
    [400, 320, 250, 180].forEach((f, i) => setTimeout(() => beep(f, 0.22, 'sawtooth', 0.09), i * 160));
  }

  // ===== SAVE =====
  function loadSave() {
    try { const r = localStorage.getItem(SAVE_KEY); return r ? JSON.parse(r) : null; } catch { return null; }
  }
  function saveGame() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
  }
  function defaultSave() {
    return { character: null, unlockedPhase: 1, stars: {}, coins: 0, bestScore: 0,
             maxHpBonus: 0, heartContainers: {} };
  }
  let save = loadSave() || defaultSave();

  // ===== PERSONAGENS =====
  const characters = [
    { id: 'flux',  name: 'FLUX',  power: 'DASH',          desc: 'Velocidade',
      hair: '#7ed8ff', hairDark: '#3aa6e6',
      shirt: '#3a78d6', shirtDark: '#1a4a9a',
      pants: '#1a2a4a', skin: '#ffd9b5', accent: '#ffeb3b',
      isLong: true },
    { id: 'cori',  name: 'CORI',  power: 'PULO DUPLO',    desc: 'Agilidade',
      hair: '#1a1a1a', hairDark: '#000',
      shirt: '#ffffff', shirtDark: '#cccccc',
      pants: '#3a3a3a', skin: '#f1c27d', accent: '#ff6644',
      isLong: false },
    { id: 'lila',  name: 'LILA',  power: 'ESCUDO',        desc: 'Defesa',
      hair: '#ff7ac6', hairDark: '#d44a96',
      shirt: '#ffffff', shirtDark: '#dde8ff',
      pants: '#3aa6ff', skin: '#ffd9b5', accent: '#3aa6ff',
      isLong: true, isDress: true },
    { id: 'lucas', name: 'LUCAS', power: 'ATAQUE FORTE',  desc: 'Força',
      hair: '#46d36a', hairDark: '#1f8033',
      shirt: '#a6f0a0', shirtDark: '#5fc16f',
      pants: '#3a5a2a', skin: '#f1c27d', accent: '#1f8033',
      isLong: false },
  ];

  // ===== FASES (mapa-múndi) =====
  const phases = [
    { id: 1, name: 'GRÉCIA',         country: 'Grécia',         type: 'platformer', mx: 285, my: 110, color: '#7ec8ff', boss: false },
    { id: 2, name: 'MACHU PICCHU',   country: 'Peru',           type: 'platformer', mx: 142, my: 178, color: '#a98c5e', boss: false },
    { id: 3, name: 'MÉXICO',         country: 'México',         type: 'topdown',    mx: 108, my: 130, color: '#f0b04a', boss: 'El Picante' },
    { id: 4, name: 'ITÁLIA',         country: 'Itália',         type: 'platformer', mx: 268, my: 108, color: '#5fc16f', boss: false },
    { id: 5, name: 'CHINA',          country: 'China',          type: 'platformer', mx: 378, my: 122, color: '#e64949', boss: 'Dragão Imperial' },
    { id: 6, name: 'PARIS',          country: 'França',         type: 'topdown',    mx: 256, my: 96,  color: '#c8a8e0', boss: false },
    { id: 7, name: 'ESTADOS UNIDOS', country: 'EUA',            type: 'platformer', mx: 95,  my: 100, color: '#3a78d6', boss: false },
    { id: 8, name: 'AMAZÔNIA',       country: 'Brasil',         type: 'topdown',    mx: 168, my: 165, color: '#1f7a3a', boss: 'Boitatá' },
  ];

  // ===== SPRITES (pixel art via fillRect) =====
  function drawCharacter(c, x, y, size, frame) {
    const px = size / 16;
    function p(cx, cy, cw, ch, color) { vRect(x + cx * px, y + cy * px, cw * px, ch * px, color); }
    const bobOffset = (frame === 1) ? -1 : 0;

    if (c.isLong) {
      p(3, 4, 1, 10, c.hairDark); p(12, 4, 1, 10, c.hairDark);
      p(2, 6, 1, 8, c.hair); p(13, 6, 1, 8, c.hair);
    }
    p(5, 3 + bobOffset, 6, 6, c.skin);
    p(4, 1 + bobOffset, 8, 3, c.hairDark);
    p(5, 0 + bobOffset, 6, 1, c.hair);
    p(4, 4 + bobOffset, 1, 3, c.hair);
    p(11, 4 + bobOffset, 1, 3, c.hair);
    p(6, 5 + bobOffset, 1, 1, '#000');
    p(9, 5 + bobOffset, 1, 1, '#000');
    p(7, 7 + bobOffset, 2, 1, '#a33');
    if (c.isDress) {
      p(4, 9, 8, 3, c.shirt);
      p(3, 12, 10, 4, c.shirt);
      p(6, 11, 1, 1, c.accent); p(9, 11, 1, 1, c.accent);
      p(3, 15, 10, 1, c.shirtDark);
    } else {
      p(4, 9, 8, 6, c.shirt);
      p(7, 9, 2, 1, c.shirtDark);
      if (c.id === 'flux') { p(7, 11, 2, 2, c.accent); p(7, 12, 1, 1, '#1a4a9a'); }
    }
    p(3, 9, 1, 5, c.skin); p(12, 9, 1, 5, c.skin);
    p(3, 14, 1, 1, c.skin); p(12, 14, 1, 1, c.skin);
    p(5, c.isDress ? 16 : 15, 2, 4, c.pants);
    p(9, c.isDress ? 16 : 15, 2, 4, c.pants);
    p(4, c.isDress ? 19 : 18, 3, 1, '#3a2418');
    p(9, c.isDress ? 19 : 18, 3, 1, '#3a2418');
  }

  function drawCharacterRunning(c, x, y, w, h, facing, frame, attacking, shield) {
    // x,y são world coords (já aplicada câmera) e o sprite ocupa (w, h) em coords de mundo
    // Reusamos drawCharacter mas a 16x24 -> escalonamos pra (w x h aprox 12x20)
    // Fazemos espelhamento via canvas transform
    const sw = h * (16/24); // largura proporcional
    ctx.save();
    if (facing < 0) {
      ctx.translate(ox + (x + w/2) * scale, 0);
      ctx.scale(-1, 1);
      ctx.translate(-(ox + (x + w/2) * scale), 0);
    }
    // desenhamos centralizado dentro de (w,h)
    drawCharacter(c, x + (w - sw)/2, y + (h - h), sw, frame);
    ctx.restore();

    // efeitos
    if (shield) {
      vCircleStroke(x + w/2, y + h/2, 14, 'rgba(120,200,255,0.9)', 2);
      vCircleStroke(x + w/2, y + h/2, 16, 'rgba(120,200,255,0.4)', 1);
    }
    if (attacking) {
      const aw = 22;
      const ax = facing > 0 ? x + w - 2 : x - aw + 2;
      vRect(ax, y + h/2 - 6, aw, 12, 'rgba(255,255,255,0.5)');
      vRect(ax + 2, y + h/2 - 3, aw - 4, 6, 'rgba(255,255,255,0.9)');
      // estrela na ponta
      const tipX = facing > 0 ? ax + aw - 4 : ax;
      vRect(tipX, y + h/2 - 8, 4, 3, '#ffeb3b');
      vRect(tipX - 1, y + h/2 - 6, 6, 1, '#ffeb3b');
    }
  }

  function drawSatyr(x, y, frame, facing) {
    // 14x18 sprite
    const px = 1;
    function p(cx, cy, cw, ch, color) { vRect(x + cx*px, y + cy*px, cw*px, ch*px, color); }
    const fx = facing < 0 ? -1 : 1;
    function pf(cx, cy, cw, ch, color) {
      // espelha em torno do centro 7
      const fcx = facing < 0 ? 14 - cx - cw : cx;
      vRect(x + fcx*px, y + cy*px, cw*px, ch*px, color);
    }
    // chifres
    pf(3, 0, 1, 3, '#3a2418');
    pf(10, 0, 1, 3, '#3a2418');
    // cabeça
    pf(3, 2, 8, 6, '#c89060');
    // orelhas pontudas
    pf(2, 3, 1, 2, '#a8704a');
    pf(11, 3, 1, 2, '#a8704a');
    // olhos
    pf(5, 4, 1, 1, '#fff');
    pf(8, 4, 1, 1, '#fff');
    pf(5, 4, 1, 1, '#000');
    pf(8, 4, 1, 1, '#000');
    // sorriso/zombaria
    pf(6, 6, 3, 1, '#5a3018');
    // corpo (peludo)
    pf(3, 8, 8, 4, '#8a5a30');
    pf(2, 9, 1, 2, '#8a5a30');
    pf(11, 9, 1, 2, '#8a5a30');
    // pernas de cabra
    const legBob = frame === 1 ? 1 : 0;
    pf(4, 12, 2, 5, '#5a3a1a');
    pf(8, 12, 2, 5 - legBob, '#5a3a1a');
    // cascos
    pf(3, 17, 3, 1, '#000');
    pf(8, 17 - legBob, 3, 1, '#000');
  }

  function drawHarpy(x, y, frame, facing) {
    // 22x14
    const px = 1;
    const wingUp = frame === 1;
    function p(cx, cy, cw, ch, color) {
      const fcx = facing < 0 ? 22 - cx - cw : cx;
      vRect(x + fcx*px, y + cy*px, cw*px, ch*px, color);
    }
    // corpo central
    p(8, 4, 6, 8, '#8c6a4a');
    p(9, 3, 4, 1, '#8c6a4a');
    // cabeça
    p(9, 1, 4, 4, '#a8845a');
    // olhos
    p(10, 2, 1, 1, '#ffeb3b');
    p(11, 2, 1, 1, '#ffeb3b');
    // bico
    p(13, 3, 2, 1, '#ff8844');
    p(14, 4, 1, 1, '#ff8844');
    // asas
    if (wingUp) {
      p(2, 1, 6, 4, '#6e4a30');
      p(0, 0, 4, 3, '#5a3a20');
      p(14, 1, 6, 4, '#6e4a30');
      p(18, 0, 4, 3, '#5a3a20');
    } else {
      p(2, 7, 6, 4, '#6e4a30');
      p(0, 9, 4, 3, '#5a3a20');
      p(14, 7, 6, 4, '#6e4a30');
      p(18, 9, 4, 3, '#5a3a20');
    }
    // cauda/garras
    p(9, 12, 1, 2, '#ff8844');
    p(12, 12, 1, 2, '#ff8844');
  }

  function drawStatue(x, y, frame, facing, awake, wakeTime) {
    // 16x24 sprite — estátua inca de pedra
    const stone = awake ? '#a09080' : '#8a8278';
    const stoneLight = awake ? '#c8b8a8' : '#a89e94';
    const stoneDark = awake ? '#5a4a3a' : '#5a544a';
    const eyeColor = awake ? (frame % 2 === 0 ? '#ff4444' : '#ff8844') : '#3a3028';
    const goldAccent = awake ? '#ffeb3b' : '#a89060';

    // tremor durante despertar
    let shakeX = 0;
    if (awake && wakeTime < 0.6) shakeX = (Math.random() - 0.5) * 2;

    function p(cx, cy, cw, ch, color) {
      const fcx = facing < 0 ? 16 - cx - cw : cx;
      vRect(x + fcx + shakeX, y + cy, cw, ch, color);
    }

    // headdress (penacho inca)
    p(4, 0, 8, 2, stoneDark);
    p(2, 1, 1, 2, goldAccent);
    p(13, 1, 1, 2, goldAccent);
    p(7, -1, 2, 1, goldAccent);

    // cabeça
    p(4, 2, 8, 6, stone);
    p(4, 2, 8, 1, stoneLight);

    // olhos (brilham quando viva)
    p(5, 4, 2, 2, eyeColor);
    p(9, 4, 2, 2, eyeColor);

    // boca séria
    p(6, 7, 4, 1, stoneDark);

    // corpo (retangular, decorado)
    p(3, 8, 10, 10, stone);
    p(3, 8, 10, 1, stoneLight);
    // padrão inca no peito
    p(5, 11, 6, 2, stoneDark);
    p(7, 12, 2, 1, goldAccent);
    p(6, 14, 4, 1, stoneDark);

    // braços (com balanço suave quando andando)
    const armBob = (awake && frame === 1) ? -1 : 0;
    p(2, 9 + armBob, 1, 6, stone);
    p(13, 9 - armBob, 1, 6, stone);
    p(2, 14 + armBob, 1, 1, stoneLight);

    // pernas
    const legBob = (awake && frame === 1) ? 1 : 0;
    p(5, 18, 2, 6, stoneDark);
    p(9, 18, 2, 6 - legBob, stoneDark);

    // pés
    p(4, 23, 3, 1, '#3a2418');
    p(9, 23 - legBob, 3, 1, '#3a2418');

    // rachaduras quando viva
    if (awake) {
      p(7, 9, 1, 4, stoneDark);
      p(4, 14, 2, 1, stoneDark);
      p(11, 16, 1, 2, stoneDark);
    }
  }

  function drawLlama(x, y) {
    // lhama em pé (decoração)
    const body = '#e8d8c0';
    const dark = '#c8a888';
    const legColor = '#8a6048';
    // corpo
    vRect(x + 3, y + 10, 14, 8, body);
    vRect(x + 3, y + 10, 14, 1, '#fff8ec');
    // pescoço
    vRect(x + 14, y + 4, 4, 8, body);
    // cabeça
    vRect(x + 15, y, 5, 5, body);
    // orelhas
    vRect(x + 15, y - 2, 1, 2, body);
    vRect(x + 18, y - 2, 1, 2, body);
    // olho
    vRect(x + 18, y + 2, 1, 1, '#000');
    // boca
    vRect(x + 19, y + 4, 1, 1, dark);
    // rabo
    vRect(x + 1, y + 11, 3, 3, body);
    vRect(x, y + 13, 2, 2, body);
    // pernas
    vRect(x + 4, y + 18, 2, 6, legColor);
    vRect(x + 8, y + 18, 2, 6, legColor);
    vRect(x + 12, y + 18, 2, 6, legColor);
    vRect(x + 15, y + 18, 2, 6, legColor);
    // cascos
    vRect(x + 4, y + 23, 2, 1, '#3a2418');
    vRect(x + 8, y + 23, 2, 1, '#3a2418');
    vRect(x + 12, y + 23, 2, 1, '#3a2418');
    vRect(x + 15, y + 23, 2, 1, '#3a2418');
  }

  function drawIncaRuin(x, y) {
    // arco de pedra inca (decoração mais alta que coluna)
    const stone = '#a08070';
    const stoneLight = '#c8a890';
    const stoneDark = '#604838';
    // pilar esquerdo
    vRect(x, y + 6, 8, 50, stone);
    vRect(x, y + 6, 8, 2, stoneLight);
    vRect(x + 6, y + 8, 1, 46, stoneDark);
    // pilar direito
    vRect(x + 22, y + 6, 8, 50, stone);
    vRect(x + 22, y + 6, 8, 2, stoneLight);
    vRect(x + 23, y + 8, 1, 46, stoneDark);
    // dintel (topo)
    vRect(x - 2, y, 34, 8, stone);
    vRect(x - 2, y, 34, 2, stoneLight);
    // detalhe central
    vRect(x + 12, y + 2, 6, 4, stoneDark);
    vRect(x + 14, y + 3, 2, 2, '#ffeb3b');
  }

  function drawIncaPyramid(x, y) {
    // pirâmide escalonada de Machu Picchu (goal)
    const stone = '#a08070';
    const stoneLight = '#c8a890';
    const stoneDark = '#604838';

    // sombra base
    vRect(x - 12, y - 2, 90, 4, 'rgba(0,0,0,0.3)');

    // 3 níveis escalonados
    vRect(x - 8, y - 14, 80, 14, stone);
    vRect(x - 8, y - 14, 80, 2, stoneLight);
    vRect(x - 8, y - 2, 80, 2, stoneDark);

    vRect(x + 4, y - 28, 60, 14, stone);
    vRect(x + 4, y - 28, 60, 2, stoneLight);
    vRect(x + 4, y - 16, 60, 2, stoneDark);

    vRect(x + 14, y - 42, 40, 14, stone);
    vRect(x + 14, y - 42, 40, 2, stoneLight);
    vRect(x + 14, y - 30, 40, 2, stoneDark);

    // entrada/altar no topo
    vRect(x + 27, y - 38, 14, 10, '#3a2418');
    vRect(x + 28, y - 38, 12, 1, '#604838');

    // sol acima
    vCircle(x + 34, y - 52, 7, '#ffeb3b');
    vCircleStroke(x + 34, y - 52, 8, '#ff8844', 1);
    // raios
    vRect(x + 33, y - 64, 2, 4, '#ffeb3b');
    vRect(x + 25, y - 56, 4, 2, '#ffeb3b');
    vRect(x + 39, y - 56, 4, 2, '#ffeb3b');

    // bandeira
    vRect(x + 33, y - 72, 2, 16, '#5a3a1a');
    vRect(x + 35, y - 72, 14, 8, '#46d36a');
    vText('★', x + 42, y - 67, 8, '#fff', { bold: true });
  }

  function drawGuard(x, y, frame, facing, alert) {
    // guarda parisiense top-down (14x22)
    const uniform = alert ? '#c83a2a' : '#3a4a8a';
    const uniformLight = alert ? '#e64949' : '#5a6ab0';
    const uniformDark = alert ? '#8a1018' : '#1a2a5a';
    const hat = '#1a1a1a';
    const skin = '#f1c27d';
    const plume = alert ? '#ffeb3b' : '#e64949';
    const belt = '#ffffff';

    function pf(cx, cy, cw, ch, color) {
      const fcx = facing < 0 ? 14 - cx - cw : cx;
      vRect(x + fcx, y + cy, cw, ch, color);
    }

    const bob = frame === 1 ? -1 : 0;

    // bicorne (chapéu francês)
    pf(2, 0 + bob, 10, 2, hat);
    pf(0, 1 + bob, 14, 2, hat);
    pf(0, 1 + bob, 14, 1, '#3a3a3a');
    pf(2, 3 + bob, 10, 1, '#3a3a3a');
    // pluma
    pf(6, -2 + bob, 2, 3, plume);
    pf(7, -3 + bob, 1, 1, '#ffeb3b');

    // rosto
    pf(4, 4 + bob, 6, 4, skin);
    // olhos (vermelhos quando alerta)
    pf(5, 5 + bob, 1, 1, alert ? '#ff0000' : '#000');
    pf(8, 5 + bob, 1, 1, alert ? '#ff0000' : '#000');
    // bigode preto francês
    pf(5, 7 + bob, 4, 1, hat);
    pf(4, 7 + bob, 1, 1, hat);
    pf(9, 7 + bob, 1, 1, hat);

    // pescoço + colar branco
    pf(6, 8, 2, 1, belt);

    // uniforme (torso)
    pf(3, 9, 8, 7, uniform);
    pf(3, 9, 8, 1, uniformLight);
    pf(3, 15, 8, 1, uniformDark);

    // cinturão branco em X
    pf(3, 10, 8, 1, belt);
    pf(3, 13, 8, 1, belt);
    // botão dourado central
    pf(6, 11, 2, 1, '#ffd700');
    pf(6, 14, 2, 1, '#ffd700');

    // braços (com movimento ao andar)
    const armBob = frame === 1 ? 1 : 0;
    pf(1, 10 + armBob, 2, 5, uniform);
    pf(11, 10 - armBob, 2, 5, uniform);
    pf(1, 14 + armBob, 2, 1, skin);
    pf(11, 14 - armBob, 2, 1, skin);

    // pernas
    const legBob = frame === 1 ? 1 : 0;
    pf(4, 16, 2, 5 - legBob, uniformDark);
    pf(8, 16, 2, 4 + legBob, uniformDark);
    // botas pretas
    pf(3, 20, 3, 2, '#1a0808');
    pf(8, 20, 3, 2, '#1a0808');

    // ponto de exclamação quando alerta
    if (alert) {
      vRect(x + 6, y - 8, 2, 4, '#ffeb3b');
      vRect(x + 6, y - 3, 2, 1, '#ffeb3b');
      vRect(x + 5, y - 9, 4, 1, '#000');
    }
  }

  function drawLamppost(x, y) {
    // lampião parisiense (8x42)
    const iron = '#1a1a2a';
    const ironLight = '#3a3a5a';
    const glow = '#fffaa0';
    const glowDim = '#ffeb3b';
    // sombra
    vRect(x - 2, y + 42, 12, 2, 'rgba(0,0,0,0.3)');
    // base
    vRect(x + 2, y + 38, 4, 4, iron);
    vRect(x, y + 40, 8, 2, iron);
    // poste
    vRect(x + 3, y + 12, 2, 26, iron);
    vRect(x + 3, y + 12, 1, 26, ironLight);
    // braço curvo decorativo
    vRect(x + 1, y + 10, 6, 2, iron);
    vRect(x, y + 11, 1, 1, iron);
    vRect(x + 7, y + 11, 1, 1, iron);
    // lanterna (caixa de vidro)
    vRect(x, y, 8, 10, iron);
    vRect(x + 1, y + 1, 6, 8, glowDim);
    vRect(x + 2, y + 2, 4, 6, glow);
    // brilho
    vRect(x + 3, y + 3, 1, 1, '#fff');
    // tampa
    vRect(x - 1, y - 2, 10, 2, iron);
    vRect(x + 3, y - 4, 2, 2, iron);
  }

  function drawCafeTable(x, y) {
    // mesinha de café redonda com xícara (20x18)
    const wood = '#8a4828';
    const woodDark = '#5a2818';
    const tableTop = '#d4a878';
    const tableLight = '#f0d4a0';
    // sombra
    vRect(x, y + 16, 20, 2, 'rgba(0,0,0,0.3)');
    // pé central
    vRect(x + 9, y + 8, 2, 8, wood);
    vRect(x + 8, y + 14, 4, 2, woodDark);
    // tampo (oval)
    vRect(x + 4, y + 4, 12, 4, tableTop);
    vRect(x + 2, y + 5, 16, 2, tableTop);
    vRect(x + 4, y + 4, 12, 1, tableLight);
    vRect(x + 2, y + 6, 16, 1, woodDark);
    // xícara
    vRect(x + 8, y + 2, 3, 2, '#fff');
    vRect(x + 7, y + 3, 5, 1, '#fff');
    vRect(x + 9, y + 3, 1, 1, '#3a1a0a');
    // pires
    vRect(x + 6, y + 4, 7, 1, '#dedede');
  }

  function drawEiffelTower(x, y) {
    // Torre Eiffel pequena (32x72) — decoração do goal
    const iron = '#7a5828';
    const ironLight = '#a87848';
    const ironDark = '#3a2818';

    // sombra
    vRect(x - 2, y + 72, 36, 3, 'rgba(0,0,0,0.4)');

    // patas inclinadas (4)
    for (let i = 0; i < 12; i++) {
      const lvl = i;
      const inset = Math.floor(lvl * 0.4);
      vRect(x + 4 + inset, y + 60 + lvl, 2, 1, iron);
      vRect(x + 26 - inset, y + 60 + lvl, 2, 1, iron);
    }
    // base
    vRect(x + 4, y + 60, 24, 12, iron);
    vRect(x + 6, y + 62, 20, 8, ironDark);
    vRect(x + 14, y + 64, 4, 6, '#1a0808');

    // primeiro nível (arco superior)
    vRect(x + 6, y + 56, 20, 4, iron);
    vRect(x + 6, y + 56, 20, 1, ironLight);
    vRect(x + 6, y + 59, 20, 1, ironDark);

    // pilar central baixo
    vRect(x + 10, y + 36, 12, 20, iron);
    vRect(x + 12, y + 38, 8, 16, ironDark);
    vRect(x + 14, y + 40, 4, 12, iron);

    // segundo nível
    vRect(x + 9, y + 32, 14, 4, iron);
    vRect(x + 9, y + 32, 14, 1, ironLight);
    vRect(x + 9, y + 35, 14, 1, ironDark);

    // pilar alto
    vRect(x + 13, y + 14, 6, 18, iron);
    vRect(x + 14, y + 15, 4, 16, ironDark);

    // terceiro nível (observatório)
    vRect(x + 12, y + 10, 8, 4, iron);
    vRect(x + 12, y + 10, 8, 1, ironLight);

    // antena
    vRect(x + 14, y + 2, 4, 8, iron);
    vRect(x + 15, y, 2, 2, iron);
    vRect(x + 15, y - 4, 2, 4, '#ffeb3b'); // sinalizador
    vRect(x + 14, y - 6, 4, 2, '#ff8844');
  }

  function drawGoalArea(area, cx, cy, t) {
    // glow pad mostrando onde chegar
    const x = area.x - cx;
    const y = area.y - cy;
    const pulse = 0.3 + Math.sin(t * 3) * 0.2;

    // anel pulsante
    ctx.save();
    ctx.fillStyle = `rgba(255, 235, 100, ${pulse})`;
    ctx.fillRect(ox + x * scale, oy + y * scale, area.w * scale, area.h * scale);
    ctx.restore();

    // contorno animado
    vStroke(x, y, area.w, area.h, '#ffeb3b', 2);
    vStroke(x + 2, y + 2, area.w - 4, area.h - 4, 'rgba(255,255,255,0.6)', 1);

    // bandeira francesa no centro
    const fx = x + area.w/2 - 9;
    const fy = y + area.h/2 - 6;
    vRect(fx + 1, fy, 1, 14, '#3a1a0a'); // mastro
    vRect(fx + 2, fy + 1, 4, 8, '#3aa6ff');
    vRect(fx + 6, fy + 1, 4, 8, '#ffffff');
    vRect(fx + 10, fy + 1, 4, 8, '#e64949');
    vRect(fx + 2, fy + 1, 12, 1, 'rgba(255,255,255,0.6)');
  }

  function drawHeartContainer(x, y, t) {
    // coração container — versão maior e brilhante do coração normal
    const float = Math.sin(t * 2) * 1.5;
    const shimmer = Math.floor(t * 6) % 3;
    const colors = ['#ff4466', '#ff6688', '#ff8aaa'];
    const main = colors[shimmer];

    const cy = y + float;
    // glow
    vRect(x - 4, cy - 4, 24, 24, 'rgba(255,100,150,0.18)');
    vRect(x - 2, cy - 2, 20, 20, 'rgba(255,200,220,0.15)');

    // coração grande (escala 2)
    const pad = (cx, cyo, cw, ch, color) => vRect(x + cx * 2, cy + cyo * 2, cw * 2, ch * 2, color);
    pad(1, 1, 2, 1, main); pad(5, 1, 2, 1, main);
    pad(0, 2, 8, 2, main);
    pad(1, 4, 6, 1, main);
    pad(2, 5, 4, 1, main);
    pad(3, 6, 2, 1, main);
    // brilho
    pad(1, 2, 1, 1, '#fff');
    pad(5, 1, 1, 1, '#fff');

    // estrelinhas em volta
    const a = t * 2;
    for (let i = 0; i < 4; i++) {
      const ang = a + i * Math.PI / 2;
      const sx = x + 8 + Math.cos(ang) * 12;
      const sy = cy + 8 + Math.sin(ang) * 10;
      vRect(sx, sy, 2, 2, '#ffeb3b');
    }
  }

  function drawVisionCone(guard, cx, cy, alert) {
    // desenha um trapézio (cone) na direção do guarda
    const ew = enemyWidth(guard);
    const eh = enemyHeight(guard);
    const gx = guard.x - cx + ew/2;
    const gy = guard.y - cy + eh/2;
    const range = 100;
    const halfW = 40;

    ctx.save();
    ctx.fillStyle = alert
      ? 'rgba(255, 80, 80, 0.30)'
      : 'rgba(255, 240, 130, 0.18)';

    let p1x, p1y, p2x, p2y, p3x, p3y;
    if (guard.facingDir === 'right') {
      p1x = gx + 4;       p1y = gy;
      p2x = gx + range;   p2y = gy - halfW;
      p3x = gx + range;   p3y = gy + halfW;
    } else if (guard.facingDir === 'left') {
      p1x = gx - 4;       p1y = gy;
      p2x = gx - range;   p2y = gy - halfW;
      p3x = gx - range;   p3y = gy + halfW;
    } else if (guard.facingDir === 'down') {
      p1x = gx;           p1y = gy + 4;
      p2x = gx - halfW;   p2y = gy + range;
      p3x = gx + halfW;   p3y = gy + range;
    } else {
      p1x = gx;           p1y = gy - 4;
      p2x = gx - halfW;   p2y = gy - range;
      p3x = gx + halfW;   p3y = gy - range;
    }

    ctx.beginPath();
    ctx.moveTo(ox + p1x * scale, oy + p1y * scale);
    ctx.lineTo(ox + p2x * scale, oy + p2y * scale);
    ctx.lineTo(ox + p3x * scale, oy + p3y * scale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function pointInGuardCone(guard, px, py) {
    const ew = enemyWidth(guard);
    const eh = enemyHeight(guard);
    const gx = guard.x + ew/2;
    const gy = guard.y + eh/2;
    const range = 100;
    const halfW = 40;
    const dx = px - gx;
    const dy = py - gy;
    if (guard.facingDir === 'right') {
      if (dx <= 0 || dx > range) return false;
      const allow = halfW * (dx / range) + 6;
      return Math.abs(dy) < allow;
    }
    if (guard.facingDir === 'left') {
      if (dx >= 0 || dx < -range) return false;
      const allow = halfW * (-dx / range) + 6;
      return Math.abs(dy) < allow;
    }
    if (guard.facingDir === 'down') {
      if (dy <= 0 || dy > range) return false;
      const allow = halfW * (dy / range) + 6;
      return Math.abs(dx) < allow;
    }
    // up
    if (dy >= 0 || dy < -range) return false;
    const allow = halfW * (-dy / range) + 6;
    return Math.abs(dx) < allow;
  }

  function drawDragon(x, y, frame, facing) {
    // dragão chinês pequeno (24x14) — cabeça com chamas atrás
    const bodyRed = '#c83a2a';
    const bodyDark = '#8a1018';
    const bodyLight = '#e84850';
    const gold = '#ffeb3b';
    const goldDark = '#a87a00';

    function pf(cx, cy, cw, ch, color) {
      const fcx = facing < 0 ? 24 - cx - cw : cx;
      vRect(x + fcx, y + cy, cw, ch, color);
    }

    const bob = frame === 1 ? -1 : 0;

    // chama traseira (alongada)
    pf(0, 6 + bob, 3, 2, gold);
    pf(0, 7 + bob, 2, 1, '#ff8844');
    pf(3, 5 + bob, 3, 4, gold);
    pf(3, 6 + bob, 2, 2, '#ff8844');
    pf(6, 4 + bob, 3, 5, bodyLight);

    // corpo conectivo (curva)
    pf(9, 4 + bob, 4, 7, bodyRed);
    pf(9, 4 + bob, 4, 1, bodyLight);
    pf(9, 10 + bob, 4, 1, bodyDark);

    // cabeça
    pf(13, 3 + bob, 9, 8, bodyRed);
    pf(13, 3 + bob, 9, 1, bodyLight);
    pf(13, 10 + bob, 9, 1, bodyDark);

    // chifres
    pf(14, 0 + bob, 1, 3, goldDark);
    pf(18, 0 + bob, 1, 3, goldDark);
    pf(14, 0 + bob, 1, 1, gold);
    pf(18, 0 + bob, 1, 1, gold);

    // olhos brilhantes
    pf(15, 5 + bob, 2, 2, gold);
    pf(19, 5 + bob, 2, 2, gold);
    pf(16, 6 + bob, 1, 1, '#000');
    pf(20, 6 + bob, 1, 1, '#000');

    // bigode/whisker comprido
    pf(22, 6 + bob, 2, 1, gold);
    pf(22, 8 + bob, 2, 1, gold);

    // dente
    pf(20, 9 + bob, 1, 1, '#fff');

    // sombra
    pf(2, 12, 18, 1, 'rgba(0,0,0,0.25)');
  }

  function drawDragonBoss(x, y, frame, facing, charging, flash) {
    // dragão imperial — boss (40x20)
    const bodyRed = flash ? '#ff8888' : '#c8202a';
    const bodyDark = flash ? '#ff4444' : '#8a1018';
    const bodyLight = flash ? '#ffcccc' : '#e84850';
    const gold = '#ffeb3b';
    const goldDark = '#a87a00';
    const fire = charging ? '#ff4444' : '#ffeb3b';

    function pf(cx, cy, cw, ch, color) {
      const fcx = facing < 0 ? 40 - cx - cw : cx;
      vRect(x + fcx, y + cy, cw, ch, color);
    }

    const bob = frame === 1 ? -1 : 0;

    // chamas elaboradas trás
    pf(0, 8 + bob, 5, 4, gold);
    pf(0, 9 + bob, 3, 2, fire);
    pf(5, 6 + bob, 4, 8, gold);
    pf(5, 8 + bob, 3, 4, fire);
    pf(9, 5 + bob, 4, 10, bodyLight);

    // corpo conectando
    pf(13, 5 + bob, 8, 10, bodyRed);
    pf(13, 5 + bob, 8, 2, bodyLight);
    pf(13, 14 + bob, 8, 1, bodyDark);

    // cabeça GRANDE
    pf(21, 3 + bob, 16, 16, bodyRed);
    pf(21, 3 + bob, 16, 2, bodyLight);
    pf(21, 18 + bob, 16, 1, bodyDark);

    // chifres elaborados (2 pares)
    pf(22, 0 + bob, 2, 4, goldDark);
    pf(25, 0 + bob - 1, 2, 5, goldDark);
    pf(30, 0 + bob - 1, 2, 5, goldDark);
    pf(33, 0 + bob, 2, 4, goldDark);
    pf(22, 0 + bob, 1, 2, gold);
    pf(25, 0 + bob - 1, 1, 2, gold);
    pf(30, 0 + bob - 1, 1, 2, gold);
    pf(33, 0 + bob, 1, 2, gold);

    // olhos grandes amarelos brilhantes
    pf(24, 7 + bob, 4, 4, '#fff');
    pf(30, 7 + bob, 4, 4, '#fff');
    pf(25, 8 + bob, 2, 2, charging ? '#ff0000' : '#000');
    pf(31, 8 + bob, 2, 2, charging ? '#ff0000' : '#000');

    // boca raivosa (aberta quando charging)
    if (charging) {
      pf(26, 13 + bob, 8, 4, '#3a0808');
      pf(27, 14 + bob, 6, 2, '#ffcc44');
      pf(28, 12 + bob, 1, 1, '#fff');
      pf(31, 12 + bob, 1, 1, '#fff');
    } else {
      pf(26, 14 + bob, 8, 2, '#3a0808');
      pf(27, 13 + bob, 1, 1, '#fff');
      pf(31, 13 + bob, 1, 1, '#fff');
    }

    // bigodes longos
    pf(37, 7 + bob, 3, 1, gold);
    pf(37, 12 + bob, 3, 1, gold);
    pf(39, 8 + bob, 1, 1, gold);
    pf(39, 13 + bob, 1, 1, gold);

    // escamas decorativas no corpo
    pf(15, 9 + bob, 2, 1, gold);
    pf(18, 11 + bob, 2, 1, gold);

    // sombra base
    pf(4, 19, 32, 1, 'rgba(0,0,0,0.3)');
  }

  function drawBamboo(x, y) {
    // touceira de bambu (16x62)
    const green = '#5fa86a';
    const greenDark = '#3a7a48';
    const greenLight = '#8ac890';
    // sombra
    vRect(x, y + 60, 16, 2, 'rgba(0,0,0,0.25)');
    // 3 caules em alturas diferentes
    vRect(x + 2, y + 6, 3, 54, green);
    vRect(x + 7, y, 3, 60, green);
    vRect(x + 12, y + 10, 3, 50, green);
    // brilho lateral
    vRect(x + 2, y + 6, 1, 54, greenLight);
    vRect(x + 7, y, 1, 60, greenLight);
    vRect(x + 12, y + 10, 1, 50, greenLight);
    // sombra direita
    vRect(x + 4, y + 6, 1, 54, greenDark);
    vRect(x + 9, y, 1, 60, greenDark);
    vRect(x + 14, y + 10, 1, 50, greenDark);
    // nós dos segmentos
    for (let i = 0; i < 5; i++) {
      const sy = y + 14 + i * 12;
      vRect(x + 2, sy, 3, 1, greenDark);
      vRect(x + 7, sy + 4, 3, 1, greenDark);
      vRect(x + 12, sy - 2, 3, 1, greenDark);
    }
    // folhinhas no topo
    vRect(x, y + 4, 3, 2, green);
    vRect(x + 1, y + 3, 2, 1, greenLight);
    vRect(x + 13, y + 8, 3, 2, green);
    vRect(x + 14, y + 7, 2, 1, greenLight);
    vRect(x + 4, y - 2, 4, 2, green);
    vRect(x + 5, y - 3, 2, 1, greenLight);
  }

  function drawLantern(x, y) {
    // lanterna chinesa vermelha pendurada (12x22)
    // corda
    vRect(x + 5, y, 2, 4, '#5a3a1a');
    // tampa superior
    vRect(x + 2, y + 3, 8, 2, '#8a6028');
    vRect(x + 2, y + 3, 8, 1, '#c89854');
    // corpo (oval)
    vRect(x + 1, y + 5, 10, 9, '#e64949');
    vRect(x, y + 7, 12, 5, '#e64949');
    vRect(x + 1, y + 13, 10, 1, '#a82828');
    // brilho central
    vRect(x + 5, y + 6, 1, 8, '#ff8888');
    // gomos verticais
    vRect(x + 3, y + 5, 1, 9, '#a82828');
    vRect(x + 8, y + 5, 1, 9, '#a82828');
    // tampa inferior
    vRect(x + 2, y + 14, 8, 2, '#8a6028');
    vRect(x + 2, y + 14, 8, 1, '#c89854');
    // caractere dourado
    vRect(x + 5, y + 8, 2, 1, '#ffeb3b');
    vRect(x + 5, y + 10, 2, 1, '#ffeb3b');
    vRect(x + 6, y + 9, 1, 1, '#ffeb3b');
    // borla dourada pendurada
    vRect(x + 5, y + 16, 2, 3, '#ffeb3b');
    vRect(x + 4, y + 19, 4, 1, '#ffeb3b');
    vRect(x + 5, y + 20, 1, 1, '#a87a00');
    vRect(x + 6, y + 20, 1, 1, '#a87a00');
  }

  function drawPagoda(x, y) {
    // pagode chinês de 3 níveis (40x60) — decoração de fundo
    const wall = '#e8c878';
    const wallDark = '#a89868';
    const roof = '#c83a2a';
    const roofLight = '#e64949';
    const wood = '#8a4828';

    // base
    vRect(x, y + 56, 40, 4, '#a08070');
    vRect(x, y + 56, 40, 1, '#c8a890');

    // nível 1 (largo)
    vRect(x + 4, y + 38, 32, 18, wall);
    vRect(x + 4, y + 54, 32, 2, wallDark);
    vRect(x + 6, y + 42, 4, 10, wood);
    vRect(x + 18, y + 42, 4, 10, wood);
    vRect(x + 30, y + 42, 4, 10, wood);
    // telhado 1
    vRect(x + 2, y + 34, 36, 4, roof);
    vRect(x, y + 36, 40, 2, roof);
    vRect(x, y + 36, 40, 1, roofLight);
    vRect(x + 2, y + 34, 36, 1, roofLight);
    vRect(x - 1, y + 37, 2, 2, roof);
    vRect(x + 39, y + 37, 2, 2, roof);

    // nível 2 (médio)
    vRect(x + 8, y + 18, 24, 16, wall);
    vRect(x + 8, y + 32, 24, 2, wallDark);
    vRect(x + 12, y + 22, 4, 10, wood);
    vRect(x + 24, y + 22, 4, 10, wood);
    vRect(x + 6, y + 14, 28, 4, roof);
    vRect(x + 4, y + 16, 32, 2, roof);
    vRect(x + 4, y + 16, 32, 1, roofLight);
    vRect(x + 3, y + 17, 2, 2, roof);
    vRect(x + 35, y + 17, 2, 2, roof);

    // nível 3 (topo)
    vRect(x + 14, y + 4, 12, 10, wall);
    vRect(x + 14, y + 12, 12, 2, wallDark);
    vRect(x + 18, y + 8, 4, 6, wood);
    vRect(x + 12, y, 16, 4, roof);
    vRect(x + 10, y + 2, 20, 2, roof);
    vRect(x + 10, y + 2, 20, 1, roofLight);
    vRect(x + 9, y + 3, 2, 2, roof);
    vRect(x + 29, y + 3, 2, 2, roof);

    // pináculo dourado
    vRect(x + 19, y - 6, 2, 6, '#ffeb3b');
    vRect(x + 18, y - 2, 4, 1, '#ffeb3b');
    vRect(x + 17, y, 6, 1, '#ffeb3b');
  }

  // ===== SPRITES USA (Fase 7) =====

  function drawRedVestGuard(x, y, frame, facing) {
    // guarda americano de colete vermelho (14x18) — estilo agente
    const vest = '#c83a2a';
    const vestDark = '#8a1018';
    const vestLight = '#e64949';
    const shirt = '#ffffff';
    const pants = '#1a2a4a';
    const pantsLight = '#3a4a6a';
    const skin = '#f1c27d';
    const hair = '#3a2418';

    function pf(cx, cy, cw, ch, color) {
      const fcx = facing < 0 ? 14 - cx - cw : cx;
      vRect(x + fcx, y + cy, cw, ch, color);
    }
    const bob = frame === 1 ? -1 : 0;

    // cabelo + cabeça
    pf(3, -1 + bob, 8, 2, hair);
    pf(4, 0 + bob, 6, 5, skin);
    pf(4, 0 + bob, 6, 1, hair);
    // óculos escuros (estilo Men in Black)
    pf(3, 2 + bob, 8, 2, '#1a1a1a');
    pf(4, 2 + bob, 2, 1, '#3a3a3a');
    pf(8, 2 + bob, 2, 1, '#3a3a3a');
    // ponte do óculos
    pf(6, 3 + bob, 2, 1, '#1a1a1a');
    // boca séria
    pf(5, 5 + bob, 4, 1, '#5a3a2a');

    // pescoço
    pf(6, 5, 2, 1, skin);

    // camiseta branca debaixo
    pf(3, 6, 8, 1, shirt);

    // COLETE VERMELHO (destaque)
    pf(3, 7, 8, 7, vest);
    pf(3, 7, 8, 1, vestLight);
    pf(3, 13, 8, 1, vestDark);
    // zíper central
    pf(6, 8, 2, 6, vestDark);
    pf(7, 8, 1, 6, '#ffd700');
    // emblema/estrela no peito
    pf(4, 10, 1, 1, '#ffeb3b');
    pf(9, 10, 1, 1, '#ffeb3b');

    // braços
    const armBob = frame === 1 ? 1 : 0;
    pf(1, 7 + armBob, 2, 5, vest);
    pf(11, 7 - armBob, 2, 5, vest);
    pf(1, 11 + armBob, 2, 1, skin);
    pf(11, 11 - armBob, 2, 1, skin);

    // pernas
    const legBob = frame === 1 ? 1 : 0;
    pf(4, 14, 2, 4 - legBob, pants);
    pf(8, 14, 2, 3 + legBob, pants);
    pf(4, 14, 1, 4, pantsLight);

    // botas
    pf(3, 17, 3, 1, '#000');
    pf(8, 17, 3, 1, '#000');
  }

  function drawSign(x, y, t) {
    // placa de madeira com seta amarela pulsando pra cima (32x40)
    const wood = '#8a4828';
    const woodDark = '#5a2818';
    const woodLight = '#c89854';

    // sombra base
    vRect(x, y + 38, 32, 2, 'rgba(0,0,0,0.3)');

    // poste
    vRect(x + 14, y + 14, 4, 24, wood);
    vRect(x + 14, y + 14, 1, 24, woodLight);
    vRect(x + 17, y + 14, 1, 24, woodDark);

    // placa
    vRect(x, y, 32, 14, wood);
    vRect(x, y, 32, 2, woodLight);
    vRect(x, y + 12, 32, 2, woodDark);
    vRect(x + 1, y + 2, 30, 10, wood);
    // pregos
    vRect(x + 2, y + 2, 1, 1, '#3a1818');
    vRect(x + 29, y + 2, 1, 1, '#3a1818');
    vRect(x + 2, y + 11, 1, 1, '#3a1818');
    vRect(x + 29, y + 11, 1, 1, '#3a1818');

    // seta amarela pulsando (pra cima)
    const pulse = Math.floor(t * 6) % 2;
    const arrowColor = pulse ? '#ffeb3b' : '#fff8a0';
    const arrowDark = pulse ? '#a87a00' : '#ffd700';
    // ponta da seta
    vRect(x + 14, y + 3, 4, 2, arrowColor);
    vRect(x + 15, y + 2, 2, 1, arrowColor);
    // asas da seta
    vRect(x + 12, y + 5, 8, 1, arrowColor);
    vRect(x + 10, y + 6, 12, 1, arrowColor);
    // haste
    vRect(x + 14, y + 7, 4, 4, arrowColor);
    // sombra na seta
    vRect(x + 17, y + 3, 1, 8, arrowDark);
    vRect(x + 10, y + 6, 1, 1, arrowDark);

    // estrelinhas pulsando ao redor
    if (pulse) {
      vRect(x - 4, y + 3, 1, 1, '#ffeb3b');
      vRect(x + 35, y + 3, 1, 1, '#ffeb3b');
      vRect(x - 2, y + 15, 1, 1, '#ffeb3b');
      vRect(x + 33, y + 15, 1, 1, '#ffeb3b');
    } else {
      vRect(x - 5, y + 8, 1, 1, '#ffeb3b');
      vRect(x + 36, y + 8, 1, 1, '#ffeb3b');
    }

    // exclamação grande pulsante em cima da placa
    if (Math.floor(t * 3) % 2 === 0) {
      vRect(x + 14, y - 8, 4, 4, '#ff4444');
      vRect(x + 14, y - 2, 4, 1, '#ff4444');
      vRect(x + 15, y - 8, 2, 4, '#ff9999');
    }
  }

  function drawSwitch(x, y, pressed) {
    // botão de switch (14x10) — vermelho quando solto, verde quando pressionado
    const color = pressed ? '#3aa650' : '#e64949';
    const colorLight = pressed ? '#5fc16f' : '#ff7777';
    const colorDark = pressed ? '#1a8030' : '#8a1018';

    // sombra
    vRect(x, y + 9, 14, 2, 'rgba(0,0,0,0.35)');
    // base de metal
    vRect(x, y + 6, 14, 4, '#5a5a6a');
    vRect(x, y + 6, 14, 1, '#8a8a9a');
    vRect(x, y + 9, 14, 1, '#3a3a4a');

    // domo do botão (com animação de pressed)
    if (pressed) {
      vRect(x + 2, y + 5, 10, 2, color);
      vRect(x + 2, y + 5, 10, 1, colorLight);
      vRect(x + 3, y + 4, 8, 1, color);
    } else {
      vRect(x + 1, y + 1, 12, 5, color);
      vRect(x + 1, y, 12, 2, color);
      vRect(x + 1, y, 12, 1, colorLight);
      vRect(x + 2, y - 1, 10, 1, color);
      vRect(x + 4, y - 2, 6, 1, color);
      vRect(x + 3, y + 1, 2, 1, colorLight);
      vRect(x + 1, y + 5, 12, 1, colorDark);
    }

    // brilho pulsante quando ainda não foi pressionado
    if (!pressed) {
      const pulse = Math.floor(performance.now() / 200) % 2;
      if (pulse) {
        vRect(x - 1, y - 2, 16, 1, 'rgba(255,235,100,0.4)');
      }
    }
  }

  function drawDoor(x, y, w, h, locked) {
    // porta vertical bloqueando passagem
    const color = locked ? '#3a1818' : '#5a4828';
    const colorLight = locked ? '#a82828' : '#8a6028';
    const colorDark = '#1a0808';
    const glow = locked ? '#e64949' : '#ffaa00';

    // moldura escura
    vRect(x, y, w, h, '#1a0808');
    // corpo da porta
    vRect(x + 1, y + 1, w - 2, h - 2, color);
    vRect(x + 1, y + 1, w - 2, 2, colorLight);
    vRect(x + 1, y + h - 3, w - 2, 2, colorDark);

    // grade de barras horizontais
    const bars = Math.max(3, Math.floor(h / 30));
    for (let i = 1; i < bars; i++) {
      const by = y + (h * i / bars);
      vRect(x + 1, by, w - 2, 1, colorDark);
      vRect(x + 1, by + 1, w - 2, 1, colorLight);
    }

    // luz/indicador central
    const cy = y + h/2;
    vRect(x + w/2 - 1, cy - 5, 2, 10, glow);
    vRect(x + w/2 - 2, cy - 1, 4, 2, glow);
    // ícone (cadeado se trancado, ponto de exclamação se switch)
    if (locked) {
      vRect(x + w/2 - 2, cy + 2, 4, 3, '#ffeb3b');
      vRect(x + w/2 - 1, cy + 3, 2, 1, '#a87a00');
    }

    // pulsação brilhante
    const pulse = (Math.sin(performance.now() / 200) + 1) * 0.5;
    ctx.save();
    ctx.fillStyle = `rgba(255, 235, 100, ${0.1 + pulse * 0.15})`;
    ctx.fillRect(ox + (x - 2) * scale, oy + (cy - 8) * scale, (w + 4) * scale, 16 * scale);
    ctx.restore();
  }

  function drawKey(x, y, frame) {
    // chave dourada (10x12)
    const offset = Math.sin(frame * 0.4) * 1;
    const gold = '#ffeb3b';
    const goldDark = '#a87a00';
    const goldLight = '#fff8a0';
    const cy = y + offset;

    // sombra
    vRect(x, cy + 11, 10, 1, 'rgba(0,0,0,0.3)');
    // cabeça redonda
    vRect(x + 2, cy, 6, 5, gold);
    vRect(x + 1, cy + 1, 8, 3, gold);
    vRect(x + 3, cy + 1, 4, 3, goldDark); // furo
    vRect(x + 4, cy + 1, 2, 3, gold);     // miolo
    vRect(x + 2, cy, 6, 1, goldLight);
    // haste
    vRect(x + 4, cy + 5, 2, 6, gold);
    vRect(x + 4, cy + 5, 1, 6, goldLight);
    // dentes (lateral)
    vRect(x + 6, cy + 8, 2, 1, gold);
    vRect(x + 6, cy + 10, 2, 1, gold);
    // brilho
    vRect(x + 3, cy + 1, 1, 1, '#fff');
  }

  function drawStatueOfLiberty(x, y) {
    // Estátua da Liberdade (40x82) — goal da fase 7
    const robe = '#9cd0c8';
    const robeDark = '#5fa89e';
    const robeLight = '#c4e8e0';
    const torch = '#ffeb3b';
    const torchFlame = '#ff8844';
    const stone = '#d4cfa0';
    const stoneDark = '#a89868';

    // sombra base
    vRect(x - 4, y + 80, 48, 3, 'rgba(0,0,0,0.4)');

    // base de pedra
    vRect(x, y + 70, 40, 10, stone);
    vRect(x, y + 70, 40, 1, '#e8e0c0');
    vRect(x, y + 78, 40, 2, stoneDark);

    // pedestal
    vRect(x + 8, y + 56, 24, 14, stone);
    vRect(x + 8, y + 56, 24, 1, '#e8e0c0');
    vRect(x + 8, y + 68, 24, 2, stoneDark);

    // veste (corpo)
    vRect(x + 13, y + 30, 14, 26, robe);
    vRect(x + 13, y + 30, 14, 1, robeLight);
    vRect(x + 11, y + 38, 18, 18, robe);
    vRect(x + 11, y + 54, 18, 2, robeDark);
    // dobras da túnica
    vRect(x + 14, y + 36, 1, 16, robeDark);
    vRect(x + 18, y + 40, 1, 14, robeDark);
    vRect(x + 22, y + 36, 1, 18, robeDark);

    // braço esquerdo (segurando tábua)
    vRect(x + 8, y + 32, 4, 14, robe);
    vRect(x + 6, y + 40, 6, 10, '#e8d4a0');
    vRect(x + 6, y + 40, 6, 1, '#a87a00');
    vRect(x + 7, y + 42, 4, 1, '#5a3a1a');
    vRect(x + 7, y + 44, 4, 1, '#5a3a1a');
    vRect(x + 7, y + 46, 4, 1, '#5a3a1a');

    // braço direito ERGUIDO com tocha
    vRect(x + 26, y + 14, 4, 18, robe);
    vRect(x + 25, y + 10, 6, 6, robe);

    // tocha
    vRect(x + 26, y + 6, 4, 6, '#a87a00');
    vRect(x + 26, y + 6, 4, 1, '#d4a868');
    vRect(x + 27, y + 4, 2, 4, torch);
    vRect(x + 26, y + 2, 4, 2, torchFlame);
    vRect(x + 27, y, 2, 2, torch);
    vRect(x + 27, y - 2, 2, 2, '#fff8a0');
    vRect(x + 28, y - 4, 1, 2, '#fff');

    // pescoço
    vRect(x + 17, y + 28, 6, 2, robe);

    // cabeça
    vRect(x + 16, y + 20, 8, 8, robe);
    vRect(x + 16, y + 20, 8, 1, robeLight);
    vRect(x + 18, y + 23, 1, 1, '#000');
    vRect(x + 21, y + 23, 1, 1, '#000');
    vRect(x + 18, y + 25, 4, 1, robeDark);

    // coroa (7 pontas)
    vRect(x + 14, y + 18, 12, 2, robe);
    vRect(x + 14, y + 18, 12, 1, robeLight);
    vRect(x + 14, y + 14, 1, 4, robe);
    vRect(x + 17, y + 13, 1, 5, robe);
    vRect(x + 20, y + 12, 1, 6, robe);
    vRect(x + 23, y + 13, 1, 5, robe);
    vRect(x + 25, y + 14, 1, 4, robe);
  }

  function drawSkyscraper(x, y) {
    // arranha-céu (24x80) — decoração de fundo
    vRect(x, y, 24, 80, '#5a6a8a');
    vRect(x, y, 24, 2, '#8a9ab8');
    vRect(x, y + 78, 24, 2, '#3a4a6a');
    // janelas iluminadas (padrão determinístico)
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 4; col++) {
        const wx = x + 3 + col * 5;
        const wy = y + 4 + row * 6;
        const lit = ((col * 7 + row * 13 + x * 3) % 5) < 3;
        vRect(wx, wy, 3, 3, lit ? '#ffeb3b' : '#1a2a4a');
      }
    }
    // antena no topo
    vRect(x + 11, y - 8, 2, 8, '#3a3a3a');
    vRect(x + 11, y - 12, 2, 2, '#e64949');
  }

  function drawMailbox(x, y) {
    // caixa de correio dos EUA (10x14)
    vRect(x, y + 13, 10, 1, 'rgba(0,0,0,0.3)');
    // pé
    vRect(x + 4, y + 6, 2, 8, '#3a3a3a');
    // caixa azul
    vRect(x + 1, y + 2, 8, 6, '#3a4a8a');
    vRect(x + 1, y + 2, 8, 1, '#5a6ab0');
    vRect(x, y + 1, 10, 3, '#3a4a8a');
    vRect(x, y + 1, 10, 1, '#5a6ab0');
    // detalhe vermelho
    vRect(x + 2, y + 3, 1, 1, '#e64949');
    vRect(x + 2, y + 5, 6, 1, '#5a6ab0');
    // bandeira lateral vermelha
    vRect(x + 9, y, 1, 3, '#e64949');
  }

  // ===== SPRITES AMAZÔNIA (Fase 8) =====

  function drawJaguar(x, y, frame, facing) {
    // onça pintada top-down (18x14)
    const body = '#e8b850';
    const bodyDark = '#b88a30';
    const bodyLight = '#f5d488';
    const spot = '#3a2418';
    const skin = '#a85a18';

    function pf(cx, cy, cw, ch, color) {
      const fcx = facing < 0 ? 18 - cx - cw : cx;
      vRect(x + fcx, y + cy, cw, ch, color);
    }
    const bob = frame === 1 ? -1 : 0;

    // sombra
    pf(1, 13, 16, 1, 'rgba(0,0,0,0.25)');
    // corpo
    pf(2, 4 + bob, 14, 8, body);
    pf(2, 4 + bob, 14, 1, bodyLight);
    pf(2, 11 + bob, 14, 1, bodyDark);
    // cabeça
    pf(13, 2 + bob, 5, 6, body);
    pf(13, 2 + bob, 5, 1, bodyLight);
    // orelhas pontudas
    pf(13, 0 + bob, 1, 2, body);
    pf(17, 0 + bob, 1, 2, body);
    pf(13, 0 + bob, 1, 1, spot);
    pf(17, 0 + bob, 1, 1, spot);
    // olhos amarelos brilhantes
    pf(15, 4 + bob, 1, 1, '#ffeb3b');
    pf(17, 4 + bob, 1, 1, '#ffeb3b');
    // focinho
    pf(16, 6 + bob, 2, 1, skin);
    pf(17, 7 + bob, 1, 1, '#fff');
    // bigodes
    pf(15, 5 + bob, 1, 1, spot);
    // manchas características
    pf(3, 5 + bob, 2, 1, spot);
    pf(6, 6 + bob, 1, 1, spot);
    pf(5, 8 + bob, 1, 1, spot);
    pf(8, 5 + bob, 1, 1, spot);
    pf(9, 9 + bob, 1, 1, spot);
    pf(11, 7 + bob, 2, 1, spot);
    // cauda
    pf(0, 5 + bob, 2, 3, body);
    pf(0, 5 + bob, 2, 1, bodyLight);
    // patas
    const legBob = frame === 1 ? 1 : 0;
    pf(3, 11, 2, 2 - legBob, bodyDark);
    pf(7, 11, 2, 1 + legBob, bodyDark);
    pf(11, 11, 2, 2 - legBob, bodyDark);
    pf(15, 11, 2, 1 + legBob, bodyDark);
  }

  function drawSnake(x, y, frame, facing) {
    // cobra (16x10) — corpo verde sinuoso, mortal
    const body = '#5fa86a';
    const bodyDark = '#3a7a48';
    const bodyLight = '#8ac890';
    const belly = '#d4e8a0';

    function pf(cx, cy, cw, ch, color) {
      const fcx = facing < 0 ? 16 - cx - cw : cx;
      vRect(x + fcx, y + cy, cw, ch, color);
    }
    const wave = frame === 1 ? 0 : 1;

    // sombra
    pf(1, 9, 14, 1, 'rgba(0,0,0,0.2)');
    // segmento traseiro
    pf(0, 3 + wave, 4, 4, body);
    pf(0, 3 + wave, 4, 1, bodyLight);
    pf(0, 6 + wave, 4, 1, bodyDark);
    // segmento meio (alternado)
    pf(4, 4 - wave, 4, 4, body);
    pf(4, 4 - wave, 4, 1, bodyLight);
    pf(4, 7 - wave, 4, 1, bodyDark);
    // segmento frente
    pf(8, 3 + wave, 4, 4, body);
    pf(8, 3 + wave, 4, 1, bodyLight);
    pf(8, 6 + wave, 4, 1, bodyDark);
    // cabeça
    pf(11, 2 + wave, 5, 6, body);
    pf(11, 2 + wave, 5, 1, bodyLight);
    pf(11, 7 + wave, 5, 1, bodyDark);
    // olhos
    pf(13, 3 + wave, 1, 1, '#ff0000');
    pf(13, 5 + wave, 1, 1, '#000');
    // língua bifurcada
    pf(15, 4 + wave, 2, 1, '#e64949');
    // padrão de escamas
    pf(1, 4 + wave, 1, 1, bodyDark);
    pf(5, 5 - wave, 1, 1, bodyDark);
    pf(9, 4 + wave, 1, 1, bodyDark);
  }

  function drawTreeBoss(x, y, frame, flash) {
    // ÁRVORE GIGANTE com face — boss final (60x80)
    const trunk = flash ? '#ffb088' : '#6a4828';
    const trunkDark = flash ? '#ff4444' : '#3a2818';
    const trunkLight = flash ? '#ffd4b0' : '#8a5a3a';
    const leaves = flash ? '#ff9090' : '#3a7a48';
    const leavesDark = '#1f4a1f';
    const leavesLight = '#5fc16f';
    const faceWood = '#2a1408';

    // sombra base
    vRect(x - 4, y + 78, 68, 4, 'rgba(0,0,0,0.5)');

    // raízes ao redor
    vRect(x + 6, y + 70, 8, 10, trunk);
    vRect(x + 46, y + 70, 8, 10, trunk);
    vRect(x + 18, y + 72, 6, 8, trunk);
    vRect(x + 36, y + 72, 6, 8, trunk);
    vRect(x + 6, y + 70, 1, 10, trunkLight);
    vRect(x + 46, y + 70, 1, 10, trunkLight);

    // tronco
    vRect(x + 16, y + 30, 28, 48, trunk);
    vRect(x + 16, y + 30, 28, 2, trunkLight);
    vRect(x + 16, y + 76, 28, 2, trunkDark);
    // textura
    vRect(x + 18, y + 32, 1, 44, trunkDark);
    vRect(x + 25, y + 35, 1, 40, trunkDark);
    vRect(x + 32, y + 32, 1, 44, trunkDark);
    vRect(x + 39, y + 35, 1, 40, trunkDark);

    // FACE RAIVOSA
    // olhos brancos enormes
    vRect(x + 19, y + 41, 5, 5, '#fff');
    vRect(x + 35, y + 41, 5, 5, '#fff');
    // pupilas (vermelhas sempre)
    vRect(x + 20, y + 42, 3, 3, '#ff0000');
    vRect(x + 36, y + 42, 3, 3, '#ff0000');
    vRect(x + 21, y + 43, 1, 1, '#000');
    vRect(x + 37, y + 43, 1, 1, '#000');
    // sobrancelhas grossas
    vRect(x + 18, y + 39, 7, 2, faceWood);
    vRect(x + 34, y + 39, 7, 2, faceWood);
    vRect(x + 18, y + 39, 1, 3, faceWood);
    vRect(x + 40, y + 39, 1, 3, faceWood);
    // boca grande zangada com dentes
    vRect(x + 20, y + 52, 20, 7, faceWood);
    vRect(x + 21, y + 53, 18, 5, '#1a0808');
    // dentes
    vRect(x + 22, y + 53, 2, 4, '#fff');
    vRect(x + 26, y + 53, 2, 4, '#fff');
    vRect(x + 30, y + 53, 2, 4, '#fff');
    vRect(x + 34, y + 53, 2, 4, '#fff');
    vRect(x + 38, y + 53, 1, 4, '#fff');
    // língua
    vRect(x + 27, y + 56, 6, 2, '#a82828');

    // COPA — camadas
    // camada base
    vRect(x + 2, y + 16, 56, 20, leaves);
    vRect(x - 2, y + 22, 64, 14, leaves);
    // camada meio
    vRect(x + 8, y + 4, 44, 22, leaves);
    // camada cima
    vRect(x + 14, y - 2, 32, 10, leaves);
    vRect(x + 20, y - 6, 20, 8, leaves);
    vRect(x + 24, y - 8, 12, 4, leaves);

    // brilhos
    vRect(x + 2, y + 16, 54, 2, leavesLight);
    vRect(x + 8, y + 4, 42, 2, leavesLight);
    vRect(x + 14, y - 2, 30, 2, leavesLight);
    vRect(x + 20, y - 6, 18, 2, leavesLight);

    // sombras
    vRect(x - 2, y + 34, 64, 2, leavesDark);
    vRect(x + 2, y + 32, 6, 4, leavesDark);
    vRect(x + 52, y + 32, 6, 4, leavesDark);

    // frutos vermelhos espalhados
    vRect(x + 10, y + 18, 2, 2, '#e64949');
    vRect(x + 24, y + 8, 2, 2, '#e64949');
    vRect(x + 38, y + 14, 2, 2, '#e64949');
    vRect(x + 50, y + 22, 2, 2, '#e64949');
    vRect(x + 6, y + 26, 2, 2, '#e64949');
    vRect(x + 30, y + 0, 2, 2, '#e64949');
    vRect(x + 16, y + 12, 2, 2, '#ffeb3b'); // dourada
    vRect(x + 44, y + 6, 2, 2, '#ffeb3b');
  }

  function drawJungleTree(x, y) {
    // árvore da selva (32x60) — decoração de fundo
    const trunk = '#6a4828';
    const trunkDark = '#3a2818';
    const trunkLight = '#8a5a3a';
    const leaves = '#3a7a48';
    const leavesLight = '#5fa86a';
    const leavesDark = '#1f4a1f';

    // sombra
    vRect(x + 2, y + 60, 28, 3, 'rgba(0,0,0,0.3)');
    // tronco
    vRect(x + 13, y + 30, 6, 30, trunk);
    vRect(x + 13, y + 30, 1, 30, trunkLight);
    vRect(x + 18, y + 30, 1, 30, trunkDark);
    // copa
    vRect(x + 2, y + 8, 28, 22, leaves);
    vRect(x, y + 14, 32, 16, leaves);
    vRect(x + 4, y, 24, 12, leaves);
    vRect(x + 10, y - 4, 12, 6, leaves);
    // brilho
    vRect(x + 2, y + 8, 26, 2, leavesLight);
    vRect(x + 4, y, 22, 2, leavesLight);
    vRect(x + 10, y - 4, 10, 2, leavesLight);
    // sombras
    vRect(x, y + 28, 32, 2, leavesDark);
    // frutos
    vRect(x + 8, y + 14, 2, 2, '#e64949');
    vRect(x + 22, y + 18, 2, 2, '#e64949');
    vRect(x + 14, y + 22, 2, 2, '#ffeb3b');
  }

  function drawFern(x, y) {
    // samambaia (14x10) — decoração baixa
    const green = '#3a7a48';
    const lightGreen = '#5fa86a';
    const darkGreen = '#1f4a1f';
    // folhas
    vRect(x + 6, y, 2, 4, green);
    vRect(x + 6, y, 1, 3, lightGreen);
    vRect(x + 2, y + 1, 3, 4, green);
    vRect(x + 9, y + 1, 3, 4, green);
    vRect(x, y + 4, 3, 4, green);
    vRect(x + 11, y + 4, 3, 4, green);
    vRect(x + 2, y + 6, 3, 4, green);
    vRect(x + 9, y + 6, 3, 4, green);
    // tronco central
    vRect(x + 6, y + 4, 2, 6, green);
    vRect(x + 6, y + 4, 1, 6, darkGreen);
    // brilho
    vRect(x + 2, y + 1, 1, 1, lightGreen);
    vRect(x + 9, y + 1, 1, 1, lightGreen);
  }

  function drawVines(x, y) {
    // cipó pendurado (10x36)
    const green = '#3a7a48';
    const darkGreen = '#1f4a1f';
    const lightGreen = '#5fa86a';
    const sway = Math.sin(performance.now() / 800 + x) * 1;
    // cipó principal
    vRect(x + 4 + sway, y, 2, 36, green);
    vRect(x + 4 + sway, y, 1, 36, lightGreen);
    vRect(x + 5 + sway, y, 1, 36, darkGreen);
    // folhinhas
    vRect(x + 1 + sway, y + 8, 4, 3, green);
    vRect(x + 6 + sway, y + 16, 4, 3, green);
    vRect(x + 1 + sway, y + 24, 4, 3, green);
    vRect(x + 1 + sway, y + 8, 1, 3, lightGreen);
    vRect(x + 6 + sway, y + 16, 1, 3, lightGreen);
    // florzinha rosa
    vRect(x + 7 + sway, y + 18, 2, 1, '#ff7ac6');
  }

  // ===== PROJÉTEIS (boss da árvore) =====

  function drawTreeSeed(x, y, t) {
    // semente espinhosa cuspida pela árvore (8x8)
    const r = 4;
    vRect(x - r, y - r, r*2, r*2, '#a87a00');
    vRect(x - r + 1, y - r + 1, r*2 - 2, r*2 - 2, '#d4a868');
    vRect(x - 2, y - 2, 4, 4, '#ffeb3b');
    vRect(x - 1, y - 1, 2, 2, '#fff8a0');
    // espinhos rotativos
    const sp = Math.floor(t * 12) % 4;
    if (sp === 0) { vRect(x, y - 6, 1, 2, '#5a3818'); vRect(x, y + 5, 1, 2, '#5a3818'); }
    else if (sp === 1) { vRect(x + 4, y - 3, 2, 1, '#5a3818'); vRect(x - 5, y + 3, 2, 1, '#5a3818'); }
    else if (sp === 2) { vRect(x - 1, y - 6, 1, 2, '#5a3818'); vRect(x, y + 5, 1, 2, '#5a3818'); }
    else { vRect(x - 5, y - 3, 2, 1, '#5a3818'); vRect(x + 4, y + 3, 2, 1, '#5a3818'); }
  }

  function drawRootSpike(x, y, t, warning) {
    if (t < warning) {
      // marca de aviso no chão (pulse vermelho)
      const pulse = (Math.sin(t * 16) + 1) * 0.5;
      const radius = 12 + pulse * 3;
      ctx.save();
      ctx.fillStyle = `rgba(255, 80, 80, ${0.25 + pulse * 0.25})`;
      ctx.beginPath();
      ctx.arc(ox + x * scale, oy + y * scale, radius * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff4444';
      ctx.lineWidth = Math.max(1, 2 * scale);
      ctx.stroke();
      ctx.restore();
      // X no centro
      vRect(x - 4, y, 8, 1, '#ff0000');
      vRect(x, y - 4, 1, 8, '#ff0000');
    } else {
      // raiz espinhada saiu do chão
      const grow = Math.min(1, (t - warning) * 4);
      const h = 18 * grow;
      // base
      vRect(x - 5, y - 2, 10, 4, '#5a3818');
      vRect(x - 5, y - 2, 10, 1, '#8a5a30');
      // espinho
      vRect(x - 3, y - h, 6, h, '#3a2418');
      vRect(x - 3, y - h, 1, h, '#5a3818');
      vRect(x + 2, y - h, 1, h, '#1a0808');
      // pontas
      vRect(x - 5, y - h + 2, 2, 4, '#3a2418');
      vRect(x + 3, y - h + 2, 2, 4, '#3a2418');
      vRect(x - 2, y - h - 2, 4, 4, '#3a2418');
      vRect(x - 1, y - h - 4, 2, 2, '#3a2418');
    }
  }

  function drawFallingFruit(x, y, t, life) {
    // fruta caindo do alto (8x8)
    const sway = Math.sin(t * 8) * 1;
    // sombra no chão (cresce conforme cai)
    const shadowSize = Math.max(2, 8 - life * 2);
    vRect(x - shadowSize/2, y + 16, shadowSize, 2, 'rgba(0,0,0,0.4)');
    // fruta
    vRect(x - 3 + sway, y - 3, 6, 6, '#e64949');
    vRect(x - 2 + sway, y - 2, 4, 4, '#ff7777');
    vRect(x - 1 + sway, y - 1, 1, 1, '#fff');
    // talo verde
    vRect(x + sway - 1, y - 5, 2, 2, '#3a7a48');
    vRect(x + sway, y - 6, 1, 1, '#5fa86a');
    // folha pequena
    vRect(x + sway + 1, y - 5, 2, 1, '#3a7a48');
  }

  function drawPizza(x, y, frame, facing) {
    // pizza-monstro caminhante (16x14)
    const dough = '#e8b078';
    const doughDark = '#a8703a';
    const sauce = '#c83a2a';
    const sauceDark = '#8a1a18';
    const cheese = '#ffeb3b';
    const cheeseLight = '#fff8a0';
    const pepperoni = '#a82828';
    const pepperoniDark = '#5a1010';

    function pf(cx, cy, cw, ch, color) {
      const fcx = facing < 0 ? 16 - cx - cw : cx;
      vRect(x + fcx, y + cy, cw, ch, color);
    }

    const bob = frame === 1 ? -1 : 0;

    // borda da massa (crosta)
    pf(1, 1 + bob, 14, 2, dough);
    pf(0, 2 + bob, 16, 2, dough);
    pf(0, 4 + bob, 16, 7, dough);
    pf(1, 11 + bob, 14, 1, doughDark);
    pf(0, 3 + bob, 16, 1, doughDark);
    pf(0, 2 + bob, 1, 8, doughDark);
    pf(15, 2 + bob, 1, 8, doughDark);

    // molho de tomate
    pf(2, 4 + bob, 12, 6, sauce);
    pf(2, 9 + bob, 12, 1, sauceDark);
    pf(3, 3 + bob, 10, 1, sauce);

    // queijo derretido (manchas)
    pf(3, 5 + bob, 3, 2, cheese);
    pf(9, 4 + bob, 3, 2, cheese);
    pf(4, 8 + bob, 2, 1, cheese);
    pf(10, 8 + bob, 3, 1, cheese);
    pf(3, 5 + bob, 1, 1, cheeseLight);
    pf(9, 4 + bob, 1, 1, cheeseLight);

    // pepperoni
    pf(5, 6 + bob, 2, 2, pepperoni);
    pf(11, 6 + bob, 2, 2, pepperoni);
    pf(5, 7 + bob, 1, 1, pepperoniDark);
    pf(11, 7 + bob, 1, 1, pepperoniDark);

    // olhos (fofos, em cima do queijo)
    pf(5, 5 + bob, 1, 1, '#fff');
    pf(10, 5 + bob, 1, 1, '#fff');
    pf(5, 5 + bob, 1, 1, '#000');
    pf(10, 5 + bob, 1, 1, '#000');

    // sorrisinho
    pf(6, 9 + bob, 4, 1, '#3a0808');
    pf(6, 8 + bob, 1, 1, '#3a0808');
    pf(9, 8 + bob, 1, 1, '#3a0808');

    // perninhas alternadas
    const legBob = frame === 1 ? 1 : 0;
    pf(4, 12, 2, 2 - legBob, doughDark);
    pf(10, 12, 2, 2 - (1 - legBob), doughDark);
    pf(3, 13, 3, 1, '#3a2418');
    pf(10, 13, 3, 1, '#3a2418');
  }

  function drawCypress(x, y) {
    // cipreste italiano (tall slim cone, 12x50)
    const dark = '#1f4a1f';
    const mid = '#2f6a2f';
    const light = '#4a8a4a';

    // sombra base
    vRect(x, y + 50, 12, 2, 'rgba(0,0,0,0.25)');
    // tronco
    vRect(x + 5, y + 44, 2, 8, '#5a3a1a');
    // forma cônica (camadas que vão estreitando)
    vRect(x + 1, y + 36, 10, 10, dark);
    vRect(x + 2, y + 28, 8, 10, dark);
    vRect(x + 3, y + 20, 6, 10, dark);
    vRect(x + 4, y + 12, 4, 10, dark);
    vRect(x + 4, y + 6, 4, 8, dark);
    vRect(x + 5, y + 2, 2, 6, dark);
    vRect(x + 5, y, 2, 2, dark);
    // luz no lado esquerdo
    vRect(x + 1, y + 36, 1, 10, mid);
    vRect(x + 2, y + 28, 1, 8, mid);
    vRect(x + 3, y + 20, 1, 8, mid);
    vRect(x + 4, y + 12, 1, 8, mid);
    vRect(x + 4, y + 6, 1, 6, mid);
    // highlights ocasionais
    vRect(x + 3, y + 30, 1, 1, light);
    vRect(x + 5, y + 18, 1, 1, light);
    vRect(x + 6, y + 10, 1, 1, light);
    // sombra direita
    vRect(x + 9, y + 36, 1, 10, '#0f3010');
    vRect(x + 8, y + 28, 1, 8, '#0f3010');
    vRect(x + 7, y + 20, 1, 8, '#0f3010');
  }

  function drawGrapes(x, y) {
    // cacho de uvas pendurado (16x24)
    // poste/estaca
    vRect(x + 7, y, 2, 14, '#5a3a1a');
    // suporte horizontal
    vRect(x + 2, y + 4, 12, 1, '#5a3a1a');
    // folha verde
    vRect(x + 1, y + 5, 5, 4, '#5a8044');
    vRect(x + 1, y + 5, 5, 1, '#7aa860');
    vRect(x + 2, y + 9, 3, 1, '#3a5a28');
    // cacho de uvas (triângulo de bolinhas roxas)
    const grape = '#7a3aa8';
    const grapeLight = '#a86ad8';
    const grapeDark = '#3a1a5a';
    // fileira 1 (topo, larga)
    vRect(x + 3, y + 10, 3, 3, grape);
    vRect(x + 6, y + 10, 3, 3, grape);
    vRect(x + 9, y + 10, 3, 3, grape);
    // fileira 2
    vRect(x + 4, y + 13, 3, 3, grape);
    vRect(x + 7, y + 13, 3, 3, grape);
    vRect(x + 10, y + 13, 2, 3, grape);
    // fileira 3
    vRect(x + 5, y + 16, 3, 3, grape);
    vRect(x + 8, y + 16, 3, 3, grape);
    // fileira 4 (ponta)
    vRect(x + 6, y + 19, 3, 3, grape);
    // brilhos
    vRect(x + 4, y + 10, 1, 1, grapeLight);
    vRect(x + 7, y + 10, 1, 1, grapeLight);
    vRect(x + 10, y + 10, 1, 1, grapeLight);
    vRect(x + 5, y + 13, 1, 1, grapeLight);
    vRect(x + 8, y + 13, 1, 1, grapeLight);
    vRect(x + 6, y + 16, 1, 1, grapeLight);
    // sombras
    vRect(x + 5, y + 12, 1, 1, grapeDark);
    vRect(x + 8, y + 12, 1, 1, grapeDark);
    vRect(x + 11, y + 12, 1, 1, grapeDark);
    vRect(x + 6, y + 15, 1, 1, grapeDark);
    vRect(x + 9, y + 15, 1, 1, grapeDark);
    vRect(x + 7, y + 18, 1, 1, grapeDark);
  }

  function drawPisaTower(x, y) {
    // Torre de Pisa inclinada (decoração GOAL)
    const stone = '#f0e8d0';
    const stoneLight = '#fff8e0';
    const stoneDark = '#a89868';
    const shadow = '#604838';

    // sombra base
    vRect(x - 14, y - 2, 90, 4, 'rgba(0,0,0,0.35)');

    // base
    vRect(x - 8, y - 12, 60, 14, stone);
    vRect(x - 8, y - 12, 60, 2, stoneLight);
    vRect(x - 8, y - 2, 60, 2, stoneDark);

    // a torre é cilíndrica em "andares" — desenhamos cada andar levemente deslocado
    // pra simular a inclinação
    // 7 andares de cima pra baixo (com inclinação leve pra direita conforme sobe)
    const lean = 0.4; // pixels por andar
    const levels = [
      { y: -22, w: 36, x: 0  },
      { y: -32, w: 36, x: 0  },
      { y: -42, w: 36, x: 1  },
      { y: -52, w: 36, x: 1  },
      { y: -62, w: 36, x: 2  },
      { y: -72, w: 36, x: 2  },
    ];

    for (let i = 0; i < levels.length; i++) {
      const L = levels[i];
      const lx = x + 4 + L.x;
      const ly = y + L.y;
      vRect(lx, ly, L.w, 10, stone);
      vRect(lx, ly, L.w, 2, stoneLight);
      vRect(lx, ly + 8, L.w, 1, stoneDark);
      // colunatas (pequenos arcos)
      for (let c = 0; c < 6; c++) {
        vRect(lx + 2 + c * 6, ly + 3, 1, 5, shadow);
        vRect(lx + 4 + c * 6, ly + 3, 2, 5, stoneDark);
      }
    }

    // topo (campanário)
    const topX = x + 6 + 3;
    const topY = y - 84;
    vRect(topX, topY, 32, 12, stone);
    vRect(topX, topY, 32, 2, stoneLight);
    vRect(topX + 4, topY + 3, 24, 7, shadow);
    vRect(topX + 8, topY + 4, 16, 5, '#3a2418');
    // sino (preto, pequeno)
    vRect(topX + 14, topY + 5, 4, 4, '#1a1a1a');
    vRect(topX + 15, topY + 9, 2, 1, '#1a1a1a');

    // bandeira italiana no topo
    vRect(topX + 18, topY - 18, 2, 20, '#5a3a1a');
    vRect(topX + 20, topY - 18, 4, 8, '#5fc16f');
    vRect(topX + 24, topY - 18, 4, 8, '#ffffff');
    vRect(topX + 28, topY - 18, 4, 8, '#e64949');
  }

  function drawColumn(x, y) {
    // coluna grega vertical (16x60)
    // base
    vRect(x - 3, y + 56, 22, 4, '#d8d0c0');
    vRect(x - 1, y + 52, 18, 4, '#e8e0d0');
    // fuste
    vRect(x + 2, y + 6, 12, 46, '#f5efe0');
    // estrias
    vRect(x + 4, y + 8, 1, 44, '#d4c8a8');
    vRect(x + 7, y + 8, 1, 44, '#d4c8a8');
    vRect(x + 10, y + 8, 1, 44, '#d4c8a8');
    // capitel
    vRect(x - 1, y, 18, 4, '#e8e0d0');
    vRect(x - 3, y + 4, 22, 4, '#d8d0c0');
  }

  function drawOlive(x, y) {
    // tronco
    vRect(x + 6, y + 18, 4, 22, '#6a4a30');
    vRect(x + 7, y + 18, 1, 22, '#5a3a20');
    // copa
    vCircle(x + 8, y + 14, 12, '#8aa07a');
    vCircle(x + 4, y + 10, 8, '#8aa07a');
    vCircle(x + 12, y + 10, 8, '#8aa07a');
    vCircle(x + 8, y + 8, 6, '#a8b890');
    // azeitonas
    vCircle(x + 6, y + 12, 1.5, '#3a2a4a');
    vCircle(x + 11, y + 14, 1.5, '#3a2a4a');
    vCircle(x + 8, y + 18, 1.5, '#3a2a4a');
  }

  function drawTemple(x, y) {
    // templo grego como goal
    // base
    vRect(x - 4, y + 52, 60, 6, '#d8d0c0');
    vRect(x - 2, y + 48, 56, 4, '#e8e0d0');
    // 4 colunas
    for (let i = 0; i < 4; i++) {
      const cx = x + 4 + i * 14;
      vRect(cx, y + 14, 8, 34, '#f5efe0');
      vRect(cx + 2, y + 14, 1, 34, '#d4c8a8');
      vRect(cx, y + 12, 8, 2, '#e8e0d0');
    }
    // arquitrave
    vRect(x - 2, y + 6, 56, 6, '#e8e0d0');
    vRect(x - 4, y + 4, 60, 2, '#d8d0c0');
    // frontão triangular
    ctx.fillStyle = '#f5efe0';
    ctx.beginPath();
    ctx.moveTo(ox + (x - 2) * scale, oy + (y + 6) * scale);
    ctx.lineTo(ox + (x + 26) * scale, oy + (y - 14) * scale);
    ctx.lineTo(ox + (x + 54) * scale, oy + (y + 6) * scale);
    ctx.closePath();
    ctx.fill();
    // bandeira em cima
    vRect(x + 25, y - 30, 2, 18, '#5a3a1a');
    vRect(x + 27, y - 30, 12, 8, '#46d36a');
    vRect(x + 27, y - 28, 12, 1, '#1f7a3a');
    vText('★', x + 33, y - 25, 8, '#fff', { bold: true });
  }

  function drawHeart(x, y, size) {
    const px = size / 8;
    function p(cx, cy, cw, ch, color) { vRect(x + cx*px, y + cy*px, cw*px, ch*px, color); }
    p(1,1,2,1,'#ff4466'); p(5,1,2,1,'#ff4466');
    p(0,2,8,2,'#ff4466');
    p(1,4,6,1,'#ff4466');
    p(2,5,4,1,'#ff4466');
    p(3,6,2,1,'#ff4466');
    p(1,2,1,1,'#ffaabb');
    p(5,1,1,1,'#ffaabb');
  }

  function drawCoin(x, y, frame) {
    const r = 4 + (frame % 2 === 0 ? 0 : -0.5);
    vCircle(x + 5, y + 5, 5, '#ffeb3b');
    vCircle(x + 5, y + 5, r, '#ffd24a');
    vText('$', x + 5, y + 6, 7, '#a87a00', { bold: true });
  }

  function drawStarPickup(x, y, frame) {
    const px = 1.4;
    const offset = Math.sin(frame * 0.5) * 1;
    const cx = x + 5, cy = y + 5 + offset;
    function p(dx, dy, w, h, color) { vRect(cx + dx*px, cy + dy*px, w*px, h*px, color); }
    p(0, -3, 1, 1, '#fff');
    p(-1, -2, 3, 1, '#ffeb3b');
    p(-3, -1, 7, 2, '#ffeb3b');
    p(-2, 1, 5, 1, '#ffeb3b');
    p(-3, 2, 7, 1, '#ffd24a');
    p(-2, 3, 2, 2, '#ffd24a');
    p(1, 3, 2, 2, '#ffd24a');
  }

  function drawBolt(x, y, frame) {
    const flicker = frame % 4 < 2 ? '#fff8c0' : '#ffeb3b';
    vRect(x + 5, y, 3, 4, flicker);
    vRect(x + 3, y + 4, 5, 2, flicker);
    vRect(x + 1, y + 6, 7, 2, flicker);
    vRect(x + 4, y + 8, 4, 3, flicker);
    vRect(x + 2, y + 11, 4, 2, flicker);
    vRect(x, y + 13, 3, 2, flicker);
  }

  function drawStarSmall(x, y, size, color) {
    const px = size / 8;
    const c = color || '#ffeb3b';
    vRect(x + 3*px, y + 0*px, 2*px, 1*px, c);
    vRect(x + 2*px, y + 1*px, 4*px, 1*px, c);
    vRect(x + 0*px, y + 2*px, 8*px, 2*px, c);
    vRect(x + 1*px, y + 4*px, 6*px, 1*px, c);
    vRect(x + 2*px, y + 5*px, 4*px, 1*px, c);
    vRect(x + 1*px, y + 6*px, 2*px, 2*px, c);
    vRect(x + 5*px, y + 6*px, 2*px, 2*px, c);
  }

  // ===== UI BUTTONS =====
  function pushButton(x, y, w, h, label, color, onClick, opts) {
    opts = opts || {};
    const disabled = !!opts.disabled;
    activeUiButtons.push({ x, y, w, h, onClick: disabled ? () => playLocked() : onClick });
    vRect(x + 3, y + 3, w, h, '#000');
    vRect(x, y, w, h, disabled ? '#555' : color);
    vRect(x, y, w, 2, 'rgba(255,255,255,0.3)');
    vStroke(x, y, w, h, '#fff', 2);
    vText(label, x + w/2, y + h/2, opts.size || 12, disabled ? '#aaa' : '#fff', { bold: true });
  }

  // ===== STATE =====
  const State = { TITLE: 'title', SELECT: 'select', MAP: 'map', GAME: 'game', WIN: 'win', GAMEOVER: 'gameover', CREDITS: 'credits' };
  let state = State.TITLE;
  let selectedCharacter = save.character || null;
  let session = null;
  let timeAccum = 0;

  // ===== GAME SESSION =====
  function startPhase(phaseId) {
    const data = window.PHASE_DATA && window.PHASE_DATA[phaseId];
    if (!data) {
      // fase ainda não construída: placeholder
      session = { phaseId, placeholder: true };
      state = State.GAME;
      return;
    }
    const charDef = characters.find(c => c.id === selectedCharacter) || characters[0];

    session = {
      phaseId,
      placeholder: false,
      data,
      charDef,
      cameraX: 0,
      cameraY: 0,
      time: 0,
      animFrame: 0,
      coinsCollected: 0,
      won: false, dead: false, deathTimer: 0, winTimer: 0,
      particles: [],
      projectiles: [],
      shake: 0,
      alertCount: 0,
      // player
      player: (function () {
        const baseHp = 5 + (save.maxHpBonus || 0);
        return {
        x: data.player.x, y: data.player.y,
        w: 12, h: 20,
        vx: 0, vy: 0,
        hp: baseHp, maxHp: baseHp,
        facing: 1,
        facingDir: 'down',   // usado no top-down (up/down/left/right)
        grounded: false,
        coyote: 0,
        jumpsUsed: 0,
        invuln: 1.0,         // pequena imunidade no início
        starTime: 0,
        speedTime: 0,
        dashTime: 0, dashCooldown: 0,
        dashDx: 1, dashDy: 0,
        shieldTime: 0, shieldCooldown: 0,
        chargeTime: 0,
        attackTime: 0, attackCooldown: 0,
        char: charDef,
        };
      })(),
      // entidades (cópias mutáveis)
      enemies: (data.enemies || []).map(e => ({
        ...e,
        ox: e.x, oy: e.y,
        vx: e.type === 'satyr' ? 0.6 : (e.type === 'harpy' ? 0.7 : 0),
        vy: 0,
        dead: false,
        deathTimer: 0,
        jumpTimer: 1 + Math.random(),
        anim: 0,
        t: 0,
        facing: e.facing || 1,
        awake: e.type === 'statue' ? false : true,
        wakeTime: 0,
      })),
      pickups: (data.pickups || []).map(p => {
        // heartContainer já coletado em outra sessão não respawna
        const collected = (p.type === 'heartContainer'
                           && save.heartContainers
                           && save.heartContainers[phaseId]);
        return { ...p, taken: !!collected, anim: 0 };
      }),
      goal: data.goal,
      platforms: data.platforms || [],
      walls: data.walls || [],
      decorations: data.decorations || [],
      // puzzle/Goof-Troop: portas, switches e plataformas escondidas
      doors: (data.doors || []).map(d => ({ ...d, open: false })),
      switches: (data.switches || []).map(s => ({ ...s, pressed: false })),
      hiddenPlatforms: (data.hiddenPlatforms || []).map(h => ({ ...h, revealed: false })),
      sessionKeys: {},
    };
    state = State.GAME;
    timeAccum = 0;
    playSelect();
  }

  function restartPhase() {
    if (!session) return;
    startPhase(session.phaseId);
  }

  // ===== UPDATE =====
  function updateSession(dt) {
    if (!session || session.placeholder) return;
    const s = session;
    s.time += dt;
    s.animFrame = Math.floor(s.time * 8);
    if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 30);

    if (s.dead) {
      s.deathTimer += dt;
      // câmera continua, player cai pra fora
      s.player.vy += GRAVITY;
      s.player.y += s.player.vy;
      if (s.deathTimer > 1.6) {
        state = State.GAMEOVER;
      }
      return;
    }
    if (s.won) {
      s.winTimer += dt;
      if (s.winTimer > 1.6) {
        // calcula estrelas
        const hpRatio = s.player.hp / s.player.maxHp;
        let stars = 1;
        if (hpRatio >= 0.95) stars = 3;
        else if (hpRatio >= 0.55) stars = 2;
        const prev = save.stars[s.phaseId] || 0;
        if (stars > prev) save.stars[s.phaseId] = stars;
        if (s.phaseId < phases.length && save.unlockedPhase < s.phaseId + 1) save.unlockedPhase = s.phaseId + 1;
        save.coins = (save.coins || 0) + s.coinsCollected;
        saveGame();
        state = State.WIN;
      }
      return;
    }

    if (s.data.type === 'topdown') {
      updatePlayerTopdown(dt);
      updateEnemiesTopdown(dt);
      updatePickups(dt);
      updateParticles(dt);
      updateProjectiles(dt);

      // Câmera 2D segue player no centro da tela
      const targetCamX = Math.max(0, Math.min(s.data.width  - VW, s.player.x - VW/2));
      const targetCamY = Math.max(0, Math.min(s.data.height - VH, s.player.y - VH/2));
      s.cameraX += (targetCamX - s.cameraX) * Math.min(1, dt * 6);
      s.cameraY += (targetCamY - s.cameraY) * Math.min(1, dt * 6);

      // goal de área (fases não-boss): chegar no retângulo do goal = vitória
      const g = s.goal;
      if (g && g.type === 'area' && g.x !== undefined) {
        if (rectOverlap(s.player.x, s.player.y, s.player.w, s.player.h, g.x, g.y, g.w, g.h)) {
          s.won = true;
          s.winTimer = 0;
          playWin();
        }
      }
      return;
    }

    updatePlayer(dt);
    updateEnemies(dt);
    updatePickups(dt);
    updateParticles(dt);

    // Câmera segue player (platformer: só horizontal)
    const targetCam = Math.max(0, Math.min(s.data.width - VW, s.player.x - VW * 0.4));
    s.cameraX += (targetCam - s.cameraX) * Math.min(1, dt * 6);

    // Verifica chegada no goal (pulamos se for boss-fight: vitória vem da morte do boss)
    const goal = s.goal;
    if (goal.type !== 'boss' && goal.x !== undefined &&
        s.player.x + s.player.w > goal.x && s.player.x < goal.x + 30 &&
        s.player.y + s.player.h > goal.y - 20 && s.player.y < goal.y + 50) {
      s.won = true;
      s.winTimer = 0;
      playWin();
    }

    // Cair em buraco
    if (s.player.y > VH + 40) {
      s.player.hp = 0;
      triggerDeath();
    }
  }

  function triggerDeath() {
    const s = session;
    if (s.dead) return;
    s.dead = true;
    s.deathTimer = 0;
    s.player.vy = -6;
    s.player.vx = 0;
    s.shake = 1;
    playLose();
  }

  function damagePlayer(amount) {
    const s = session;
    const p = s.player;
    if (p.invuln > 0 || p.shieldTime > 0 || p.starTime > 0 || p.dashTime > 0) return;
    p.hp -= amount;
    p.invuln = 1.2;
    s.shake = 1;
    if (p.hp <= 0) {
      p.hp = 0;
      triggerDeath();
    } else {
      playHurt();
    }
  }

  function updatePlayer(dt) {
    const s = session;
    const p = s.player;

    // timers
    if (p.invuln > 0) p.invuln -= dt;
    if (p.starTime > 0) p.starTime -= dt;
    if (p.speedTime > 0) p.speedTime -= dt;
    if (p.dashTime > 0) p.dashTime -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.shieldTime > 0) p.shieldTime -= dt;
    if (p.shieldCooldown > 0) p.shieldCooldown -= dt;
    if (p.attackTime > 0) p.attackTime -= dt;
    if (p.attackCooldown > 0) p.attackCooldown -= dt;

    // input horizontal
    let speed = RUN_SPEED * (p.speedTime > 0 ? 1.7 : 1);
    if (p.dashTime > 0) speed = 4.5;
    let ax = 0;
    if (inputHeld('left'))  { ax -= speed; p.facing = -1; }
    if (inputHeld('right')) { ax += speed; p.facing = 1; }

    if (p.dashTime > 0) {
      p.vx = p.facing * 4.5;
    } else {
      if (ax !== 0) p.vx = ax;
      else p.vx *= FRICTION;
      if (Math.abs(p.vx) < 0.05) p.vx = 0;
    }

    // pulo
    if (inputPressed('jump')) {
      if (p.grounded || p.coyote > 0) {
        p.vy = JUMP_VY;
        p.grounded = false;
        p.coyote = 0;
        p.jumpsUsed = 1;
        playJump();
      } else if (p.char.id === 'cori' && p.jumpsUsed < 2) {
        p.vy = JUMP_VY * 0.92;
        p.jumpsUsed = 2;
        playJump();
      }
    }

    // gravidade
    p.vy += GRAVITY;
    if (p.vy > 9) p.vy = 9;

    // poder especial
    if (inputPressed('power')) {
      if (p.char.id === 'flux' && p.dashCooldown <= 0) {
        p.dashTime = 0.28;
        p.dashCooldown = 2.2;
        p.invuln = Math.max(p.invuln, 0.28);
        playPowerup();
      } else if (p.char.id === 'lila' && p.shieldCooldown <= 0) {
        p.shieldTime = 4.0;
        p.shieldCooldown = 12.0;
        playPowerup();
      } else if (p.char.id === 'cori' && p.jumpsUsed < 2) {
        // pulo duplo extra também via tecla X
        p.vy = JUMP_VY * 0.92;
        p.jumpsUsed = 2;
        playJump();
      } else if (p.char.id === 'lucas' && p.attackCooldown <= 0) {
        // ataque carregado também via X
        p.attackTime = 0.25;
        p.attackCooldown = 0.4;
        p.lastAttackPower = 1.6;
        playAttack();
      }
    }

    // ataque
    if (inputPressed('attack') && p.attackCooldown <= 0 && p.attackTime <= 0) {
      if (p.char.id === 'lucas') {
        p.chargeTime = 0;
      }
      p.attackTime = 0.25;
      p.attackCooldown = 0.35;
      p.lastAttackPower = 1.0;
      playAttack();
    }
    if (p.char.id === 'lucas' && inputHeld('attack')) {
      p.chargeTime += dt;
    } else {
      p.chargeTime = 0;
    }

    // movimento + colisão (separado por eixo)
    moveAxis(p, p.vx, 0);
    const wasGrounded = p.grounded;
    p.grounded = false;
    moveAxis(p, 0, p.vy);

    if (p.grounded) { p.coyote = 0.12; p.jumpsUsed = 0; p.vy = 0; }
    else if (wasGrounded) p.coyote = 0.12;
    if (p.coyote > 0) p.coyote -= dt;

    // limites do mundo
    if (p.x < 0) { p.x = 0; p.vx = 0; }
    if (p.x + p.w > s.data.width) { p.x = s.data.width - p.w; p.vx = 0; }

    // ataque do player atinge inimigos NA FRENTE (mesmo sem encostar)
    if (p.attackTime > 0) {
      const reach = 22;
      const ax = p.facing > 0 ? p.x + p.w - 2 : p.x - reach + 2;
      const ay = p.y + 2;
      const aw = reach;
      const ah = p.h - 4;
      for (const e of s.enemies) {
        if (e.dead) continue;
        if (e.type === 'statue' && !e.awake) continue; // estátua dormindo é só decoração
        if (!rectOverlap(ax, ay, aw, ah, e.x, e.y, enemyWidth(e), enemyHeight(e))) continue;
        if (e.type === 'boss') {
          if ((e.hitTimer || 0) <= 0) {
            e.hp -= (p.lastAttackPower || 1);
            e.hitTimer = 0.3;
            e.flashTime = 0.3;
            const bdx = (e.x + enemyWidth(e)/2) - (p.x + p.w/2);
            const bdy = (e.y + enemyHeight(e)/2) - (p.y + p.h/2);
            const mag = Math.sqrt(bdx*bdx + bdy*bdy) || 1;
            e.knockX = (bdx/mag) * 5;
            e.knockY = (bdy/mag) * 3;
            s.shake = Math.max(s.shake, 0.5);
            if (e.hp <= 0) {
              e.dead = true; e.deathTimer = 0;
              spawnPoof(e.x + enemyWidth(e)/2, e.y + enemyHeight(e)/2);
              spawnPoof(e.x + 6, e.y + 6);
              spawnPoof(e.x + enemyWidth(e) - 6, e.y + 6);
              s.won = true; s.winTimer = 0;
              playWin();
            } else {
              playStomp();
            }
          }
        } else {
          e.dead = true;
          e.deathTimer = 0;
          playStomp();
          spawnPoof(e.x + enemyWidth(e)/2, e.y + enemyHeight(e)/2);
        }
      }
    }

    // colisão com inimigos (stomp ou dano por toque)
    for (const e of s.enemies) {
      if (e.dead) continue;
      if (e.type === 'statue' && !e.awake) continue; // pedra inerte não machuca
      const ew = enemyWidth(e), eh = enemyHeight(e);
      if (!rectOverlap(p.x, p.y, p.w, p.h, e.x, e.y, ew, eh)) continue;
      if (e.type === 'boss') {
        // boss não pode ser pulado em cima, só ataque + estrela/dash
        if (p.starTime > 0 || p.dashTime > 0) {
          if ((e.hitTimer || 0) <= 0) {
            e.hp -= 1;
            e.hitTimer = 0.4;
            e.flashTime = 0.3;
            playStomp();
            if (e.hp <= 0) {
              e.dead = true; e.deathTimer = 0;
              spawnPoof(e.x + ew/2, e.y + eh/2);
              s.won = true; s.winTimer = 0;
              playWin();
            }
          }
        } else {
          damagePlayer(1);
        }
        continue;
      }
      const stompable = (e.type === 'satyr' || e.type === 'statue' || e.type === 'pizza' || e.type === 'redVest');
      if (stompable && p.vy > 1.5 && p.y + p.h - p.vy <= e.y + 2) {
        // pulou em cima
        e.dead = true;
        e.deathTimer = 0;
        p.vy = JUMP_VY * 0.6;
        p.jumpsUsed = 0;
        playStomp();
        spawnPoof(e.x + ew/2, e.y);
      } else if (p.starTime > 0 || p.dashTime > 0) {
        // estrela ou dash matam por toque
        e.dead = true;
        e.deathTimer = 0;
        spawnPoof(e.x + ew/2, e.y + eh/2);
      } else {
        damagePlayer(1);
      }
    }

    // colisão com pickups
    for (const k of s.pickups) {
      if (k.taken) continue;
      if (rectOverlap(p.x, p.y, p.w, p.h, k.x - 2, k.y - 2, 14, 14)) {
        collectPickup(k);
      }
    }

    // ===== PUZZLES: switches + portas + plataformas escondidas =====
    // pisar em switch ativa
    for (const sw of (s.switches || [])) {
      if (sw.pressed) continue;
      if (rectOverlap(p.x, p.y + p.h - 8, p.w, 10, sw.x - 2, sw.y - 4, 18, 16)) {
        sw.pressed = true;
        s.shake = Math.max(s.shake, 0.4);
        playPowerup();
        playSelect();
        spawnSparkle(sw.x + 7, sw.y);
      }
    }
    // atualiza portas: abrem quando o requirement é satisfeito
    for (const d of (s.doors || [])) {
      if (d.open) continue;
      if (!d.requires) continue;
      // switch ativado?
      const swMatch = (s.switches || []).find(sw => sw.id === d.requires);
      if (swMatch && swMatch.pressed) { d.open = true; playSelect(); continue; }
      // chave coletada?
      if (s.sessionKeys && s.sessionKeys[d.requires]) { d.open = true; playSelect(); continue; }
    }
    // atualiza plataformas escondidas: aparecem quando switch ativado
    for (const hp of (s.hiddenPlatforms || [])) {
      if (hp.revealed) continue;
      if (!hp.requires) continue;
      const swMatch = (s.switches || []).find(sw => sw.id === hp.requires);
      if (swMatch && swMatch.pressed) hp.revealed = true;
    }
  }

  function collectPickup(k) {
    const s = session;
    const p = s.player;
    k.taken = true;
    if (k.type === 'coin') {
      s.coinsCollected += 1;
      if (s.coinsCollected % 100 === 0) {
        p.maxHp += 1; p.hp = Math.min(p.hp + 2, p.maxHp);
      }
      playCoin();
      spawnSparkle(k.x + 5, k.y + 5);
    } else if (k.type === 'heart') {
      p.hp = Math.min(p.maxHp, p.hp + 1);
      playPowerup();
      spawnSparkle(k.x + 5, k.y + 5);
    } else if (k.type === 'star') {
      p.starTime = 5.0;
      playPowerup();
      spawnSparkle(k.x + 5, k.y + 5);
    } else if (k.type === 'bolt') {
      p.speedTime = 10.0;
      playPowerup();
      spawnSparkle(k.x + 5, k.y + 5);
    } else if (k.type === 'key') {
      // chave: guarda no estado da sessão; abre portas com mesmo requires
      s.sessionKeys = s.sessionKeys || {};
      s.sessionKeys[k.id || 'default'] = true;
      playPowerup();
      playCoin();
      spawnSparkle(k.x + 5, k.y + 5);
    } else if (k.type === 'heartContainer') {
      // upgrade PERMANENTE: +1 max HP que persiste entre fases
      save.maxHpBonus = (save.maxHpBonus || 0) + 1;
      save.heartContainers = save.heartContainers || {};
      save.heartContainers[s.phaseId] = true;
      saveGame();
      p.maxHp += 1;
      p.hp = p.maxHp; // cura cheia + a nova
      playPowerup();
      playSelect();
      spawnSparkle(k.x + 5, k.y);
      spawnSparkle(k.x, k.y + 5);
      spawnSparkle(k.x + 10, k.y + 5);
      spawnSparkle(k.x + 5, k.y + 10);
      spawnSparkle(k.x + 5, k.y + 5);
    }
  }

  function rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  // colisão AABB com plataformas (movendo num eixo)
  function moveAxis(p, dx, dy) {
    const s = session;
    p.x += dx;
    p.y += dy;
    // plataformas normais
    for (const pl of s.platforms) {
      const [px, py, pw, ph] = pl;
      if (rectOverlap(p.x, p.y, p.w, p.h, px, py, pw, ph)) {
        if (dx > 0) { p.x = px - p.w; p.vx = 0; }
        else if (dx < 0) { p.x = px + pw; p.vx = 0; }
        else if (dy > 0) { p.y = py - p.h; p.vy = 0; p.grounded = true; }
        else if (dy < 0) { p.y = py + ph; p.vy = 0; }
      }
    }
    // portas fechadas (bloqueiam como paredes)
    for (const d of (s.doors || [])) {
      if (d.open) continue;
      if (rectOverlap(p.x, p.y, p.w, p.h, d.x, d.y, d.w, d.h)) {
        if (dx > 0) { p.x = d.x - p.w; p.vx = 0; }
        else if (dx < 0) { p.x = d.x + d.w; p.vx = 0; }
        else if (dy > 0) { p.y = d.y - p.h; p.vy = 0; p.grounded = true; }
        else if (dy < 0) { p.y = d.y + d.h; p.vy = 0; }
      }
    }
    // plataformas escondidas reveladas (agem como plataformas)
    for (const hp of (s.hiddenPlatforms || [])) {
      if (!hp.revealed) continue;
      if (rectOverlap(p.x, p.y, p.w, p.h, hp.x, hp.y, hp.w, hp.h)) {
        if (dx > 0) { p.x = hp.x - p.w; p.vx = 0; }
        else if (dx < 0) { p.x = hp.x + hp.w; p.vx = 0; }
        else if (dy > 0) { p.y = hp.y - p.h; p.vy = 0; p.grounded = true; }
        else if (dy < 0) { p.y = hp.y + hp.h; p.vy = 0; }
      }
    }
  }

  function enemyWidth(e) {
    if (e.type === 'satyr')    return 14;
    if (e.type === 'harpy')    return 22;
    if (e.type === 'statue')   return 16;
    if (e.type === 'sombrero') return 14;
    if (e.type === 'pinata')   return 16;
    if (e.type === 'pizza')    return 16;
    if (e.type === 'dragon')   return 24;
    if (e.type === 'guard')    return 14;
    if (e.type === 'redVest')  return 14;
    if (e.type === 'jaguar')   return 18;
    if (e.type === 'snake')    return 16;
    if (e.type === 'boss') {
      if (e.boss === 'dragon') return 40;
      if (e.boss === 'tree')   return 60;
      return 28;
    }
    return 16;
  }
  function enemyHeight(e) {
    if (e.type === 'satyr')    return 18;
    if (e.type === 'harpy')    return 14;
    if (e.type === 'statue')   return 24;
    if (e.type === 'sombrero') return 18;
    if (e.type === 'pinata')   return 14;
    if (e.type === 'pizza')    return 14;
    if (e.type === 'dragon')   return 14;
    if (e.type === 'guard')    return 22;
    if (e.type === 'redVest')  return 18;
    if (e.type === 'jaguar')   return 14;
    if (e.type === 'snake')    return 10;
    if (e.type === 'boss') {
      if (e.boss === 'dragon') return 20;
      if (e.boss === 'tree')   return 80;
      return 32;
    }
    return 18;
  }

  function updateEnemies(dt) {
    const s = session;
    for (const e of s.enemies) {
      if (e.dead) {
        e.deathTimer += dt;
        e.vy = (e.vy || 0) + GRAVITY * 0.5;
        e.y += e.vy;
        e.x += (e.facing || 0) * 0.5;
        continue;
      }
      e.anim = Math.floor(s.time * 6);
      if (e.type === 'satyr') {
        e.vy += GRAVITY;
        // caminha + pula periodicamente
        e.jumpTimer -= dt;
        if (e.jumpTimer <= 0 && isOnGround(e)) {
          e.vy = -4.2;
          e.jumpTimer = 1.5 + Math.random() * 0.8;
        }
        e.x += e.vx;
        if (e.x < e.rangeMin) { e.x = e.rangeMin; e.vx = Math.abs(e.vx); }
        if (e.x + enemyWidth(e) > e.rangeMax) { e.x = e.rangeMax - enemyWidth(e); e.vx = -Math.abs(e.vx); }
        e.facing = e.vx >= 0 ? 1 : -1;

        e.y += e.vy;
        // colisão simples com plataformas (só topo)
        for (const pl of s.platforms) {
          const [px, py, pw, ph] = pl;
          if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), px, py, pw, ph)) {
            if (e.vy > 0) { e.y = py - enemyHeight(e); e.vy = 0; }
            else if (e.vy < 0) { e.y = py + ph; e.vy = 0; }
          }
        }
      } else if (e.type === 'pizza') {
        // pizza caminha lentamente ida-e-volta no range (sem pulo)
        if (e.vx === 0) e.vx = 0.55;
        e.vy += GRAVITY;
        e.x += e.vx;
        if (e.rangeMin !== undefined && e.x < e.rangeMin) { e.x = e.rangeMin; e.vx = Math.abs(e.vx); }
        if (e.rangeMax !== undefined && e.x + enemyWidth(e) > e.rangeMax) { e.x = e.rangeMax - enemyWidth(e); e.vx = -Math.abs(e.vx); }
        e.facing = e.vx >= 0 ? 1 : -1;
        e.y += e.vy;
        for (const pl of s.platforms) {
          const [px, py, pw, ph] = pl;
          if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), px, py, pw, ph)) {
            if (e.vy > 0) { e.y = py - enemyHeight(e); e.vy = 0; }
            else if (e.vy < 0) { e.y = py + ph; e.vy = 0; }
          }
        }
      } else if (e.type === 'redVest') {
        // guarda americano: caminha mais rápido que pizza, sem pulo
        if (e.vx === 0) e.vx = 0.9;
        e.vy += GRAVITY;
        e.x += e.vx;
        if (e.rangeMin !== undefined && e.x < e.rangeMin) { e.x = e.rangeMin; e.vx = Math.abs(e.vx); }
        if (e.rangeMax !== undefined && e.x + enemyWidth(e) > e.rangeMax) { e.x = e.rangeMax - enemyWidth(e); e.vx = -Math.abs(e.vx); }
        e.facing = e.vx >= 0 ? 1 : -1;
        e.y += e.vy;
        for (const pl of s.platforms) {
          const [px, py, pw, ph] = pl;
          if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), px, py, pw, ph)) {
            if (e.vy > 0) { e.y = py - enemyHeight(e); e.vy = 0; }
            else if (e.vy < 0) { e.y = py + ph; e.vy = 0; }
          }
        }
        // colide com portas fechadas (não atravessa)
        for (const d of (s.doors || [])) {
          if (d.open) continue;
          if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), d.x, d.y, d.w, d.h)) {
            if (e.vx > 0) { e.x = d.x - enemyWidth(e); e.vx = -Math.abs(e.vx); }
            else if (e.vx < 0) { e.x = d.x + d.w; e.vx = Math.abs(e.vx); }
          }
        }
      } else if (e.type === 'harpy') {
        e.t += dt;
        e.x += e.vx;
        e.y = (e.baseY || e.oy) + Math.sin(e.t * 2.5) * 18;
        if (e.x < e.rangeMin) { e.x = e.rangeMin; e.vx = Math.abs(e.vx); }
        if (e.x + enemyWidth(e) > e.rangeMax) { e.x = e.rangeMax - enemyWidth(e); e.vx = -Math.abs(e.vx); }
        e.facing = e.vx >= 0 ? 1 : -1;
      } else if (e.type === 'dragon') {
        // dragão pequeno: voa horizontal com ondulação vertical maior que harpia
        if (e.vx === 0) e.vx = 0.8;
        e.t += dt;
        e.x += e.vx;
        e.y = (e.baseY || e.oy) + Math.sin(e.t * 2.0) * 22;
        if (e.x < e.rangeMin) { e.x = e.rangeMin; e.vx = Math.abs(e.vx); }
        if (e.x + enemyWidth(e) > e.rangeMax) { e.x = e.rangeMax - enemyWidth(e); e.vx = -Math.abs(e.vx); }
        e.facing = e.vx >= 0 ? 1 : -1;
      } else if (e.type === 'boss') {
        // boss platformer (Dragão Imperial) — voa, patrulha, faz cargas
        if (e.hp === undefined) {
          e.hp = e.maxHp || 10;
          e.maxHp = e.maxHp || 10;
          e.knockX = 0; e.knockY = 0;
          e.hitTimer = 0; e.flashTime = 0;
          e.charging = false; e.chargeTimer = 2.5;
          e.baseY = e.y;
        }
        if (e.hitTimer > 0) e.hitTimer -= dt;
        if (e.flashTime > 0) e.flashTime -= dt;

        // knockback
        if (e.knockX || e.knockY) {
          e.x += e.knockX || 0;
          e.y += e.knockY || 0;
          e.knockX = (e.knockX || 0) * 0.8;
          e.knockY = (e.knockY || 0) * 0.8;
          if (Math.abs(e.knockX) < 0.15) e.knockX = 0;
          if (Math.abs(e.knockY) < 0.15) e.knockY = 0;
        }

        const pcx = s.player.x + s.player.w/2;
        const pcy = s.player.y + s.player.h/2;
        const ecx2 = e.x + enemyWidth(e)/2;
        const ecy2 = e.y + enemyHeight(e)/2;
        const ddx = pcx - ecx2;
        const ddy = pcy - ecy2;

        if (e.charging) {
          e.chargeDur -= dt;
          e.x += e.chargeVx;
          e.y += e.chargeVy;
          const outOfRange = (e.rangeMin !== undefined && e.x < e.rangeMin) ||
                             (e.rangeMax !== undefined && e.x + enemyWidth(e) > e.rangeMax);
          if (e.chargeDur <= 0 || outOfRange) {
            e.charging = false;
            e.chargeTimer = 2 + Math.random() * 1.2;
            if (e.x < (e.rangeMin || 0)) e.x = e.rangeMin || 0;
            if (e.x + enemyWidth(e) > (e.rangeMax || s.data.width)) e.x = (e.rangeMax || s.data.width) - enemyWidth(e);
          }
        } else {
          e.chargeTimer -= dt;
          const baseSpeed = (e.hp <= 3) ? 1.2 : (e.hp <= 6 ? 0.95 : 0.75);
          // patrol horizontal
          if (e.vx === 0) e.vx = baseSpeed;
          e.vx = Math.sign(e.vx) * baseSpeed;
          e.x += e.vx;
          if (e.rangeMin !== undefined && e.x < e.rangeMin) { e.x = e.rangeMin; e.vx = Math.abs(e.vx); }
          if (e.rangeMax !== undefined && e.x + enemyWidth(e) > e.rangeMax) { e.x = e.rangeMax - enemyWidth(e); e.vx = -Math.abs(e.vx); }

          // ondulação vertical suave em torno do baseY
          e.t = (e.t || 0) + dt;
          const targetY = e.baseY + Math.sin(e.t * 1.6) * 16;
          e.y += (targetY - e.y) * 0.08;

          // inicia uma investida (apenas se player está perto, pra não atacar do nada)
          const dist = Math.sqrt(ddx*ddx + ddy*ddy);
          if (e.chargeTimer <= 0 && dist < 220) {
            e.charging = true;
            e.chargeDur = 0.7;
            const cs = (e.hp <= 3) ? 3.8 : 2.8;
            const mag = dist || 1;
            e.chargeVx = (ddx / mag) * cs;
            e.chargeVy = (ddy / mag) * cs;
            playRumble();
          } else if (e.chargeTimer <= -0.5) {
            // reset se ficou tempo demais esperando (segura cooldown perto de zero)
            e.chargeTimer = 0.1;
          }
        }
        e.facing = ddx >= 0 ? 1 : -1;
      } else if (e.type === 'statue') {
        // estátua ganha vida quando o player passa perto
        if (!e.awake) {
          const dx = s.player.x - e.x;
          const dy = s.player.y - e.y;
          const wakeDx = e.wakeRange || 70;
          const wakeDy = 100;
          if (Math.abs(dx) < wakeDx && Math.abs(dy) < wakeDy) {
            e.awake = true;
            e.wakeTime = 0;
            playRumble();
            s.shake = Math.max(s.shake, 0.5);
          }
        } else {
          e.wakeTime += dt;
          // pequena pausa após acordar antes de andar
          if (e.wakeTime < 0.6) {
            e.vx *= 0.5;
          } else {
            const dx = s.player.x - e.x;
            const targetVx = Math.sign(dx) * 0.7;
            e.vx += (targetVx - e.vx) * 0.08;
            // pula às vezes pra alcançar plataformas
            e.jumpTimer -= dt;
            if (e.jumpTimer <= 0 && isOnGround(e) && Math.abs(dx) < 120) {
              e.vy = -5;
              e.jumpTimer = 2 + Math.random();
            }
          }
          e.facing = (s.player.x > e.x) ? 1 : -1;
          e.vy += GRAVITY;
          e.x += e.vx;
          e.y += e.vy;
          // limites de range (se definidos)
          if (e.rangeMin !== undefined && e.x < e.rangeMin) { e.x = e.rangeMin; e.vx = Math.abs(e.vx); }
          if (e.rangeMax !== undefined && e.x + enemyWidth(e) > e.rangeMax) { e.x = e.rangeMax - enemyWidth(e); e.vx = -Math.abs(e.vx); }
          // colisão com plataformas
          for (const pl of s.platforms) {
            const [px, py, pw, ph] = pl;
            if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), px, py, pw, ph)) {
              if (e.vy > 0) { e.y = py - enemyHeight(e); e.vy = 0; }
              else if (e.vy < 0) { e.y = py + ph; e.vy = 0; }
            }
          }
        }
      }
    }
    // remover inimigos que caíram da tela
    s.enemies = s.enemies.filter(e => !(e.dead && e.deathTimer > 1.2));
  }

  function isOnGround(e) {
    const s = session;
    for (const pl of s.platforms) {
      const [px, py, pw, ph] = pl;
      if (e.x + enemyWidth(e) > px && e.x < px + pw && Math.abs((e.y + enemyHeight(e)) - py) < 1) return true;
    }
    return false;
  }

  function updatePickups(dt) {
    const s = session;
    for (const k of s.pickups) k.anim = (k.anim || 0) + dt * 6;
  }

  function updateParticles(dt) {
    const s = session;
    for (const pa of s.particles) {
      pa.life -= dt;
      pa.x += pa.vx;
      pa.y += pa.vy;
      pa.vy += 0.15;
    }
    s.particles = s.particles.filter(pa => pa.life > 0);
  }

  function spawnTreeSeed(x, y, tx, ty) {
    const s = session;
    const dx = tx - x, dy = ty - y;
    const dist = Math.sqrt(dx*dx + dy*dy) || 1;
    const speed = 2.2;
    s.projectiles.push({
      type: 'seed',
      x, y,
      vx: (dx/dist) * speed,
      vy: (dy/dist) * speed,
      life: 4.0,
      r: 7,
      t: 0,
    });
  }

  function spawnTreeRootSpike(x, y) {
    const s = session;
    s.projectiles.push({
      type: 'rootSpike',
      x, y,
      vx: 0, vy: 0,
      life: 2.8,
      r: 12,
      t: 0,
      warningTime: 0.7,
    });
  }

  function spawnTreeFruit(x, y) {
    const s = session;
    s.projectiles.push({
      type: 'fruit',
      x, y,
      vx: 0, vy: 1.8,
      life: 3.0,
      r: 8,
      t: 0,
    });
  }

  function updateProjectiles(dt) {
    const s = session;
    if (!s.projectiles || !s.projectiles.length) return;
    for (const p of s.projectiles) {
      p.life -= dt;
      p.t = (p.t || 0) + dt;

      if (p.type === 'seed' || p.type === 'fruit') {
        p.x += p.vx;
        p.y += p.vy;
        // bate em parede = morre
        for (const w of (s.walls || [])) {
          if (rectOverlap(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2, w[0], w[1], w[2], w[3])) {
            p.life = 0;
            break;
          }
        }
      }

      // colisão com player (rootSpike só fere depois do tempo de aviso)
      if (p.life > 0 && s.player.invuln <= 0 && s.player.shieldTime <= 0
          && (p.type !== 'rootSpike' || p.t > p.warningTime)) {
        const pcx = s.player.x + s.player.w/2;
        const pcy = s.player.y + s.player.h/2;
        const dx = p.x - pcx, dy = p.y - pcy;
        if (Math.sqrt(dx*dx + dy*dy) < p.r) {
          damagePlayer(1);
          if (p.type !== 'rootSpike') p.life = 0;
        }
      }
    }
    s.projectiles = s.projectiles.filter(p => p.life > 0);
  }

  function spawnPoof(x, y) {
    const s = session;
    for (let i = 0; i < 8; i++) {
      s.particles.push({
        x, y, vx: (Math.random() - 0.5) * 3, vy: -1 - Math.random() * 2,
        life: 0.5, color: '#fff', size: 2 + Math.random() * 2
      });
    }
  }
  function spawnSparkle(x, y) {
    const s = session;
    for (let i = 0; i < 6; i++) {
      s.particles.push({
        x, y, vx: (Math.random() - 0.5) * 2, vy: -2 - Math.random() * 1.5,
        life: 0.6, color: '#ffeb3b', size: 1.5
      });
    }
  }

  // ===== RENDER GAMEPLAY =====
  function renderSession() {
    const s = session;
    if (!s) return;
    if (s.placeholder) { renderGamePlaceholder(); return; }
    if (s.data.type === 'topdown') { renderSessionTopdown(); return; }

    const camX = Math.floor(s.cameraX);
    // shake (simples — desloca câmera)
    const shakeX = s.shake > 0 ? (Math.random() - 0.5) * s.shake * 4 : 0;
    const shakeY = s.shake > 0 ? (Math.random() - 0.5) * s.shake * 3 : 0;
    const cam = camX + shakeX;

    // céu
    const grad = ctx.createLinearGradient(0, oy, 0, oy + VH * scale);
    grad.addColorStop(0, s.data.skyTop || '#7ec8ff');
    grad.addColorStop(1, s.data.skyBottom || '#ffd9a8');
    ctx.fillStyle = grad;
    ctx.fillRect(ox, oy, VW * scale, VH * scale);

    // montanhas distantes (paralaxe 0.3)
    drawMountains(cam * 0.3, shakeY);
    // morros médios (paralaxe 0.55)
    drawHills(cam * 0.55, shakeY);

    // decorações fundo
    for (const d of s.decorations) {
      if (d.x - cam > VW + 60 || d.x - cam < -60) continue;
      if (d.type === 'column') drawColumn(d.x - cam, d.y + shakeY);
      else if (d.type === 'olive') drawOlive(d.x - cam, d.y + shakeY);
      else if (d.type === 'llama') drawLlama(d.x - cam, d.y + shakeY);
      else if (d.type === 'incaRuin') drawIncaRuin(d.x - cam, d.y + shakeY);
      else if (d.type === 'cypress') drawCypress(d.x - cam, d.y + shakeY);
      else if (d.type === 'grapes') drawGrapes(d.x - cam, d.y + shakeY);
      else if (d.type === 'bamboo') drawBamboo(d.x - cam, d.y + shakeY);
      else if (d.type === 'lantern') drawLantern(d.x - cam, d.y + shakeY);
      else if (d.type === 'pagoda') drawPagoda(d.x - cam, d.y + shakeY);
      else if (d.type === 'skyscraper') drawSkyscraper(d.x - cam, d.y + shakeY);
      else if (d.type === 'mailbox') drawMailbox(d.x - cam, d.y + shakeY);
      else if (d.type === 'statueLiberty') drawStatueOfLiberty(d.x - cam, d.y + shakeY);
      else if (d.type === 'sign') drawSign(d.x - cam, d.y + shakeY, s.time);
    }

    // plataformas/chão
    for (const pl of s.platforms) {
      const [x, y, w, h] = pl;
      if (x + w - cam < -10 || x - cam > VW + 10) continue;
      drawPlatform(x - cam, y + shakeY, w, h);
    }

    // plataformas escondidas reveladas (Goof Troop)
    for (const hp of (s.hiddenPlatforms || [])) {
      if (!hp.revealed) continue;
      if (hp.x + hp.w - cam < -10 || hp.x - cam > VW + 10) continue;
      drawPlatform(hp.x - cam, hp.y + shakeY, hp.w, hp.h);
      // brilho dourado em volta pra deixar claro que apareceu
      ctx.save();
      ctx.fillStyle = 'rgba(255,235,100,0.18)';
      ctx.fillRect(ox + (hp.x - cam - 1) * scale, oy + (hp.y + shakeY - 1) * scale,
                   (hp.w + 2) * scale, (hp.h + 2) * scale);
      ctx.restore();
    }

    // portas (apenas as fechadas — abertas desaparecem)
    for (const d of (s.doors || [])) {
      if (d.open) continue;
      if (d.x + d.w - cam < -10 || d.x - cam > VW + 10) continue;
      const locked = !!d.requires && !(d.requires
                       && (s.switches || []).find(sw => sw.id === d.requires && sw.pressed))
                       && !(s.sessionKeys && s.sessionKeys[d.requires]);
      drawDoor(d.x - cam, d.y + shakeY, d.w, d.h, locked && d.locked);
    }

    // switches (botões)
    for (const sw of (s.switches || [])) {
      if (sw.x + 14 - cam < -10 || sw.x - cam > VW + 10) continue;
      drawSwitch(sw.x - cam, sw.y + shakeY, sw.pressed);
    }

    // pickups
    for (const k of s.pickups) {
      if (k.taken) continue;
      if (k.x - cam < -16 || k.x - cam > VW + 16) continue;
      const f = Math.floor((k.anim || 0));
      if (k.type === 'coin') drawCoin(k.x - cam, k.y + shakeY, f);
      else if (k.type === 'heart') drawHeart(k.x - cam, k.y + shakeY, 10);
      else if (k.type === 'star') drawStarPickup(k.x - cam, k.y + shakeY, k.anim);
      else if (k.type === 'bolt') drawBolt(k.x - cam, k.y + shakeY, f);
      else if (k.type === 'key') drawKey(k.x - cam, k.y + shakeY, k.anim || 0);
      else if (k.type === 'heartContainer') drawHeartContainer(k.x - cam, k.y + shakeY, k.anim || 0);
    }

    // goal (templo grego, pirâmide inca, torre de pisa, ...) — só desenha se não é boss-fight
    if (s.goal.type !== 'boss' && s.goal.x !== undefined &&
        s.goal.x - cam < VW + 60 && s.goal.x - cam > -60) {
      if (s.goal.type === 'incaPyramid') drawIncaPyramid(s.goal.x - cam, s.goal.y + shakeY);
      else if (s.goal.type === 'pisaTower') drawPisaTower(s.goal.x - cam, s.goal.y + shakeY);
      else drawTemple(s.goal.x - cam, s.goal.y + shakeY);
    }

    // inimigos
    for (const e of s.enemies) {
      if (e.x - cam < -30 || e.x - cam > VW + 30) continue;
      const f = e.anim % 2;
      ctx.save();
      if (e.dead) ctx.globalAlpha = Math.max(0, 1 - e.deathTimer * 1.2);
      if (e.type === 'satyr') drawSatyr(e.x - cam, e.y + shakeY, f, e.facing);
      else if (e.type === 'harpy') drawHarpy(e.x - cam, e.y + shakeY, f, e.facing);
      else if (e.type === 'statue') drawStatue(e.x - cam, e.y + shakeY, f, e.facing, e.awake, e.wakeTime);
      else if (e.type === 'pizza') drawPizza(e.x - cam, e.y + shakeY, f, e.facing);
      else if (e.type === 'redVest') drawRedVestGuard(e.x - cam, e.y + shakeY, f, e.facing);
      else if (e.type === 'dragon') drawDragon(e.x - cam, e.y + shakeY, f, e.facing);
      else if (e.type === 'boss') {
        if (e.boss === 'dragon') drawDragonBoss(e.x - cam, e.y + shakeY, f, e.facing, e.charging, e.flashTime > 0);
        else drawElPicante(e.x - cam, e.y + shakeY, f, e.charging, e.flashTime > 0);
      }
      ctx.restore();
    }

    // player
    const p = s.player;
    if (!s.dead) {
      const blink = p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0;
      if (!blink) {
        const frame = p.grounded ? (Math.abs(p.vx) > 0.2 ? Math.floor(s.time * 8) % 2 : 0) : 1;
        drawCharacterRunning(p.char, p.x - cam, p.y + shakeY, p.w, p.h, p.facing, frame, p.attackTime > 0, p.shieldTime > 0);
        if (p.starTime > 0) {
          // brilho dourado
          vCircleStroke(p.x - cam + p.w/2, p.y + p.h/2 + shakeY, 14, 'rgba(255,235,59,0.8)', 2);
        }
        if (p.dashTime > 0) {
          // rastro
          vRect(p.x - cam - p.facing * 8, p.y + 4 + shakeY, 8, p.h - 8, 'rgba(120,200,255,0.5)');
        }
      }
    } else {
      // morto: roda em queda
      ctx.save();
      const cx = ox + (p.x - cam + p.w/2) * scale;
      const cy = oy + (p.y + p.h/2 + shakeY) * scale;
      ctx.translate(cx, cy);
      ctx.rotate(s.deathTimer * 6);
      ctx.translate(-cx, -cy);
      drawCharacterRunning(p.char, p.x - cam, p.y + shakeY, p.w, p.h, p.facing, 1, false, false);
      ctx.restore();
    }

    // partículas
    for (const pa of s.particles) {
      vRect(pa.x - cam - pa.size/2, pa.y - pa.size/2 + shakeY, pa.size, pa.size, pa.color);
    }

    // barra de HP do boss (se houver)
    const bossPL = s.enemies.find(e => e.type === 'boss' && !e.dead);
    if (bossPL) renderBossBar(bossPL);

    // HUD
    renderHud();
  }

  function drawPlatform(x, y, w, h) {
    const s = session;
    vRect(x, y + 2, w, h - 2, s.data.groundBody || '#a89868');
    vRect(x, y, w, 3, s.data.platformTop || '#fff5d6');
    vRect(x, y + h - 2, w, 2, s.data.groundDark || '#6e5a3a');
    // estilo "tijolinho" leve
    for (let bx = 0; bx < w; bx += 32) {
      vRect(x + bx, y + 5, 1, h - 8, 'rgba(0,0,0,0.1)');
    }
  }

  function drawMountains(cam, shake) {
    const s = session;
    const main = (s && s.data && s.data.mountainColor) || '#9ca8c8';
    const cap  = (s && s.data && s.data.mountainSnow) || '#bcc8e0';
    ctx.fillStyle = main;
    for (let i = -1; i < 8; i++) {
      const baseX = (i * 180 - (cam % 180));
      ctx.beginPath();
      ctx.moveTo(ox + baseX * scale, oy + (200 + shake) * scale);
      ctx.lineTo(ox + (baseX + 90) * scale, oy + (110 + shake) * scale);
      ctx.lineTo(ox + (baseX + 180) * scale, oy + (200 + shake) * scale);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = cap;
    for (let i = -1; i < 8; i++) {
      const baseX = (i * 180 - (cam % 180));
      ctx.beginPath();
      ctx.moveTo(ox + (baseX + 80) * scale, oy + (120 + shake) * scale);
      ctx.lineTo(ox + (baseX + 90) * scale, oy + (110 + shake) * scale);
      ctx.lineTo(ox + (baseX + 100) * scale, oy + (120 + shake) * scale);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawHills(cam, shake) {
    const s = session;
    ctx.fillStyle = (s && s.data && s.data.hillColor) || '#d4cfa0';
    for (let i = -1; i < 12; i++) {
      const cx = (i * 130 - (cam % 130));
      ctx.beginPath();
      ctx.arc(ox + (cx + 65) * scale, oy + (240 + shake) * scale, 80 * scale, Math.PI, 0);
      ctx.fill();
    }
  }

  function renderHud() {
    const s = session;
    const p = s.player;

    // Topo: corações
    for (let i = 0; i < p.maxHp; i++) {
      const hx = 8 + i * 14, hy = 6;
      if (i < p.hp) drawHeart(hx, hy, 12);
      else {
        vRect(hx + 1, hy + 1, 10, 9, 'rgba(0,0,0,0.4)');
        vText('×', hx + 6, hy + 6, 8, '#666', { bold: true });
      }
    }

    // Moedas
    drawCoin(VW - 88, 4, s.animFrame);
    vText('×' + s.coinsCollected, VW - 66, 10, 11, '#fff', { bold: true, align: 'left', shadow: '#000' });

    // Fase
    vText('FASE ' + s.phaseId + ' — ' + s.data.name, VW/2, 10, 9, '#fff', { bold: true, shadow: '#000' });

    // ícone poder + cooldown
    const c = p.char;
    let powerLabel = c.power, cd = 0, max = 1;
    if (c.id === 'flux') { cd = p.dashCooldown; max = 2.2; }
    if (c.id === 'lila') { cd = p.shieldCooldown; max = 12; }
    if (c.id === 'cori') { cd = 0; }
    if (c.id === 'lucas'){ cd = p.attackCooldown; max = 0.5; }
    const powerReady = cd <= 0.001;
    vRect(VW - 90, 18, 84, 12, powerReady ? 'rgba(70,211,106,0.6)' : 'rgba(0,0,0,0.5)');
    vStroke(VW - 90, 18, 84, 12, '#fff', 1);
    vText(powerLabel, VW - 48, 24, 8, powerReady ? '#fff' : '#aaa', { bold: true });
    if (cd > 0) {
      vRect(VW - 88, 28, 80 * (1 - cd / max), 1, '#ffeb3b');
    }

    // Status temporários
    let sy = 36;
    if (p.starTime > 0) { vText('★ ' + p.starTime.toFixed(1), VW - 48, sy, 8, '#ffeb3b', { bold: true }); sy += 10; }
    if (p.speedTime > 0){ vText('⚡ ' + p.speedTime.toFixed(1), VW - 48, sy, 8, '#fff8c0', { bold: true }); sy += 10; }
    if (p.shieldTime > 0){ vText('🛡 ' + p.shieldTime.toFixed(1), VW - 48, sy, 8, '#7ed8ff', { bold: true }); sy += 10; }

    // Botões touch (somente em gameplay)
    drawTouchButtons();

    // pause / quit
    pushButton(4, VH - 22, 50, 18, 'SAIR', '#a44', () => {
      state = State.MAP;
    }, { size: 9 });
  }

  function drawTouchButtons() {
    const mode = (session && session.data && session.data.type) || 'platformer';
    const drawBtn = (b, glyph) => {
      if (b.mode !== 'both' && b.mode !== mode) return;
      vCircle(b.x + 1, b.y + 1, b.r, 'rgba(0,0,0,0.4)');
      vCircle(b.x, b.y, b.r, b.active ? 'rgba(255,235,59,0.8)' : 'rgba(255,255,255,0.35)');
      vCircleStroke(b.x, b.y, b.r, '#fff', 2);
      vText(glyph, b.x, b.y + 1, b.r * 0.9, '#fff', { bold: true });
    };
    drawBtn(touchButtons.left, '◀');
    drawBtn(touchButtons.right, '▶');
    drawBtn(touchButtons.up, '▲');
    drawBtn(touchButtons.down, '▼');
    drawBtn(touchButtons.a, 'A');
    drawBtn(touchButtons.b, 'B');
    drawBtn(touchButtons.c, 'C');
    // legenda mini
    if (mode === 'platformer') {
      vText('pular', touchButtons.a.x, touchButtons.a.y - touchButtons.a.r - 6, 7, '#fff', { bold: true, shadow: '#000' });
    }
    vText('atacar', touchButtons.b.x, touchButtons.b.y - touchButtons.b.r - 6, 7, '#fff', { bold: true, shadow: '#000' });
    vText('poder', touchButtons.c.x, touchButtons.c.y - touchButtons.c.r - 6, 7, '#fff', { bold: true, shadow: '#000' });
  }

  // ===== GAME PLACEHOLDER (pras fases ainda não implementadas) =====
  function renderGamePlaceholder() {
    const ph = phases.find(p => p.id === session.phaseId);
    vClear(ph ? ph.color : '#000');
    vText('FASE ' + (ph ? ph.id : '?'), VW/2, 60, 22, '#fff', { bold: true, shadow: '#000' });
    vText(ph ? ph.name : '???', VW/2, 90, 16, '#ffeb3b', { bold: true, shadow: '#000' });
    vText(ph ? ('estilo: ' + (ph.type === 'platformer' ? 'plataforma 2D' : 'top-down')) : '', VW/2, 115, 11, '#fff');
    vText('🚧 esta fase ainda não foi construída', VW/2, 150, 10, '#fff');
    vText('papai vai construir as fases em breve!', VW/2, 168, 9, '#fff');

    pushButton(VW/2 - 90, 195, 80, 24, '◀ VOLTAR', '#888', () => {
      state = State.MAP;
    });
    pushButton(VW/2 + 10, 195, 110, 24, 'SIMULAR VITÓRIA', '#46d36a', () => {
      if (ph) {
        save.stars[ph.id] = 3;
        if (save.unlockedPhase < ph.id + 1 && ph.id < phases.length) save.unlockedPhase = ph.id + 1;
        saveGame();
      }
      state = State.MAP;
      playSelect();
    });
  }

  // ===== TELA WIN =====
  function renderWin() {
    const s = session;
    if (!s) { state = State.MAP; return; }
    const stars = save.stars[s.phaseId] || 1;

    // fundo
    const grad = ctx.createLinearGradient(ox, oy, ox, oy + VH * scale);
    grad.addColorStop(0, '#46d36a');
    grad.addColorStop(1, '#7ec8ff');
    ctx.fillStyle = grad;
    ctx.fillRect(ox, oy, VW * scale, VH * scale);

    // confete
    const cf = (Math.floor(performance.now() / 50)) % 100;
    for (let i = 0; i < 30; i++) {
      const fx = (i * 17 + cf * 2) % VW;
      const fy = ((i * 23 + cf * 3) % VH);
      const c = ['#ffeb3b','#ff7ac6','#7ed8ff','#46d36a','#fff'][i % 5];
      vRect(fx, fy, 3, 3, c);
    }

    vText('VITÓRIA!', VW/2, 50, 32, '#fff', { bold: true, shadow: '#003366' });
    vText('Fase ' + s.phaseId + ' — ' + s.data.name, VW/2, 85, 12, '#003366', { bold: true });

    // estrelas
    for (let i = 0; i < 3; i++) {
      const sx = VW/2 - 60 + i * 60 - 12;
      const sy = 105;
      drawStarSmall(sx, sy, 24, i < stars ? '#ffeb3b' : 'rgba(0,0,0,0.3)');
    }

    vText('Moedas: ' + s.coinsCollected, VW/2, 165, 11, '#fff', { bold: true, shadow: '#003366' });
    vText('Vidas restantes: ' + s.player.hp + '/' + s.player.maxHp, VW/2, 182, 10, '#fff', { bold: true, shadow: '#003366' });

    pushButton(VW/2 - 130, 215, 120, 28, '↻ REJOGAR', '#3aa6ff', () => {
      restartPhase();
    });
    pushButton(VW/2 + 10, 215, 120, 28, 'CONTINUAR ▶', '#46d36a', () => {
      // Depois de vencer a fase final, vai pros créditos com o poema
      if (s.phaseId === 8) {
        state = State.CREDITS;
        creditsScrollY = 0;
        creditsAnim = 0;
      } else {
        state = State.MAP;
      }
    });
  }

  // ===== TELA GAME OVER =====
  function renderGameOver() {
    vClear('#1a0d0d');
    // overlay vermelho com pulso
    const pulse = 0.3 + Math.sin(performance.now() / 300) * 0.1;
    ctx.fillStyle = `rgba(120,30,30,${pulse})`;
    ctx.fillRect(ox, oy, VW * scale, VH * scale);

    vText('GAME OVER', VW/2, 80, 32, '#ff4444', { bold: true, shadow: '#000' });
    vText('A aventura foi interrompida...', VW/2, 120, 11, '#fff', { bold: true });
    vText('mas você pode tentar de novo!', VW/2, 138, 10, '#fff');

    pushButton(VW/2 - 130, 175, 120, 28, '↻ TENTAR DE NOVO', '#46d36a', () => {
      restartPhase();
    }, { size: 10 });
    pushButton(VW/2 + 10, 175, 120, 28, '◀ MAPA', '#888', () => {
      state = State.MAP;
    });

    // dica do personagem
    const c = characters.find(x => x.id === selectedCharacter);
    if (c) {
      drawCharacter(c, VW/2 - 12, 215, 24, 0);
      vText('— ' + c.name + ' não desiste!', VW/2 + 30, 230, 9, '#ffeb3b', { bold: true, align: 'left' });
    }
  }

  // ===== TELA DE CRÉDITOS — final cinematográfico após vencer a Fase 8 =====
  let creditsScrollY = 0;
  let creditsAnim = 0;
  const POEM_LINES = [
    '★  ★  ★',
    '',
    'PARA AMANDA',
    'LANDGRAF SIMON',
    '',
    '',
    'Esta aventura foi feita',
    'com muito amor pra você',
    '',
    'Cada fase, cada moeda,',
    'cada chefão derrotado',
    '',
    'foi pensado com carinho',
    'pra te ver sorrindo',
    '',
    '',
    'Papai te ama muito,',
    'mais que o mundo inteiro',
    '',
    'Fez esse jogo com as próprias mãos',
    'porque você é tudo pra ele',
    '',
    '',
    'Mas saiba, minha pequena,',
    'que sua maninha também te ama',
    '',
    'E sua mãe também te ama',
    'mais do que palavras podem dizer',
    '',
    '',
    'Você é a estrela',
    'que ilumina nossa casa',
    '',
    'A fantástica viagem da nossa família',
    'é ter você com a gente',
    '',
    '',
    'Continue sonhando alto,',
    'porque você merece todos os mundos',
    '',
    'Te amamos infinitamente,',
    '',
    '— Papai, mamãe e maninha ❤',
    '',
    '',
    '★  FIM  ★',
    '',
    '',
  ];

  function renderCredits(dt) {
    creditsAnim += dt;
    creditsScrollY += dt * 22;

    // fundo gradiente noturno
    const grad = ctx.createLinearGradient(ox, oy, ox, oy + VH * scale);
    grad.addColorStop(0,    '#0a0028');
    grad.addColorStop(0.4,  '#2a0a4a');
    grad.addColorStop(0.7,  '#5a1a4a');
    grad.addColorStop(1,    '#0a0028');
    ctx.fillStyle = grad;
    ctx.fillRect(ox, oy, VW * scale, VH * scale);

    // estrelas piscando (campo de estrelas)
    for (let i = 0; i < 50; i++) {
      const sx = (i * 37 + 13) % VW;
      const sy = (i * 53 + 7)  % VH;
      const twinkle = Math.sin(creditsAnim * (2 + (i % 3)) + i) > 0.2;
      if (twinkle) {
        const size = (i % 5 === 0) ? 2 : 1;
        vRect(sx, sy, size, size, '#fff');
      }
    }

    // 4 personagens dançando no alto (CGI simples)
    for (let i = 0; i < 4; i++) {
      const cx = VW/2 - 80 + i * 50;
      const bob = Math.sin(creditsAnim * 4 + i * 0.8) * 4;
      const cy = 30 + bob;
      const frame = Math.floor(creditsAnim * 5 + i) % 2;
      drawCharacter(characters[i], cx - 12, cy, 24, frame);

      // pequena estrela em cima de cada um
      const sx = cx;
      const sy = cy - 8 + Math.sin(creditsAnim * 6 + i) * 2;
      drawStarSmall(sx - 4, sy, 8, '#ffeb3b');
    }

    // coração grande pulsando no centro do topo
    const heartPulse = 1 + Math.sin(creditsAnim * 3) * 0.15;
    const hs = 20 * heartPulse;
    drawHeart(VW/2 - hs/2, 8, hs);

    // confetes caindo (chuva colorida)
    const cf = Math.floor(performance.now() / 50);
    for (let i = 0; i < 30; i++) {
      const seed = (i * 73) % 100;
      const fx = (seed * 17 + cf * 3) % VW;
      const fy = ((seed * 31 + cf * 5) % (VH + 40)) - 20;
      const colors = ['#ffeb3b', '#ff7ac6', '#7ed8ff', '#46d36a', '#fff', '#ff8844'];
      const c = colors[i % colors.length];
      vRect(fx, fy, 2, 3, c);
    }

    // fogos de artifício ocasionais
    if (Math.floor(creditsAnim * 2) % 4 === 0) {
      const fwX = ((Math.floor(creditsAnim) * 73) % (VW - 80)) + 40;
      const fwY = 30 + ((Math.floor(creditsAnim * 2) * 41) % 60);
      const phaseLocal = (creditsAnim * 4) % 1;
      const r = phaseLocal * 12;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 235, 100, ${1 - phaseLocal})`;
      ctx.lineWidth = Math.max(1, 2 * scale);
      ctx.beginPath();
      ctx.arc(ox + fwX * scale, oy + fwY * scale, r * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // POEMA rolando de baixo pra cima
    const lineHeight = 16;
    const totalHeight = POEM_LINES.length * lineHeight;
    const startY = VH + 30 - creditsScrollY;
    for (let i = 0; i < POEM_LINES.length; i++) {
      const ly = startY + i * lineHeight;
      if (ly < 100 || ly > VH - 10) continue;
      const line = POEM_LINES[i];
      const isHeader = line.includes('AMANDA') || line.includes('★') || line.includes('PARA') || line.includes('LANDGRAF');
      const sz = isHeader ? 12 : 9;
      const color = isHeader ? '#ffeb3b' : '#ffffff';
      vText(line, VW/2, ly, sz, color, { bold: true, shadow: '#1a0048' });
    }

    // após o poema acabar de rolar, mostra botão pra voltar
    if (creditsScrollY > totalHeight + 100) {
      pushButton(VW/2 - 90, VH - 32, 180, 24, '◀ VOLTAR AO MAPA', '#46d36a', () => {
        state = State.MAP;
        creditsScrollY = 0;
        creditsAnim = 0;
      }, { size: 10 });
    } else {
      // dica pra continuar lendo
      vText('★ A FANTÁSTICA VIAGEM ★', VW/2, VH - 12, 8, 'rgba(255,235,100,0.6)', { bold: true });
    }
  }

  // ===== TELA TÍTULO =====
  let titleAnim = 0;
  function renderTitle(dt) {
    titleAnim += dt;
    const grad = ctx.createLinearGradient(ox, oy, ox, oy + VH * scale);
    grad.addColorStop(0, '#3aa6ff');
    grad.addColorStop(0.6, '#ffd24a');
    grad.addColorStop(1, '#ff8844');
    ctx.fillStyle = grad;
    ctx.fillRect(ox, oy, VW * scale, VH * scale);

    for (let i = 0; i < 4; i++) {
      const cx = ((titleAnim * 8) + i * 130) % (VW + 60) - 30;
      const cy = 30 + i * 12;
      vRect(cx, cy, 30, 8, 'rgba(255,255,255,0.7)');
      vRect(cx + 4, cy - 4, 22, 4, 'rgba(255,255,255,0.7)');
    }
    vCircle(VW - 60, 60, 22, '#ffeb3b');
    vCircle(VW - 60, 60, 28, 'rgba(255,235,59,0.3)');

    const tBob = Math.sin(titleAnim * 2) * 2;
    vText('A FANTÁSTICA', VW/2, 70 + tBob, 28, '#ffffff', { bold: true, shadow: '#003366' });
    vText('VIAGEM', VW/2, 110 + tBob, 38, '#ffeb3b', { bold: true, shadow: '#a33' });
    vText('uma aventura ao redor do mundo', VW/2, 140, 9, '#003366', { bold: true });

    const btnW = 160, btnH = 28;
    pushButton(VW/2 - btnW/2, 165, btnW, btnH, 'JOGAR', '#46d36a', () => {
      state = State.SELECT;
      playSelect();
    });
    if (save && save.unlockedPhase > 1 && save.character) {
      pushButton(VW/2 - btnW/2, 200, btnW, btnH, 'CONTINUAR', '#3aa6ff', () => {
        selectedCharacter = save.character;
        state = State.MAP;
        playSelect();
      });
    } else {
      pushButton(VW/2 - btnW/2, 200, btnW, btnH, 'CONTINUAR', '#3aa6ff', () => {}, { disabled: true });
    }

    vText('feito com 💙 para Amanda', VW/2, 250, 8, '#ffffff', { bold: true, shadow: '#003366' });
  }

  // ===== TELA SELEÇÃO =====
  let selectAnim = 0;
  function renderSelect(dt) {
    selectAnim += dt;
    vClear('#1a1d40');
    for (let i = 0; i < 8; i++) vRect(0, 30 + i * 30, VW, 1, 'rgba(255,255,255,0.04)');
    vText('ESCOLHA SEU HERÓI', VW/2, 22, 16, '#ffeb3b', { bold: true, shadow: '#000' });

    const slotW = 96, slotH = 170, gap = 12;
    const totalW = 4 * slotW + 3 * gap;
    const startX = (VW - totalW) / 2;
    for (let i = 0; i < characters.length; i++) {
      const c = characters[i];
      const sx = startX + i * (slotW + gap), sy = 50;
      const isSelected = selectedCharacter === c.id;
      const bob = Math.sin(selectAnim * 3 + i * 0.5) * 1.5;
      vRect(sx + 3, sy + 3, slotW, slotH, '#000');
      vRect(sx, sy, slotW, slotH, isSelected ? '#ffeb3b' : '#3a3d70');
      vStroke(sx, sy, slotW, slotH, '#fff', 2);
      activeUiButtons.push({
        x: sx, y: sy, w: slotW, h: slotH,
        onClick: () => {
          selectedCharacter = c.id;
          save.character = c.id;
          if (save.unlockedPhase < 1) save.unlockedPhase = 1;
          saveGame();
          playSelect();
        }
      });
      drawCharacter(c, sx + slotW/2 - 24, sy + 18 + bob, 48, Math.floor(selectAnim * 4) % 2);
      vText(c.name, sx + slotW/2, sy + 100, 13, isSelected ? '#000' : '#ffeb3b', { bold: true });
      vText(c.power, sx + slotW/2, sy + 120, 9, isSelected ? '#000' : '#fff', { bold: true });
      vText(c.desc, sx + slotW/2, sy + 135, 8, isSelected ? '#333' : '#aac');
      if (isSelected) drawStarSmall(sx + slotW - 18, sy + 6, 12, '#ff8844');
    }
    if (selectedCharacter) {
      pushButton(VW/2 - 70, 233, 140, 24, 'CONFIRMAR ▶', '#46d36a', () => {
        state = State.MAP;
        playSelect();
      });
    } else {
      vText('toque em um herói para escolher', VW/2, 240, 10, '#fff');
    }
    pushButton(10, 233, 64, 24, '← VOLTAR', '#888', () => { state = State.TITLE; }, { size: 10 });
  }

  // ===== TELA MAPA =====
  let mapAnim = 0;
  function renderMap(dt) {
    mapAnim += dt;
    vClear('#1a4a9a');
    for (let i = 0; i < 12; i++) {
      const wy = (i * 24 + Math.sin(mapAnim + i) * 3);
      vRect(0, wy, VW, 1, 'rgba(255,255,255,0.05)');
    }
    drawContinents();
    for (const ph of phases) {
      const isUnlocked = ph.id <= save.unlockedPhase;
      const isCompleted = (save.stars[ph.id] || 0) > 0;
      const pulse = isUnlocked && !isCompleted ? Math.sin(mapAnim * 4) * 1.5 : 0;
      const r = 9 + pulse;
      vCircle(ph.mx + 1, ph.my + 2, r, 'rgba(0,0,0,0.4)');
      if (isCompleted) vCircle(ph.mx, ph.my, r, '#46d36a');
      else if (isUnlocked) vCircle(ph.mx, ph.my, r, ph.color);
      else vCircle(ph.mx, ph.my, r, '#555');
      vCircleStroke(ph.mx, ph.my, r, '#fff', 2);
      if (!isUnlocked) {
        vRect(ph.mx - 3, ph.my - 1, 6, 5, '#222');
        vStroke(ph.mx - 2, ph.my - 4, 4, 4, '#222', 1.5);
      } else if (isCompleted) {
        drawStarSmall(ph.mx - 5, ph.my - 5, 10, '#ffeb3b');
      } else {
        vText(String(ph.id), ph.mx, ph.my, 11, '#fff', { bold: true });
      }
      const lbl = ph.name;
      ctx.font = `bold ${8 * scale}px monospace`;
      const w = ctx.measureText(lbl).width / scale + 6;
      vRect(ph.mx - w/2, ph.my + 12, w, 11, 'rgba(0,0,0,0.7)');
      vText(lbl, ph.mx, ph.my + 17, 8, isUnlocked ? '#ffeb3b' : '#888', { bold: true });
      activeUiButtons.push({
        x: ph.mx - 14, y: ph.my - 14, w: 28, h: 28,
        onClick: () => {
          if (!isUnlocked) { playLocked(); return; }
          startPhase(ph.id);
        }
      });
    }
    vRect(0, 0, VW, 24, 'rgba(0,0,0,0.6)');
    vText('MAPA-MÚNDI', VW/2, 12, 11, '#ffeb3b', { bold: true });
    const c = characters.find(x => x.id === selectedCharacter);
    if (c) {
      drawCharacter(c, 6, 2, 20, Math.floor(mapAnim * 3) % 2);
      vText(c.name, 32, 12, 9, '#fff', { bold: true, align: 'left' });
    }
    vText('🪙 ' + (save.coins || 0), VW - 50, 12, 10, '#ffeb3b', { bold: true, align: 'left' });
    pushButton(VW - 70, 240, 64, 22, 'TROCAR', '#888', () => { state = State.SELECT; }, { size: 9 });
    pushButton(6, 240, 64, 22, '← INÍCIO', '#888', () => { state = State.TITLE; }, { size: 9 });
    vText('toque em uma fase para jogar', VW/2, 248, 8, '#fff');
  }

  function drawContinents() {
    const land = '#5fc16f', landDark = '#3a8044';
    vRect(60, 70, 90, 50, land); vRect(70, 60, 70, 12, land);
    vRect(85, 120, 50, 18, land); vRect(95, 138, 30, 12, land);
    vRect(60, 115, 90, 5, landDark);
    vRect(135, 150, 50, 60, land); vRect(145, 210, 30, 25, land);
    vRect(155, 235, 14, 10, land); vRect(135, 205, 50, 5, landDark);
    vRect(235, 75, 60, 35, land); vRect(255, 110, 30, 12, land);
    vRect(245, 105, 12, 8, land); vRect(235, 105, 60, 5, landDark);
    vRect(245, 122, 55, 60, land); vRect(255, 182, 35, 25, land);
    vRect(265, 207, 18, 12, land); vRect(245, 177, 55, 5, landDark);
    vRect(295, 70, 110, 60, land); vRect(310, 130, 80, 25, land);
    vRect(330, 155, 50, 12, land); vRect(295, 125, 110, 5, landDark);
    vRect(410, 105, 8, 14, land); vRect(395, 165, 14, 6, land);
    vRect(380, 170, 12, 6, land);
    vRect(390, 195, 40, 25, land); vRect(390, 215, 40, 4, landDark);
    vRect(0, 250, VW, 20, '#ffffff');
    vRect(0, 25, VW, 8, '#e8f4ff');
  }

  // ===== LOOP =====
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    // physics step (apenas em GAME)
    if (state === State.GAME && session && !session.placeholder) {
      timeAccum += dt;
      let safety = 0;
      while (timeAccum >= STEP && safety < 5) {
        updateSession(STEP);
        timeAccum -= STEP;
        safety++;
        // limpa edge inputs após cada step
        clearPressed();
      }
    } else {
      clearPressed();
    }

    activeUiButtons = [];
    vClear('#000');

    if (state === State.TITLE) renderTitle(dt);
    else if (state === State.SELECT) renderSelect(dt);
    else if (state === State.MAP) renderMap(dt);
    else if (state === State.GAME) renderSession();
    else if (state === State.WIN) renderWin();
    else if (state === State.GAMEOVER) renderGameOver();
    else if (state === State.CREDITS) renderCredits(dt);

    requestAnimationFrame(loop);
  }

  const loadingEl = document.getElementById('loading');
  if (loadingEl) loadingEl.classList.add('hidden');
  requestAnimationFrame(loop);

  // ============================================================
  // ===== TOP-DOWN (Zelda-style) — usado em fases 3, 6, 8 =====
  // ============================================================

  function dirToVec(dir) {
    if (dir === 'left')  return { x: -1, y: 0 };
    if (dir === 'right') return { x:  1, y: 0 };
    if (dir === 'up')    return { x:  0, y: -1 };
    return { x: 0, y: 1 };
  }

  function moveAxisTopdown(p, dx, dy) {
    const s = session;
    p.x += dx;
    p.y += dy;
    for (const w of s.walls) {
      const [wx, wy, ww, wh] = w;
      if (rectOverlap(p.x, p.y, p.w, p.h, wx, wy, ww, wh)) {
        if (dx > 0)      p.x = wx - p.w;
        else if (dx < 0) p.x = wx + ww;
        else if (dy > 0) p.y = wy - p.h;
        else if (dy < 0) p.y = wy + wh;
      }
    }
  }

  function updatePlayerTopdown(dt) {
    const s = session;
    const p = s.player;

    // timers
    if (p.invuln > 0) p.invuln -= dt;
    if (p.starTime > 0) p.starTime -= dt;
    if (p.speedTime > 0) p.speedTime -= dt;
    if (p.dashTime > 0) p.dashTime -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.shieldTime > 0) p.shieldTime -= dt;
    if (p.shieldCooldown > 0) p.shieldCooldown -= dt;
    if (p.attackTime > 0) p.attackTime -= dt;
    if (p.attackCooldown > 0) p.attackCooldown -= dt;

    // input cru (pra decidir facingDir antes de normalizar)
    let rawDx = 0, rawDy = 0;
    if (inputHeld('left'))  rawDx -= 1;
    if (inputHeld('right')) rawDx += 1;
    if (inputHeld('up'))    rawDy -= 1;
    if (inputHeld('down'))  rawDy += 1;

    if (rawDx !== 0 || rawDy !== 0) {
      if (Math.abs(rawDx) > Math.abs(rawDy)) {
        p.facingDir = rawDx > 0 ? 'right' : 'left';
      } else {
        p.facingDir = rawDy > 0 ? 'down' : 'up';
      }
      p.facing = (p.facingDir === 'left') ? -1 : 1;
    }

    let dx = rawDx, dy = rawDy;
    if (dx !== 0 && dy !== 0) { dx *= 0.7071; dy *= 0.7071; }

    const baseSpeed = 1.6 * (p.speedTime > 0 ? 1.7 : 1);

    if (p.dashTime > 0) {
      p.vx = (p.dashDx || 0) * 4.5;
      p.vy = (p.dashDy || 0) * 4.5;
    } else {
      p.vx = dx * baseSpeed;
      p.vy = dy * baseSpeed;
    }

    // poder especial
    if (inputPressed('power')) {
      const v = dirToVec(p.facingDir);
      if (p.char.id === 'flux' && p.dashCooldown <= 0) {
        p.dashTime = 0.28; p.dashCooldown = 2.2;
        p.invuln = Math.max(p.invuln, 0.28);
        p.dashDx = v.x; p.dashDy = v.y;
        playPowerup();
      } else if (p.char.id === 'lila' && p.shieldCooldown <= 0) {
        p.shieldTime = 4.0; p.shieldCooldown = 12.0;
        playPowerup();
      } else if (p.char.id === 'cori' && p.dashCooldown <= 0) {
        // pulo duplo vira pequeno dash de esquiva no topdown
        p.dashTime = 0.18; p.dashCooldown = 1.4;
        p.invuln = Math.max(p.invuln, 0.18);
        p.dashDx = v.x; p.dashDy = v.y;
        playJump();
      } else if (p.char.id === 'lucas' && p.attackCooldown <= 0) {
        p.attackTime = 0.3; p.attackCooldown = 0.4;
        p.lastAttackPower = 1.6;
        playAttack();
      }
    }

    // ataque
    if (inputPressed('attack') && p.attackCooldown <= 0 && p.attackTime <= 0) {
      p.attackTime = 0.25; p.attackCooldown = 0.35;
      p.lastAttackPower = 1.0;
      playAttack();
    }

    // movimento com colisão de paredes (eixo por eixo)
    moveAxisTopdown(p, p.vx, 0);
    moveAxisTopdown(p, 0, p.vy);

    // limites do mundo
    if (p.x < 0) p.x = 0;
    if (p.x + p.w > s.data.width)  p.x = s.data.width - p.w;
    if (p.y < 0) p.y = 0;
    if (p.y + p.h > s.data.height) p.y = s.data.height - p.h;

    // hitbox de ataque na direção que está olhando
    if (p.attackTime > 0) {
      const reach = 24;
      let ax, ay, aw, ah;
      if (p.facingDir === 'right')      { ax = p.x + p.w - 2;     ay = p.y;             aw = reach;  ah = p.h; }
      else if (p.facingDir === 'left')  { ax = p.x - reach + 2;   ay = p.y;             aw = reach;  ah = p.h; }
      else if (p.facingDir === 'down')  { ax = p.x;               ay = p.y + p.h - 2;   aw = p.w;    ah = reach; }
      else                              { ax = p.x;               ay = p.y - reach + 2; aw = p.w;    ah = reach; }

      for (const e of s.enemies) {
        if (e.dead) continue;
        if (!rectOverlap(ax, ay, aw, ah, e.x, e.y, enemyWidth(e), enemyHeight(e))) continue;
        if (e.type === 'boss') {
          if ((e.hitTimer || 0) <= 0) {
            e.hp -= (p.lastAttackPower || 1);
            e.hitTimer = 0.3;
            e.flashTime = 0.3;
            const bdx = (e.x + enemyWidth(e)/2) - (p.x + p.w/2);
            const bdy = (e.y + enemyHeight(e)/2) - (p.y + p.h/2);
            const mag = Math.sqrt(bdx*bdx + bdy*bdy) || 1;
            e.knockX = (bdx/mag) * 5;
            e.knockY = (bdy/mag) * 5;
            s.shake = Math.max(s.shake, 0.5);
            if (e.hp <= 0) {
              e.dead = true; e.deathTimer = 0;
              spawnPoof(e.x + enemyWidth(e)/2, e.y + enemyHeight(e)/2);
              spawnPoof(e.x + 4, e.y + 8);
              spawnPoof(e.x + enemyWidth(e) - 4, e.y + 8);
              s.won = true; s.winTimer = 0;
              playWin();
            } else {
              playStomp();
            }
          }
        } else if (e.type === 'pinata') {
          e.hp = (e.hp || 3) - 1;
          if (e.hp <= 0) {
            e.dead = true; e.deathTimer = 0;
            // pinhata quebrada solta moedas
            const cx = e.x + enemyWidth(e)/2;
            const cy = e.y + enemyHeight(e)/2;
            for (let i = 0; i < 4; i++) {
              s.pickups.push({ type: 'coin', x: cx - 8 + i * 5, y: cy + 4, taken: false, anim: 0 });
            }
            spawnSparkle(cx, cy);
            playCoin();
          } else {
            playAttack();
            spawnSparkle(e.x + enemyWidth(e)/2, e.y + enemyHeight(e)/2);
          }
        } else {
          e.dead = true; e.deathTimer = 0;
          playStomp();
          spawnPoof(e.x + enemyWidth(e)/2, e.y + enemyHeight(e)/2);
        }
      }
    }

    // contato com inimigos
    for (const e of s.enemies) {
      if (e.dead) continue;
      const ew = enemyWidth(e), eh = enemyHeight(e);
      if (!rectOverlap(p.x, p.y, p.w, p.h, e.x, e.y, ew, eh)) continue;
      if (e.type === 'pinata') continue; // pinhata não machuca
      if (p.starTime > 0 || p.dashTime > 0) {
        if (e.type === 'boss') {
          if ((e.hitTimer || 0) <= 0) {
            e.hp -= 1;
            e.hitTimer = 0.4;
            e.flashTime = 0.3;
            playStomp();
            if (e.hp <= 0) {
              e.dead = true; e.deathTimer = 0;
              spawnPoof(e.x + ew/2, e.y + eh/2);
              s.won = true; s.winTimer = 0;
              playWin();
            }
          }
        } else {
          e.dead = true; e.deathTimer = 0;
          spawnPoof(e.x + ew/2, e.y + eh/2);
        }
      } else {
        damagePlayer(1);
      }
    }

    // pickups
    for (const k of s.pickups) {
      if (k.taken) continue;
      if (rectOverlap(p.x, p.y, p.w, p.h, k.x - 2, k.y - 2, 14, 14)) {
        collectPickup(k);
      }
    }
  }

  function updateEnemiesTopdown(dt) {
    const s = session;
    for (const e of s.enemies) {
      // init preguiçoso do boss (default — tree boss inicializa no próprio branch)
      if (e.type === 'boss' && e.boss !== 'tree' && e.hp === undefined) {
        e.hp = e.maxHp || 8;
        e.maxHp = e.maxHp || 8;
        e.knockX = 0; e.knockY = 0;
        e.hitTimer = 0; e.flashTime = 0;
        e.charging = false; e.chargeTimer = 2.5;
      }

      if (e.dead) {
        e.deathTimer += dt;
        continue;
      }
      e.anim = Math.floor(s.time * 6);
      if (e.hitTimer > 0) e.hitTimer -= dt;
      if (e.flashTime > 0) e.flashTime -= dt;
      e.t = (e.t || 0) + dt;

      if (e.type === 'sombrero') {
        // vagueia + persegue se player está perto
        if (e.changeTimer === undefined) e.changeTimer = 0;
        e.changeTimer -= dt;
        if (e.changeTimer <= 0) {
          if (Math.random() < 0.25) { e.tvx = 0; e.tvy = 0; }
          else {
            const ang = Math.random() * Math.PI * 2;
            e.tvx = Math.cos(ang) * 0.55;
            e.tvy = Math.sin(ang) * 0.55;
          }
          e.changeTimer = 1 + Math.random() * 1.4;
        }
        const dpx = (s.player.x + s.player.w/2) - (e.x + enemyWidth(e)/2);
        const dpy = (s.player.y + s.player.h/2) - (e.y + enemyHeight(e)/2);
        const dist = Math.sqrt(dpx*dpx + dpy*dpy) || 1;
        if (dist < 90) {
          e.tvx = (dpx / dist) * 0.85;
          e.tvy = (dpy / dist) * 0.85;
        }
        e.vx += ((e.tvx || 0) - e.vx) * 0.1;
        e.vy += ((e.tvy || 0) - e.vy) * 0.1;
        e.facing = e.vx >= 0 ? 1 : -1;

        const oldX = e.x;
        e.x += e.vx;
        for (const w of s.walls) {
          if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), w[0], w[1], w[2], w[3])) {
            e.x = oldX; e.vx = -e.vx; e.tvx = -(e.tvx || 0);
            break;
          }
        }
        const oldY = e.y;
        e.y += e.vy;
        for (const w of s.walls) {
          if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), w[0], w[1], w[2], w[3])) {
            e.y = oldY; e.vy = -e.vy; e.tvy = -(e.tvy || 0);
            break;
          }
        }
      } else if (e.type === 'pinata') {
        // só fica balançando, não anda
        e.vx = 0; e.vy = 0;
      } else if (e.type === 'jaguar') {
        // onça: perseguidor agressivo (rápido + chase em raio grande)
        if (e.changeTimer === undefined) e.changeTimer = 0;
        e.changeTimer -= dt;
        if (e.changeTimer <= 0) {
          const ang = Math.random() * Math.PI * 2;
          e.tvx = Math.cos(ang) * 0.7;
          e.tvy = Math.sin(ang) * 0.7;
          e.changeTimer = 0.8 + Math.random() * 1.0;
        }
        const dpxJ = (s.player.x + s.player.w/2) - (e.x + enemyWidth(e)/2);
        const dpyJ = (s.player.y + s.player.h/2) - (e.y + enemyHeight(e)/2);
        const distJ = Math.sqrt(dpxJ*dpxJ + dpyJ*dpyJ) || 1;
        if (distJ < 160) {
          e.tvx = (dpxJ/distJ) * 1.4;
          e.tvy = (dpyJ/distJ) * 1.4;
        }
        e.vx += ((e.tvx || 0) - e.vx) * 0.13;
        e.vy += ((e.tvy || 0) - e.vy) * 0.13;
        e.facing = e.vx >= 0 ? 1 : -1;
        const oldXJ = e.x;
        e.x += e.vx;
        for (const w of s.walls) {
          if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), w[0], w[1], w[2], w[3])) {
            e.x = oldXJ; e.vx = -e.vx; e.tvx = -(e.tvx || 0);
            break;
          }
        }
        const oldYJ = e.y;
        e.y += e.vy;
        for (const w of s.walls) {
          if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), w[0], w[1], w[2], w[3])) {
            e.y = oldYJ; e.vy = -e.vy; e.tvy = -(e.tvy || 0);
            break;
          }
        }
      } else if (e.type === 'snake') {
        // cobra: patrulha linear (axis x ou y)
        if (e.axis === undefined) e.axis = 'x';
        if (e.speed === undefined) e.speed = 0.55;
        if (e.axis === 'x') {
          if (e.vx === 0) e.vx = e.speed;
          e.x += e.vx;
          if (e.rangeMin !== undefined && e.x < e.rangeMin) { e.x = e.rangeMin; e.vx = Math.abs(e.speed); }
          if (e.rangeMax !== undefined && e.x + enemyWidth(e) > e.rangeMax) { e.x = e.rangeMax - enemyWidth(e); e.vx = -Math.abs(e.speed); }
          e.facing = e.vx >= 0 ? 1 : -1;
        } else {
          if (e.vy === 0) e.vy = e.speed;
          e.y += e.vy;
          if (e.rangeMin !== undefined && e.y < e.rangeMin) { e.y = e.rangeMin; e.vy = Math.abs(e.speed); }
          if (e.rangeMax !== undefined && e.y + enemyHeight(e) > e.rangeMax) { e.y = e.rangeMax - enemyHeight(e); e.vy = -Math.abs(e.speed); }
          e.facing = 1;
        }
      } else if (e.type === 'guard') {
        // guarda parisiense: patrulha em linha + alerta se vê player no cone de visão
        if (e.alertTime === undefined) {
          e.alertTime = 0;
          e.axis = e.axis || 'x';
          e.speed = e.speed || 0.7;
          if (e.axis === 'x') { e.vx = e.speed; e.vy = 0; e.facingDir = 'right'; }
          else                { e.vx = 0; e.vy = e.speed; e.facingDir = 'down'; }
        }

        // estado: alerta (perseguindo) ou patrulha
        if (e.alertTime > 0) {
          e.alertTime -= dt;
          const pcx = s.player.x + s.player.w/2;
          const pcy = s.player.y + s.player.h/2;
          const ecxg = e.x + enemyWidth(e)/2;
          const ecyg = e.y + enemyHeight(e)/2;
          const dxg = pcx - ecxg;
          const dyg = pcy - ecyg;
          const distg = Math.sqrt(dxg*dxg + dyg*dyg) || 1;
          // velocidade de perseguição = 1.4x patrulha
          e.vx = (dxg / distg) * (e.speed * 2.0);
          e.vy = (dyg / distg) * (e.speed * 2.0);
          // facing aponta pro player (cone segue)
          if (Math.abs(dxg) > Math.abs(dyg)) e.facingDir = dxg > 0 ? 'right' : 'left';
          else                                e.facingDir = dyg > 0 ? 'down'  : 'up';

          // movimento com colisão nos walls
          const oldXg = e.x;
          e.x += e.vx;
          for (const w of s.walls) {
            if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), w[0], w[1], w[2], w[3])) {
              e.x = oldXg; break;
            }
          }
          const oldYg = e.y;
          e.y += e.vy;
          for (const w of s.walls) {
            if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), w[0], w[1], w[2], w[3])) {
              e.y = oldYg; break;
            }
          }
        } else {
          // patrulha em linha
          if (e.axis === 'x') {
            e.x += e.vx;
            if (e.x < e.rangeMin) { e.x = e.rangeMin; e.vx = Math.abs(e.speed); }
            if (e.x + enemyWidth(e) > e.rangeMax) { e.x = e.rangeMax - enemyWidth(e); e.vx = -Math.abs(e.speed); }
            e.facingDir = e.vx >= 0 ? 'right' : 'left';
          } else {
            e.y += e.vy;
            if (e.y < e.rangeMin) { e.y = e.rangeMin; e.vy = Math.abs(e.speed); }
            if (e.y + enemyHeight(e) > e.rangeMax) { e.y = e.rangeMax - enemyHeight(e); e.vy = -Math.abs(e.speed); }
            e.facingDir = e.vy >= 0 ? 'down' : 'up';
          }
          // detecta player no cone de visão (escudo/estrela/dash dão furtividade)
          const stealth = s.player.shieldTime > 0 || s.player.starTime > 0
                        || s.player.dashTime > 0 || s.player.invuln > 0.2;
          if (!stealth) {
            const pcx2 = s.player.x + s.player.w/2;
            const pcy2 = s.player.y + s.player.h/2;
            if (pointInGuardCone(e, pcx2, pcy2)) {
              e.alertTime = 3.0;
              playRumble();
              s.shake = Math.max(s.shake, 0.4);
              s.alertCount = (s.alertCount || 0) + 1;
            }
          }
        }
        e.facing = (e.facingDir === 'left') ? -1 : 1;
      } else if (e.type === 'boss' && e.boss === 'tree') {
        // ÁRVORE GIGANTE — boss final (top-down). Fica enraizada e ataca à distância.
        if (e.hp === undefined) {
          e.hp = e.maxHp || 15;
          e.maxHp = e.maxHp || 15;
          e.hitTimer = 0; e.flashTime = 0;
          e.attackTimer = 1.8;
          e.attackSeq = 0;
        }
        if (e.hitTimer > 0) e.hitTimer -= dt;
        if (e.flashTime > 0) e.flashTime -= dt;
        e.t = (e.t || 0) + dt;
        e.facing = (s.player.x > e.x) ? 1 : -1;

        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          const ratio = e.hp / (e.maxHp || 15);
          const phase = ratio <= 0.34 ? 3 : (ratio <= 0.67 ? 2 : 1);
          const pcxT = s.player.x + s.player.w/2;
          const pcyT = s.player.y + s.player.h/2;
          const bcxT = e.x + enemyWidth(e)/2;
          const bcyT = e.y + enemyHeight(e)/2 + 20;

          if (phase === 1) {
            // Fase 1: cospe semente sozinha
            spawnTreeSeed(bcxT, bcyT, pcxT, pcyT);
            e.attackTimer = 2.0 + Math.random() * 0.4;
          } else if (phase === 2) {
            // Fase 2: alterna sementes em leque com raízes
            if (e.attackSeq % 2 === 0) {
              spawnTreeSeed(bcxT - 14, bcyT, pcxT - 35, pcyT);
              spawnTreeSeed(bcxT,      bcyT, pcxT,      pcyT);
              spawnTreeSeed(bcxT + 14, bcyT, pcxT + 35, pcyT);
            } else {
              spawnTreeRootSpike(pcxT, pcyT);
            }
            e.attackSeq++;
            e.attackTimer = 1.5 + Math.random() * 0.3;
          } else {
            // Fase 3 (HP baixo): caos — sementes + raiz + frutas caindo
            spawnTreeSeed(bcxT - 10, bcyT, pcxT - 20, pcyT);
            spawnTreeSeed(bcxT + 10, bcyT, pcxT + 20, pcyT);
            spawnTreeRootSpike(pcxT + (Math.random()-0.5)*40, pcyT + (Math.random()-0.5)*40);
            spawnTreeFruit(pcxT + (Math.random() - 0.5) * 80, pcyT - 180);
            e.attackTimer = 1.0 + Math.random() * 0.2;
          }
        }
      } else if (e.type === 'boss') {
        // El Picante topdown (boss da Fase 3) — anda + investidas
        // aplica knockback
        if (e.knockX || e.knockY) {
          const oldX = e.x, oldY = e.y;
          e.x += e.knockX || 0;
          e.y += e.knockY || 0;
          for (const w of s.walls) {
            if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), w[0], w[1], w[2], w[3])) {
              e.x = oldX; e.y = oldY;
              e.knockX = 0; e.knockY = 0;
              break;
            }
          }
          e.knockX = (e.knockX || 0) * 0.78;
          e.knockY = (e.knockY || 0) * 0.78;
          if (Math.abs(e.knockX) < 0.15) e.knockX = 0;
          if (Math.abs(e.knockY) < 0.15) e.knockY = 0;
        }

        const dpx = (s.player.x + s.player.w/2) - (e.x + enemyWidth(e)/2);
        const dpy = (s.player.y + s.player.h/2) - (e.y + enemyHeight(e)/2);
        const dist = Math.sqrt(dpx*dpx + dpy*dpy) || 1;

        if (e.charging) {
          e.chargeDur -= dt;
          e.vx = e.chargeVx;
          e.vy = e.chargeVy;
          if (e.chargeDur <= 0) {
            e.charging = false;
            e.chargeTimer = 1.6 + Math.random() * 0.8;
          }
        } else {
          e.chargeTimer -= dt;
          const baseSpeed = (e.hp <= 2) ? 1.0 : (e.hp <= 5 ? 0.7 : 0.5);
          e.vx = (dpx / dist) * baseSpeed;
          e.vy = (dpy / dist) * baseSpeed;
          if (e.chargeTimer <= 0 && dist > 36) {
            e.charging = true;
            e.chargeDur = 0.55;
            const cs = (e.hp <= 2) ? 4.0 : 3.2;
            e.chargeVx = (dpx / dist) * cs;
            e.chargeVy = (dpy / dist) * cs;
            playRumble();
          }
        }
        e.facing = e.vx >= 0 ? 1 : -1;

        const oldX2 = e.x;
        e.x += e.vx;
        for (const w of s.walls) {
          if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), w[0], w[1], w[2], w[3])) {
            e.x = oldX2; e.vx = 0;
            if (e.charging) { e.charging = false; e.chargeTimer = 1.5 + Math.random() * 0.8; }
            break;
          }
        }
        const oldY2 = e.y;
        e.y += e.vy;
        for (const w of s.walls) {
          if (rectOverlap(e.x, e.y, enemyWidth(e), enemyHeight(e), w[0], w[1], w[2], w[3])) {
            e.y = oldY2; e.vy = 0;
            if (e.charging) { e.charging = false; e.chargeTimer = 1.5 + Math.random() * 0.8; }
            break;
          }
        }
      }
    }
    s.enemies = s.enemies.filter(e => !(e.dead && e.deathTimer > 1.4 && e.type !== 'boss')
                                   && !(e.dead && e.deathTimer > 2.5));
  }

  // ===== SPRITES TOP-DOWN =====

  function drawWallTop(x, y, w, h) {
    const s = session;
    vRect(x, y, w, h, s.data.wallBody || '#a86848');
    vRect(x, y, w, 3, s.data.wallTop || '#d49058');
    vRect(x, y + h - 2, w, 2, s.data.wallDark || '#5a3018');
    for (let bx = 0; bx < w; bx += 16) {
      vRect(x + bx, y + 5, 1, h - 8, 'rgba(0,0,0,0.18)');
    }
    for (let by = 0; by < h; by += 12) {
      vRect(x + 4, y + by, w - 8, 1, 'rgba(0,0,0,0.08)');
    }
  }

  function drawCactus(x, y) {
    const green = '#5a8044';
    const greenDark = '#3a5a28';
    const greenLight = '#7aa860';
    // sombra
    vRect(x + 1, y + 32, 16, 3, 'rgba(0,0,0,0.25)');
    // tronco
    vRect(x + 6, y + 4, 6, 28, green);
    vRect(x + 6, y + 4, 1, 28, greenLight);
    vRect(x + 11, y + 4, 1, 28, greenDark);
    // braço esquerdo
    vRect(x, y + 14, 4, 3, green);
    vRect(x, y + 10, 3, 7, green);
    vRect(x, y + 10, 1, 7, greenLight);
    // braço direito
    vRect(x + 14, y + 16, 4, 3, green);
    vRect(x + 15, y + 12, 3, 8, green);
    vRect(x + 17, y + 12, 1, 8, greenDark);
    // topo arredondado
    vRect(x + 7, y + 2, 4, 2, green);
    vRect(x + 8, y, 2, 2, green);
    // espinhos
    vRect(x + 8, y + 8, 1, 1, '#fff');
    vRect(x + 9, y + 14, 1, 1, '#fff');
    vRect(x + 8, y + 22, 1, 1, '#fff');
    vRect(x + 10, y + 26, 1, 1, '#fff');
    // florzinha
    vRect(x + 8, y - 1, 2, 1, '#ff7ac6');
  }

  function drawAgave(x, y) {
    const g = '#7aa860';
    const gd = '#3a5a28';
    // sombra
    vRect(x, y + 14, 18, 2, 'rgba(0,0,0,0.2)');
    // folhas em estrela
    vRect(x + 7, y, 2, 12, g);
    vRect(x + 7, y, 1, 12, gd);
    vRect(x + 3, y + 2, 4, 10, g);
    vRect(x + 9, y + 2, 4, 10, g);
    vRect(x + 1, y + 6, 3, 7, g);
    vRect(x + 12, y + 6, 3, 7, g);
    vRect(x, y + 9, 2, 4, g);
    vRect(x + 14, y + 9, 2, 4, g);
    // detalhe central
    vRect(x + 6, y + 9, 4, 3, gd);
  }

  function drawRockDeco(x, y) {
    vRect(x, y + 8, 16, 5, 'rgba(0,0,0,0.25)');
    vRect(x + 2, y + 4, 12, 6, '#a08070');
    vRect(x + 2, y + 4, 12, 1, '#c8a890');
    vRect(x + 4, y + 2, 8, 2, '#a08070');
    vRect(x + 4, y + 2, 8, 1, '#c8a890');
    vRect(x + 3, y + 9, 10, 1, '#604838');
    vRect(x + 6, y + 5, 2, 2, '#604838');
  }

  function drawSombrero(x, y, frame, facing) {
    const hat = '#d4a868';
    const hatDark = '#8a5a28';
    const hatLight = '#e8c890';
    const stripe = '#e64949';
    const stripeDark = '#a82828';
    function pf(cx, cy, cw, ch, color) {
      const fcx = facing < 0 ? 14 - cx - cw : cx;
      vRect(x + fcx, y + cy, cw, ch, color);
    }
    const bob = frame === 1 ? -1 : 0;
    // cone do chapéu
    pf(5, 1 + bob, 4, 3, hat);
    pf(4, 4 + bob, 6, 2, hat);
    pf(5, 1 + bob, 1, 3, hatLight);
    // faixa colorida
    pf(4, 4 + bob, 6, 1, stripe);
    pf(4, 5 + bob, 6, 1, stripeDark);
    // aba larga
    pf(0, 6 + bob, 14, 3, hat);
    pf(0, 6 + bob, 14, 1, hatLight);
    pf(0, 8 + bob, 14, 1, hatDark);
    // olhos brilhando debaixo da aba
    pf(4, 10, 2, 2, '#000');
    pf(8, 10, 2, 2, '#000');
    pf(4, 10, 1, 1, '#ff4444');
    pf(8, 10, 1, 1, '#ff4444');
    // bigode
    pf(4, 13, 6, 1, '#1a1a1a');
    pf(3, 13, 1, 1, '#1a1a1a');
    pf(10, 13, 1, 1, '#1a1a1a');
    // perninhas alternadas
    const legBob = frame === 1 ? 1 : 0;
    pf(4, 14, 2, 4 - legBob, hatDark);
    pf(8, 14, 2, 3 + legBob, hatDark);
    pf(3, 17, 3, 1, '#3a2418');
    pf(8, 17, 3, 1, '#3a2418');
  }

  function drawPinata(x, y, t, hp) {
    const sway = Math.sin(t * 2) * 1;
    const damage = 3 - (hp || 3);
    // corda
    vRect(x + 7, y - 6, 1, 6, '#5a3a1a');
    // corpo do burrinho (camadas de papel colorido)
    vRect(x + 2 + sway, y + 2, 12, 8, '#ffeb3b');
    vRect(x + 2 + sway, y + 2, 12, 2, '#3aa6ff');
    vRect(x + 2 + sway, y + 6, 12, 2, '#ff7ac6');
    vRect(x + 2 + sway, y + 9, 12, 2, '#46d36a');
    // sombra interior
    vRect(x + 2 + sway, y + 9, 12, 1, '#3a5a28');
    // cabeça
    vRect(x + 12 + sway, y, 4, 4, '#ffeb3b');
    vRect(x + 14 + sway, y, 2, 2, '#3aa6ff');
    // orelhas
    vRect(x + 12 + sway, y - 2, 1, 2, '#ff7ac6');
    vRect(x + 15 + sway, y - 2, 1, 2, '#ff7ac6');
    // olho
    vRect(x + 14 + sway, y + 1, 1, 1, '#000');
    // pernas
    vRect(x + 4 + sway, y + 11, 2, 3, '#ff7ac6');
    vRect(x + 10 + sway, y + 11, 2, 3, '#ff7ac6');
    // cauda
    vRect(x + sway, y + 4, 2, 3, '#3aa6ff');
    // rachaduras conforme dano
    if (damage >= 1) { vRect(x + 6 + sway, y + 4, 1, 4, '#3a1010'); vRect(x + 5 + sway, y + 3, 1, 1, '#3a1010'); }
    if (damage >= 2) { vRect(x + 9 + sway, y + 5, 1, 4, '#3a1010'); vRect(x + 10 + sway, y + 4, 1, 1, '#3a1010'); }
  }

  function drawElPicante(x, y, frame, charging, flash) {
    const body = flash ? '#ff9090' : '#c8202a';
    const dark = flash ? '#ff5050' : '#8a1018';
    const light = flash ? '#ffcccc' : '#e84850';
    const stalk = '#3a8044';
    const wob = frame === 1 ? -1 : 0;
    // sombrero do boss
    vRect(x + 4, y - 5, 20, 3, '#d4a868');
    vRect(x + 4, y - 4, 20, 1, '#e8c890');
    vRect(x + 2, y - 2, 24, 3, '#c89854');
    vRect(x + 2, y, 24, 1, '#8a6028');
    vRect(x + 9, y - 9, 10, 4, '#d4a868');
    vRect(x + 10, y - 8, 8, 1, '#e8c890');
    // faixa do sombrero
    vRect(x + 10, y - 5, 8, 1, '#e64949');
    // talo
    vRect(x + 12, y + 1, 4, 4, stalk);
    vRect(x + 13, y, 2, 2, stalk);
    // corpo (pimenta)
    vRect(x + 4, y + 5, 20, 14 + wob, body);
    vRect(x + 6, y + 19 + wob, 16, 6, body);
    vRect(x + 8, y + 25 + wob, 12, 4, body);
    vRect(x + 11, y + 29 + wob, 6, 3, body);
    // highlights
    vRect(x + 5, y + 6, 2, 10, light);
    vRect(x + 7, y + 16, 1, 5, light);
    // sombra do lado direito
    vRect(x + 22, y + 7, 2, 16 + wob, dark);
    vRect(x + 20, y + 23 + wob, 2, 4, dark);
    vRect(x + 17, y + 29 + wob, 2, 3, dark);
    // olhos brancos
    vRect(x + 9, y + 9, 4, 4, '#fff');
    vRect(x + 15, y + 9, 4, 4, '#fff');
    // pupilas (amarelas quando atacando)
    vRect(x + 10, y + 10, 2, 2, charging ? '#ffeb3b' : '#000');
    vRect(x + 16, y + 10, 2, 2, charging ? '#ffeb3b' : '#000');
    // sobrancelhas raivosas
    vRect(x + 8, y + 7, 5, 1, '#3a0808');
    vRect(x + 15, y + 7, 5, 1, '#3a0808');
    vRect(x + 8, y + 8, 1, 1, '#3a0808');
    vRect(x + 19, y + 8, 1, 1, '#3a0808');
    // boca
    if (charging) {
      vRect(x + 11, y + 14, 6, 4, '#3a0808');
      vRect(x + 12, y + 15, 4, 2, '#ffcc44');
      vRect(x + 13, y + 13, 2, 1, '#fff');
    } else {
      vRect(x + 11, y + 16, 6, 1, '#3a0808');
      vRect(x + 12, y + 17, 4, 1, '#3a0808');
    }
    // bracinhos com punhos
    const armBob = frame === 1 ? 1 : 0;
    vRect(x + 1, y + 13 + armBob, 3, 5, body);
    vRect(x + 24, y + 13 - armBob, 3, 5, body);
    vRect(x, y + 17 + armBob, 4, 4, '#3a0808');
    vRect(x + 24, y + 17 - armBob, 4, 4, '#3a0808');
    vRect(x + 1, y + 18 + armBob, 1, 2, '#a82828');
    vRect(x + 26, y + 18 - armBob, 1, 2, '#a82828');
    // perninhas
    const legBob = frame === 1 ? 1 : 0;
    vRect(x + 10, y + 30, 2, 3 - legBob, '#3a0808');
    vRect(x + 16, y + 30, 2, 2 + legBob, '#3a0808');
    vRect(x + 9, y + 32, 4, 1, '#1a0202');
    vRect(x + 15, y + 32, 4, 1, '#1a0202');
  }

  function drawCharacterTopdown(c, x, y, w, h, dir, frame, attacking, shield) {
    const facing = (dir === 'left') ? -1 : 1;
    const sw = h * (16/24);
    ctx.save();
    if (facing < 0) {
      ctx.translate(ox + (x + w/2) * scale, 0);
      ctx.scale(-1, 1);
      ctx.translate(-(ox + (x + w/2) * scale), 0);
    }
    drawCharacter(c, x + (w - sw)/2, y, sw, frame);
    ctx.restore();

    // pequena setinha em cima da cabeça apontando direção
    if (dir === 'up') {
      vRect(x + w/2 - 1, y - 4, 2, 3, '#ffeb3b');
      vRect(x + w/2 - 2, y - 2, 4, 1, '#ffeb3b');
    } else if (dir === 'down') {
      vRect(x + w/2 - 1, y + h + 1, 2, 3, '#ffeb3b');
      vRect(x + w/2 - 2, y + h + 1, 4, 1, '#ffeb3b');
    }

    if (shield) {
      vCircleStroke(x + w/2, y + h/2, 14, 'rgba(120,200,255,0.9)', 2);
      vCircleStroke(x + w/2, y + h/2, 16, 'rgba(120,200,255,0.4)', 1);
    }
  }

  function drawAttackTopdown(x, y, w, h, dir) {
    const reach = 22;
    let ax, ay, aw, ah, tipX, tipY;
    if (dir === 'right')      { ax = x + w - 2;     ay = y + 2;         aw = reach;  ah = h - 4; tipX = ax + aw - 4; tipY = ay + ah/2 - 2; }
    else if (dir === 'left')  { ax = x - reach + 2; ay = y + 2;         aw = reach;  ah = h - 4; tipX = ax;          tipY = ay + ah/2 - 2; }
    else if (dir === 'down')  { ax = x + 2;         ay = y + h - 2;     aw = w - 4;  ah = reach; tipX = ax + aw/2 - 2; tipY = ay + ah - 4; }
    else                      { ax = x + 2;         ay = y - reach + 2; aw = w - 4;  ah = reach; tipX = ax + aw/2 - 2; tipY = ay; }
    vRect(ax, ay, aw, ah, 'rgba(255,255,255,0.45)');
    vRect(ax + 1, ay + 1, Math.max(0, aw - 2), Math.max(0, ah - 2), 'rgba(255,255,255,0.85)');
    vRect(tipX, tipY, 4, 3, '#ffeb3b');
    vRect(tipX - 1, tipY + 1, 6, 1, '#ffeb3b');
  }

  function renderBossBar(boss) {
    const w = 200;
    const x = (VW - w) / 2;
    const y = 26;
    vRect(x - 2, y - 2, w + 4, 14, 'rgba(0,0,0,0.75)');
    vRect(x, y, w, 10, '#3a1010');
    const ratio = Math.max(0, boss.hp / (boss.maxHp || 8));
    vRect(x, y, w * ratio, 10, '#e64949');
    vRect(x, y, w * ratio, 2, '#ff8888');
    vStroke(x - 2, y - 2, w + 4, 14, '#fff', 1);
    vText('★ ' + (boss.name || 'EL PICANTE') + ' ★', VW/2, y + 5, 9, '#fff', { bold: true, shadow: '#000' });
  }

  // ===== RENDER TOP-DOWN =====
  function renderSessionTopdown() {
    const s = session;
    const camX = Math.floor(s.cameraX);
    const camY = Math.floor(s.cameraY);
    const shakeX = s.shake > 0 ? (Math.random() - 0.5) * s.shake * 4 : 0;
    const shakeY = s.shake > 0 ? (Math.random() - 0.5) * s.shake * 3 : 0;
    const cx = camX + shakeX;
    const cy = camY + shakeY;

    // chão (areia)
    vRect(0, 0, VW, VH, s.data.sandColor || '#e8c884');
    // padrão de areia (pontilhado em tiles 40x40)
    const sandDark = s.data.sandDark || '#c8a868';
    for (let i = -1; i < Math.ceil(VW/40) + 1; i++) {
      for (let j = -1; j < Math.ceil(VH/40) + 1; j++) {
        const tx = i * 40 - (((cx % 40) + 40) % 40);
        const ty = j * 40 - (((cy % 40) + 40) % 40);
        vRect(tx + 2,  ty + 2,  3, 3, sandDark);
        vRect(tx + 22, ty + 18, 2, 2, sandDark);
        vRect(tx + 14, ty + 30, 2, 2, sandDark);
        vRect(tx + 32, ty + 8,  2, 2, sandDark);
      }
    }

    // monta lista de drawables (decoração + inimigos + player) pra ordenar por y
    const drawables = [];
    for (const d of s.decorations) {
      if (d.x - cx < -40 || d.x - cx > VW + 40) continue;
      drawables.push({ y: d.y + 20, kind: 'deco', obj: d });
    }
    for (const e of s.enemies) {
      if (e.x - cx < -40 || e.x - cx > VW + 40) continue;
      drawables.push({ y: e.y + enemyHeight(e), kind: 'enemy', obj: e });
    }
    drawables.push({ y: s.player.y + s.player.h, kind: 'player' });
    drawables.sort((a, b) => a.y - b.y);

    // paredes (sempre desenhadas; depth sort entre paredes e personagens ficaria caro)
    for (const w of s.walls) {
      if (w[0] + w[2] - cx < 0 || w[0] - cx > VW) continue;
      if (w[1] + w[3] - cy < 0 || w[1] - cy > VH) continue;
      drawWallTop(w[0] - cx, w[1] - cy, w[2], w[3]);
    }

    // goal area (renderizado embaixo, com glow)
    if (s.goal && s.goal.type === 'area' && s.goal.x !== undefined) {
      drawGoalArea(s.goal, cx, cy, s.time);
    }

    // pickups (no chão, embaixo de tudo)
    for (const k of s.pickups) {
      if (k.taken) continue;
      if (k.x - cx < -20 || k.x - cx > VW + 20) continue;
      if (k.y - cy < -20 || k.y - cy > VH + 20) continue;
      const f = Math.floor((k.anim || 0));
      if (k.type === 'coin')               drawCoin(k.x - cx, k.y - cy, f);
      else if (k.type === 'heart')         drawHeart(k.x - cx, k.y - cy, 10);
      else if (k.type === 'star')          drawStarPickup(k.x - cx, k.y - cy, k.anim);
      else if (k.type === 'bolt')          drawBolt(k.x - cx, k.y - cy, f);
      else if (k.type === 'heartContainer') drawHeartContainer(k.x - cx, k.y - cy, k.anim || 0);
    }

    // cones de visão dos guardas (entre pickups e entidades)
    for (const e of s.enemies) {
      if (e.dead || e.type !== 'guard') continue;
      if (e.x - cx < -120 || e.x - cx > VW + 120) continue;
      drawVisionCone(e, cx, cy, e.alertTime > 0);
    }

    // entidades em ordem de y
    for (const d of drawables) {
      if (d.kind === 'deco') {
        const o = d.obj;
        if (o.type === 'cactus')         drawCactus(o.x - cx, o.y - cy);
        else if (o.type === 'agave')     drawAgave(o.x - cx, o.y - cy);
        else if (o.type === 'rock')      drawRockDeco(o.x - cx, o.y - cy);
        else if (o.type === 'lamppost')  drawLamppost(o.x - cx, o.y - cy);
        else if (o.type === 'cafeTable') drawCafeTable(o.x - cx, o.y - cy);
        else if (o.type === 'eiffel')    drawEiffelTower(o.x - cx, o.y - cy);
        else if (o.type === 'jungleTree') drawJungleTree(o.x - cx, o.y - cy);
        else if (o.type === 'fern')       drawFern(o.x - cx, o.y - cy);
        else if (o.type === 'vines')      drawVines(o.x - cx, o.y - cy);
      } else if (d.kind === 'enemy') {
        const e = d.obj;
        const f = e.anim % 2;
        ctx.save();
        if (e.dead) ctx.globalAlpha = Math.max(0, 1 - e.deathTimer * 1.0);
        if (e.type === 'sombrero')     drawSombrero(e.x - cx, e.y - cy, f, e.facing);
        else if (e.type === 'pinata')  drawPinata(e.x - cx, e.y - cy, e.t || 0, e.hp);
        else if (e.type === 'guard')   drawGuard(e.x - cx, e.y - cy, f, e.facing, e.alertTime > 0);
        else if (e.type === 'jaguar')  drawJaguar(e.x - cx, e.y - cy, f, e.facing);
        else if (e.type === 'snake')   drawSnake(e.x - cx, e.y - cy, f, e.facing);
        else if (e.type === 'boss') {
          if (e.boss === 'tree') drawTreeBoss(e.x - cx, e.y - cy, f, e.flashTime > 0);
          else drawElPicante(e.x - cx, e.y - cy, f, e.charging, e.flashTime > 0);
        }
        ctx.restore();
      } else {
        const p = s.player;
        if (s.dead) continue; // dead player rendered separately
        const blink = p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0;
        if (blink) continue;
        const moving = (Math.abs(p.vx) + Math.abs(p.vy) > 0.2);
        const frame = moving ? Math.floor(s.time * 8) % 2 : 0;
        drawCharacterTopdown(p.char, p.x - cx, p.y - cy, p.w, p.h, p.facingDir, frame, p.attackTime > 0, p.shieldTime > 0);
        if (p.attackTime > 0) drawAttackTopdown(p.x - cx, p.y - cy, p.w, p.h, p.facingDir);
        if (p.starTime > 0) {
          vCircleStroke(p.x - cx + p.w/2, p.y - cy + p.h/2, 14, 'rgba(255,235,59,0.8)', 2);
        }
        if (p.dashTime > 0) {
          vCircleStroke(p.x - cx + p.w/2, p.y - cy + p.h/2, 16, 'rgba(120,200,255,0.6)', 2);
        }
      }
    }

    // player morto rodando
    if (s.dead) {
      const p = s.player;
      ctx.save();
      const cxs = ox + (p.x - cx + p.w/2) * scale;
      const cys = oy + (p.y - cy + p.h/2) * scale;
      ctx.translate(cxs, cys);
      ctx.rotate(s.deathTimer * 6);
      ctx.translate(-cxs, -cys);
      drawCharacterTopdown(p.char, p.x - cx, p.y - cy, p.w, p.h, 'down', 1, false, false);
      ctx.restore();
    }

    // partículas
    for (const pa of s.particles) {
      vRect(pa.x - cx - pa.size/2, pa.y - cy - pa.size/2, pa.size, pa.size, pa.color);
    }

    // projéteis (boss da árvore)
    for (const proj of (s.projectiles || [])) {
      if (proj.x - cx < -30 || proj.x - cx > VW + 30) continue;
      if (proj.y - cy < -30 || proj.y - cy > VH + 30) continue;
      if (proj.type === 'seed') drawTreeSeed(proj.x - cx, proj.y - cy, proj.t);
      else if (proj.type === 'rootSpike') drawRootSpike(proj.x - cx, proj.y - cy, proj.t, proj.warningTime);
      else if (proj.type === 'fruit') drawFallingFruit(proj.x - cx, proj.y - cy, proj.t, proj.life);
    }

    // HUD do boss (se houver)
    const boss = s.enemies.find(e => e.type === 'boss' && !e.dead);
    if (boss) renderBossBar(boss);

    renderHud();
  }

  // ===== DEBUG =====
  window.__game = {
    save, characters, phases,
    reset() { localStorage.removeItem(SAVE_KEY); location.reload(); },
    unlockAll() { save.unlockedPhase = 8; saveGame(); },
    god() { if (session && session.player) { session.player.invuln = 9999; session.player.maxHp = 99; session.player.hp = 99; } }
  };
})();
