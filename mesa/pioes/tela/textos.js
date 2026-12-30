/* Todos os textos da tela. Para traduzir: preencher en/es/ja com as mesmas chaves; o que faltar aparece em português.
   Peças: "peca.<id>.nome|frase|preco". Insígnias, níveis e dicas da Copa: "topo.<id>", "nivel.<id>", "dica.<n>". */
(() => {
  const T = {
    pt: {
      titulo: 'Arena de Piões', sub: 'Lance, bata e jogue para fora.', lutar: 'Lutar', nivel: 'Rival', copa: 'Copa', oficina: 'Oficina', treino: 'Treino', ajustes: 'Ajustes',
      som: 'Som', vibrar: 'Vibração', lado: 'Botão Defesa', esquerda: 'Esquerda', direita: 'Direita', ligado: 'Ligado', desligado: 'Desligado', rever: 'Rever a primeira luta',
      seu: 'Seu pião', vitorias: '{n} vitórias', vitoria1: '1 vitória', voltar: 'Voltar', trocar: 'Trocar pião',
      anel: 'Anel', corpo: 'Corpo', ponta: 'Ponta', topo: 'Insígnia do topo', ataque: 'Ataque', defesa: 'Defesa', folego: 'Fôlego', peso: 'Peso', surpresa: 'Surpresa', testar: 'Testar',
      tituloCopa: 'Copa dos Piões', copaSub: 'Seis rivais. Cada um ensina uma coisa.', vencido: 'Vencido', enfrentar: 'Lutar', fechado: 'Vença o anterior.', copaFim: 'Copa vencida! Escolha qualquer rival para repetir.',
      voce: 'Você', giro: 'Giro', trincas: 'Trincas', rodada: 'Rodada {n}', soTreino: 'Treino', pausar: 'Pausar', pausado: 'Pausado', continuar: 'Continuar', sair: 'Sair da luta', sairTreino: 'Sair do treino', botaoDef: 'Defesa', espera: 'Espere', tonto: 'Tonto!',
      lanceDica: 'Toque quando o anel fechar', perfeito: 'Perfeito!', bom: 'Bom!', fraco: 'Fraco', arraste: 'Arraste para investir', solteCancela: 'Solte aqui para cancelar',
      'fim.saiu': 'Saiu!', 'fim.parou': 'Parou!', 'fim.quebrou': 'Quebrou!', 'fim.tempo': 'Tempo!', 'fim.empate': 'Empate! De novo.', pontoSeu: 'Ponto seu', pontoDele: 'Ponto de {nome}', fundo: 'Arena mais funda!', semGiro: 'Giro baixo demais',
      racha: 'Rachou!', defPerfeita: 'Defesa perfeita!', ricochete: 'Ricochete!', combo: 'Em dobro!',
      venceu: 'Você venceu!', perdeu: 'Não foi desta vez', deNovo: 'Lutar de novo', proximo: 'Próximo rival', inicio: 'Início', rodadaFoi: 'Rodada {n}', como_saiu: 'saiu da arena', como_parou: 'ficou sem Giro', como_quebrou: 'quebrou', como_tempo: 'acabou o tempo', como_empate: 'empate', dicaDe: 'Dica: {t}',
      pular: 'Pular guia', g_lanca: 'Toque quando o anel fechar. Mais perto, mais Giro.', g_inv: 'Arraste na direção do rival e solte.', g_invDeNovo: 'Quase! Arraste de novo até o rival.', g_def: 'Agora ele vem. Espere…', g_defJa: 'Toque em Defesa!', g_fim: 'Boa! Zere o Giro dele, quebre ou jogue por uma saída.',
      novo: 'Novo!', abreJogando: 'Jogue 1 luta para liberar.', abreVencendo: 'Vença {nome} na Copa para liberar.', verOficina: 'Ver na Oficina', duvida: '?',
      sim: 'Sim', nao: 'Não', esq: 'Esq.', meio: 'Meio', dir: 'Dir.', guia: 'Rever o guia', fechar: 'Fechar', tituloA: 'Arena', tituloB: 'DE PIÕES', abrir: 'Abrir', montar: 'Montar', topoCurto: 'Topo', soVisual: 'Insígnia do topo. Só muda a aparência.', preparando: 'Preparando os piões…', vire: 'Vire o celular em pé para jogar.',
      pecaNova: 'Peça nova!', topoNovo: 'Insígnia nova!', verPremio: 'Ver prêmio', continua: 'Continuar', curtoDeNovo: 'De novo', media: '{n}: {v} de 5', foiRival: '{nome} {como}', foiVoce: 'Você {como}', foiEmpate: 'Empate', curtoPular: 'Pular', tonteou: 'Tonto!', defesaBoa: 'Defesa perfeita!',
      'ensina.1': 'Ensina: a investida.', 'ensina.2': 'Ensina: a defesa.', 'ensina.3': 'Ensina: o ricochete.', 'ensina.4': 'Ensina: esperar a hora.', 'ensina.5': 'Ensina: usar as saídas.', 'ensina.6': 'Junta tudo.',
      'gt.lanca': 'Lance o pião', 'gt.inv': 'Sua vez', 'gt.invDeNovo': 'Quase!', 'gt.def': 'Agora ele vem!', 'gt.defJa': 'Agora!',
      'gx.lanca': 'Toque quando o anel fechar.', 'gx.inv': 'Arraste na direção do rival e solte.', 'gx.invDeNovo': 'Arraste de novo até o rival.', 'gx.def': 'Toque em Defesa quando ele encostar.', 'gx.defJa': 'Toque em Defesa!',
      liberarTudo: 'Liberar tudo (teste)', liberarNada: 'Voltar a fechar (teste)',
      'peca.rochedo.nome': 'Rochedo', 'peca.rochedo.frase': 'Empurra mais longe.', 'peca.rochedo.preco': 'Investida mais lenta.',
      'peca.estrela.nome': 'Estrela', 'peca.estrela.frase': 'Golpe forte deixa o rival tonto.', 'peca.estrela.preco': 'Errar deixa você tonto.',
      'peca.catavento.nome': 'Catavento', 'peca.catavento.frase': 'O 2º acerto seguido tira mais Giro.', 'peca.catavento.preco': 'Empurra menos.',
      'peca.almofada.nome': 'Almofada', 'peca.almofada.frase': 'A defesa dura mais.', 'peca.almofada.preco': 'E demora mais para voltar.',
      'peca.mola.nome': 'Mola', 'peca.mola.frase': 'Bater na borda dá mais velocidade.', 'peca.mola.preco': 'Voa mais longe ao apanhar.',
      'peca.ima.nome': 'Ímã', 'peca.ima.frase': 'Sua investida faz curva até o rival.', 'peca.ima.preco': 'A dele também faz curva até você.',
      'peca.agulha.nome': 'Agulha', 'peca.agulha.frase': 'O Giro dura mais.', 'peca.agulha.preco': 'Vira mais devagar.',
      'peca.borracha.nome': 'Borracha', 'peca.borracha.frase': 'Investe mais vezes.', 'peca.borracha.preco': 'O Giro cai mais rápido.',
      'peca.esfera.nome': 'Esfera', 'peca.esfera.frase': 'Difícil de jogar para fora.', 'peca.esfera.preco': 'Cada investida gasta mais Giro.',
      'nivel.facil': 'Fácil', 'nivel.normal': 'Normal', 'nivel.dificil': 'Difícil',
      'topo.corte': 'Escudo', 'topo.escudo': 'Biela', 'topo.orbita': 'Sextavado', 'topo.eixo': 'Prisma', 'topo.turbo': 'Hélice', 'topo.vortex': 'Bobina',
      'dica.1': 'Arraste e solte para investir.',
      'dica.2': 'Espere o golpe e toque em Defesa.',
      'dica.3': 'Bata na borda antes para chegar mais forte.',
      'dica.4': 'Ataque logo depois que a defesa acabar.',
      'dica.5': 'Empurre para uma das 3 saídas.',
      'dica.6': 'Ele muda de jeito. Use tudo.'
    }, en: {}, es: {}, ja: {}
  };
  let id = (new URLSearchParams(location.search).get('lang') || 'pt').slice(0, 2); if (!T[id]) id = 'pt';
  window.t = (k, v) => { const s = T[id][k] ?? T.pt[k] ?? k; return v ? s.replace(/\{(\w+)\}/g, (_, n) => v[n]) : s; };
  window.tPeca = (k, c) => t('peca.' + k + '.' + c); window.tTopo = k => t('topo.' + k);
})();
