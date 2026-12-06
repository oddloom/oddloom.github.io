/* Bomb: marca "VOCE" sobre o seu bichinho e explica o jogo na primeira partida. So visual. */
(()=>{
const T={pt:{voce:'VOCÊ',como:'Como jogar',titulo:'Seja o último de pé!',p:['Ande com as setas','Toque em BOMBA e saia da linha do fogo','Quebre caixotes e pegue os itens','Ficha roxa com borda vermelha é maldição'],ok:'Entendi, jogar'},
en:{voce:'YOU',como:'How to play',titulo:'Be the last one standing!',p:['Move with the arrows','Tap the bomb button and get out of the fire line','Break crates and grab the items','Purple tile with red border is a curse'],ok:'Got it, play'},
es:{voce:'TÚ',como:'Cómo jugar',titulo:'¡Sé el último en pie!',p:['Muévete con las flechas','Toca BOMBA y sal de la línea de fuego','Rompe cajas y recoge los objetos','La ficha morada con borde rojo es maldición'],ok:'Entendido, jugar'},
ja:{voce:'あなた',como:'遊び方',titulo:'最後まで生き残ろう！',p:['矢印で移動する','ボムを置いて、炎の列から逃げる','箱を壊してアイテムを取る','赤枠の紫アイテムは呪い'],ok:'OK'}};
const CHAVE='mesa-bomb-ajuda-v1';
const lingua=()=>T[(document.documentElement.lang||'pt').slice(0,2)]||T.en;
const lido=()=>{try{return localStorage.getItem(CHAVE)==='1'}catch{return false}};
const marca=()=>{try{localStorage.setItem(CHAVE,'1')}catch{}};
const el=(tag,props={},...filhos)=>{const e=Object.assign(document.createElement(tag),props);e.append(...filhos);return e};
let feita=null;
function ajuda(tela,t){
 const tab=tela.querySelector('.bomb-tabuleiro');if(!tab)return;
 const cartao=el('div',{className:'bomb-ajuda'});cartao.setAttribute('role','note');
 const fecha=()=>{clearTimeout(tempo);cartao.remove();marca();tela.removeEventListener('pointerdown',toque,true);window.removeEventListener('keydown',fecha)};
 const toque=e=>{if(e.target.closest('.bomb-direcao,.bomb-soltar'))fecha()};
 const botao=el('button',{type:'button',textContent:t.ok});botao.addEventListener('pointerdown',e=>e.stopPropagation());botao.addEventListener('click',fecha);
 cartao.append(el('h2',{textContent:t.titulo}),el('ol',{},...t.p.map((s,i)=>el('li',{},el('b',{textContent:['🎮','💣','📦','☠️'][i]}),el('span',{textContent:s})))),botao);
 tab.append(cartao);tela.addEventListener('pointerdown',toque,true);window.addEventListener('keydown',fecha);
 /* nunca fica na frente da partida por muito tempo */
 const tempo=setTimeout(fecha,9000);
}
function olha(){
 const tela=document.querySelector('.bomb-tela');if(!tela)return;
 const t=lingua();
 const resumo=tela.querySelector('.bomb-regras summary');if(resumo&&resumo.dataset.rotulo!==t.como)resumo.dataset.rotulo=t.como;
 const regras=tela.querySelector('.bomb-regras');if(resumo&&regras&&!regras.querySelector('.bomb-passos-curtos'))resumo.after(el('ul',{className:'bomb-passos-curtos'},...[t.titulo,...t.p].map(s=>el('li',{textContent:s}))));
 const barra=document.querySelector('.topo-espera');const b=barra?Math.round(barra.getBoundingClientRect().bottom):0;if(b>0&&b<200)tela.style.setProperty('--bm-topo',(b+6)+'px');else tela.style.removeProperty('--bm-topo');
 const eu=tela.querySelector('.bomb-jogador.eu');const n=eu&&/\bbomb-cor-(\d)\b/.exec(eu.className)?.[1];
 for(const p of tela.querySelectorAll('.bomb-pecas>.bomb-peao,.bomb-pecas>.bomb-fantasma')){
  const meu=n!=null&&p.classList.contains('bomb-cor-'+n);let m=p.querySelector(':scope>.bomb-voce');
  if(meu&&!m)p.append(el('span',{className:'bomb-voce',textContent:t.voce}));else if(!meu&&m)m.remove();
 }
 if(eu&&feita!==tela&&!lido()){feita=tela;ajuda(tela,t)}
}
let pendente=false;
new MutationObserver(()=>{if(pendente)return;pendente=true;requestAnimationFrame(()=>{pendente=false;olha()})}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
olha();
})();
