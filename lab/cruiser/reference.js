// Original visual reference extracted from JrYu-git starmap v0.9.14-4, CC BY-NC-SA 4.0.
(function(){
let ctx,battle,W,H,battleFocal=1368
const HULL_V=[
  [ 1.15, 0.00, 0.00],            // 0  机头
  [ 0.22, 0.00, 0.15],            // 1  背脊
  [ 0.22, 0.18, 0.00],            // 2  左舷
  [ 0.22, 0.00,-0.13],            // 3  腹部
  [ 0.22,-0.18, 0.00],            // 4  右舷
  [-0.64, 0.00, 0.11],            // 5  尾背
  [-0.64, 0.15, 0.00],            // 6  尾左
  [-0.64, 0.00,-0.09],            // 7  尾腹
  [-0.64,-0.15, 0.00],            // 8  尾右
  [ 0.02, 0.30, 0.02],            // 9  左翼根前
  [-0.18, 0.74, 0.00],            // 10 左翼尖前
  [-0.58, 0.74, 0.00],            // 11 左翼尖后
  [ 0.02,-0.30, 0.02],            // 12 右翼根前
  [-0.18,-0.74, 0.00],            // 13 右翼尖前
  [-0.58,-0.74, 0.00],            // 14 右翼尖后
  [-0.42, 0.00, 0.14],            // 15 垂尾前
  [-0.58, 0.00, 0.18],            // 16 垂尾顶
  [-0.64, 0.00, 0.12]             // 17 垂尾后
];
const HULL_F=[
  [0,1,2],[0,2,3],[0,3,4],[0,4,1],            // 机头四棱
  [1,2,6,5],[2,3,7,6],[3,4,8,7],[4,1,5,8],    // 中段到尾部
  [5,6,7,8],                                   // 尾板
  [2,9,10,11],[2,11,6],                        // 左翼
  [4,12,13,14],[4,14,8],                       // 右翼
  [5,15,16,17]                                 // 垂尾
];
/* 由前向向量造一组基：前 / 右 / 上 */
function basisOf(fwd){
  const L=Math.hypot(fwd[0],fwd[1],fwd[2])||1;
  const fx=fwd[0]/L, fy=fwd[1]/L, fz=fwd[2]/L;
  let rx=fz, ry=0, rz=-fx;
  const rl=Math.hypot(rx,ry,rz);
  if(rl<0.2){ rx=1; ry=0; rz=0; } else { rx/=rl; rz/=rl; }
  const ux=fy*rz-fz*ry, uy=fz*rx-fx*rz, uz=fx*ry-fy*rx;
  return {f:[fx,fy,fz], r:[rx,ry,rz], u:[ux,uy,uz]};
}

/* 绕前向轴滚一个角度 */
function rollBasis(bs,ang){
  if(!ang) return bs;
  const c=Math.cos(ang), s2=Math.sin(ang);
  const r=bs.r, u=bs.u;
  return {f:bs.f,
    r:[r[0]*c+u[0]*s2, r[1]*c+u[1]*s2, r[2]*c+u[2]*s2],
    u:[u[0]*c-r[0]*s2, u[1]*c-r[1]*s2, u[2]*c-r[2]*s2]};
}

/* 画一艘船。全部用复用的缓冲区，避免每帧几千个对象（那是卡顿的来源） */
const _hx=new Float32Array(18), _hy=new Float32Array(18), _hz=new Float32Array(18);
const _fd=new Float32Array(14), _fl=new Float32Array(14);
const _ord=new Int32Array(14);
const _rgbCache=new Map();
function rgbOf(col){
  let v=_rgbCache.get(col);
  if(!v){ const m=col.match(/[0-9a-fA-F]{2}/g)||["ff","ff","ff"];
    v=[parseInt(m[0],16),parseInt(m[1],16),parseInt(m[2],16)]; _rgbCache.set(col,v); }
  return v;
}
/* 面法线在局部空间是常量，预算一次 */
const _fn=(()=>{
  const out=[];
  for(const idx of HULL_F){
    const a=HULL_V[idx[0]], b=HULL_V[idx[1]], c=HULL_V[idx[2]];
    let nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]);
    let ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
    let nz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const nl=Math.hypot(nx,ny,nz)||1;
    let cz=0; for(const j of idx) cz+=HULL_V[j][2];
    out.push([nx/nl,ny/nl,nz/nl,cz/idx.length]);
  }
  return out;
})();

/* 行星：带明暗、晨昏线、气态环的球体 */
function drawHull(px,py,pz,bs,k,str,sp,col,alpha,sx,sy,noFlame){
  const f=bs.f,r=bs.r,u=bs.u;
  const cy=Math.cos(battle.camYaw), sy2=Math.sin(battle.camYaw);
  const cp=Math.cos(battle.camPitch), sp2=Math.sin(battle.camPitch);
  const ox=battle.tx||0, oy=battle.ty||0, oz=battle.tz||0;
  let ok=true, near=1e9;
  for(let i=0;i<18;i++){
    const v=HULL_V[i];
    const wx=px+(f[0]*v[0]*str+r[0]*v[1]*sp+u[0]*v[2])*k-ox;
    const wy=py+(f[1]*v[0]*str+r[1]*v[1]*sp+u[1]*v[2])*k-oy;
    const wz=pz+(f[2]*v[0]*str+r[2]*v[1]*sp+u[2]*v[2])*k-oz;
    const x1=wx*cy-wz*sy2, z1=wx*sy2+wz*cy;
    const y2=wy*cp-z1*sp2, z2=wy*sp2+z1*cp;
    const zc=z2+battle.camDist;
    if(zc<1){ ok=false; break; }
    const sc=battleFocal/zc;
    _hx[i]=W*0.5+x1*sc+sx; _hy[i]=H*0.45-y2*sc+sy; _hz[i]=zc;
    if(zc<near) near=zc;
  }
  if(!ok) return null;
  const rgb=rgbOf(col);
  /* 太远就退化成一个点，别画 14 个面 */
  const pxSize=k*battleFocal/near;
  if(pxSize<5){
    ctx.globalAlpha=alpha*0.9;
    ctx.fillStyle=`rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    ctx.fillRect((_hx[0]+_hx[6])*0.5-1,(_hy[0]+_hy[6])*0.5-1,2,2);
    ctx.globalAlpha=1;
    return {x:_hx[0],y:_hy[0]};
  }
  const lx=0.45,ly=0.78,lz=-0.44;
  for(let fi=0;fi<14;fi++){
    const fn=_fn[fi];
    // 把局部法线转到世界：用基向量点乘
    const nx=fn[0]*(f[0]*lx+f[1]*ly+f[2]*lz)+fn[1]*(r[0]*lx+r[1]*ly+r[2]*lz)+fn[2]*(u[0]*lx+u[1]*ly+u[2]*lz);
    _fl[fi]=0.30+0.70*Math.max(0,nx);
    const idx=HULL_F[fi];
    let z=0; for(const j of idx) z+=_hz[j];
    _fd[fi]=z/idx.length;
    _ord[fi]=fi;
  }
  // 插入排序（14 个，远的先画）
  for(let i=1;i<14;i++){
    const v=_ord[i]; let j=i-1;
    while(j>=0&&_fd[_ord[j]]< _fd[v]){ _ord[j+1]=_ord[j]; j--; }
    _ord[j+1]=v;
  }
  ctx.globalAlpha=alpha;
  for(let q=0;q<14;q++){
    const fi=_ord[q], idx=HULL_F[fi];
    ctx.beginPath();
    for(let j=0;j<idx.length;j++){
      const p2=idx[j];
      if(j===0) ctx.moveTo(_hx[p2],_hy[p2]); else ctx.lineTo(_hx[p2],_hy[p2]);
    }
    ctx.closePath();
    const kk=0.20+_fl[fi]*0.9;
    ctx.fillStyle=`rgb(${Math.min(255,rgb[0]*kk)|0},${Math.min(255,rgb[1]*kk)|0},${Math.min(255,rgb[2]*kk)|0})`;
    ctx.fill();
    ctx.strokeStyle=`rgba(${rgb[0]},${rgb[1]},${rgb[2]},.45)`;
    ctx.lineWidth=0.6;
    ctx.stroke();
  }
  ctx.globalAlpha=1;
  if(!noFlame){
    const tx=_hx[0], ty=_hy[0];
    ctx.globalCompositeOperation="lighter";
    const dx=_hx[1]-tx, dy=_hy[1]-ty, dl=Math.hypot(dx,dy)||1;
    const L2=26*k, gx=tx-dx/dl*L2, gy=ty-dy/dl*L2;
    const grd=ctx.createLinearGradient(tx,ty,gx,gy);
    grd.addColorStop(0,`rgba(${rgb[0]},${rgb[1]},${rgb[2]},.55)`);
    grd.addColorStop(1,`rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    ctx.fillStyle=grd;
    const nx2=-dy/dl*2.2*k, ny2=dx/dl*2.2*k;
    ctx.beginPath();ctx.moveTo(tx+nx2,ty+ny2);
    ctx.lineTo(gx,gy);ctx.lineTo(tx-nx2,ty-ny2);ctx.closePath();ctx.fill();
    ctx.globalCompositeOperation="source-over";
  }
  return {x:_hx[1],y:_hy[1]};
}

/* 一支舰队 = 三组。组内姿态一致、等距排列；组与组之间错开 */

let next=S07Tactical.create(()=>({ctx,W,H,focal:battleFocal,tx:0,ty:0,tz:0,...battle}))
S07Tactical.samples=function(parent){
 parent.replaceChildren()
 for(let size of [12,31,58]){
  let row=document.createElement('div');row.className='samples';row.textContent=size+' px';parent.append(row)
  for(let fun of [drawHull,next]){
   let c=document.createElement('canvas');row.append(c)
   let w=c.clientWidth,h=size+28,d=window.devicePixelRatio||1;c.width=w*d;c.height=h*d;c.style.height=h+'px'
   ctx=c.getContext('2d');ctx.scale(d,d);let n=w<200?2:3
   for(let j=0;j<n;j++){
    let a=[.16,.61,-.2][j],k=2.2
    W=w/n;H=h
    ctx.save();ctx.translate(W*j,0);ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip()
    battle={camDist:battleFocal*k*1.79*1.25/size,camPitch:[-.4,-.84,-1.47][j],camYaw:a}
    fun(0,0,0,basisOf([1,0,0]),k,1.25,1.1,'#88c8f4',1,-.12*size,h*.05,false)
    ctx.restore()
   }
  }
 }
}
})()
