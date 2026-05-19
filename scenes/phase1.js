// ============================================================
// FASE 1 — GRÉCIA (plataforma 2D)
// Cenário: ruínas antigas, colunas brancas, céu azul, oliveiras
// Inimigos: sátiros saltitantes + harpias voadoras
// ============================================================
//
// Notas de design:
// - Pulo simples cobre ~95px horizontal e ~80px vertical.
// - Todos os gaps foram reduzidos pra <= 70px (passa com folga).
// - Plataformas elevadas em sequência sobem no máx 30px de cada vez.
// ============================================================

window.PHASE_DATA = window.PHASE_DATA || {};

window.PHASE_DATA[1] = {
  id: 1,
  name: 'GRÉCIA',
  type: 'platformer',

  width: 2700,
  height: 270,

  skyTop: '#7ec8ff',
  skyBottom: '#ffd9a8',
  mountainColor: '#9ca8c8',
  mountainShadow: '#6a7a99',
  hillColor: '#d4cfa0',
  hillShadow: '#a89868',
  groundTop: '#e8d99a',
  groundBody: '#a89868',
  groundDark: '#6e5a3a',
  platformTop: '#fff5d6',
  platformBody: '#d8c896',
  platformDark: '#8a7a4a',

  player: { x: 40, y: 200 },
  goal:   { x: 2520, y: 168 },

  // [x, y, w, h]
  platforms: [
    // chão inicial
    [0,    240, 970, 30],

    // plataformas elevadas (caminho opcional pra pegar moedas)
    [220,  200, 80, 8],
    [340,  175, 80, 8],
    [480,  200, 70, 8],
    [630,  180, 80, 8],

    // BURACO 1: 970..1035 (65px — passa com pulo simples)
    [1035, 240, 580, 30],

    // plataformas no meio
    [1110, 205, 70, 8],
    [1230, 175, 70, 8],
    [1360, 205, 70, 8],

    // BURACO 2: 1615..1685 (70px), com plat intermediária pra ajudar
    [1620, 195, 50, 8],
    [1685, 240, 700, 30],

    // sequência subindo (cada degrau 25-30px de altura, gaps <= 50px)
    [1760, 200, 80, 8],
    [1880, 175, 80, 8],
    [1990, 150, 80, 8],
    [2090, 175, 80, 8],
    [2210, 200, 80, 8],
    [2310, 200, 50, 8],

    // plataforma do templo (goal)
    [2380, 200, 220, 40],
  ],

  decorations: [
    { type: 'column',  x: 110,  y: 180 },
    { type: 'olive',   x: 280,  y: 200 },
    { type: 'column',  x: 460,  y: 180 },
    { type: 'olive',   x: 580,  y: 200 },
    { type: 'column',  x: 820,  y: 180 },
    { type: 'olive',   x: 1170, y: 200 },
    { type: 'column',  x: 1330, y: 180 },
    { type: 'olive',   x: 1480, y: 200 },
    { type: 'column',  x: 1740, y: 180 },
    { type: 'olive',   x: 2080, y: 200 },
    { type: 'column',  x: 2240, y: 180 },
  ],

  enemies: [
    { type: 'satyr',  x: 420,  y: 224, rangeMin: 380,  rangeMax: 600 },
    { type: 'harpy',  x: 750,  y: 130, rangeMin: 700,  rangeMax: 920, baseY: 130 },
    { type: 'satyr',  x: 1170, y: 224, rangeMin: 1120, rangeMax: 1240 },
    { type: 'satyr',  x: 1450, y: 224, rangeMin: 1410, rangeMax: 1560 },
    { type: 'harpy',  x: 1820, y: 110, rangeMin: 1750, rangeMax: 1980, baseY: 110 },
    { type: 'satyr',  x: 2080, y: 224, rangeMin: 2050, rangeMax: 2200 },
  ],

  pickups: [
    { type: 'coin',  x: 180,  y: 215 },
    { type: 'coin',  x: 250,  y: 175 },
    { type: 'coin',  x: 380,  y: 150 },
    { type: 'heart', x: 510,  y: 175 },
    { type: 'coin',  x: 660,  y: 155 },
    { type: 'coin',  x: 870,  y: 215 },
    { type: 'coin',  x: 1140, y: 180 },
    { type: 'star',  x: 1260, y: 150 },
    { type: 'coin',  x: 1390, y: 180 },
    { type: 'coin',  x: 1640, y: 170 },
    { type: 'bolt',  x: 1790, y: 175 },
    { type: 'coin',  x: 1910, y: 150 },
    { type: 'coin',  x: 2020, y: 125 },
    { type: 'coin',  x: 2120, y: 150 },
    { type: 'heart', x: 2240, y: 175 },
  ],
};
