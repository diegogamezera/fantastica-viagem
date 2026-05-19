// ============================================================
// FASE 3 — MÉXICO (top-down / estilo Zelda)
// Cenário: deserto mexicano com cactos e ágaves, ao pôr do sol
// Inimigos: sombreros vivos + piñatas (quebráveis)
// BOSS FINAL: El Picante — pimenta gigante com sombrero
// ============================================================

window.PHASE_DATA = window.PHASE_DATA || {};

window.PHASE_DATA[3] = {
  id: 3,
  name: 'MÉXICO',
  type: 'topdown',

  width: 720,
  height: 540,

  // paleta do deserto ao entardecer
  sandColor:  '#e8c884',
  sandDark:   '#c8a868',
  wallBody:   '#c47848',
  wallTop:    '#e89858',
  wallDark:   '#7a4828',

  // player começa em cima à esquerda
  player: { x: 60, y: 60 },
  // no topdown a vitória vem da morte do boss; goal é só meta-info
  goal:   { type: 'boss' },

  // platforms é só usado em platformer
  platforms: [],

  // paredes de adobe — formam corredor superior + arena do boss embaixo
  walls: [
    // bordas externas
    [  0,   0, 720,  16],   // topo
    [  0, 524, 720,  16],   // base
    [  0,   0,  16, 540],   // esquerda
    [704,   0,  16, 540],   // direita

    // parede divisória entre corredor e arena (com 3 passagens)
    [ 16, 220, 220,  16],   // segmento esquerdo  (acaba em x=236)
    [296, 220,  88,  16],   // segmento central   (de 296 a 384)
    [444, 220, 260,  16],   // segmento direito   (de 444 a 704)
    // passagens: 236→296 (60px), 384→444 (60px), nenhum gap direito (parede vai até 704)

    // pilares dentro da arena (cobertura contra as cargas do boss)
    [192, 304,  32,  32],
    [496, 304,  32,  32],
    [192, 436,  32,  32],
    [496, 436,  32,  32],
  ],

  decorations: [
    // corredor superior
    { type: 'cactus', x:  40, y:  30 },
    { type: 'cactus', x: 660, y:  30 },
    { type: 'agave',  x: 360, y:  40 },
    { type: 'rock',   x: 220, y: 170 },
    { type: 'rock',   x: 500, y: 170 },
    { type: 'agave',  x: 100, y: 170 },
    { type: 'agave',  x: 600, y: 170 },

    // arena
    { type: 'cactus', x:  40, y: 280 },
    { type: 'cactus', x: 660, y: 280 },
    { type: 'rock',   x: 350, y: 270 },
    { type: 'agave',  x: 100, y: 488 },
    { type: 'agave',  x: 600, y: 488 },
    { type: 'cactus', x:  40, y: 488 },
    { type: 'cactus', x: 660, y: 488 },
    { type: 'rock',   x: 350, y: 500 },
  ],

  enemies: [
    // sombreros vagueando no corredor superior
    { type: 'sombrero', x: 220, y:  60 },
    { type: 'sombrero', x: 500, y: 140 },
    // sombreros na arena (longe do boss pra não amontoar)
    { type: 'sombrero', x: 100, y: 380 },
    { type: 'sombrero', x: 620, y: 380 },

    // piñatas quebráveis (3 hits cada, soltam moedas)
    { type: 'pinata',   x: 340, y: 290, hp: 3 },
    { type: 'pinata',   x: 340, y: 400, hp: 3 },

    // BOSS — El Picante no meio da arena
    { type: 'boss',     x: 346, y: 360, maxHp: 8 },
  ],

  pickups: [
    // moedas em fileira no corredor superior
    { type: 'coin',  x: 100, y:  60 },
    { type: 'coin',  x: 160, y:  60 },
    { type: 'coin',  x: 280, y:  60 },
    { type: 'coin',  x: 340, y:  60 },
    { type: 'coin',  x: 400, y:  60 },
    { type: 'coin',  x: 460, y:  60 },
    { type: 'heart', x: 600, y:  60 },

    // moedas entre os obstáculos antes da parede
    { type: 'coin',  x:  80, y: 170 },
    { type: 'coin',  x: 640, y: 170 },
    { type: 'star',  x: 360, y: 180 },

    // entradas da arena
    { type: 'bolt',  x:  60, y: 270 },
    { type: 'coin',  x: 260, y: 270 },
    { type: 'coin',  x: 420, y: 270 },

    // dentro da arena (perto dos pilares, pra recompensar cobertura)
    { type: 'coin',  x: 180, y: 360 },
    { type: 'coin',  x: 520, y: 360 },
    { type: 'heart', x:  60, y: 480 },
    { type: 'heart', x: 640, y: 480 },
  ],
};
