// ============================================================
// FASE 2 — MACHU PICCHU (plataforma 2D)
// Cenário: ruínas incas em montanha, escadarias de pedra, lhamas ao fundo
// Inimigos: estátuas que ganham vida quando o player passa perto
// ============================================================

window.PHASE_DATA = window.PHASE_DATA || {};

window.PHASE_DATA[2] = {
  id: 2,
  name: 'MACHU PICCHU',
  type: 'platformer',

  width: 2900,
  height: 270,

  // paleta andina (manhã/névoa)
  skyTop: '#b8d4e8',
  skyBottom: '#f5e8d4',
  mountainColor: '#5a8064',
  mountainSnow: '#c8d8d0',
  hillColor: '#7aa86a',
  groundTop: '#c8a890',
  groundBody: '#a08070',
  groundDark: '#604838',
  platformTop: '#d8b89a',
  platformBody: '#a08070',
  platformDark: '#604838',

  player: { x: 40, y: 200 },
  goal:   { x: 2790, y: 130, type: 'incaPyramid' },

  // platforms = chão + escadarias + plataformas elevadas
  platforms: [
    // chão inicial
    [0,    240, 700, 30],

    // escadaria SUBINDO (degraus de 16px)
    [700,  224, 60, 16],
    [760,  208, 60, 16],
    [820,  192, 60, 16],

    // plataô alto (caminho elevado)
    [880,  176, 380, 16],

    // plataformas pra cima (com moedas)
    [990,  130, 60, 8],
    [1110, 110, 60, 8],

    // escadaria DESCENDO
    [1260, 192, 60, 16],
    [1320, 208, 60, 16],
    [1380, 224, 60, 16],

    // chão médio
    [1440, 240, 460, 30],

    // plataformas no meio
    [1560, 200, 70, 8],
    [1680, 175, 70, 8],
    [1800, 200, 70, 8],

    // BURACO 1900..1970 (70px)
    [1970, 240, 360, 30],

    // escadaria final SUBINDO
    [2330, 220, 70, 20],
    [2400, 200, 70, 20],
    [2470, 180, 70, 20],
    [2540, 160, 70, 20],

    // plataforma do templo (goal)
    [2610, 130, 240, 60],
  ],

  decorations: [
    // lhamas no chão
    { type: 'llama',    x: 220,  y: 216 },
    { type: 'llama',    x: 530,  y: 216 },
    { type: 'incaRuin', x: 100,  y: 184 },
    { type: 'llama',    x: 950,  y: 152 },
    { type: 'incaRuin', x: 1080, y: 120 },
    { type: 'llama',    x: 1620, y: 216 },
    { type: 'incaRuin', x: 1700, y: 184 },
    { type: 'llama',    x: 2050, y: 216 },
    { type: 'incaRuin', x: 2200, y: 184 },
  ],

  enemies: [
    // estátuas: ficam paradas até player chegar perto
    { type: 'statue', x: 420,  y: 216, wakeRange: 60, rangeMin: 380,  rangeMax: 700 },
    { type: 'statue', x: 1050, y: 152, wakeRange: 70, rangeMin: 880,  rangeMax: 1260 },
    { type: 'statue', x: 1700, y: 216, wakeRange: 60, rangeMin: 1500, rangeMax: 1900 },
    { type: 'statue', x: 2150, y: 216, wakeRange: 60, rangeMin: 1970, rangeMax: 2330 },
    // sátiro pra dar variedade no meio
    { type: 'satyr',  x: 1620, y: 224, rangeMin: 1500, rangeMax: 1820 },
    // harpia voando alto
    { type: 'harpy',  x: 1100, y: 80,  rangeMin: 950,  rangeMax: 1300, baseY: 80 },
  ],

  pickups: [
    { type: 'coin',  x: 180,  y: 215 },
    { type: 'coin',  x: 320,  y: 215 },
    { type: 'coin',  x: 720,  y: 200 },
    { type: 'coin',  x: 780,  y: 184 },
    { type: 'coin',  x: 840,  y: 168 },
    { type: 'heart', x: 1010, y: 105 },
    { type: 'star',  x: 1130, y: 85  },
    { type: 'coin',  x: 1280, y: 168 },
    { type: 'coin',  x: 1340, y: 184 },
    { type: 'coin',  x: 1400, y: 200 },
    { type: 'coin',  x: 1580, y: 175 },
    { type: 'coin',  x: 1700, y: 150 },
    { type: 'coin',  x: 1820, y: 175 },
    { type: 'bolt',  x: 2050, y: 210 },
    { type: 'coin',  x: 2350, y: 195 },
    { type: 'coin',  x: 2420, y: 175 },
    { type: 'coin',  x: 2490, y: 155 },
    { type: 'heart', x: 2560, y: 135 },
  ],
};
