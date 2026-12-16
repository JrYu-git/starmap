// Tactical renderer S07.1, isolated from the simulator. No THREE or random stream.
(function(){
 const P=[],F=[]
 // Coordinates are in the original drawHull forward/right/up space.
 function part(rows,paint){
  let off=P.length
  for(let [x,r,h,w,z] of rows)P.push([x,r+w,h],[x,r,h+z],[x,r-w,h],[x,r,h-z])
  for(let j=0;j<rows.length-1;j++)for(let k=0;k<4;k++){
   const a=off+4*j+k,b=off+4*j+(k+1)%4
   F.push({indices:[a,b,b+4,a+4],tone:paint[k]})
  }
  F.push({indices:[off,off+1,off+2,off+3],tone:.23})
 }
 part([[-.74,0,0,.19,.148],[-.4,0,0,.255,.229],[.19,0,0,.192,.142],[1.05,0,.051,.038,.034]],[.95,.83,.48,.39])
 for(let s of [-1,1]){
  part([[-.56,.18*s,0,.21,.055],[-.27,.23*s,0,.259,.06],[.38,.12*s,.02,.105,.045]],[.53,.59,.38,.35])
  part([[-.74,.417*s,0,.096,.097],[-.46,.387*s,0,.126,.128],[.21,.21*s,.038,.038,.041]],[1.06,.88,.51,.39])
 }
 const count=P.length,nf=F.length
 function create(env){
  const x=new Float32Array(count),y=new Float32Array(count),z=new Float32Array(count),idx=new Uint8Array(nf),mean=new Float32Array(nf)
  const palettes=new Map()
  return function drawHull(px,py,pz,bs,k,str,sp,col,alpha,sx,sy,noFlame){
   const {ctx,camDist,tx,ty,tz,camYaw,camPitch,W,H,focal}=env()
   const cy=Math.cos(camYaw),sn=Math.sin(camYaw),cp=Math.cos(camPitch),sk=Math.sin(camPitch)
   const {f,r,u}=bs
   let d=1e9
   for(let i=0;i<count;i++){
    let p=P[i],a=p[0]*str,b=p[1]*sp,c=p[2],X=px-tx+k*(a*f[0]+b*r[0]+c*u[0]),Y=py-ty+k*(a*f[1]+b*r[1]+c*u[1]),Z=pz-tz+k*(a*f[2]+b*r[2]+c*u[2])
    let v=X*sn+Z*cy,D=Y*sk+v*cp+camDist
    if(D<1)return null
    d=Math.min(d,D);x[i]=W*.5+(X*cy-Z*sn)*focal/D+sx;y[i]=H*.45-(Y*cp-v*sk)*focal/D+sy;z[i]=D
   }
   let bx=(x[0]+x[2])*.5,by=(y[0]+y[2])*.5,fx=(x[12]+x[14])*.5,fy=(y[12]+y[14])*.5
   let factor=k*focal/d,L=Math.hypot(fx-bx,fy-by)
   ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=col
   if(factor<5){
    if(L<3){ctx.fillRect(fx-1,fy-1,2,2)}
    else{ctx.strokeStyle=col;ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(fx,fy);ctx.stroke()}
   }else{
    let palette=palettes.get(col)
    if(!palette){
     let rgb=(col.match(/[0-9a-f]{2}/ig)||['83','d2','fe']).map(t=>parseInt(t,16))
     palette=F.map(p=>'rgb('+rgb.map(v=>Math.min(255,v*p.tone+(p.tone>.91?31:0))|0).join(',')+')')
     palettes.set(col,palette)
    }
    if(!noFlame&&L>2){
     let len=Math.min(L*.67,36),dx=(bx-fx)*len/L,dy=(by-fy)*len/L
     let gradient=ctx.createLinearGradient(bx,by,bx+dx,by+dy)
     gradient.addColorStop(0,col);gradient.addColorStop(1,'rgba(50,184,255,0)')
     ctx.strokeStyle=gradient;ctx.lineWidth=Math.min(factor*.22,3);ctx.beginPath()
     for(let a of [0,28,52]){let X=(x[a]+x[a+2])*.5,Y=(y[a]+y[a+2])*.5;ctx.moveTo(X,Y);ctx.lineTo(X+dx,Y+dy)}
     ctx.stroke()
    }
    for(let i=0;i<nf;i++){
     let v=F[i].indices;mean[i]=(z[v[0]]+z[v[1]]+z[v[2]]+z[v[3]])*.25
     let j=i;while(j&&mean[idx[j-1]]<mean[i]){idx[j]=idx[j-1];j--}idx[j]=i
    }
    for(let n=0;n<nf;n++){
     let i=idx[n],a=F[i].indices
     ctx.beginPath();ctx.moveTo(x[a[0]],y[a[0]]);for(let j=1;j<4;j++)ctx.lineTo(x[a[j]],y[a[j]])
     ctx.closePath();ctx.fillStyle=palette[i];ctx.fill();ctx.lineWidth=.38;ctx.strokeStyle=palette[i];ctx.stroke()
    }
    if(L>8){ctx.strokeStyle='#e6fcff';ctx.lineWidth=Math.min(1.45,.061*L);ctx.beginPath();ctx.moveTo(x[9],y[9]);ctx.lineTo(.45*x[9]+.55*fx,.45*y[9]+.55*fy);ctx.stroke()}
   }
   ctx.restore()
   return {x:factor<5?fx:x[9],y:factor<5?fy:y[9]}
  }
 }
 window.S07Tactical={create,vertices:count,faces:nf,version:'S07.1'}
})()
