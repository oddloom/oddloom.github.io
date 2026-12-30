/* Textos da Arena em 4 idiomas: pt, en, es e ja.
   Idioma: ?idioma= no link, depois o escolhido nas Configurações do Mesa (localStorage "mesa-idioma"),
   depois o idioma do aparelho; sem nenhum desses, en (igual ao Mesa).
   {chaves} sao trocadas pelo jogo: nao traduzir o que esta entre chaves.
   Nomes dos mascotes (Brasa, Gota...) sao nomes proprios e nao mudam. */
(function () {
  'use strict';
  var T = {
    pt: {
      dev: 'Teste (dev)', devPassar: 'Passar {h}h', devConfirmar: 'Confirmar apagar', devApagar: 'Apagar save', devTempo: 'Passaram {h}h (teste).', devApagado: 'Save apagado.',
      dec: ',',
      lutaRetomada: 'Luta retomada',
      lutaPerdida: 'Não deu para retomar a luta. A Energia e a Fome gastas voltaram.',
      rar_comum: 'comum', rar_raro: 'raro', rar_epico: 'épico',
      cenarioTrava: 'Complete {ant} ou Amizade {amizade}',
      precisaDois2x2: 'O 2x2 precisa de 2 mascotes. Adote outro no Time (libera na Amizade {amizade}).',
      escolhaDois2x2: 'Escolha 2 mascotes para lutar em 2x2.',
      escolhaUm1x1: 'Escolha pelo menos 1 mascote para lutar.',
      dormindoAcao: 'está dormindo (acorde na Casa)',
      dormindoCasa: 'Está dormindo. Toque em Acordar para lutar ou cuidar.',
      legendaStats: 'PV: vida · ATQ: ataque · DEF: defesa · VEL: velocidade · Prec: precisão nos dados · ⚡: energia do especial',
      migrado: 'Seu save do protótipo antigo foi convertido para a v1.',
      erroSalvar: 'Não deu para salvar: {msg}', erro: 'Erro: {msg}',
      carregando: 'Carregando…', voltarMesa: 'Voltar para o Mesa', tituloPag: 'Arena de Mascotes · Mesa', arena: 'Arena de Mascotes',
      pv: 'PV', atq: 'ATQ', def: 'DEF', vel: 'VEL', prec: 'Prec',
      pvT: 'Pontos de Vida', atqT: 'Ataque', defT: 'Defesa', velT: 'Velocidade', precT: 'Precisão nos dados',
      espCura: 'cura um aliado de {a} a {b} do PV, conforme os dados',
      espDecai: '; cada novo uso na mesma luta cura {p} menos que o anterior',
      espUsos: '; até {n}x por luta',
      espMuralha: 'o time leva {p} menos dano por {t} turnos',
      espDano: 'dano {x}x', espTodos: ' em todos os inimigos',
      espQueima: ' + Queimadura ({n} vezes)',
      espRaiz: ' + Enraizado (perde a próxima vez', espRaizImune: '; depois fica imune por {n} vez', espRaizFim: ')',
      espRouba: ' + rouba {n} Energia',
      amzRecarga: 'Amizade em recarga para essa ação ({min} min).',
      amzXp: '+{xp} Amizade.', amzSubiu: ' Amizade subiu para {n}! +{e}★.',
      amzEspecie: ' Nova espécie liberada: {lista}!', amzPingente: ' Ganhou pingente: {lista}.',
      casa: 'Casa', time: 'Time', lutar: 'Lutar', estrelas: 'Estrelas', petiscos: 'petiscos', amizade: 'Amizade',
      inicioSub: 'Escolha o bichinho que vai morar no seu aparelho.', escolher: 'Escolher',
      acordar: 'Acordar', dancar: 'Dançar', cenario: 'Cenário', pingentes: 'Pingentes',
      fome: 'Fome', humor: 'Humor', energia: 'Energia', higiene: 'Higiene', nv: 'Nv', dormindo: 'Dormindo',
      gCuidar: 'Cuidar', gBrincar: 'Brincar', gMenu: 'Menu',
      meuTime: 'Meu Time ({n}/{max})', espacoTrava: '🔒 espaço {i} (nível {nv})', vazio: '— vazio —', comQuem: ' (com {nome})',
      destaque: 'Destaque', aplicar: 'Aplicar ({c}★)', confirmar: 'Confirmar', despedir: 'Despedir',
      mochila: 'Mochila de pingentes ({n})', mochilaVazia: 'Vazia. Pingentes vêm de vitórias, chefes e marcos de Amizade.',
      adotar: 'Adotar', amizadeTrava: '🔒 Amizade {n}', loja: 'Loja', comprarPetisco: 'Comprar petisco ({c}★)',
      prepTitulo: 'Preparar luta', modo1x1: '1x1 (até {n} reservas)', lutaRapida: 'Luta rápida', trilha: 'Trilha',
      facil: 'Fácil', normal: 'Normal', dificil: 'Difícil', completo: 'completo ✓', lutaN: 'luta {a}/{b}', chefeMaius: ' (CHEFE)',
      inimigosNivel: 'Inimigos nível {n}', escolhido: 'Escolhido', cenTravaPrep: '🔒 complete {ant} ou Amizade {amizade}',
      quemLuta: 'Quem luta ({n}/{max})', ordem1x1: 'Toque na ordem: o primeiro começa, os outros ficam na reserva.', ordem2x2: 'Toque na ordem: o primeiro começa.',
      tirar: 'Tirar', por: 'Pôr', lutarBt: 'Lutar!', custoLuta: 'Cada mascote gasta {e} Energia e {f} Fome ao começar.',
      n_queimadura: 'Queimadura', n_enraizado: 'Enraizado', n_lento: 'Lento', n_ofuscado: 'Ofuscado', n_roubo: 'Roubou Energia', n_defBuff: '+DEF', n_imune: 'Resistiu às Raízes',
      muralhaAviso: 'Muralha!', muralhaSub: 'O time leva menos dano', perdeuVez: 'Perdeu a vez', estavaRaiz: 'Estava Enraizado',
      tChefe: 'Chefe', tForte: '▲\u00a0forte ×{m}', tFraco: '▼\u00a0fraco ×{m}', tNeutro: '=\u00a0neutro', tQueima: 'Queima {n}', tPreso: 'Preso',
      tLento: 'Lento', tDef: '+DEF', tMira: '−1 mira', tDefesa: 'Defesa', tContra: 'Contra pronto', tMuralha: 'Muralha {n}', tCaiu: 'Caiu',
      errou: 'Errou!', critico: 'Crítico!',
      ariaAlvo: 'Alvo: {nome}, {el}, {pv} de {max} de vida', ariaEnergia: 'Energia {n}', ariaFoco: 'Foco {n}', ariaReservas: 'Reservas', ariaDado: 'Dado {n}',
      soma: 'Soma {t}', dadosConta: 'Dados {s}', bonus: ' + {m} bônus', rodadaN: 'Rodada {n}', comece: 'Que comece a luta!', rolando: 'Rolando…',
      reacaoDe: 'Reação de {nome}!', dupla: ' · Dupla', contraPronto: 'Contra-ataque pronto!', defendendo: 'Defendendo',
      contraAtk: 'Contra-ataque! −{d}', queimaduraD: 'Queimadura −{d}',
      g_rolar: 'Toque para rolar os 2 dados. Soma alta bate mais forte!',
      g_decidir: 'Aceite o golpe ou gaste 1 Foco ◆ para trocar um dado.',
      g_acao: 'Sua vez! Ataque, ou defenda para levar menos dano.',
      g_alvo: 'Toque em um rival. ▲ forte bate mais.',
      g_especial: 'Você juntou Energia ⚡. Experimente o especial!',
      pularGuia: 'Pular guia',
      vezCpu: 'Vez da CPU', lutando: 'Lutando…', acelerar: 'toque para acelerar', vitoria: 'Vitória!', derrota: 'Derrota', empate: 'Empate',
      continuar: 'Continuar', caiuQuem: 'Seu mascote caiu. Quem entra?', nomePv: '{nome} ({pv} PV)', atacar: 'Atacar', tocaAlvo: '{golpe}: toque no alvo',
      voltar: 'Voltar', quemEntra: 'Quem entra no lugar de {nome}?', vezDe: 'Vez de {nome}', rola2: 'rola 2 dados', custoEsp: '{c} de Energia ⚡',
      defender: 'Defender', defenderSub: '−{p} de dano, +1 Foco ◆', trocar: 'Trocar', trocarSub: 'chama um reserva', golpeEm: '{golpe} em {alvo}',
      rolarDados: 'Rolar os dados', saiu: 'Saiu {nome}', aceitar: 'Aceitar', trocarO: 'Trocar o {d}', gasta1: 'gasta 1 Foco ◆',
      topoChefe: ' · Chefe', topoLuta: 'Luta {a}/{b} · ', cpuDif: 'CPU {dif}', topoRodada: ' · Rodada {a}/{b}', som: 'Som',
      desistirMesmo: 'Desistir mesmo?', desistir: 'Desistir', rivais: 'Rivais da CPU', seuTime: 'Seu time', historico: 'Histórico da luta',
      resultado: 'Resultado', resXp: '{nome}: +{xp} XP', resSubiu: 'subiu para o nível {n}!', resEstrelas: '+{e}★ Estrelas', resPingentes: 'Pingentes: ',
      resTrilha: 'Trilha: {a}/{b}', resCenario: 'Novo cenário: {nome}!', timeMudou: 'O time mudou', deNovo: 'Lutar de novo', e: ' e ', mudarLuta: 'Mudar luta',
      bemVindo: 'Bem-vindo, {nome}!', cuidarDormindo: ': dormindo', cuidarAcordou: ': acordou', entrouTime: '{nome} entrou no time!',
      despedirConf: 'Toque em Confirmar para despedir. Os pingentes voltam para a mochila.', despedida: 'Despedida feita.', visualOk: 'Visual novo aplicado.',
      maisPetisco: '+1 petisco.', maximo: 'Máximo de {n} mascotes nesse modo.', guiaPulado: 'Guia pulado. Quando quiser, toque em Lutar.', pingentesOk: 'Pingentes atualizados.'
    },
    en: {
      dev: 'Test (dev)', devPassar: 'Skip {h}h', devConfirmar: 'Confirm deletion', devApagar: 'Delete save', devTempo: 'Skipped {h}h (test).', devApagado: 'Save deleted.',
      dec: '.',
      lutaRetomada: 'Fight resumed',
      lutaPerdida: 'Could not resume the fight. The Energy and Food spent were returned.',
      rar_comum: 'common', rar_raro: 'rare', rar_epico: 'epic',
      cenarioTrava: 'Clear {ant} or Friendship {amizade}',
      precisaDois2x2: '2v2 needs 2 pets. Adopt another one in Team (unlocks at Friendship {amizade}).',
      escolhaDois2x2: 'Pick 2 pets to fight in 2v2.',
      escolhaUm1x1: 'Pick at least 1 pet to fight.',
      dormindoAcao: 'is asleep (wake it up at Home)',
      dormindoCasa: 'Asleep. Tap Wake up to fight or care for it.',
      legendaStats: 'HP: health · ATK: attack · DEF: defense · SPD: speed · ACC: dice accuracy · ⚡: special energy',
      migrado: 'Your save from the old prototype was converted to v1.',
      erroSalvar: 'Could not save: {msg}', erro: 'Error: {msg}',
      carregando: 'Loading…', voltarMesa: 'Back to Mesa', tituloPag: 'Pet Arena · Mesa', arena: 'Pet Arena',
      pv: 'HP', atq: 'ATK', def: 'DEF', vel: 'SPD', prec: 'ACC',
      pvT: 'Health Points', atqT: 'Attack', defT: 'Defense', velT: 'Speed', precT: 'Dice accuracy',
      espCura: 'heals an ally for {a} to {b} of HP, based on the dice',
      espDecai: '; each new use in the same fight heals {p} less than the last',
      espUsos: '; up to {n}x per fight',
      espMuralha: 'the team takes {p} less damage for {t} turns',
      espDano: '{x}x damage', espTodos: ' to all enemies',
      espQueima: ' + Burn ({n} times)',
      espRaiz: ' + Rooted (skips the next turn', espRaizImune: '; then immune for {n} turn', espRaizFim: ')',
      espRouba: ' + steals {n} Energy',
      amzRecarga: 'Friendship on cooldown for this action ({min} min).',
      amzXp: '+{xp} Friendship.', amzSubiu: ' Friendship rose to {n}! +{e}★.',
      amzEspecie: ' New species unlocked: {lista}!', amzPingente: ' Got a charm: {lista}.',
      casa: 'Home', time: 'Team', lutar: 'Fight', estrelas: 'Stars', petiscos: 'treats', amizade: 'Friendship',
      inicioSub: 'Choose the little pet that will live on your device.', escolher: 'Choose',
      acordar: 'Wake up', dancar: 'Dance', cenario: 'Scenery', pingentes: 'Charms',
      fome: 'Food', humor: 'Mood', energia: 'Energy', higiene: 'Hygiene', nv: 'Lv', dormindo: 'Sleeping',
      gCuidar: 'Care', gBrincar: 'Play', gMenu: 'Menu',
      meuTime: 'My Team ({n}/{max})', espacoTrava: '🔒 slot {i} (level {nv})', vazio: '— empty —', comQuem: ' (on {nome})',
      destaque: 'Accent', aplicar: 'Apply ({c}★)', confirmar: 'Confirm', despedir: 'Say goodbye',
      mochila: 'Charm bag ({n})', mochilaVazia: 'Empty. Charms come from wins, bosses and Friendship milestones.',
      adotar: 'Adopt', amizadeTrava: '🔒 Friendship {n}', loja: 'Shop', comprarPetisco: 'Buy treat ({c}★)',
      prepTitulo: 'Get ready', modo1x1: '1v1 (up to {n} reserves)', lutaRapida: 'Quick fight', trilha: 'Trail',
      facil: 'Easy', normal: 'Normal', dificil: 'Hard', completo: 'cleared ✓', lutaN: 'fight {a}/{b}', chefeMaius: ' (BOSS)',
      inimigosNivel: 'Enemies level {n}', escolhido: 'Chosen', cenTravaPrep: '🔒 clear {ant} or Friendship {amizade}',
      quemLuta: 'Who fights ({n}/{max})', ordem1x1: 'Tap in order: the first one starts, the others wait in reserve.', ordem2x2: 'Tap in order: the first one starts.',
      tirar: 'Remove', por: 'Add', lutarBt: 'Fight!', custoLuta: 'Each pet spends {e} Energy and {f} Food to start.',
      n_queimadura: 'Burn', n_enraizado: 'Rooted', n_lento: 'Slow', n_ofuscado: 'Dazzled', n_roubo: 'Stole Energy', n_defBuff: '+DEF', n_imune: 'Resisted Roots',
      muralhaAviso: 'Wall!', muralhaSub: 'The team takes less damage', perdeuVez: 'Lost the turn', estavaRaiz: 'Was Rooted',
      tChefe: 'Boss', tForte: '▲\u00a0strong ×{m}', tFraco: '▼\u00a0weak ×{m}', tNeutro: '=\u00a0even', tQueima: 'Burn {n}', tPreso: 'Rooted',
      tLento: 'Slow', tDef: '+DEF', tMira: '−1 aim', tDefesa: 'Guard', tContra: 'Counter ready', tMuralha: 'Wall {n}', tCaiu: 'Down',
      errou: 'Miss!', critico: 'Critical!',
      ariaAlvo: 'Target: {nome}, {el}, {pv} of {max} health', ariaEnergia: 'Energy {n}', ariaFoco: 'Focus {n}', ariaReservas: 'Reserves', ariaDado: 'Die {n}',
      soma: 'Sum {t}', dadosConta: 'Dice {s}', bonus: ' + {m} bonus', rodadaN: 'Round {n}', comece: 'Let the fight begin!', rolando: 'Rolling…',
      reacaoDe: '{nome} reacts!', dupla: ' · Doubles', contraPronto: 'Counter ready!', defendendo: 'Guarding',
      contraAtk: 'Counter! −{d}', queimaduraD: 'Burn −{d}',
      g_rolar: 'Tap to roll the 2 dice. A high sum hits harder!',
      g_decidir: 'Accept the hit or spend 1 Focus ◆ to reroll a die.',
      g_acao: 'Your turn! Attack, or guard to take less damage.',
      g_alvo: 'Tap a rival. ▲ strong hits harder.',
      g_especial: 'You built up Energy ⚡. Try the special!',
      pularGuia: 'Skip guide',
      vezCpu: 'CPU turn', lutando: 'Fighting…', acelerar: 'tap to speed up', vitoria: 'Victory!', derrota: 'Defeat', empate: 'Draw',
      continuar: 'Continue', caiuQuem: 'Your pet fainted. Who goes in?', nomePv: '{nome} ({pv} HP)', atacar: 'Attack', tocaAlvo: '{golpe}: tap the target',
      voltar: 'Back', quemEntra: 'Who replaces {nome}?', vezDe: '{nome}\u2019s turn', rola2: 'rolls 2 dice', custoEsp: '{c} Energy ⚡',
      defender: 'Guard', defenderSub: '−{p} damage, +1 Focus ◆', trocar: 'Switch', trocarSub: 'calls a reserve', golpeEm: '{golpe} on {alvo}',
      rolarDados: 'Roll the dice', saiu: 'Rolled {nome}', aceitar: 'Accept', trocarO: 'Reroll the {d}', gasta1: 'spends 1 Focus ◆',
      topoChefe: ' · Boss', topoLuta: 'Fight {a}/{b} · ', cpuDif: 'CPU {dif}', topoRodada: ' · Round {a}/{b}', som: 'Sound',
      desistirMesmo: 'Really give up?', desistir: 'Give up', rivais: 'CPU rivals', seuTime: 'Your team', historico: 'Fight log',
      resultado: 'Result', resXp: '{nome}: +{xp} XP', resSubiu: 'reached level {n}!', resEstrelas: '+{e}★ Stars', resPingentes: 'Charms: ',
      resTrilha: 'Trail: {a}/{b}', resCenario: 'New scenery: {nome}!', timeMudou: 'The team changed', deNovo: 'Fight again', e: ' and ', mudarLuta: 'Change fight',
      bemVindo: 'Welcome, {nome}!', cuidarDormindo: ': sleeping', cuidarAcordou: ': woke up', entrouTime: '{nome} joined the team!',
      despedirConf: 'Tap Confirm to say goodbye. Charms go back to the bag.', despedida: 'Goodbye done.', visualOk: 'New look applied.',
      maisPetisco: '+1 treat.', maximo: 'Max {n} pets in this mode.', guiaPulado: 'Guide skipped. Tap Fight whenever you like.', pingentesOk: 'Charms updated.'
    },
    es: {
      dev: 'Prueba (dev)', devPassar: 'Avanzar {h} h', devConfirmar: 'Confirmar borrado', devApagar: 'Borrar partida', devTempo: 'Pasaron {h} h (prueba).', devApagado: 'Partida borrada.',
      dec: ',',
      lutaRetomada: 'Pelea retomada',
      lutaPerdida: 'No se pudo retomar la pelea. La Energía y la Comida gastadas volvieron.',
      rar_comum: 'común', rar_raro: 'raro', rar_epico: 'épico',
      cenarioTrava: 'Completa {ant} o Amistad {amizade}',
      precisaDois2x2: 'El 2v2 necesita 2 mascotas. Adopta otra en Equipo (se desbloquea con Amistad {amizade}).',
      escolhaDois2x2: 'Elige 2 mascotas para pelear en 2v2.',
      escolhaUm1x1: 'Elige al menos 1 mascota para pelear.',
      dormindoAcao: 'está dormido (despiértalo en Casa)',
      dormindoCasa: 'Está dormido. Toca Despertar para pelear o cuidarlo.',
      legendaStats: 'PV: vida · ATQ: ataque · DEF: defensa · VEL: velocidad · Prec: precisión en los dados · ⚡: energía del especial',
      migrado: 'Tu partida del prototipo antiguo se convirtió a la v1.',
      erroSalvar: 'No se pudo guardar: {msg}', erro: 'Error: {msg}',
      carregando: 'Cargando…', voltarMesa: 'Volver a Mesa', tituloPag: 'Arena de Mascotas · Mesa', arena: 'Arena de Mascotas',
      pv: 'PV', atq: 'ATQ', def: 'DEF', vel: 'VEL', prec: 'Prec',
      pvT: 'Puntos de Vida', atqT: 'Ataque', defT: 'Defensa', velT: 'Velocidad', precT: 'Precisión en los dados',
      espCura: 'cura a un aliado del {a} al {b} de PV, según los dados',
      espDecai: '; cada nuevo uso en la misma pelea cura un {p} menos que el anterior',
      espUsos: '; hasta {n}x por pelea',
      espMuralha: 'el equipo recibe un {p} menos de daño por {t} turnos',
      espDano: 'daño {x}x', espTodos: ' a todos los enemigos',
      espQueima: ' + Quemadura ({n} veces)',
      espRaiz: ' + Enraizado (pierde el próximo turno', espRaizImune: '; luego queda inmune por {n} turno', espRaizFim: ')',
      espRouba: ' + roba {n} de Energía',
      amzRecarga: 'Amistad en espera para esta acción ({min} min).',
      amzXp: '+{xp} Amistad.', amzSubiu: ' ¡La Amistad subió a {n}! +{e}★.',
      amzEspecie: ' ¡Nueva especie desbloqueada: {lista}!', amzPingente: ' Ganaste un dije: {lista}.',
      casa: 'Casa', time: 'Equipo', lutar: 'Pelear', estrelas: 'Estrellas', petiscos: 'golosinas', amizade: 'Amistad',
      inicioSub: 'Elige la mascota que vivirá en tu dispositivo.', escolher: 'Elegir',
      acordar: 'Despertar', dancar: 'Bailar', cenario: 'Escenario', pingentes: 'Dijes',
      fome: 'Comida', humor: 'Ánimo', energia: 'Energía', higiene: 'Higiene', nv: 'Nv', dormindo: 'Durmiendo',
      gCuidar: 'Cuidar', gBrincar: 'Jugar', gMenu: 'Menú',
      meuTime: 'Mi Equipo ({n}/{max})', espacoTrava: '🔒 espacio {i} (nivel {nv})', vazio: '— vacío —', comQuem: ' (con {nome})',
      destaque: 'Detalle', aplicar: 'Aplicar ({c}★)', confirmar: 'Confirmar', despedir: 'Despedir',
      mochila: 'Bolsa de dijes ({n})', mochilaVazia: 'Vacía. Los dijes vienen de victorias, jefes y logros de Amistad.',
      adotar: 'Adoptar', amizadeTrava: '🔒 Amistad {n}', loja: 'Tienda', comprarPetisco: 'Comprar golosina ({c}★)',
      prepTitulo: 'Preparar pelea', modo1x1: '1v1 (hasta {n} reservas)', lutaRapida: 'Pelea rápida', trilha: 'Ruta',
      facil: 'Fácil', normal: 'Normal', dificil: 'Difícil', completo: 'completo ✓', lutaN: 'pelea {a}/{b}', chefeMaius: ' (JEFE)',
      inimigosNivel: 'Enemigos nivel {n}', escolhido: 'Elegido', cenTravaPrep: '🔒 completa {ant} o Amistad {amizade}',
      quemLuta: 'Quién pelea ({n}/{max})', ordem1x1: 'Toca en orden: el primero empieza, los demás quedan en reserva.', ordem2x2: 'Toca en orden: el primero empieza.',
      tirar: 'Quitar', por: 'Poner', lutarBt: '¡Pelear!', custoLuta: 'Cada mascota gasta {e} de Energía y {f} de Comida al empezar.',
      n_queimadura: 'Quemadura', n_enraizado: 'Enraizado', n_lento: 'Lento', n_ofuscado: 'Deslumbrado', n_roubo: 'Robó Energía', n_defBuff: '+DEF', n_imune: 'Resistió las Raíces',
      muralhaAviso: '¡Muralla!', muralhaSub: 'El equipo recibe menos daño', perdeuVez: 'Perdió el turno', estavaRaiz: 'Estaba Enraizado',
      tChefe: 'Jefe', tForte: '▲\u00a0fuerte ×{m}', tFraco: '▼\u00a0débil ×{m}', tNeutro: '=\u00a0neutro', tQueima: 'Quema {n}', tPreso: 'Atrapado',
      tLento: 'Lento', tDef: '+DEF', tMira: '−1 punt.', tDefesa: 'Defensa', tContra: 'Contra listo', tMuralha: 'Muralla {n}', tCaiu: 'Cayó',
      errou: '¡Falló!', critico: '¡Crítico!',
      ariaAlvo: 'Objetivo: {nome}, {el}, {pv} de {max} de vida', ariaEnergia: 'Energía {n}', ariaFoco: 'Foco {n}', ariaReservas: 'Reservas', ariaDado: 'Dado {n}',
      soma: 'Suma {t}', dadosConta: 'Dados {s}', bonus: ' + {m} bono', rodadaN: 'Ronda {n}', comece: '¡Que empiece la pelea!', rolando: 'Tirando…',
      reacaoDe: '¡Reacción de {nome}!', dupla: ' · Doble', contraPronto: '¡Contraataque listo!', defendendo: 'Defendiendo',
      contraAtk: '¡Contraataque! −{d}', queimaduraD: 'Quemadura −{d}',
      g_rolar: 'Toca para tirar los 2 dados. ¡Una suma alta golpea más fuerte!',
      g_decidir: 'Acepta el golpe o gasta 1 Foco ◆ para cambiar un dado.',
      g_acao: '¡Tu turno! Ataca, o defiende para recibir menos daño.',
      g_alvo: 'Toca un rival. ▲ fuerte golpea más.',
      g_especial: 'Juntaste Energía ⚡. ¡Prueba el especial!',
      pularGuia: 'Saltar guía',
      vezCpu: 'Turno de la CPU', lutando: 'Peleando…', acelerar: 'toca para acelerar', vitoria: '¡Victoria!', derrota: 'Derrota', empate: 'Empate',
      continuar: 'Continuar', caiuQuem: 'Tu mascota cayó. ¿Quién entra?', nomePv: '{nome} ({pv} PV)', atacar: 'Atacar', tocaAlvo: '{golpe}: toca el objetivo',
      voltar: 'Volver', quemEntra: '¿Quién entra en lugar de {nome}?', vezDe: 'Turno de {nome}', rola2: 'tira 2 dados', custoEsp: '{c} de Energía ⚡',
      defender: 'Defender', defenderSub: '−{p} de daño, +1 Foco ◆', trocar: 'Cambiar', trocarSub: 'llama a un reserva', golpeEm: '{golpe} a {alvo}',
      rolarDados: 'Tirar los dados', saiu: 'Salió {nome}', aceitar: 'Aceptar', trocarO: 'Cambiar el {d}', gasta1: 'gasta 1 Foco ◆',
      topoChefe: ' · Jefe', topoLuta: 'Pelea {a}/{b} · ', cpuDif: 'CPU {dif}', topoRodada: ' · Ronda {a}/{b}', som: 'Sonido',
      desistirMesmo: '¿Rendirse?', desistir: 'Rendirse', rivais: 'Rivales de la CPU', seuTime: 'Tu equipo', historico: 'Historial de la pelea',
      resultado: 'Resultado', resXp: '{nome}: +{xp} XP', resSubiu: '¡subió al nivel {n}!', resEstrelas: '+{e}★ Estrellas', resPingentes: 'Dijes: ',
      resTrilha: 'Ruta: {a}/{b}', resCenario: '¡Nuevo escenario: {nome}!', timeMudou: 'El equipo cambió', deNovo: 'Pelear de nuevo', e: ' y ', mudarLuta: 'Cambiar pelea',
      bemVindo: '¡Bienvenido, {nome}!', cuidarDormindo: ': durmiendo', cuidarAcordou: ': despertó', entrouTime: '¡{nome} entró al equipo!',
      despedirConf: 'Toca Confirmar para despedirlo. Los dijes vuelven a la bolsa.', despedida: 'Despedida hecha.', visualOk: 'Nuevo aspecto aplicado.',
      maisPetisco: '+1 golosina.', maximo: 'Máximo de {n} mascotas en este modo.', guiaPulado: 'Guía saltada. Cuando quieras, toca Pelear.', pingentesOk: 'Dijes actualizados.'
    },
    ja: {
      dev: '開発用テスト', devPassar: '{h}時間進める', devConfirmar: '削除を確定', devApagar: 'セーブを削除', devTempo: '{h}時間経過（テスト）。', devApagado: 'セーブを削除しました。',
      dec: '.',
      lutaRetomada: 'バトル再開',
      lutaPerdida: 'バトルを再開できませんでした。使ったエネルギーとごはんは戻りました。',
      rar_comum: 'コモン', rar_raro: 'レア', rar_epico: 'エピック',
      cenarioTrava: '{ant}をクリアかなかよし{amizade}',
      precisaDois2x2: '2対2には2匹必要です。チームでもう1匹迎えよう（なかよし{amizade}で解放）。',
      escolhaDois2x2: '2対2で戦う2匹を選んでください。',
      escolhaUm1x1: '戦うマスコットを1匹以上選んでください。',
      dormindoAcao: 'は寝ています（ホームで起こそう）',
      dormindoCasa: '寝ています。「起こす」をタップすると戦ったりお世話できます。',
      legendaStats: 'HP：体力 · 攻撃 · 防御 · 速さ · 命中：ダイスの精度 · ⚡：必殺技のエネルギー',
      migrado: '古い試作版のセーブをv1に変換しました。',
      erroSalvar: '保存できませんでした：{msg}', erro: 'エラー：{msg}',
      carregando: '読み込み中…', voltarMesa: 'Mesaに戻る', tituloPag: 'マスコットアリーナ · Mesa', arena: 'マスコットアリーナ',
      pv: 'HP', atq: '攻撃', def: '防御', vel: '速さ', prec: '命中',
      pvT: '体力', atqT: '攻撃', defT: '防御', velT: '速さ', precT: 'ダイスの命中',
      espCura: '味方のHPをダイスに応じて{a}〜{b}回復',
      espDecai: '。同じバトルで使うたびに回復量が{p}ずつ減る',
      espUsos: '。1バトル{n}回まで',
      espMuralha: '{t}ターンの間チームの被ダメージ{p}減',
      espDano: '{x}倍ダメージ', espTodos: '（敵全体）',
      espQueima: ' + やけど（{n}回）',
      espRaiz: ' + 根っこ（次の番を休む', espRaizImune: '。その後{n}回は無効', espRaizFim: '）',
      espRouba: ' + エネルギーを{n}奪う',
      amzRecarga: 'このお世話のなかよしはクールダウン中（{min}分）。',
      amzXp: 'なかよし+{xp}。', amzSubiu: ' なかよしが{n}に上がった！ +{e}★。',
      amzEspecie: ' 新しい種族が解放：{lista}！', amzPingente: ' チャームを入手：{lista}。',
      casa: 'ホーム', time: 'チーム', lutar: 'バトル', estrelas: 'スター', petiscos: 'おやつ', amizade: 'なかよし',
      inicioSub: 'あなたの端末で暮らすマスコットを選ぼう。', escolher: '選ぶ',
      acordar: '起こす', dancar: 'ダンス', cenario: '背景', pingentes: 'チャーム',
      fome: 'ごはん', humor: 'きげん', energia: '元気', higiene: '清潔', nv: 'Lv', dormindo: 'おやすみ中',
      gCuidar: 'お世話', gBrincar: 'あそぶ', gMenu: 'メニュー',
      meuTime: 'マイチーム（{n}/{max}）', espacoTrava: '🔒 枠{i}（Lv{nv}）', vazio: '— 空き —', comQuem: '（{nome}が装備中）',
      destaque: 'アクセント', aplicar: '適用（{c}★）', confirmar: '確認', despedir: 'お別れ',
      mochila: 'チャームバッグ（{n}）', mochilaVazia: '空っぽ。チャームは勝利、ボス、なかよしの節目で手に入ります。',
      adotar: '迎える', amizadeTrava: '🔒 なかよし{n}', loja: 'ショップ', comprarPetisco: 'おやつを買う（{c}★）',
      prepTitulo: 'バトル準備', modo1x1: '1対1（控え{n}匹まで）', lutaRapida: 'クイック', trilha: 'ルート',
      facil: 'かんたん', normal: 'ふつう', dificil: 'むずかしい', completo: 'クリア ✓', lutaN: 'バトル {a}/{b}', chefeMaius: '（ボス）',
      inimigosNivel: '敵 Lv{n}', escolhido: '選択中', cenTravaPrep: '🔒 {ant}をクリアかなかよし{amizade}',
      quemLuta: '出場（{n}/{max}）', ordem1x1: '順番にタップ：最初の子が先発、ほかは控え。', ordem2x2: '順番にタップ：最初の子が先発。',
      tirar: '外す', por: '入れる', lutarBt: 'バトル！', custoLuta: '開始時に1匹ごとに元気{e}とごはん{f}を使います。',
      n_queimadura: 'やけど', n_enraizado: '根っこ', n_lento: '鈍足', n_ofuscado: 'まぶしい', n_roubo: 'エネルギー奪取', n_defBuff: '防御↑', n_imune: '根っこを防いだ',
      muralhaAviso: '防壁！', muralhaSub: 'チームの被ダメージ減少', perdeuVez: '番を休んだ', estavaRaiz: '根っこで動けない',
      tChefe: 'ボス', tForte: '▲\u00a0有利 ×{m}', tFraco: '▼\u00a0不利 ×{m}', tNeutro: '=\u00a0等倍', tQueima: 'やけど {n}', tPreso: '根っこ',
      tLento: '鈍足', tDef: '防御↑', tMira: '命中−1', tDefesa: '防御中', tContra: '反撃準備', tMuralha: '防壁 {n}', tCaiu: 'ダウン',
      errou: 'ミス！', critico: '会心！',
      ariaAlvo: 'ターゲット：{nome}、{el}、HP {pv}/{max}', ariaEnergia: 'エネルギー {n}', ariaFoco: 'フォーカス {n}', ariaReservas: '控え', ariaDado: 'ダイス {n}',
      soma: '合計 {t}', dadosConta: 'ダイス {s}', bonus: ' + ボーナス{m}', rodadaN: 'ラウンド {n}', comece: 'バトル開始！', rolando: 'ダイスを振っています…',
      reacaoDe: '{nome}の反応！', dupla: ' · ダブル', contraPronto: '反撃準備OK！', defendendo: '防御中',
      contraAtk: '反撃！ −{d}', queimaduraD: 'やけど −{d}',
      g_rolar: 'タップして2つのダイスを振ろう。合計が高いほど強い一撃！',
      g_decidir: 'この結果でOKか、フォーカス◆を1使ってダイスを1つ振り直そう。',
      g_acao: 'あなたの番！攻撃するか、防御してダメージを減らそう。',
      g_alvo: 'ライバルをタップ。▲有利は大ダメージ。',
      g_especial: 'エネルギー⚡がたまった。必殺技を使ってみよう！',
      pularGuia: 'ガイドを飛ばす',
      vezCpu: 'CPUの番', lutando: 'バトル中…', acelerar: 'タップで早送り', vitoria: '勝利！', derrota: '敗北', empate: '引き分け',
      continuar: '続ける', caiuQuem: 'マスコットが倒れた。次は誰？', nomePv: '{nome}（HP {pv}）', atacar: '攻撃', tocaAlvo: '{golpe}：ターゲットをタップ',
      voltar: '戻る', quemEntra: '{nome}と交代するのは？', vezDe: '{nome}の番', rola2: 'ダイス2つ', custoEsp: 'エネルギー{c} ⚡',
      defender: '防御', defenderSub: 'ダメージ−{p}、フォーカス+1 ◆', trocar: '交代', trocarSub: '控えを呼ぶ', golpeEm: '{golpe} → {alvo}',
      rolarDados: 'ダイスを振る', saiu: '結果：{nome}', aceitar: 'OK', trocarO: '{d}を振り直す', gasta1: 'フォーカス1 ◆',
      topoChefe: ' · ボス', topoLuta: 'バトル {a}/{b} · ', cpuDif: 'CPU {dif}', topoRodada: ' · ラウンド {a}/{b}', som: 'サウンド',
      desistirMesmo: '本当に降参？', desistir: '降参', rivais: 'CPUのライバル', seuTime: 'あなたのチーム', historico: 'バトルの記録',
      resultado: '結果', resXp: '{nome}：+{xp} XP', resSubiu: 'Lv{n}に上がった！', resEstrelas: '+{e}★ スター', resPingentes: 'チャーム：',
      resTrilha: 'ルート：{a}/{b}', resCenario: '新しい背景：{nome}！', timeMudou: 'チームが変わりました', deNovo: 'もう一度バトル', e: '・', mudarLuta: 'バトルを変える',
      bemVindo: 'ようこそ、{nome}！', cuidarDormindo: '：おやすみ', cuidarAcordou: '：起きた', entrouTime: '{nome}がチームに入った！',
      despedirConf: '「確認」をタップしてお別れ。チャームはバッグに戻ります。', despedida: 'お別れしました。', visualOk: '新しい見た目にしました。',
      maisPetisco: 'おやつ+1。', maximo: 'このモードは最大{n}匹です。', guiaPulado: 'ガイドを飛ばしました。好きなときに「バトル」をタップ。', pingentesOk: 'チャームを更新しました。'
    }
  };

  // Nomes que vem de dados/ (o motor usa os ids; so o nome mostrado muda)
  var DADOS = {
    en: {
      elementos: { fogo: 'Fire', agua: 'Water', planta: 'Plant', terra: 'Earth', luz: 'Light', sombra: 'Shadow' },
      papel: { brasa: 'Damage', gota: 'Support/heal', broto: 'Control', pedra: 'Tank', faisca: 'Fast/area', breu: 'Steal/drain' },
      especiais: { labareda: 'Blaze', mare: 'Tide', raizes: 'Roots', muralha: 'Wall', relampago: 'Lightning', eclipse: 'Eclipse' },
      faixas: { errou: 'Miss', raspao: 'Graze', acerto: 'Hit', forte: 'Strong', critico: 'Critical' },
      duplas: { fogo: 'Burn 1 turn', agua: 'target -20% SPD for 2 turns', planta: 'heals 8% HP', terra: '+15% DEF for 2 turns', luz: 'target -1 Accuracy', sombra: 'steals 1 Energy' },
      pingentes: { morango: ['Strawberry', '+10% HP'], casca: ['Husk', '+10% DEF'], pena: ['Feather', '+10% SPD'], cristal: ['Crystal', '+8% ATK'], trevo: ['Clover', '+1 dice Accuracy'], bussola: ['Compass', 'doubles also on a sum of 7'], concha: ['Seashell', '+1 Energy at start'], coracao: ['Heart', 'heals 5% HP every turn'], estrela: ['Shooting star', 'Critical deals 1.9x'], lanterna: ['Lantern', 'Max Focus 3, starts with 1'] },
      acoes: { comer: 'Eat', petisco: 'Treat', brincar: 'Play', bolhas: 'Bubbles', dancar: 'Dance', truque: 'Trick', banho: 'Bath', dormir: 'Sleep' },
      cenarios: { quintal: 'Backyard', praia: 'Beach', floresta: 'Forest', caverna: 'Cave', vulcao: 'Volcano' },
      padroes: { liso: 'plain', barriga: 'belly', pintas: 'spots', listras: 'stripes' }
    },
    es: {
      elementos: { fogo: 'Fuego', agua: 'Agua', planta: 'Planta', terra: 'Tierra', luz: 'Luz', sombra: 'Sombra' },
      papel: { brasa: 'Daño', gota: 'Apoyo/cura', broto: 'Control', pedra: 'Tanque', faisca: 'Rápido/área', breu: 'Roba/drena' },
      especiais: { labareda: 'Llamarada', mare: 'Marea', raizes: 'Raíces', muralha: 'Muralla', relampago: 'Relámpago', eclipse: 'Eclipse' },
      faixas: { errou: 'Fallo', raspao: 'Roce', acerto: 'Acierto', forte: 'Fuerte', critico: 'Crítico' },
      duplas: { fogo: 'Quemadura 1 turno', agua: 'objetivo -20% VEL por 2 turnos', planta: 'cura 8% de PV', terra: '+15% DEF por 2 turnos', luz: 'objetivo -1 Precisión', sombra: 'roba 1 de Energía' },
      pingentes: { morango: ['Fresa', '+10% PV'], casca: ['Cáscara', '+10% DEF'], pena: ['Pluma', '+10% VEL'], cristal: ['Cristal', '+8% ATQ'], trevo: ['Trébol', '+1 Precisión en los dados'], bussola: ['Brújula', 'doble también con suma 7'], concha: ['Concha', '+1 Energía al inicio'], coracao: ['Corazón', 'cura 5% de PV cada turno'], estrela: ['Estrella fugaz', 'Crítico hace 1,9x'], lanterna: ['Linterna', 'Foco máx. 3 y empieza con 1'] },
      acoes: { comer: 'Comer', petisco: 'Golosina', brincar: 'Jugar', bolhas: 'Burbujas', dancar: 'Bailar', truque: 'Truco', banho: 'Baño', dormir: 'Dormir' },
      cenarios: { quintal: 'Patio', praia: 'Playa', floresta: 'Bosque', caverna: 'Cueva', vulcao: 'Volcán' },
      padroes: { liso: 'liso', barriga: 'barriga', pintas: 'manchas', listras: 'rayas' }
    },
    ja: {
      elementos: { fogo: '炎', agua: '水', planta: '草', terra: '土', luz: '光', sombra: '闇' },
      papel: { brasa: 'アタッカー', gota: 'サポート・回復', broto: '妨害', pedra: 'タンク', faisca: '速攻・範囲', breu: '奪取・吸収' },
      especiais: { labareda: '火炎', mare: '潮流', raizes: '根っこ', muralha: '防壁', relampago: '稲妻', eclipse: '日食' },
      faixas: { errou: 'ミス', raspao: 'かすり', acerto: '命中', forte: '強打', critico: '会心' },
      duplas: { fogo: 'やけど1ターン', agua: '相手の速さ-20%（2ターン）', planta: 'HPを8%回復', terra: '防御+15%（2ターン）', luz: '相手の命中-1', sombra: 'エネルギーを1奪う' },
      pingentes: { morango: ['イチゴ', 'HP+10%'], casca: ['殻', '防御+10%'], pena: ['羽根', '速さ+10%'], cristal: ['水晶', '攻撃+8%'], trevo: ['クローバー', 'ダイス命中+1'], bussola: ['コンパス', '合計7でもダブル'], concha: ['貝がら', '開始時エネルギー+1'], coracao: ['ハート', '毎ターンHPを5%回復'], estrela: ['流れ星', '会心が1.9倍'], lanterna: ['ランタン', 'フォーカス最大3、開始時1'] },
      acoes: { comer: 'ごはん', petisco: 'おやつ', brincar: 'あそぶ', bolhas: 'シャボン玉', dancar: 'ダンス', truque: '芸', banho: 'おふろ', dormir: 'ねる' },
      cenarios: { quintal: '裏庭', praia: 'ビーチ', floresta: '森', caverna: '洞くつ', vulcao: '火山' },
      padroes: { liso: '無地', barriga: 'おなか', pintas: '水玉', listras: 'しま' }
    }
  };

  // Frases que o motor (js/jogo.js e js/luta.js) escreve em portugues: traduzidas so na hora de mostrar
  // [regra, en, es, ja]. Os nomes dos mascotes ficam iguais.
  var MOTOR = [
    // erros e condicao
    [/^já escolheu o primeiro mascote$/, 'you already chose your first pet', 'ya elegiste tu primera mascota', '最初のマスコットはもう選んでいます'],
    [/^escolha entre (.+)$/, 'choose one of $1', 'elige entre $1', '$1から選んでください'],
    [/^espécie ainda não liberada \(Amizade (\d+)\)$/, 'species not unlocked yet (Friendship $1)', 'especie aún no desbloqueada (Amistad $1)', 'まだ解放されていません（なかよし$1）'],
    [/^você já tem um (.+)$/, 'you already have a $1', 'ya tienes un $1', '$1はもういます'],
    [/^time cheio \((\d+)\): despeça um para abrir espaço$/, 'team full ($1): say goodbye to one to make room', 'equipo lleno ($1): despide a uno para hacer espacio', 'チームが満員です（$1）：1匹とお別れしてください'],
    [/^mascote não encontrado$/, 'pet not found', 'mascota no encontrada', 'マスコットが見つかりません'],
    [/^precisa ficar com pelo menos 1 mascote$/, 'you must keep at least 1 pet', 'debes quedarte con al menos 1 mascota', '最低1匹は必要です'],
    [/^ação desconhecida$/, 'unknown action', 'acción desconocida', '不明なアクション'],
    [/^está dormindo$/, 'is asleep', 'está dormido', '寝ています'],
    [/^(.+) está dormindo$/, '$1 is asleep', '$1 está dormido', '$1は寝ています'],
    [/^(.+) está sem energia para isso$/, '$1 has no energy for that', '$1 no tiene energía para eso', '$1は元気が足りません'],
    [/^máximo de (\d+) petiscos por dia$/, 'max $1 treats per day', 'máximo $1 golosinas por día', 'おやつは1日$1回まで'],
    [/^sem petiscos \(compre com Estrelas\)$/, 'no treats (buy them with Stars)', 'sin golosinas (cómpralas con Estrellas)', 'おやつがありません（スターで買えます）'],
    [/sem energia: precisa dormir$/, 'no energy: needs sleep', 'sin energía: necesita dormir', '元気切れ：寝かせてね'],
    [/^Bem cuidado$/, 'Well cared for', 'Bien cuidado', 'ごきげん'],
    [/^Cansado$/, 'Tired', 'Cansado', 'おつかれ'],
    [/^Normal$/, 'Normal', 'Normal', 'ふつう'],
    [/^espaço trancado \(libera no nível (\d+)\)$/, 'slot locked (unlocks at level $1)', 'espacio bloqueado (se desbloquea en nivel $1)', '枠はロック中（Lv$1で解放）'],
    [/^pingente não encontrado$/, 'charm not found', 'dije no encontrado', 'チャームが見つかりません'],
    [/^esse mascote já usa um (.+)$/, 'this pet already wears a $1', 'esta mascota ya usa un $1', 'この子はもう$1を装備しています'],
    [/^faltam Estrelas \((\d+)\)$/, 'not enough Stars ($1)', 'faltan Estrellas ($1)', 'スターが足りません（$1）'],
    [/^faltam Estrelas$/, 'not enough Stars', 'faltan Estrellas', 'スターが足りません'],
    [/^padrão inválido$/, 'invalid pattern', 'patrón inválido', '無効な模様'],
    [/^escolha 2 mascotes para o 2x2$/, 'pick 2 pets for 2v2', 'elige 2 mascotas para el 2v2', '2対2には2匹選んでください'],
    [/^escolha um mascote$/, 'pick a pet', 'elige una mascota', 'マスコットを選んでください'],
    [/^cenário trancado$/, 'scenery locked', 'escenario bloqueado', '背景はロック中'],
    [/^luta não terminou$/, 'the fight is not over', 'la pelea no terminó', 'バトルはまだ終わっていません'],
    [/^luta já registrada$/, 'fight already recorded', 'pelea ya registrada', 'バトルは記録済みです'],
    [/^save ilegível guardado como (.+)$/, 'unreadable save stored as $1', 'partida ilegible guardada como $1', '読めないセーブを$1として保存しました'],
    [/^precisa (\d+) de Energia$/, 'needs $1 Energy', 'necesita $1 de Energía', 'エネルギーが$1必要'],
    [/^já usou (\d+)x nesta luta$/, 'already used $1x this fight', 'ya usado $1x en esta pelea', 'このバトルで$1回使用済み'],
    [/^Ataque$/, 'Attack', 'Ataque', '攻撃'],
    // historico da luta
    [/^Começa a luta (\S+): (.+) x (.+)$/, 'The $1 fight begins: $2 vs $3', 'Empieza la pelea $1: $2 vs $3', '$1バトル開始：$2 vs $3'],
    [/^— Rodada (\d+) —$/, '— Round $1 —', '— Ronda $1 —', '— ラウンド$1 —'],
    [/^Empate!$/, 'Draw!', '¡Empate!', '引き分け！'],
    [/^Você venceu no limite de rodadas \(mais PV\)!$/, 'You won at the round limit (more HP)!', '¡Ganaste al límite de rondas (más PV)!', 'あなたの勝ち！（ラウンド上限・HP差）'],
    [/^Você venceu \(o outro lado desistiu\)!$/, 'You won (the other side gave up)!', '¡Ganaste (el otro lado se rindió)!', 'あなたの勝ち！（相手が降参）'],
    [/^Você venceu!$/, 'You won!', '¡Ganaste!', 'あなたの勝ち！'],
    [/^(.+) venceu no limite de rodadas \(mais PV\)!$/, '$1 won at the round limit (more HP)!', '¡$1 ganó al límite de rondas (más PV)!', '$1の勝ち！（ラウンド上限・HP差）'],
    [/^(.+) venceu \(o outro lado desistiu\)!$/, '$1 won (the other side gave up)!', '¡$1 ganó (el otro lado se rindió)!', '$1の勝ち！（相手が降参）'],
    [/^(.+) venceu!$/, '$1 won!', '¡$1 ganó!', '$1の勝ち！'],
    [/ ficou com (\d+) PV/g, ' is at $1 HP', ' quedó con $1 PV', 'の残りHP $1'],
    [/^(.+?) recuperou (\d+) PV \(Coração\)$/, '$1 recovered $2 HP (Heart)', '$1 recuperó $2 PV (Corazón)', '$1はHPを$2回復（ハート）'],
    [/^(.+?) sofreu (\d+) de Queimadura, /, '$1 took $2 Burn damage, ', '$1 sufrió $2 de Quemadura, ', '$1はやけどで$2ダメージ、'],
    [/^(.+?) está Enraizado e perdeu a vez$/, '$1 is Rooted and lost the turn', '$1 está Enraizado y perdió el turno', '$1は根っこで動けない'],
    [/^(.+?) caiu e saiu da luta$/, '$1 fainted and left the fight', '$1 cayó y salió de la pelea', '$1は倒れた'],
    [/^(.+?) entrou na luta$/, '$1 joined the fight', '$1 entró en la pelea', '$1が登場'],
    [/: Contra-ataque pronto!$/, ': Counter ready!', ': ¡Contraataque listo!', '：反撃準備OK！'],
    [/^(.+?) defendeu e rolou (\d)/, '$1 guarded and rolled $2', '$1 defendió y tiró $2', '$1は防御してダイス$2'],
    [/^(.+?) voltou e (.+?) entrou$/, '$1 came back and $2 went in', '$1 volvió y entró $2', '$1が戻り、$2が登場'],
    [/^(.+?) usou (.+?): o time leva menos dano por (\d+) turnos$/, '$1 used $2: the team takes less damage for $3 turns', '$1 usó $2: el equipo recibe menos daño por $3 turnos', '$1の$2！$3ターンの間チームの被ダメージ減少'],
    [/^(.+?) usou (.+)$/, '$1 used $2', '$1 usó $2', '$1の$2！'],
    [/^(.+?) gastou Foco e rolou de novo um dado: (\d) virou (\d)$/, '$1 spent Focus and rerolled a die: $2 became $3', '$1 gastó Foco y volvió a tirar un dado: $2 pasó a $3', '$1はフォーカスで振り直し：$2→$3'],
    [/ \(dupla!\)$/, ' (doubles!)', ' (¡doble!)', '（ダブル！）'],
    [/^(.+?) pegou Queimadura/, '$1 got a Burn', '$1 sufre Quemadura', '$1はやけどを負った'],
    [/^(.+?) resistiu às Raízes/, '$1 resisted the Roots', '$1 resistió las Raíces', '$1は根っこを防いだ'],
    [/^(.+?) ficou Enraizado/, '$1 is now Rooted', '$1 quedó Enraizado', '$1は根っこにとらわれた'],
    [/^(.+?) ficou mais lento/, '$1 slowed down', '$1 quedó más lento', '$1の速さが下がった'],
    [/^(.+?) ficou ofuscado \(-1 Precisão\)/, '$1 is dazzled (-1 Accuracy)', '$1 quedó deslumbrado (-1 Precisión)', '$1は目がくらんだ（命中-1）'],
    [/^(.+?) roubou (\d+) Energia de (.+?)(?= \(|（|$)/, '$1 stole $2 Energy from $3', '$1 robó $2 de Energía a $3', '$1は$3からエネルギーを$2奪った'],
    [/^(.+?) recuperou (\d+) PV/, '$1 recovered $2 HP', '$1 recuperó $2 PV', '$1はHPを$2回復'],
    [/^(.+?) endureceu \(\+DEF\)/, '$1 hardened (+DEF)', '$1 se endureció (+DEF)', '$1の防御が上がった'],
    [/^(.+?) rolou (\d)\+(\d)([+-]\d+)? = (\d+), /, '$1 rolled $2+$3$4 = $5, ', '$1 tiró $2+$3$4 = $5, ', '$1のダイス $2+$3$4 = $5、'],
    [/, (.+?) curou (\d+) PV, /, ', $1 healed $2 HP, ', ', $1 curó $2 PV, ', '、$1でHP$2回復、'],
    [/, (.+?) não levou dano$/, ', $1 took no damage', ', $1 no recibió daño', '、$1にダメージなし'],
    [/, (\d+) de dano, /, ', $1 damage, ', ', $1 de daño, ', '、$1ダメージ、'],
    [/^(.+?) reagiu ao golpe de elemento/, '$1 reacted to the element hit', '$1 reaccionó al golpe de elemento', '$1は属性の一撃に反応'],
    [/ \(\+(\d+) Energia\)/g, ' (+$1 Energy)', ' (+$1 Energía)', '（エネルギー+$1）'],
    [/ \(\+(\d+) Foco\)/g, ' (+$1 Focus)', ' (+$1 Foco)', '（フォーカス+$1）'],
    [/^(.+?) contra-atacou: (\d+) de dano, /, '$1 countered: $2 damage, ', '$1 contraatacó: $2 de daño, ', '$1の反撃：$2ダメージ、'],
    // nomes de lado e de chefe
    [/Você/g, 'You', 'Tú', 'あなた'],
    [/\bChefe\b/g, 'Boss', 'Jefe', 'ボス']
  ];
  var COLUNA = { en: 1, es: 2, ja: 3 };

  function pedido() {
    var p = null;
    try { p = new URLSearchParams(location.search).get('idioma'); } catch (e) { }
    if (!p) { try { p = localStorage.getItem('mesa-idioma'); } catch (e) { } }
    if (!p) p = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
    return String(p).slice(0, 2).toLowerCase();
  }
  var idiomaPedido = pedido(), IDIOMA = T[idiomaPedido] ? idiomaPedido : 'en';
  var LANG = { pt: 'pt-BR', en: 'en', es: 'es', ja: 'ja' };

  function t(chave, v) {
    var s = T[IDIOMA][chave];
    if (s == null) s = T.pt[chave];
    if (s == null) s = chave;
    return s.replace(/\{(\w+)\}/g, function (m, k) { return v && v[k] != null ? v[k] : m; });
  }
  function motor(txt) {
    if (txt == null) return txt;
    var s = String(txt), c = COLUNA[IDIOMA];
    if (s.startsWith('Começa a luta ')) s = s.replace(/ e /g, t('e'));
    // Uma partida retomada pode trazer nomes no idioma anterior.
    if (nomesAntigos.has(s)) return nomesAntigos.get(s);
    if (s.includes(' rolou ') || s.includes(' usou ')) {
      nomesAntigos.forEach(function (atual, antigo) {
        s = s.replace(' usou ' + antigo, ' usou ' + atual).replace(', ' + antigo, ', ' + atual);
      });
    }
    if (IDIOMA === 'pt') return s;
    MOTOR.forEach(function (r) { s = s.replace(r[0], r[c]); });
    return s;
  }
  function nome(n) { return IDIOMA === 'pt' || n == null ? n : String(n).replace(/ Chefe$/, ' ' + T[IDIOMA].tChefe); }

  // troca os nomes mostrados dentro de ARENA_DADOS (antes de tela.js ler)
  var nomesAntigos = new Map();
  function faixa(r) { return window.ARENA_DADOS.dados.faixas.find(f => f.id === r.faixa)?.nome || r.nome; }
  function traduzirDados(D) {
    var X = DADOS[IDIOMA];
    if (!D) return;
    function registrar(grupo, id, original) {
      var atual = X ? X[grupo][id] : original;
      nomesAntigos.set(original, atual);
      Object.values(DADOS).forEach(d => nomesAntigos.set(d[grupo][id], atual));
    }
    Object.keys(D.especiais).forEach(k => registrar('especiais', k, D.especiais[k].nome));
    D.dados.faixas.forEach(f => registrar('faixas', f.id, f.nome));
    if (!X) return;
    Object.keys(X.elementos).forEach(function (k) { if (D.elementos.nomes[k]) D.elementos.nomes[k] = X.elementos[k]; });
    Object.keys(X.papel).forEach(function (k) { if (D.especies[k]) D.especies[k].papel = X.papel[k]; });
    Object.keys(X.especiais).forEach(function (k) { if (D.especiais[k]) D.especiais[k].nome = X.especiais[k]; });
    (D.dados.faixas || []).forEach(function (f) { if (X.faixas[f.id]) f.nome = X.faixas[f.id]; });
    Object.keys(X.duplas).forEach(function (k) { if (D.duplas && D.duplas[k]) D.duplas[k].texto = X.duplas[k]; });
    Object.keys(X.pingentes).forEach(function (k) { var p = D.pingentes[k]; if (p) { p.nome = X.pingentes[k][0]; p.texto = X.pingentes[k][1]; } });
    Object.keys(X.acoes).forEach(function (k) { if (D.cuidado.acoes[k]) D.cuidado.acoes[k].nome = X.acoes[k]; });
    D.cenarios.forEach(function (c) { if (X.cenarios[c.id]) c.nome = X.cenarios[c.id]; });
  }
  function padrao(p) { var X = DADOS[IDIOMA]; return X && X.padroes[p] || p; }

  try {
    document.documentElement.lang = LANG[IDIOMA];
    traduzirDados(window.ARENA_DADOS);
    if (IDIOMA !== 'pt') {
      document.title = t('tituloPag');
      var volta = document.querySelector('.volta-mesa a'); if (volta) volta.setAttribute('aria-label', t('voltarMesa'));
      var app = document.getElementById('app'); if (app && app.firstElementChild && !window.ArenaTela) app.firstElementChild.textContent = t('carregando');
    }
  } catch (e) { }

  window.ArenaTextos = { todos: T, dados: DADOS, idioma: IDIOMA, t: t, motor: motor, nome: nome, faixa: faixa, padrao: padrao };
})();
