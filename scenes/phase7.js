// ============================================================
// FASE 7 — ESTADOS UNIDOS (plataforma 2D + puzzles tipo Goof Troop)
// Cenário: Nova York à noite, arranha-céus, ruas
// Inimigos: GUARDAS DE COLETE VERMELHO patrulhando
// 4 SALAS conectadas por portas/puzzles:
//   Sala A: pisar no switch S1 abre PORTA 1
//   Sala B: achar a CHAVE escondida abre PORTÃO 2 (trancado)
//   Sala C: pisar no switch S2 revela plataformas escondidas
//          que formam ponte sobre o ABISMO
//   Sala D: Estátua da Liberdade (goal)
// Esconde 1 container de coração na sala B (alto, requer pulo)
// ============================================================

window.PHASE_DATA = window.PHASE_DATA || {};

window.PHASE_DATA[7] = {
  id: 7,
  name: 'ESTADOS UNIDOS',
  type: 'platformer',

  width: 3800,
  height: 270,

  // paleta NY à noite (céu roxo/azul + luzes)
  skyTop:        '#1a2050',
  skyBottom:     '#5a3a8a',
  mountainColor: '#3a4a6a',
  mountainSnow:  '#5a6a8a',
  hillColor:     '#3a3a5a',
  hillShadow:    '#1a1a3a',
  groundTop:     '#5a5a6a',
  groundBody:    '#3a3a4a',
  groundDark:    '#1a1a2a',
  platformTop:   '#a8a8b8',
  platformBody:  '#7a7a8a',
  platformDark:  '#3a3a4a',

  player: { x: 40, y: 200 },
  // goal = chegar na Estátua da Liberdade
  goal:   { x: 3650, y: 168 },

  platforms: [
    // ============== SALA A (0..890) ==============
    [   0, 240, 890, 30],
    [ 120, 200,  60,  8],
    [ 220, 175,  60,  8],
    [ 340, 150,  60,  8],   // switch S1 fica AQUI EM CIMA
    [ 460, 200,  80,  8],
    [ 600, 175,  80,  8],
    [ 720, 200,  80,  8],

    // ============== SALA B (910..1790) ==============
    [ 910, 240, 880, 30],
    [ 960, 200,  70,  8],
    [1080, 175,  70,  8],
    [1200, 150,  70,  8],
    [1320, 125,  70,  8],   // HEART CONTAINER fica AQUI EM CIMA!
    [1450, 175,  70,  8],
    [1580, 200,  70,  8],
    [1700, 180,  80,  8],   // chave 'gate1' fica em cima

    // ============== SALA C (1810..2610) ==============
    [1810, 240, 800, 30],
    [1880, 200,  70,  8],
    [2000, 175,  70,  8],
    [2120, 150,  70,  8],   // switch S2 fica AQUI EM CIMA
    [2260, 175,  70,  8],
    [2380, 200,  70,  8],
    [2500, 220, 110, 30],   // pontinho seguro antes do abismo

    // ============== ABISMO (2610..2710) — sem chão! ==============
    // 100px de largura — pulável com raio (bolt) OU com Cori (pulo duplo)
    // OU pode ativar o switch S2 que revela plataformas mágicas

    // ============== SALA D (2710..3800) ==============
    [2710, 240, 1090, 30],
    [2820, 200,  80,  8],
    [2960, 175,  80,  8],
    [3100, 200,  80,  8],
    [3230, 175,  80,  8],
    [3360, 200,  80,  8],
    // plataforma da Estátua da Liberdade (goal)
    [3500, 200, 280, 40],
  ],

  // ============== PORTAS ==============
  doors: [
    // Porta 1: bloqueia saída da Sala A — abre quando switch S1 for pressionado
    { id: 'door1', x: 890, y: 0, w: 20, h: 240, requires: 's1' },
    // Portão 2: bloqueia saída da Sala B — TRANCADO, precisa da chave 'gate1'
    { id: 'door2', x: 1790, y: 0, w: 20, h: 240, requires: 'gate1', locked: true },
  ],

  // ============== SWITCHES ==============
  switches: [
    // S1: ativa a porta 1 — fica em cima da plataforma alta da Sala A
    { id: 's1', x: 365, y: 140, target: 'door1' },
    // S2: revela as plataformas escondidas da ponte sobre o abismo
    { id: 's2', x: 2145, y: 140 },
  ],

  // ============== PLATAFORMAS ESCONDIDAS (Goof Troop!) ==============
  // Aparecem quando S2 é pressionado — formam a ponte sobre o abismo (100px)
  hiddenPlatforms: [
    { id: 'hp1', x: 2625, y: 230, w: 30, h: 8, requires: 's2' },
    { id: 'hp2', x: 2670, y: 215, w: 30, h: 8, requires: 's2' },
  ],

  decorations: [
    // arranha-céus de fundo distribuídos ao longo da fase
    { type: 'skyscraper', x:  100, y:  60 },
    { type: 'skyscraper', x:  250, y:  80 },
    { type: 'skyscraper', x:  450, y:  70 },
    { type: 'skyscraper', x:  650, y:  85 },
    { type: 'skyscraper', x:  830, y:  60 },

    { type: 'skyscraper', x:  950, y:  80 },
    { type: 'skyscraper', x: 1150, y:  60 },
    { type: 'skyscraper', x: 1380, y:  85 },
    { type: 'skyscraper', x: 1600, y:  60 },
    { type: 'skyscraper', x: 1750, y:  80 },

    { type: 'skyscraper', x: 1840, y:  85 },
    { type: 'skyscraper', x: 2050, y:  60 },
    { type: 'skyscraper', x: 2300, y:  80 },
    { type: 'skyscraper', x: 2500, y:  60 },

    { type: 'skyscraper', x: 2820, y:  80 },
    { type: 'skyscraper', x: 3050, y:  60 },
    { type: 'skyscraper', x: 3250, y:  85 },
    { type: 'skyscraper', x: 3700, y:  85 },

    // caixas de correio (chão)
    { type: 'mailbox',  x:  280, y: 226 },
    { type: 'mailbox',  x:  680, y: 226 },
    { type: 'mailbox',  x: 1050, y: 226 },
    { type: 'mailbox',  x: 1450, y: 226 },
    { type: 'mailbox',  x: 1900, y: 226 },
    { type: 'mailbox',  x: 2280, y: 226 },

    // PLACA com seta apontando pra cima — avisa que tem switch no alto
    { type: 'sign',     x: 2230, y: 200 },

    { type: 'mailbox',  x: 2900, y: 226 },
    { type: 'mailbox',  x: 3200, y: 226 },

    // a Estátua da Liberdade no plat do final
    { type: 'statueLiberty', x: 3580, y: 120 },
  ],

  enemies: [
    // Sala A — 1 guarda
    { type: 'redVest', x:  500, y: 224, rangeMin:  460, rangeMax:  800 },

    // Sala B — 2 guardas (mais difícil pois tem secret aqui)
    { type: 'redVest', x: 1000, y: 224, rangeMin:  950, rangeMax: 1400 },
    { type: 'redVest', x: 1500, y: 224, rangeMin: 1450, rangeMax: 1780 },

    // Sala C — 2 guardas
    { type: 'redVest', x: 1880, y: 224, rangeMin: 1820, rangeMax: 2200 },
    { type: 'redVest', x: 2300, y: 224, rangeMin: 2250, rangeMax: 2600 },

    // Sala D — 2 guardas guardando a Estátua
    { type: 'redVest', x: 2950, y: 224, rangeMin: 2800, rangeMax: 3200 },
    { type: 'redVest', x: 3320, y: 224, rangeMin: 3260, rangeMax: 3500 },
  ],

  pickups: [
    // ============== SALA A ==============
    { type: 'coin',  x:  100, y: 215 },
    { type: 'coin',  x:  150, y: 175 },
    { type: 'coin',  x:  250, y: 150 },
    { type: 'coin',  x:  380, y: 125 },   // perto do switch — recompensa por subir
    { type: 'heart', x:  500, y: 175 },
    { type: 'coin',  x:  630, y: 150 },
    { type: 'coin',  x:  750, y: 175 },

    // ============== SALA B ==============
    { type: 'coin',  x:  940, y: 215 },
    { type: 'coin',  x: 1000, y: 175 },
    { type: 'coin',  x: 1110, y: 150 },
    { type: 'coin',  x: 1230, y: 125 },
    { type: 'star',  x: 1390, y:  85 },   // estrela perto do heart container
    // O TESOURO escondido — container de coração permanente!
    { type: 'heartContainer', x: 1340, y: 105 },
    { type: 'coin',  x: 1480, y: 150 },
    { type: 'heart', x: 1610, y: 175 },
    { type: 'bolt',  x: 1640, y: 215 },
    // CHAVE pra destrancar o portão 2
    { type: 'key',   id: 'gate1', x: 1730, y: 160 },

    // ============== SALA C ==============
    { type: 'coin',  x: 1830, y: 215 },
    { type: 'coin',  x: 1910, y: 175 },
    { type: 'coin',  x: 2030, y: 150 },
    { type: 'coin',  x: 2160, y: 125 },   // recompensa por chegar perto do switch
    { type: 'coin',  x: 2280, y: 150 },
    { type: 'coin',  x: 2400, y: 175 },
    { type: 'bolt',  x: 2480, y: 205 },   // RAIO antes do abismo — dá velocidade pra pular sem switch
    { type: 'heart', x: 2540, y: 195 },

    // ============== SALA D ==============
    { type: 'coin',  x: 2820, y: 215 },
    { type: 'coin',  x: 2900, y: 175 },
    { type: 'coin',  x: 3030, y: 150 },
    { type: 'heart', x: 3180, y: 175 },
    { type: 'star',  x: 3290, y: 150 },
    { type: 'coin',  x: 3410, y: 175 },
    { type: 'coin',  x: 3470, y: 215 },
  ],
};
