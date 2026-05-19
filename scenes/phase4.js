// ============================================================
// FASE 4 — ITÁLIA (plataforma 2D)
// Cenário: colinas toscanas com ciprestes e parreirais
// Inimigos: PIZZAS caminhantes (com olhos e perninhas)
// Goal: Torre de Pisa inclinada com bandeira italiana
// ============================================================

window.PHASE_DATA = window.PHASE_DATA || {};

window.PHASE_DATA[4] = {
  id: 4,
  name: 'ITÁLIA',
  type: 'platformer',

  width: 2800,
  height: 270,

  // paleta toscana ao entardecer
  skyTop: '#ffd4a8',
  skyBottom: '#ffeec8',
  mountainColor: '#a890b8',
  mountainSnow: '#d4c8e0',
  hillColor: '#9ec070',
  hillShadow: '#5a8044',
  groundTop: '#d8b878',
  groundBody: '#a88858',
  groundDark: '#5a4828',
  platformTop: '#f0d8a0',
  platformBody: '#c89858',
  platformDark: '#7a5828',

  player: { x: 40, y: 200 },
  goal:   { x: 2580, y: 130, type: 'pisaTower' },

  platforms: [
    // chão inicial
    [0,    240, 850, 30],

    // plataformas elevadas (caminho alto pra moedas)
    [200,  200, 80, 8],
    [340,  175, 80, 8],
    [490,  200, 70, 8],
    [640,  175, 80, 8],

    // BURACO 1: 850..915 (65px)
    [915,  240, 600, 30],

    // plataformas no meio
    [1000, 200, 70, 8],
    [1130, 175, 70, 8],
    [1260, 200, 70, 8],
    [1380, 175, 70, 8],

    // BURACO 2: 1515..1585 (70px) com plat de socorro
    [1520, 195, 50, 8],
    [1585, 240, 680, 30],

    // sequência subindo (cada degrau ~25-30px, gaps <= 50px)
    [1660, 205, 80, 8],
    [1780, 175, 80, 8],
    [1900, 150, 80, 8],
    [2020, 175, 80, 8],
    [2140, 205, 80, 8],

    // chão final
    [2265, 240, 100, 30],

    // escadaria subindo até a Torre de Pisa
    [2365, 215, 60, 8],
    [2425, 190, 60, 8],
    [2485, 165, 60, 8],

    // plataforma do goal (Torre de Pisa)
    [2545, 165, 240, 50],
  ],

  decorations: [
    // ciprestes ao longo do cenário (vibe toscana)
    { type: 'cypress', x: 80,   y: 188 },
    { type: 'cypress', x: 580,  y: 188 },
    { type: 'cypress', x: 870,  y: 188 },
    { type: 'cypress', x: 1090, y: 188 },
    { type: 'cypress', x: 1450, y: 188 },
    { type: 'cypress', x: 1900, y: 188 },
    { type: 'cypress', x: 2200, y: 188 },

    // uvas em estacas
    { type: 'grapes',  x: 360,  y: 200 },
    { type: 'grapes',  x: 740,  y: 200 },
    { type: 'grapes',  x: 1250, y: 200 },
    { type: 'grapes',  x: 1720, y: 200 },
    { type: 'grapes',  x: 2080, y: 200 },

    // ruínas romanas (reuso de coluna grega)
    { type: 'column',  x: 1180, y: 180 },
    { type: 'column',  x: 2360, y: 180 },
  ],

  enemies: [
    // pizzas caminhantes em vários trechos
    { type: 'pizza', x: 380,  y: 226, rangeMin: 320,  rangeMax: 600  },
    { type: 'pizza', x: 700,  y: 226, rangeMin: 650,  rangeMax: 830  },
    { type: 'pizza', x: 1100, y: 226, rangeMin: 1000, rangeMax: 1280 },
    { type: 'pizza', x: 1340, y: 226, rangeMin: 1290, rangeMax: 1500 },
    { type: 'pizza', x: 1750, y: 226, rangeMin: 1620, rangeMax: 1900 },
    { type: 'pizza', x: 2080, y: 226, rangeMin: 1980, rangeMax: 2240 },
    // harpia voadora pra variar
    { type: 'harpy', x: 1700, y: 100, rangeMin: 1620, rangeMax: 1900, baseY: 100 },
  ],

  pickups: [
    // primeiro trecho (chão)
    { type: 'coin',  x: 180,  y: 215 },
    { type: 'coin',  x: 260,  y: 175 },
    { type: 'coin',  x: 380,  y: 150 },
    { type: 'heart', x: 510,  y: 175 },
    { type: 'coin',  x: 670,  y: 150 },
    { type: 'coin',  x: 800,  y: 215 },

    // segundo trecho
    { type: 'coin',  x: 1020, y: 180 },
    { type: 'star',  x: 1150, y: 150 },
    { type: 'coin',  x: 1290, y: 180 },
    { type: 'coin',  x: 1400, y: 150 },

    // recuperação após buraco
    { type: 'coin',  x: 1540, y: 170 },
    { type: 'bolt',  x: 1680, y: 175 },

    // escadaria
    { type: 'coin',  x: 1810, y: 150 },
    { type: 'coin',  x: 1920, y: 125 },
    { type: 'coin',  x: 2050, y: 150 },
    { type: 'coin',  x: 2170, y: 180 },

    // moedas finais
    { type: 'coin',  x: 2395, y: 190 },
    { type: 'coin',  x: 2455, y: 165 },
    { type: 'heart', x: 2515, y: 140 },
  ],
};
