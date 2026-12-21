
(function (root) {
  'use strict';
  const TAM = 128, QUADROS = 20, PASSO = 44, TAM_FONTE = 512;
  const CACHES = new Map();
  const reduzir = root.matchMedia('(prefers-reduced-motion: reduce)');
  const lim = (x) => Math.max(0, Math.min(1, x));
  const suave = (x) => { const k = lim(x); return k * k * (3 - 2 * k); };
  const tela = () => {
    const c = document.createElement('canvas');
    c.width = c.height = TAM;
    return c;
  };
  // Ombro/quadril, apoio no quadro e fase da passada. Lados opostos se alternam.
  const JUNTAS = {
    filhote: [[390, 480, 0, 22], [328, 361, .48, 0], [247, 275, .72, 3], [206, 167, .22, 6]],
    adulto: [[400, 477, 0, 20], [343, 365, .48, 0], [258, 267, .72, 4], [195, 147, .22, 7]],
  };

  const PERFIS = {
    onca: { pernas: [[397,414,0,19],[310,311,.5,1],[203,222,.72,9],[152,117,.22,5]], passada:.46, amplitude:47, elevacao:43 },
    pantera: { pernas: [[397,408,0,21],[303,311,.5,0],[185,201,.72,8],[148,130,.22,6]], passada:.52, amplitude:43, elevacao:36 },
    jaguatirica: { pernas: [[399,420,0,18],[305,316,.5,0],[216,225,.72,5],[174,141,.22,6]], passada:.39, amplitude:44, elevacao:45 },
    espirito: { pernas: [[135,105,0,2],[179,167,.5,0],[247,241,.72,10],[330,328,.22,4]], esquerda:true, unica:true, passada:.52, amplitude:38, elevacao:32 },
    arara: { asa:[242,233], lado:1, esquerda:true, freq:2.55, amplitude:1.12, voo:6, planeio:.19 },
    tucano: { asa:[251,250], lado:-1, freq:2.15, amplitude:.94, voo:5, planeio:.13 },
    beijaflor: { asa:[247,264], lado:-1, freq:7.1, amplitude:.68, voo:2, planeio:0 },
    quetzal: { asa:[143,221], lado:1, esquerda:true, unica:true, freq:2.25, amplitude:1.0, voo:5, planeio:.24 },
  };
  const sentido = (id, direcao) => PERFIS[id]?.esquerda ? -direcao : direcao;
  function desloca(x,y,f,perfil) {
    const { pernas, asa, lado, voo, planeio, amplitude, elevacao, esquerda } = perfil;
    if (asa) {
      const [ax,ay]=asa, lateral=(x-ax)*lado;
      const batida=Math.sin(2*Math.PI*f);
      const fecha=planeio + (1-planeio)*(.5-.5*Math.cos(f*2*Math.PI));
      const peso=suave(lateral/135)*suave((ay-y+48)/102);
      const dx=-lado*35*peso*fecha*amplitude;
      const dy=(89*fecha-14)*peso*amplitude;
      const cauda=suave((y-310)/150)*suave(lateral/130);
      return [x+dx,y+dy+voo*batida+cauda*(8*Math.sin(f*2*Math.PI-.8))];
    }
    const pulso=Math.cos(f*4*Math.PI);
    let dx=0,dy=pulso*4*suave((y-110)/105)*(1-suave((y-350)/118));
    let soma=0,rx=0,ry=0;
    for(const [ombro,pe,fase,base] of pernas){
      const alonga=suave((y-322)/139);
      const centro=ombro+(pe-ombro)*alonga;
      const delta=(x-centro)/34;
      const peso=Math.exp(-delta*delta*1.8)*alonga;
      if(peso<.007)continue;
      const ciclo=(f+fase)%1,apoio=.64;
      const impulso=ciclo<apoio ? 1-2*ciclo/apoio : -1+2*suave((ciclo-apoio)/(1-apoio));
      const lift=ciclo<apoio ? 0 : Math.sin(Math.PI*(ciclo-apoio)/(1-apoio));
      soma+=peso;
      rx+=peso*amplitude*impulso*(esquerda?-1:1);
      ry+=peso*(base-lift*elevacao);
    }
    dx+=rx/Math.max(1,soma);
    dy+=ry/Math.max(1,soma);
    const cauda=(1-suave(((esquerda?512-x:x)-38)/128))*suave((y-200)/68)*(1-suave((y-372)/115));
    dy+=cauda*12*Math.sin(f*2*Math.PI+(esquerda?512-x:x)/150);
    return [x+dx,y+dy];
  }
  // Cada triângulo usa as mesmas bordas que seus vizinhos. A leve expansão elimina frestas.
  function tri(ctx, img, quadro, src, dst) {
    const [[x0,y0],[x1,y1],[x2,y2]] = src;
    const [[u0,v0],[u1,v1],[u2,v2]] = dst;
    const x = x1-x0, y = y1-y0, z=x2-x0, w=y2-y0;
    const det = x*w-y*z;
    const a = ((u1-u0)*w-(u2-u0)*y)/det, c = (x*(u2-u0)-z*(u1-u0))/det;
    const b = ((v1-v0)*w-(v2-v0)*y)/det, d = (x*(v2-v0)-z*(v1-v0))/det;
    const cx = (u0+u1+u2)/3, cy = (v0+v1+v2)/3;
    ctx.save();
    ctx.beginPath();
    dst.forEach(([u,v],i) => {
      const k=1+.8/Math.max(1,Math.hypot(u-cx,v-cy));
      if(i)ctx.lineTo(cx+(u-cx)*k,cy+(v-cy)*k);
      else ctx.moveTo(cx+(u-cx)*k,cy+(v-cy)*k);
    });
    ctx.closePath();
    ctx.clip();
    ctx.transform(a,b,c,d,u0-a*x0-c*y0,v0-b*x0-d*y0);
    ctx.drawImage(img, quadro*512,0,512,512,0,0,512,512);
    ctx.restore();
  }
  function pose(img, fase, perfil) {
    const c=tela(), x=c.getContext('2d');
    const fator=TAM/TAM_FONTE;
    x.scale(fator,fator);
    const linhas=[];
    for(let y=0;y<=TAM_FONTE;y+=PASSO)linhas.push(y);
    if(linhas.at(-1)!==TAM_FONTE)linhas.push(TAM_FONTE);
    if (perfil.unica && perfil.asa) pintaAsasQuetzal(x,img,fase,perfil.asa);
    const nodes=linhas.map(y=>linhas.map(x=>({a:[x,y],b:desloca(x,y,fase,perfil)})));
    const desenha=(a,b,c)=>tri(x,img,perfil.unica ? 0 : 1,[a.a,b.a,c.a],[a.b,b.b,c.b]);
    for(let r=1;r<linhas.length;r++)for(let col=1;col<linhas.length;col++){
      const a=nodes[r-1][col-1],b=nodes[r-1][col],c=nodes[r][col-1],d=nodes[r][col];
      desenha(a,b,c);desenha(b,d,c);
    }
    return c;
  }

  // Quetzal tem uma pose. Uma pena articulada é montada atrás do corpo com os pixels da asa original.
  function pintaAsasQuetzal(x,img,f,[ax,ay]){
    const fecha=.5-.5*Math.cos(f*2*Math.PI);
    const base=[[-12,-12],[19,-11],[44,23],[92,94],[106,132],[84,137],[33,116],[5,76]];
    function asa(angulo,escala,alpha){
      x.save();
      x.translate(ax,ay);
      x.rotate(angulo);
      x.scale(escala,escala);
      x.globalAlpha=alpha;
      x.beginPath();
      base.forEach(([px,py],i)=>i?x.lineTo(px,py):x.moveTo(px,py));
      x.closePath();x.clip();
      x.drawImage(img,-ax,-ay,512,512);
      x.restore();
    }
    asa(-1.89+fecha*1.32,.94,.75);
    asa(-1.41+fecha*1.38,1.27,1);
  }
  const ORDEM = [0,5,10,15,2,7,12,17,1,3,4,6,8,9,11,13,14,16,18,19];
  const pendentes=[];
  let preparando=false;
  function preparar(){
    if(preparando||!pendentes.length)return;
    preparando=true;
    root.requestAnimationFrame(passo);
  }
  function passo(){
    const cache=pendentes.shift();
    if(cache.ativos>0 && cache.prontos<QUADROS){
      const p = ORDEM[cache.prontos++];
      cache.poses[p] = pose(cache.img,p/QUADROS,cache.perfil);
      if(cache.prontos<QUADROS)pendentes.push(cache); else cache.img=null;
    }
    if(pendentes.length)root.requestAnimationFrame(passo);
    else preparando=false;
  }
  function apararCache(){
    if(CACHES.size<=6)return;
    for(const [k,v] of CACHES){
      if(v.ativos===0){CACHES.delete(k);if(CACHES.size<=6)return;}
    }
  }
  function adquirir(url,perfil){
    let cache=CACHES.get(url);
    if(cache){
      cache.ativos++;
      CACHES.delete(url); CACHES.set(url,cache);
      if(cache.img && cache.prontos<QUADROS && !pendentes.includes(cache)){pendentes.push(cache);preparar();}
      return cache;
    }
    cache={idle:null, poses:[], perfil, img:null, ativos:1, prontos:0};
    CACHES.set(url,cache);apararCache();
    const img=new Image();
    img.onload=()=>{
      if(img.naturalHeight!==512 || img.naturalWidth!==(perfil.unica?512:1536))return;
      cache.img=img;
      cache.idle=tela();
      cache.idle.getContext('2d').drawImage(img,0,0,512,512,0,0,TAM,TAM);
      if(cache.ativos){pendentes.push(cache);preparar();}
    };
    img.onerror=()=>CACHES.delete(url);
    img.src=url;
    return cache;
  }
  function montar(sprite,url,estagio,id='macaco'){
    const perfil=PERFIS[id] || { pernas:JUNTAS[estagio]||JUNTAS.filhote, passada:.41, amplitude:40, elevacao:51 };
    const canvas=tela(), x=canvas.getContext('2d');
    let cache=null, fase=0, mistura=0, ultimo=-1, ultimoMix=-1, saiu=false, largura=0;
    canvas.className='st-passada';
    canvas.setAttribute('aria-hidden','true');
    canvas.hidden=true;
    sprite.appendChild(canvas);
    function quadro(distancia,dt,andando){
      if(saiu)return false;
      if(!reduzir.matches && !cache)cache=adquirir(url,perfil);
      if(reduzir.matches || !cache?.idle || cache.prontos<4){
        canvas.hidden=true;sprite.classList.remove('st-passada-ativa');ultimo=-1;
        return false;
      }
      canvas.hidden=false;sprite.classList.add('st-passada-ativa');
      largura ||= sprite.clientWidth;
      if(andando)fase=(fase+(perfil.asa ? dt*perfil.freq : distancia/Math.max(24,largura*perfil.passada)))%1;
      mistura=lim(mistura+(andando?dt*9:-dt*7));
      let n=Math.floor(fase*QUADROS);
      if(!cache.poses[n]) n = Math.floor(n/5)*5;
      const op=Math.round(mistura*12)/12;
      if(n===ultimo && op===ultimoMix)return true;
      ultimo=n;ultimoMix=op;
      x.clearRect(0,0,TAM,TAM);
      if(op<1){x.globalAlpha=1-op;x.drawImage(cache.idle,0,0);}
      if(op>0){x.globalCompositeOperation='lighter';x.globalAlpha=op;x.drawImage(cache.poses[n],0,0);}
      x.globalCompositeOperation='source-over';x.globalAlpha=1;
      return true;
    }
    quadro.dispose=()=>{
      if(saiu)return;
      saiu=true;
      if(cache){cache.ativos--;apararCache();}
      canvas.remove();
      sprite.classList.remove('st-passada-ativa');
    };
    return quadro;
  }
  root.SantuarioPassada=Object.freeze({ montar, sentido });
})(window);
