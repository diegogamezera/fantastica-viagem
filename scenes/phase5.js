// ============================================================
// FASE 5 — CHINA (plataforma 2D, com BOSS)
// Cenário: vale chinês com pagodes ao fundo, bambus e lanternas
// Inimigos: DRAGÕES voadores (cabeça com chamas)
// Boss final: DRAGÃO IMPERIAL gigante na arena
// ============================================================

window.PHASE_DATA = window.PHASE_DATA || {};

window.PHASE_DATA[5] = {
  id: 5,
  name: 'CHINA',
  type: 'platformer',

  width: 3000,
  height: 270,

  // paleta chinesa ao entardecer (dourado + vermelho)
  skyTop: '#ffc878',
  skyBottom: '#ffe4b0',
  mountainColor: '#7a9078',
  mountainSnow: '#c8d4c0',
  hillColor: '#9ab078',
  hillShadow: '#5a7848',
  groundTop: '#d8a868',
  groundBody: '#a87848',
  groundDark: '#604028',
  platformTop: '#f0d4a0',
  platformBody: '#c89868',
  platformDark: '#7a5828',

  player: { x: 40, y: 200 },
  // vitória = morte do boss (não precisa de x/y)
  goal:   { type: 'boss' },

  platforms: [
    // chão inicial
    [0,    240, 900, 30],

    // plataformas elevadas (caminho alto)
    [200,  200, 80, 8],
    [340,  175, 80, 8],
    [490,  200, 70, 8],
    [640,  175, 80, 8],
    [780,  150, 70, 8],

    // BURACO 1: 900..965 (65px)
    [965,  240, 540, 30],

    [1050, 200, 70, 8],
    [1180, 175, 70, 8],
    [1310, 200, 70, 8],
    [1430, 175, 70, 8],

    // BURACO 2: 1505..1575 (70px) com plat de socorro
    [1510, 195, 50, 8],
    [1575, 240, 620, 30],

    // escadaria subindo
    [1660, 210, 80, 8],
    [1770, 185, 80, 8],
    [1880, 160, 80, 8],
    [2000, 185, 80, 8],
    [2110, 210, 80, 8],

    // chão de transição
    [2195, 240, 80, 30],

    // ARENA DO BOSS (chão amplo) — 2275..3000
    [2275, 240, 725, 30],

    // 2 plataformas elevadas dentro da arena pra ajudar a alcançar o boss
    [2400, 175, 90, 8],
    [2700, 175, 90, 8],
  ],

  decorations: [
    // pagodes ao fundo
    { type: 'pagoda',  x: 380,  y: 130 },
    { type: 'pagoda',  x: 1200, y: 130 },
    { type: 'pagoda',  x: 1900, y: 130 },
    { type: 'pagoda',  x: 2520, y: 110 }, // pagode da arena (mais alto)

    // bambus pelo cenário
    { type: 'bamboo',  x: 80,   y: 178 },
    { type: 'bamboo',  x: 580,  y: 178 },
    { type: 'bamboo',  x: 880,  y: 178 },
    { type: 'bamboo',  x: 1080, y: 178 },
    { type: 'bamboo',  x: 1450, y: 178 },
    { type: 'bamboo',  x: 1700, y: 178 },
    { type: 'bamboo',  x: 2080, y: 178 },
    { type: 'bamboo',  x: 2280, y: 178 },
    { type: 'bamboo',  x: 2900, y: 178 },

    // lanternas pelo céu
    { type: 'lantern', x: 260,  y: 80 },
    { type: 'lantern', x: 480,  y: 70 },
    { type: 'lantern', x: 720,  y: 75 },
    { type: 'lantern', x: 1140, y: 75 },
    { type: 'lantern', x: 1360, y: 70 },
    { type: 'lantern', x: 1640, y: 80 },
    { type: 'lantern', x: 1840, y: 70 },
    { type: 'lantern', x: 2060, y: 75 },
    { type: 'lantern', x: 2380, y: 50 },
    { type: 'lantern', x: 2620, y: 50 },
    { type: 'lantern', x: 2820, y: 50 },
  ],

  enemies: [
    // dragões voadores pelo caminho
    { type: 'dragon', x: 420,  y: 130, rangeMin: 350,  rangeMax: 650,  baseY: 130 },
    { type: 'dragon', x: 820,  y: 110, rangeMin: 720,  rangeMax: 970,  baseY: 110 },
    { type: 'dragon', x: 1200, y: 120, rangeMin: 1050, rangeMax: 1380, baseY: 120 },
    { type: 'dragon', x: 1500, y: 100, rangeMin: 1420, rangeMax: 1700, baseY: 100 },
    { type: 'dragon', x: 1900, y: 130, rangeMin: 1780, rangeMax: 2100, baseY: 130 },
    { type: 'dragon', x: 2150, y: 100, rangeMin: 2050, rangeMax: 2270, baseY: 100 },

    // BOSS — Dragão Imperial na arena
    {
      type: 'boss',
      boss: 'dragon',
      name: 'DRAGÃO IMPERIAL',
      x: 2700, y: 110,
      rangeMin: 2300, rangeMax: 2960,
      maxHp: 10,
    },
  ],

  pickups: [
    // primeiro trecho
    { type: 'coin',  x: 180,  y: 215 },
    { type: 'coin',  x: 260,  y: 175 },
    { type: 'coin',  x: 380,  y: 150 },
    { type: 'heart', x: 510,  y: 175 },
    { type: 'coin',  x: 670,  y: 150 },
    { type: 'coin',  x: 800,  y: 125 },

    // segundo trecho
    { type: 'coin',  x: 1080, y: 180 },
    { type: 'star',  x: 1210, y: 150 },
    { type: 'coin',  x: 1340, y: 180 },
    { type: 'coin',  x: 1460, y: 150 },

    // recuperação
    { type: 'coin',  x: 1620, y: 215 },
    { type: 'bolt',  x: 1700, y: 185 },

    // escadaria
    { type: 'coin',  x: 1800, y: 160 },
    { type: 'coin',  x: 1910, y: 135 },
    { type: 'coin',  x: 2030, y: 160 },
    { type: 'coin',  x: 2140, y: 185 },

    // arena — coleta pra prep do boss fight
    { type: 'heart', x: 2310, y: 215 },
    { type: 'coin',  x: 2440, y: 150 },
    { type: 'star',  x: 2550, y: 215 },
    { type: 'coin',  x: 2740, y: 150 },
    { type: 'heart', x: 2880, y: 215 },
  ],
};
