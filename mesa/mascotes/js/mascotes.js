/* Original 32 × 32 sprites. Only the body receives a custom palette. */
(() => {
  const species = {
    brasa: { colors:['#f57732','#bc3834','#ffc252'], body:[5,17,8,13,14,12,23,13,27,18,27,24,23,28,9,28,5,24],
      crest:[11,16,10,11,13,7,16,10,17,2,20,5,24,10,24,16], accent:'#ffac2d' },
    gota: { colors:['#40bbec','#2471bf','#a4edff'], body:[15,3,18,6,21,11,26,16,27,21,25,26,20,29,11,29,6,26,4,22,5,17,9,12],
      crest:null, accent:'#ff91a8' },
    broto: { colors:['#87cc57','#4c922e','#cff089'], body:[4,18,8,13,15,12,22,13,27,17,28,23,24,27,10,28,5,25,3,22],
      crest:[15,16,15,10,10,10,6,7,5,3,10,3,14,5,16,8,19,4,24,2,28,3,26,8,23,11,18,11,18,16], accent:'#83c949' },
    pedra: { colors:['#b2987a','#78596a','#e3c9a2'], body:[3,21,6,14,11,9,20,9,25,13,29,20,28,24,24,28,8,28,4,25],
      crest:[6,15,8,11,13,8,21,8,25,12,23,13,20,12,18,15,15,15,13,13,11,16], accent:'#70a659' },
    faisca: { colors:['#ffca43','#d3872b','#fff09c'], body:[6,15,11,12,20,12,25,15,28,20,26,26,22,28,10,28,5,25,4,20],
      crest:[15,16,15,9,11,9,10,6,14,5,16,1,18,5,22,6,22,8,18,10,18,16], accent:'#ffe35f' },
    breu: { colors:['#8657aa','#493465','#c591d8'], body:[5,17,9,13,15,12,22,13,27,17,28,23,24,27,20,29,17,27,13,28,8,28,4,24],
      crest:[8,17,5,11,5,5,8,6,12,12,20,12,24,6,27,5,27,11,24,16], accent:'#68458a' }
  };
  const states = { idle: 3, walk: 4, happy: 3, attack: 3, hit: 3, faint: 3, sleep: 3, eat: 3 };
  const cache = new Map();
  const hex = (s) => /^#[0-9a-f]{6}$/i.test(s || '');
  function tint(color, target, ratio) {
    return '#' + [1,3,5].map(i => Math.round(parseInt(color.slice(i,i+2),16) * (1-ratio) +
      parseInt(target.slice(i,i+2),16) * ratio).toString(16).padStart(2,'0')).join('');
  }
  function pixels(ctx, points, color, outline) {
    const vertices = points.length / 2;
    for (let y=0; y<32; y++) {
      const crossings = [];
      for (let i=0, j=vertices-1; i<vertices; j=i++) {
        const a=2*i, b=2*j, py=y+.5;
        if ((points[a+1]>py)!==(points[b+1]>py)) {
          crossings.push(points[a] + (py-points[a+1])*(points[b]-points[a])/(points[b+1]-points[a+1]));
        }
      }
      crossings.sort((a,b)=>a-b);
      for (let i=0; i<crossings.length; i+=2) {
        const x=Math.round(crossings[i]), width=Math.round(crossings[i+1])-x;
        if (outline) {
          ctx.fillStyle=outline;
          ctx.fillRect(x-1,y,width+2,1);
          ctx.fillRect(x,y-1,width,3);
        }
      }
    }
    // Scan conversion keeps every edge on the same pixel lattice.
    ctx.fillStyle=color;
    for (let y=0; y<32; y++) {
      const row=[];
      for (let i=0, j=vertices-1; i<vertices; j=i++) {
        const a=2*i,b=2*j,py=y+.5;
        if ((points[a+1]>py)!==(points[b+1]>py)) row.push(points[a]+(py-points[a+1])*(points[b]-points[a])/(points[b+1]-points[a+1]));
      }
      row.sort((a,b)=>a-b);
      for(let i=0;i<row.length;i+=2) ctx.fillRect(Math.round(row[i]),y,Math.round(row[i+1])-Math.round(row[i]),1);
    }
  }
  function rect(ctx,color,x,y,w,h){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
  function frame(id, state, index, color, accent, pattern) {
    const pet=species[id], U=document.createElement('canvas');
    U.width=U.height=32;
    const c=U.getContext('2d'), ink='#292036', highlight=hex(accent)?accent:'#ffffff';
    let [base,shade,light]=pet.colors;
    if (hex(color)) { base=color; shade=tint(color,'#292036',.38); light=tint(color,'#fff4cf',.58); }
    const lift={idle:[0,-1,0],walk:[0,-1,0,-1],happy:[0,-3,-1],attack:[0,-1,0],hit:[0,-1,0],faint:[0,0,0],sleep:[0,-1,0],eat:[0,0,-1]}[state][index];
    let offset=state==='attack'?[0,3,1][index]:state==='hit'?[0,-2,-1][index]:0;
    const squash=state==='faint'?[.8,.67,.57][index]:state==='sleep'?.83:1;
    const shift=points=>points.map((n,i)=>i%2?28+Math.round((n-28)*squash)+lift:n+offset);
    const leg=state==='walk'?[0,2,1,-1][index]:0;
    if (state!=='sleep' && state!=='faint') {
      rect(c,ink,8-leg+offset,26,6,5); rect(c,shade,9-leg+offset,27,4,3);
      rect(c,ink,19+leg+offset,25+Math.abs(leg)%2,6,5); rect(c,shade,20+leg+offset,26+Math.abs(leg)%2,4,3);
    }
    if(pet.crest && id!=='pedra') pixels(c,shift(pet.crest),pet.accent,ink);
    pixels(c,shift(pet.body),base,ink);
    const decoration=document.createElement('canvas');
    decoration.width=decoration.height=32;
    const d=decoration.getContext('2d');
    d.translate(offset,lift+Math.round((1-squash)*8));
    rect(d,shade,0,25,32,7); rect(d,shade,26,20,6,6);
    rect(d,light,9,15,5,2); rect(d,light,8,17,2,2);
    if (id==='gota') rect(d,light,13,8,3,4);
    if (id==='pedra') { rect(d,shade,6,18,2,3);rect(d,light,23,19,3,2); }
    if (pattern==='barriga') {rect(d,tint(base,highlight,.62),10,23,13,4);rect(d,tint(base,highlight,.62),13,22,7,1);}
    if (pattern==='pintas') [[8,18],[23,17],[8,23],[24,24],[17,15]].forEach(([x,y])=>rect(d,tint(base,highlight,.72),x,y,2,2));
    if (pattern==='listras') {rect(d,tint(base,highlight,.76),2,16,29,2);rect(d,tint(base,highlight,.76),2,23,29,2);}
    d.setTransform(1,0,0,1,0,0);d.globalCompositeOperation='destination-in';pixels(d,shift(pet.body),'#fff');
    c.drawImage(decoration,0,0);
    if(id==='pedra') pixels(c,shift(pet.crest),pet.accent,'#415346');
    c.translate(offset, lift+Math.round((1-squash)*7));
    const eyes=id==='breu'?'#a4fff0':ink;
    for(const x of [12,20]) {
      if(state==='sleep'||state==='happy'||state==='hit') {
        rect(c,eyes,x-1,20,4,1);rect(c,eyes,x-1,19,1,1);rect(c,eyes,x+2,19,1,1);
      } else if(state==='faint') {
        for(let i=0;i<3;i++){rect(c,eyes,x-1+i,18+i,1,1);rect(c,eyes,x+1-i,18+i,1,1);}
      } else {
        rect(c,eyes,x-1,18,4,4);rect(c,eyes,x,17,2,6);
        rect(c,'#fffaf2',x,18,1,2);
        if (id==='pedra') rect(c,ink,x===12?x-2:x,17,4,1);
      }
    }
    rect(c,id==='gota'?'#ff8fa8':tint(base,'#ff7b94',.63),8,22,3,2);
    rect(c,id==='gota'?'#ff8fa8':tint(base,'#ff7b94',.63),24,22,3,2);
    rect(c,ink,15,23,4,state==='happy'||state==='attack'||(state==='eat'&&index===1)?2:1);
    if(state==='happy') rect(c,'#fc947e',16,24,2,1);
    return U;
  }
  function strip(id,state,color,accent,pattern) {
    const key=[id,state,color,accent,pattern].join('|');
    if (cache.has(key)) return cache.get(key);
    const count=states[state], sheet=document.createElement('canvas');
    sheet.width=32*count; sheet.height=32;
    for(let i=0;i<count;i++) sheet.getContext('2d').drawImage(frame(id,state,i,color,accent,pattern),i*32,0);
    const url=sheet.toDataURL();
    if(cache.size>=128) cache.delete(cache.keys().next().value);
    cache.set(key,url);
    return url;
  }
  window.ArenaArte = {
    species, states, frame, strip, validColor:hex,
    renderSprites(root) {
      root.querySelectorAll('[data-sprite]').forEach(el=>{
        const d=el.dataset,n=states[d.pose];
        el.style.backgroundImage='url('+strip(d.sprite,d.pose,d.cor,d.destaque,d.padrao)+')';
        el.style.setProperty('--quadros',n);
      });
    }
  };
})();

