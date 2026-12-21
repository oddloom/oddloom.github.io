/* Lost Relics - cadeado dos modos do Templo (só visual; a regra e o texto são do jogo).
   const c = F1Cadeado.mount(botao, { base: 'arte/' });
   opts.lado: 'esquerda' | 'direita' (sem isso fica no centro)
   opts.fechado / opts.aberto: arte do cadeado (padrão: base + cadeado-fechado/aberto.webp)
   opts.sombra: false = sem o véu escuro sobre o botão (Etapa 1: o véu fazia um retângulo atrás do botão de pedra do menu)
   c.negar()               balança quando tocam no modo travado
   c.liberar() -> Promise  abre, solta brilhos e some */
(() => {
  'use strict';
  const CSS = `.f1cad{position:absolute;inset:0;border-radius:inherit;display:flex;align-items:center;justify-content:center;pointer-events:none;overflow:visible;z-index:5}
.f1cad-esquerda{justify-content:flex-start;padding-left:10px}
.f1cad-direita{justify-content:flex-end;padding-right:10px}
.f1cad-esquerda .f1cad-brilho,.f1cad-esquerda .f1cad-anel{left:32px}
.f1cad-direita .f1cad-brilho,.f1cad-direita .f1cad-anel{left:calc(100% - 32px)}
.f1cad-sombra{position:absolute;inset:0;border-radius:inherit;background:rgba(8,24,20,.52)}
.f1cad img{position:relative;height:78%;max-height:76px;width:auto;flex:none;filter:drop-shadow(0 4px 6px rgba(0,0,0,.55));transform-origin:50% 20%}
.f1cad-brilho,.f1cad-anel{position:absolute;left:50%;top:50%;pointer-events:none}
.f1cad-brilho{width:12px;height:12px;margin:-6px;background:#ffe58a;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)}
.f1cad-anel{width:60px;height:60px;margin:-30px;border:4px solid #ffe58a;border-radius:50%}`;
  const fim = (a) => a.finished.catch(() => {});
  function mount(botao, opts = {}) {
    const base = opts.base ?? 'arte/';
    const reduced = opts.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.getElementById('f1cad-css')) { const s = document.createElement('style'); s.id = 'f1cad-css'; s.textContent = CSS; document.head.appendChild(s); }
    if (getComputedStyle(botao).position === 'static') botao.style.position = 'relative';
    const box = document.createElement('span'); box.className = 'f1cad' + (opts.lado ? ' f1cad-' + opts.lado : ''); box.setAttribute('aria-hidden', 'true');
    const sombra = document.createElement('span'); sombra.className = 'f1cad-sombra';
    const img = new Image(); img.src = opts.fechado || base + 'cadeado-fechado.webp'; img.alt = '';
    const aberto = new Image(); aberto.src = opts.aberto || base + 'cadeado-aberto.webp';
    if (opts.sombra === false) box.append(img); else box.append(sombra, img);
    botao.appendChild(box);
    let abrindo = null;
    const gira = (g, dur) => img.animate(g.map((d) => ({ transform: `rotate(${d}deg)` })), { duration: dur, easing: 'ease-in-out' });
    return {
      negar() { if (!abrindo && !reduced) gira([0, -14, 12, -8, 5, 0], 420); },
      liberar() {
        if (abrindo) return abrindo;
        return (abrindo = (async () => {
          if (reduced) { img.src = aberto.src; await fim(box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 250, fill: 'forwards' })); box.remove(); return; }
          await fim(gira([0, -9, 10, -13, 14, -16, 16, -8, 0], 560));
          await fim(img.animate([{ transform: 'scale(1)' }, { transform: 'scale(.82,.74)' }], { duration: 120, fill: 'forwards' }));
          img.src = aberto.src; await img.decode().catch(() => {});
          img.animate([{ transform: 'scale(.82,.74)' }, { transform: 'scale(1.28)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 360, easing: 'ease-out', fill: 'forwards' });
          const anel = document.createElement('span'); anel.className = 'f1cad-anel'; box.appendChild(anel);
          anel.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(2.4)', opacity: 0 }], { duration: 560, easing: 'ease-out', fill: 'forwards' });
          for (let i = 0; i < 14; i++) {
            const b = document.createElement('span'); b.className = 'f1cad-brilho'; if (i % 3 === 0) b.style.background = '#8ff0d0'; box.appendChild(b);
            const a = (i / 14) * Math.PI * 2, r = 44 + (i % 4) * 14;
            b.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) scale(${1.2 + (i % 2) * 0.5}) rotate(120deg)`, opacity: 0 }], { duration: 620 + (i % 3) * 110, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
          }
          sombra.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, delay: 150, fill: 'forwards' });
          await fim(img.animate([{ transform: 'translateY(0) rotate(0)', opacity: 1 }, { transform: 'translateY(-8px) rotate(-6deg)', opacity: 1, offset: 0.25 }, { transform: 'translateY(46px) rotate(24deg)', opacity: 0 }], { duration: 520, delay: 520, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' }));
          box.remove();
        })());
      },
      destroy() { box.remove(); },
    };
  }
  window.F1Cadeado = { mount };
})();
