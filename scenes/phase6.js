// ============================================================
// FASE 6 — PARIS (top-down)
// Cenário: ruas de pedra de Paris, prédios estilo Haussmann
// Inimigos: GUARDAS PARISIENSES patrulhando ruas com CONE DE VISÃO
// Mecânica nova: furtividade — evite os cones! Escudo/estrela = invisível
// Goal: chegar até a TORRE EIFFEL no topo (não tem boss aqui)
// Tesouro escondido: 1 container de coração (+1 vida MÁXIMA pra SEMPRE)
// ============================================================

window.PHASE_DATA = window.PHASE_DATA || {};

window.PHASE_DATA[6] = {
  id: 6,
  name: 'PARIS',
  type: 'topdown',

  // mapa maior (2.2x área do México)
  width: 1200,
  height: 800,

  // paleta parisiense ao entardecer
  sandColor:  '#d8c8a8',   // pedra dos boulevards
  sandDark:   '#a89878',
  wallBody:   '#e8d8b8',   // prédios Haussmann (creme)
  wallTop:    '#9098b0',   // telhados de ardósia cinza
  wallDark:   '#5a4828',

  // player começa no canto sudoeste, longe da Eiffel
  player: { x: 50, y: 720 },

  // goal = chegar na praça da Torre Eiffel (topo, centro)
  goal: { type: 'area', x: 520, y: 30, w: 120, h: 80 },

  platforms: [],

  walls: [
    // bordas externas
    [   0,   0, 1200,  16],   // topo
    [   0, 784, 1200,  16],   // base
    [   0,   0,   16, 800],   // esquerda
    [1184,   0,   16, 800],   // direita

    // ============ 6 prédios estilo Haussmann ============
    // fileira de cima (y 120-300)
    [ 120, 120, 280, 180],   // B1
    [ 480, 120, 240, 180],   // B2
    [ 800, 120, 280, 180],   // B3

    // fileira de baixo (y 400-580)
    [ 120, 400, 280, 180],   // B4
    [ 480, 400, 240, 180],   // B5
    [ 800, 400, 280, 180],   // B6

    // pequena parede divisória dentro do beco esquerdo
    // (cria mini-recanto pro container do coração)
    [ 420, 460,  20,  80],
    [ 440, 460,  20,  20],
    [ 440, 520,  20,  20],
  ],

  decorations: [
    // Torre Eiffel (decoração + indica o goal)
    { type: 'eiffel',    x: 564, y: 0   },

    // lampiões de gás pelas ruas
    { type: 'lamppost',  x:  60, y:  60 },
    { type: 'lamppost',  x: 440, y:  60 },
    { type: 'lamppost',  x: 760, y:  60 },
    { type: 'lamppost',  x: 1110, y:  60 },
    { type: 'lamppost',  x:  60, y: 360 },
    { type: 'lamppost',  x: 1110, y: 360 },
    { type: 'lamppost',  x:  60, y: 670 },
    { type: 'lamppost',  x: 440, y: 670 },
    { type: 'lamppost',  x: 760, y: 670 },
    { type: 'lamppost',  x: 1110, y: 670 },

    // mesinhas de café espalhadas
    { type: 'cafeTable', x: 180, y:  60 },
    { type: 'cafeTable', x: 720, y: 350 },
    { type: 'cafeTable', x: 240, y: 700 },
    { type: 'cafeTable', x: 880, y: 700 },
    { type: 'cafeTable', x: 880, y:  60 },
  ],

  enemies: [
    // GUARDA 1: rua de baixo, patrulha horizontal (a primeira que o player encontra)
    { type: 'guard', x: 160, y: 720, axis: 'x', rangeMin: 140, rangeMax: 1040, speed: 0.6 },

    // GUARDA 2: rua do meio, horizontal (controla a passagem)
    { type: 'guard', x: 600, y: 340, axis: 'x', rangeMin: 140, rangeMax: 1040, speed: 0.55 },

    // GUARDA 3: beco vertical esquerdo (entre B1/B4 — fora do caminho)
    { type: 'guard', x:  50, y: 400, axis: 'y', rangeMin: 130, rangeMax: 760, speed: 0.65 },

    // GUARDA 4: beco vertical direito
    { type: 'guard', x: 1130, y: 200, axis: 'y', rangeMin: 130, rangeMax: 760, speed: 0.65 },

    // GUARDA 5: rua de cima (guardando a Eiffel) — lento mas sempre alerta
    { type: 'guard', x: 350, y:  60, axis: 'x', rangeMin: 160, rangeMax: 1000, speed: 0.45 },

    // GUARDA 6 (extra): beco entre B5 e B6
    { type: 'guard', x: 740, y: 470, axis: 'y', rangeMin: 410, rangeMax: 570, speed: 0.55 },
  ],

  pickups: [
    // CONTAINER DE CORAÇÃO escondido no mini-recanto entre B4 e B5
    // (acessível pelo beco vertical, atrás das paredes divisórias)
    { type: 'heartContainer', x: 450, y: 490 },

    // primeira rua (chegada do player)
    { type: 'coin',  x: 100, y: 750 },
    { type: 'coin',  x: 180, y: 720 },
    { type: 'coin',  x: 260, y: 740 },
    { type: 'heart', x:  60, y: 600 },

    // beco esquerdo subindo
    { type: 'coin',  x:  60, y: 540 },
    { type: 'coin',  x:  60, y: 480 },
    { type: 'coin',  x:  60, y: 400 },

    // estrela perto do meio (ESTRELA = invisível pros guardas por 5s!)
    { type: 'star',  x:  60, y: 350 },

    // raio dentro do beco do meio
    { type: 'bolt',  x: 440, y: 350 },

    // moedas pelo meio
    { type: 'coin',  x: 740, y: 350 },
    { type: 'coin',  x: 900, y: 350 },
    { type: 'coin',  x: 1050, y: 340 },

    // beco direito
    { type: 'coin',  x: 1130, y: 500 },
    { type: 'heart', x: 1130, y: 400 },
    { type: 'coin',  x: 1130, y: 250 },

    // rua de cima (caminho pra Eiffel)
    { type: 'coin',  x: 1000, y:  60 },
    { type: 'coin',  x: 900, y:  60 },
    { type: 'coin',  x: 800, y:  60 },
    { type: 'heart', x: 700, y:  60 },

    // bolt dentro do beco de cima entre B1/B2
    { type: 'bolt',  x: 440, y:  60 },

    // moedas finais antes da praça
    { type: 'coin',  x: 540, y:  80 },
    { type: 'coin',  x: 620, y:  80 },
  ],
};
