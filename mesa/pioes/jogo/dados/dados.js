/* Números do jogo (os textos ficam todos em tela/textos.js). Ponto de partida na ESPEC; ajustes e motivos em relatorio/ajustes.md. */
(function (r, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else r.PIAO_DADOS = f(); })(this, function () {
  return {
    versao: 1.1,
    prototipo: true, // mostra o botão "Liberar tudo"; desligar ao publicar
    arena: { raio: 100, puxo: 55, atrito: 0.55, atritoInvestida: 0.12, quique: 0.78, saidaCos: 0.9659, saidaVel: 280, saidaGiro: 0.45,
      saidas: [[0, -1], [-0.8660254037844386, 0.5], [0.8660254037844386, 0.5]] },
    piao: { raio: 12, massa: 1, inicioX: 52, giroMin: 90, giroMax: 110, queda: 1.05, atordoa: 0.4 },
    investida: { velMin: 130, velMax: 230, custoMin: 2, custoMax: 4.5, recarga: 1.2, dura: 0.55, vira: 0.85, ricochete: 0.2, erro: 2 },
    defesa: { dura: 0.35, recarga: 1.2, perfeita: 0.12, giro: 0.4, empurra: 0.45 },
    golpe: { giro: 0.033, empurra: 0.34, solto: 0.45, minimo: 25, racha: 220, devolve: 1.0, choque: 1.25 },
    rodada: { melhorDe: 3, morteSubita: 40, limite: 90, puxoMult: 2, quedaMult: 2 },
    mira: { lento: 0.35, max: 0.8, telegrafo: 0.3 },
    pecas: {
      anel: {
        rochedo: { medida: [1, 0, 0, 1], empurra: 1.2, vel: 0.94, tiraGiro: 1.23 },
        estrela: { medida: [1, -1, 0, 0], tonteia: 0.9, tonteiaForca: 160, erroTonto: 0.35, tiraGiro: 1.1 },
        catavento: { medida: [1, 0, 0, 0], combo: 1.36, comboT: 3, empurra: 0.9 }
      },
      corpo: {
        almofada: { medida: [0, 2, 0, 0], defDura: 0.1, defRecarga: 0.22 },
        mola: { medida: [1, 0, 0, -1], ricochete: 0.42, empurrado: 1.08 },
        ima: { medida: [1, -1, 0, 0], ima: 250, imaAlcance: 60 }
      },
      ponta: {
        agulha: { medida: [-1, 0, 2, 0], queda: 0.81, vira: 0.55 },
        borracha: { medida: [1, 0, -1, 0], recarga: -0.35, queda: 1.05, custo: -0.6 },
        esfera: { medida: [0, 0, -1, 2], saida: 1.4, custo: 0.17 }
      }
    },
    cpu: {
      facil: { reacao: 0.36, erro: 16, defende: 0.65, plano: 0.7, hesita: 0.12, torto: 0.12, pressa: 1.6, afoba: 0.48,
        afobado: { hesita: 0.1, torto: 0.9, pressa: 12, defende: 0, lancaFraca: 1, forte: true } },
      // afoba: o Normal se afobra de propósito (como o Fácil, sem hesitar). Ver LEIA-ME.md.
      normal: { reacao: 0.3, erro: 12, defende: 0.6, plano: 0.65, afoba: 0.27,
        afobado: { hesita: 0, torto: 0.9, pressa: 12, defende: 0, lancaFraca: 1, forte: true } },
      dificil: { reacao: 0.23, erro: 7.5, defende: 0.78, plano: 0.82 }
    },
    estilos: {
      padrao: { ataca: 1, defende: 1, borda: 1 },
      parado: { ataca: 0.15, defende: 0.3, borda: 0 },
      calmo: { ataca: 0.6, defende: 0, borda: 0 }, // Sextavado: ataca pouco e não defende
      ataque: { ataca: 1.6, defende: 0.15, borda: 0.3 },
      centro: { ataca: 0.6, defende: 0.6, borda: 0.2 },
      muralha: { ataca: 0.4, defende: 1.5, borda: 0.3 },
      veloz: { ataca: 1.3, defende: 0.6, borda: 2 },
      troca: { ataca: 1, defende: 1, borda: 1, troca: true }
    },
    topos: {
      corte: { cor: '#f2683c' }, escudo: { cor: '#3da5f4' }, orbita: { cor: '#63c132' },
      eixo: { cor: '#a9744f' }, turbo: { cor: '#f5c62e' }, vortex: { cor: '#8a5bd6' }
    },
    // o que o jogador tem: no começo, depois da 1ª partida, e por rival vencido (campo "libera" da Copa)
    inicio: { pecas: ['estrela', 'mola', 'borracha'], topos: ['corte', 'orbita', 'eixo'] },
    primeira: ['rochedo', 'almofada', 'agulha'],
    copa: [
      { quem: 'orbita', nivel: 'facil', estilo: 'calmo', piao: ['catavento', 'mola', 'borracha'], libera: { peca: 'catavento' } },
      { quem: 'corte', nivel: 'facil', estilo: 'ataque', piao: ['estrela', 'mola', 'esfera'], libera: { peca: 'esfera' } },
      { quem: 'eixo', nivel: 'normal', estilo: 'centro', piao: ['rochedo', 'ima', 'esfera'], libera: { peca: 'ima' } },
      { quem: 'escudo', nivel: 'normal', estilo: 'muralha', piao: ['rochedo', 'almofada', 'agulha'], libera: { topo: 'escudo' } },
      { quem: 'turbo', nivel: 'normal', estilo: 'veloz', piao: ['estrela', 'mola', 'esfera'], libera: { topo: 'turbo' } },
      { quem: 'vortex', nivel: 'dificil', estilo: 'troca', piao: ['rochedo', 'ima', 'borracha'], libera: { topo: 'vortex' } }
    ]
  };
});
