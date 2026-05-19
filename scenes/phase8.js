// ============================================================
// FASE 8 — AMAZÔNIA (top-down) — A FASE FINAL
// Cenário: selva amazônica densa, labirinto de árvores e cipós
// Inimigos: ONÇAS (perseguem rápido) + COBRAS (patrulha sinuosa)
// BOSS FINAL: ÁRVORE GIGANTE com 15 HP em 3 fases:
//   Fase 1 (15-10 HP): cospe sementes
//   Fase 2 (10-5 HP): leque de sementes + raízes espinhadas do chão
//   Fase 3 (5-0 HP): caos — tudo junto + frutas caindo
// 1 container de coração escondido num beco sem saída do labirinto
// Após vencer: tela de créditos com poema para Amanda
// ============================================================

window.PHASE_DATA = window.PHASE_DATA || {};

window.PHASE_DATA[8] = {
  id: 8,
  name: 'AMAZÔNIA',
  type: 'topdown',

  // mapa GIGANTE — 3x área do México
  width: 1600,
  height: 1200,

  // paleta da selva
  sandColor:  '#5a7848',   // chão de terra com vegetação
  sandDark:   '#3a5828',
  wallBody:   '#3a7a48',   // troncos/cipós (verde escuro)
  wallTop:    '#5fa86a',
  wallDark:   '#1f4a1f',

  // player começa no canto inferior esquerdo
  player: { x: 50, y: 1100 },

  // vitória = derrotar a árvore gigante (o boss seta s.won)
  goal: { type: 'boss' },

  platforms: [],

  walls: [
    // ============ BORDAS EXTERNAS ============
    [   0,    0, 1600,   16],
    [   0, 1184, 1600,   16],
    [   0,    0,   16, 1200],
    [1584,    0,   16, 1200],

    // ============ PAREDE SEPARANDO ARENA DA SELVA ============
    // Arena ocupa y=16..400. Selva abaixo (y=400..1184).
    // Duas entradas pra arena: pelo centro-esquerda e pelo centro-direita
    [  16, 400,  360,  16],   // muro esquerdo (termina em x=376)
    [ 460, 400,  680,  16],   // muro meio (de 460 até 1140)
    [1220, 400,  364,  16],   // muro direito (de 1220 até 1584)
    // gaps: 376..460 (84 wide) e 1140..1220 (80 wide)

    // ============ LABIRINTO ============
    // Paredes verticais e horizontais criando corredores
    // Estilo: muitas paredes curtas formando um labirinto navegável

    // === metade superior do labirinto (y=400..760) ===
    [ 200, 470,  16, 200],    // vertical
    [ 200, 670, 220,  16],    // horizontal
    [ 350, 470,  16, 140],    // vertical
    [ 480, 500, 180,  16],    // horizontal
    [ 660, 500,  16, 140],    // vertical (corredor sul)
    [ 660, 640, 200,  16],    // horizontal
    [ 720, 470,  16, 170],    // vertical curto
    [ 900, 470,  16, 200],    // vertical
    [ 900, 670, 200,  16],    // horizontal
    [1100, 470,  16, 200],    // vertical
    [1280, 500, 180,  16],    // horizontal
    [1280, 500,  16, 200],    // vertical

    // === metade inferior do labirinto (y=760..1184) ===
    [ 150, 780, 200,  16],    // horizontal
    [ 150, 780,  16, 200],    // vertical
    [ 350, 880,  16, 200],    // vertical
    [ 350, 1060, 220, 16],    // horizontal
    [ 480, 800,  16, 200],    // vertical
    [ 600, 880, 200, 16],     // horizontal
    [ 600, 880,  16, 200],    // vertical
    [ 750, 750,  16, 130],    // vertical
    [ 850, 1000, 250, 16],    // horizontal (parede longa baixo)
    [1100, 800,  16, 220],    // vertical

    // === RECANTO SECRETO do container de coração ===
    // pocket no canto inferior direito, acessível por entrada estreita
    // entrada em x=1300..1340, dentro do pocket fica o coração container
    [1200, 800, 250,  16],    // topo do pocket
    [1200, 800,  16, 200],    // parede esquerda do pocket
    [1200, 1000, 100, 16],    // parte do fundo (com gap pra entrada)
    [1370, 1000, 200, 16],    // outra parte do fundo (gap em 1300-1370)
    [1450, 800,  16, 220],    // parede direita do pocket
  ],

  decorations: [
    // árvores da selva (decoração) — bem espalhadas
    { type: 'jungleTree', x:   60, y:  430 },
    { type: 'jungleTree', x:  280, y:  430 },
    { type: 'jungleTree', x:  500, y:  430 },
    { type: 'jungleTree', x:  780, y:  430 },
    { type: 'jungleTree', x: 1000, y:  430 },
    { type: 'jungleTree', x: 1170, y:  430 },
    { type: 'jungleTree', x: 1380, y:  430 },
    { type: 'jungleTree', x: 1500, y:  430 },

    { type: 'jungleTree', x:   60, y:  730 },
    { type: 'jungleTree', x:  280, y:  730 },
    { type: 'jungleTree', x:  500, y:  730 },
    { type: 'jungleTree', x:  820, y:  730 },
    { type: 'jungleTree', x: 1020, y:  730 },

    { type: 'jungleTree', x:   60, y: 1020 },
    { type: 'jungleTree', x:  600, y: 1100 },
    { type: 'jungleTree', x:  900, y: 1100 },
    { type: 'jungleTree', x: 1500, y: 1100 },

    // samambaias (decoração baixa)
    { type: 'fern', x:  140, y:  460 },
    { type: 'fern', x:  240, y:  720 },
    { type: 'fern', x:  420, y:  540 },
    { type: 'fern', x:  580, y:  840 },
    { type: 'fern', x:  820, y:  600 },
    { type: 'fern', x: 1020, y:  840 },
    { type: 'fern', x: 1200, y:  720 },
    { type: 'fern', x: 1400, y:  640 },
    { type: 'fern', x:  100, y:  900 },
    { type: 'fern', x:  300, y:  960 },
    { type: 'fern', x:  500, y: 1100 },
    { type: 'fern', x: 1300, y:  900 },
    { type: 'fern', x: 1450, y:  900 },

    // cipós pendurados (decoração alta) — perto das árvores
    { type: 'vines', x:  340, y:  100 },
    { type: 'vines', x:  600, y:  100 },
    { type: 'vines', x:  900, y:  100 },
    { type: 'vines', x: 1200, y:  100 },
    { type: 'vines', x:  100, y:  500 },
    { type: 'vines', x:  500, y:  600 },
    { type: 'vines', x:  900, y:  800 },
    { type: 'vines', x: 1400, y:  500 },

    // pedras na arena pra contextualizar
    { type: 'rock', x:  450, y:  280 },
    { type: 'rock', x: 1100, y:  280 },
    { type: 'rock', x:  300, y:  100 },
    { type: 'rock', x: 1250, y:  100 },
  ],

  enemies: [
    // ============ INIMIGOS DA SELVA ============
    // Onças (perseguidoras agressivas) — espalhadas em pontos estratégicos
    { type: 'jaguar',  x:  300, y:  550 },
    { type: 'jaguar',  x:  800, y:  550 },
    { type: 'jaguar',  x: 1300, y:  600 },
    { type: 'jaguar',  x:  500, y:  900 },
    { type: 'jaguar',  x: 1000, y: 1050 },

    // Cobras (patrulha linear) — bloqueiam corredores
    { type: 'snake',   x:  100, y:  650, axis: 'y', rangeMin: 450, rangeMax: 700, speed: 0.6 },
    { type: 'snake',   x:  720, y:  500, axis: 'x', rangeMin: 470, rangeMax: 720, speed: 0.55 },
    { type: 'snake',   x: 1180, y:  650, axis: 'y', rangeMin: 470, rangeMax: 760, speed: 0.6 },
    { type: 'snake',   x:  280, y:  900, axis: 'x', rangeMin: 180, rangeMax: 480, speed: 0.55 },
    { type: 'snake',   x:  900, y:  950, axis: 'x', rangeMin: 780, rangeMax: 1080, speed: 0.6 },
    { type: 'snake',   x:  720, y: 1060, axis: 'x', rangeMin: 620, rangeMax: 850, speed: 0.55 },

    // ============ ÁRVORE GIGANTE — BOSS FINAL ============
    {
      type: 'boss',
      boss: 'tree',
      name: 'ÁRVORE GIGANTE',
      x: 770, y: 80,
      maxHp: 15,
    },
  ],

  pickups: [
    // ============ COLETÁVEIS ============

    // O TESOURO ESCONDIDO — container de coração permanente
    // (no recanto secreto do canto inferior direito do labirinto)
    { type: 'heartContainer', x: 1320, y: 880 },

    // moedas + recursos espalhados pelo labirinto
    { type: 'coin',  x:  100, y: 1100 },
    { type: 'coin',  x:  200, y: 1050 },
    { type: 'heart', x:   80, y: 1000 },
    { type: 'coin',  x:  280, y:  950 },
    { type: 'coin',  x:  400, y:  950 },

    { type: 'coin',  x:  150, y:  900 },
    { type: 'coin',  x:  300, y:  820 },
    { type: 'bolt',  x:  400, y:  830 },   // raio = velocidade

    { type: 'coin',  x:  550, y:  840 },
    { type: 'coin',  x:  700, y:  820 },
    { type: 'heart', x:  720, y:  920 },

    { type: 'coin',  x:  850, y:  950 },
    { type: 'coin',  x:  950, y:  950 },
    { type: 'star',  x: 1050, y:  830 },   // estrela = invencibilidade

    { type: 'coin',  x: 1150, y:  900 },
    { type: 'coin',  x: 1300, y: 1100 },   // perto da entrada do recanto secreto

    // segunda metade do labirinto (cima)
    { type: 'coin',  x:  120, y:  500 },
    { type: 'coin',  x:  240, y:  580 },
    { type: 'heart', x:  300, y:  680 },
    { type: 'coin',  x:  430, y:  580 },
    { type: 'coin',  x:  560, y:  580 },

    { type: 'star',  x:  780, y:  580 },   // outra estrela no centro
    { type: 'coin',  x:  900, y:  560 },
    { type: 'coin',  x: 1000, y:  680 },
    { type: 'bolt',  x: 1180, y:  580 },
    { type: 'coin',  x: 1380, y:  580 },
    { type: 'heart', x: 1450, y:  680 },

    // ============ ARENA DO BOSS (recompensas pra fase final) ============
    { type: 'heart', x:  400, y:  100 },
    { type: 'heart', x: 1180, y:  100 },
    { type: 'star',  x:  770, y:  300 },   // estrela antes da árvore
    { type: 'bolt',  x:  500, y:  300 },
    { type: 'bolt',  x: 1050, y:  300 },
    { type: 'coin',  x:  600, y:  200 },
    { type: 'coin',  x:  940, y:  200 },
    { type: 'coin',  x:  770, y:  220 },
  ],
};
