window.RelicsImpact=(()=>{
 const art={},seen=new WeakSet(),tau=Math.PI*2
 for(const k of ['nova','estrela','runering','flare2','dart']){
  const im=art[k]=new Image()
  im.src='assets/ui-lr/especiais-fx/'+k+'.png'
 }
 for(const k of ['arara-saindo','arara-chegada-brilho','arara-voo-1','arara-voo-2','arara-voo-3']){
  art[k]=new Image()
  art[k].src='assets/rk/01_cabana_arara/'+k+'.png'
 }
 let layer,ctx,jobs=[]
 function frame(now){
  ctx.clearRect(0,0,innerWidth,innerHeight)
  jobs=jobs.filter(j=>{
   let t=Math.max(0,(now-j.start)/j.duration)
   if(t>=1||!j.live()){j.finish?.();return false}
   ctx.save();ctx.translate(j.x,j.y);ctx.scale(j.s,j.s)
   j.paint(t);ctx.restore();return true
  })
  if(jobs.length)requestAnimationFrame(frame)
  else {layer.remove();layer=null}
 }
 function run(o,ms,paint){
  if(!layer){
   layer=document.createElement('canvas')
   layer.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60'
   const d=Math.min(devicePixelRatio,2)
   layer.width=innerWidth*d;layer.height=innerHeight*d
   ctx=layer.getContext('2d');ctx.scale(d,d)
   document.body.append(layer);requestAnimationFrame(frame)
  }
  jobs.push({...o,paint,start:performance.now(),duration:matchMedia('(prefers-reduced-motion:reduce)').matches?320:ms})
 }
 function stamp(k,x,y,w,a,r=0){
  const im=art[k],sw=im.naturalWidth
  if(!sw||a<=0)return
  ctx.save();ctx.globalAlpha=Math.min(1,a);ctx.translate(x,y);ctx.rotate(r)
  const h=k.startsWith('arara-')?w*im.naturalHeight/sw:w
  ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore()
 }
 function burst(x,y,t,n=12){
  for(let i=0;i<n;i++){
   const a=i*2.4,l=(1-(1-t)**3)*(.55+i%4*.29)
   stamp('estrela',x+l*Math.cos(a),y+l*Math.sin(a)+t*t*.45,.24*(1-t),1-t,a+t*4)
  }
 }
 function house(hit,o,goal){
  if(hit.release!=="bird"||seen.has(hit)||!goal)return
  seen.add(hit)
  const b=goal.getBoundingClientRect(),dx=(b.x+b.width/2-o.x)/o.s,dy=(b.y+b.height/2-o.y)/o.s
  const point=t=>[dx*t+Math.sign(dx||1)*.95*Math.sin(Math.PI*t),dy*t-1.35*Math.sin(Math.PI*t)]
  run(o,1320,t=>{
   const u=Math.min(1,t/.82),p=u*u*(3-2*u),[x,y]=point(p)
   if(t<.42)burst(0,0,t/.42)
   for(let i=1;i<=9;i++)stamp('flare2',...point(Math.max(0,p-i*.023)),.48-i*.037,(1-u)*.65)
   const sprite=t<.15?'arara-saindo':'arara-voo-'+[1,2,3,2][Math.floor(t*18)%4]
   stamp(sprite,x,y,1.35*Math.min(1,u*12)*(1-.58*p*p),Math.min(1,(1-u)*15),.18*Math.sin(t*7))
   if(u===1){
    o.finish?.()
    const v=(t-.82)/.18
    burst(dx,dy,v,9)
    stamp('arara-chegada-brilho',dx,dy,1.3+v*.6,1-v*v)
   }
  })
 }
 function combo(start,o,mask){
  const [a,b]=start.combo.split('+')
  if(!b||b==="gem")return
  const solar=a==='nova',idol=a==='idol',bee=a==='beetle'
  // ?rea direta da troca, antes de rea??es em cadeia.
  const clip = mask && (solar || a==='line' || a==='barrel') && start.hits
  const cells = clip && start.hits.filter(({x,y})=>mask[y]?.[x])
  run(o,solar?900:740,t=>{
   if(cells){
    ctx.beginPath()
    for(const {x,y} of cells)ctx.rect(x-start.at[0]-.5,y-start.at[1]-.5,1,1)
    ctx.clip()
   }
   const p=Math.max(0,(t-.14)/.86),e=1-(1-p)**3,f=1-p*p
   ctx.globalCompositeOperation='lighter'
   stamp('runering',0,0,(solar?2.6:1.6)+e*2,.62*f,t*4)
   stamp('flare2',0,0,1+Math.sin(Math.PI*t)*2,.8*f)
   if(!p)return
   burst(0,0,p,18)
   if(solar){
    const partner=start.visualPartner
    if(partner==='line'){
     for(let i=0;i<4;i++){
      ctx.rotate(tau/4)
      for(const j of [-1,0,1])stamp('dart',p*6,j,1.45*f,.88)
     }
    }else if(partner==='barrel'){
     for(let i=0;i<3;i++)stamp('runering',0,0,Math.max(.01,5*e-i),f*.82,-p*4)
     for(let i=0;i<12;i++)stamp('flare2',2*e*Math.cos(i*tau/12),2*e*Math.sin(i*tau/12),1.3*f,f*.66)
    }else if(partner==='nova'){
     for(const sign of [-1,1])stamp('nova',sign*1.75*(1-e)*Math.cos(9*p),sign*1.75*(1-e)*Math.sin(9*p),1.5*f,f,sign*t*8)
    }
    stamp('nova',0,0,1.65*f,f,-t*3)
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
     const k=p-Math.max(Math.abs(i),Math.abs(j))*.092
     if(k>0)stamp('estrela',i,j,.85*Math.sin(k*Math.PI),f,k*3)
    }
   }
   if(idol&&b!=="idol"&&start.converted){
    for(const [x,y] of start.converted){
     const X=x-start.at[0],Y=y-start.at[1]
     stamp('flare2',X*e,Y*e,.65,f)
     if(p>.35)stamp(({line:'dart',nova:'nova',barrel:'runering',beetle:'estrela'})[b],X,Y,1.15*f,f,b==='line'?0:p*5)
    }
   }else if(bee){
    for(let i=0;i<(b==='beetle'?3:2);i++){
     const r=t*6+i*tau/(b==='beetle'?3:2)
     stamp(b==='line'?'dart':b==='barrel'?'runering':'estrela',Math.cos(r)*e*1.8,Math.sin(r)*e,1.1*f,f,r)
    }
   }else if(solar||a==='line'){
    for(let i=0;i<4;i++){
     ctx.rotate(tau/4)
     const n=b==='line'?0:1
     for(let j=-n;j<=n;j++){
      if(solar){
       const g=ctx.createLinearGradient(0,0,8,0)
       g.addColorStop(0,'#ffb93300');g.addColorStop(.55,'#ffb933');g.addColorStop(1,'#fff6ac')
       ctx.save();ctx.fillStyle=g;ctx.globalAlpha=.72*f
       ctx.fillRect(0,j-.095,8*e,.19);ctx.restore()
      }
      stamp('dart',e*(solar?8:6),j,.92,f)
     }
    }
   }else if(b==='barrel'||b==='idol'){
    for(let i=0;i<3;i++)stamp('runering',0,0,Math.max(.01,(b==='idol'?1-e:e)*6-i),f*.65,t*(i+1))
   }
  })
 }
 return {house,combo}
})()
