/* Original environment tiles drawn at 192 × 128. */
(() => {
  const themes={
    quintal:{sky:['#6db7db','#9adadf','#cbeddf'], hill:['#75aca0','#4f9c84','#3d816c'], soil:['#d39e64','#dda976','#bf885a'], leaf:['#235d5a','#31766a','#46906c','#79b573'], flower:['#ffd08c','#fff0b3','#e48d91']},
    praia:{sky:['#5cafcf','#92d6df','#d9efdb'], hill:['#7fc6c7','#4aa5b6','#69c3c7'], soil:['#efc785','#f4d49c','#d9aa6b'], leaf:['#287575','#3b9691','#60b39a','#a3cc87'], flower:['#fb927e','#ffffc1','#f1f2d8']},
    floresta:{sky:['#538292','#7aabac','#a8cbbc'],hill:['#779894','#426f69','#356553'],soil:['#a8885e','#ba9975','#876f4e'],leaf:['#244744','#346254','#468567','#85aa72'],flower:['#dedb8e','#f1ad87','#c6a3cb']},
    caverna:{sky:['#403959','#4c4a68','#69708d'],hill:['#5f667c','#575270','#454761'],soil:['#827583','#a28885','#6b616d'],leaf:['#3a435d','#576782','#638cab','#81bac7'],flower:['#a2e2db','#c7d7fa','#a18cdd']},
    vulcao:{sky:['#91516b','#bc656a','#de9a76'],hill:['#ad6d74','#88566c','#633e57'],soil:['#a47166','#b98370','#875667'],leaf:['#533b4d','#76424c','#a8554f','#d38255'],flower:['#fdb859','#efad82','#ffdb88']}
  };
  const cache=new Map();
  function background(name) {
    if(cache.has(name))return cache.get(name);
    const t=themes[name]||themes.quintal;
    const canvas=document.createElement('canvas');canvas.width=192;canvas.height=128;
    const c=canvas.getContext('2d');
    let seed=54;
    function rnd(max){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*max);}
    function r(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h);}
    function stepped(color,points){
      c.fillStyle=color;
      for(let x=0;x<192;x++){
        let i=0;while(i<points.length-2&&points[i+1][0]<x)i++;
        const [a,b]=points.slice(i,i+2);
        const y=Math.floor(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]));
        c.fillRect(x,y,1,128-y);
      }
    }
    function cloud(x,y){
      const blocks=[[0,7,33,4],[4,4,23,5],[11,1,13,6],[16,0,6,3],[23,5,12,3],[2,9,30,3]];
      blocks.forEach(([a,b,w,h])=>r(b>8?'#d3e9e0':'#fff2d4',x+a,y+b,w,h));
      r('#fff9dc',x+12,y+3,10,4);
    }
    const dark=name==='caverna';
    r(t.sky[0],0,0,192,128);r(t.sky[1],0,20,192,108);r(t.sky[2],0,40,192,88);
    if(!dark){cloud(46,26);cloud(124,18);cloud(154,35);r('#fff2bd',100,27,10,10);r('#fff2bd',102,25,6,14);}
    stepped(t.hill[0],[[0,52],[26,46],[50,48],[71,42],[90,53],[121,51],[148,41],[169,50],[192,47]]);
    stepped(t.hill[1],[[0,57],[17,65],[43,53],[70,55],[104,63],[128,51],[165,60],[192,52]]);
    if(name==='praia'){
      r(t.hill[2],0,58,192,36);
      for(let i=0;i<42;i++)r(i%3?'#9edcd4':'#def1d3',rnd(192),59+rnd(29),3+rnd(14),1);
    } else {
      stepped(t.hill[2],[[0,70],[27,62],[52,68],[81,73],[110,64],[140,70],[163,62],[192,65]]);
      for(let i=0;i<58;i++){
        const x=rnd(192),y=65+rnd(11);
        r(t.leaf[i%4],x,y,2+rnd(8),1+rnd(2));
      }
    }
    stepped(t.soil[0],[[0,90],[28,84],[53,79],[92,78],[125,81],[156,82],[192,88]]);
    stepped(t.soil[1],[[0,101],[33,94],[72,82],[102,83],[131,93],[164,95],[192,102]]);
    for(let i=0;i<175;i++){
      const x=rnd(192),y=91+rnd(37);
      r(t.soil[i%3],x,y,1+rnd(5),i%4===0?2:1);
    }
    if(name==='quintal'||name==='floresta'){
      for(const [from,to,top] of [[0,59,76],[137,192,74]]){
        r('#9a6546',from,top+5,to-from,4);r('#dea574',from,top+4,to-from,2);
        r('#77503f',from,top+12,to-from,3);
        for(let x=from+2;x<to;x+=13){
          r('#65483b',x,top,4,19);r('#a8734e',x,top+1,2,16);r('#e4b17a',x,top,3,1);
        }
      }
      for(let y=17;y<90;y++){
        const x=Math.max(0,22-Math.floor((y-14)/4)+(y>73?Math.floor((y-73)/3):0));
        r('#694844',x,y,10+(y>74?Math.floor((y-74)/2):0),1);
        r('#9e6e4b',x+3,y,3,1);
      }
      r('#694844',0,86,19,3);r('#9e6e4b',13,85,11,3);
      for(let i=0;i<260;i++){
        const x=rnd(192),y=rnd(38);
        if(y>23&&x>43&&x<167)continue;
        if(y>13&&x>65&&x<153)continue;
        r(t.leaf[i%4],x,y,3+rnd(13),2+rnd(5));
      }
    }
    if(name==='praia'){
      for(let y=23;y<90;y++){
        const x=29-Math.floor((y-23)/4);
        r('#95654c',x,y,5,1);r('#c88c59',x+2,y,2,1);
      }
      for(let i=0;i<48;i++){
        const x=rnd(53),y=15+rnd(25);
        if(y>24&&Math.abs(x-29)<9)continue;
        r(t.leaf[i%4],x,y,4+rnd(10),2);
      }
      [[149,94],[152,95],[158,93],[65,119],[132,110]].forEach(([x,y])=>{r('#ba7a61',x,y,4,2);r('#fff0cc',x+1,y-1,3,2);});
    }
    for(let i=0;i<146;i++){
      const x=rnd(192),y=88+rnd(40),edge=Math.min(x,191-x);
      if(edge>22&&y<118)continue;
      r(t.leaf[i%4],x,y,2+rnd(7),1+rnd(4));
      if(i%9===0){r(t.flower[i%3],x+2,y-1,3,2);r(t.leaf[3],x+2,y+1,1,3);}
    }
    const url=canvas.toDataURL();cache.set(name,url);return url;
  }
  // Arte pronta por cenario: webp 1536x768 no formato de floresta.webp (chao no terco de baixo, sem personagem).
  // Arte nova: salvar em arte/<nome>.webp e pôr uma linha aqui. Sem linha, vale o desenho acima. So a arte em uso e baixada.
  const ARTES={
    quintal:'quintal',
    floresta:'floresta',
    praia:'praia',
    caverna:'caverna',
    vulcao:'vulcao',
  };
  window.ArenaCenario={ render(root) {
    root.querySelectorAll('[data-cenario]').forEach(el=>{
      const arte=ARTES[el.dataset.cenario];
      el.style.setProperty('--paisagem','url('+(arte?new URL('arte/'+arte+'.webp?v=1',document.baseURI).href:background(el.dataset.cenario))+')');
      el.classList.toggle('visor-arte',!!arte);
    });
  }};
})();
