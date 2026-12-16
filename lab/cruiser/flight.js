// S07.2. Geometry is shared with the hangar. Only exhaust and HUD use team colour.
function makeFleetLayer(){
  const T=window.THREE,canvas=document.createElement('canvas')
  const opt={alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true}
  const context=canvas.getContext('webgl2',opt)||canvas.getContext('webgl',opt)
  if(!context)return null
  const gl=new T.WebGLRenderer({...opt,canvas,context})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.15,4200)
  const near=StarCruiser.build(),mid=StarCruiser.build(true)
  const local=new T.Matrix4(),tmp=new T.Matrix4(),matrix=new T.Matrix4(),basis=new T.Matrix4(),eye=new T.Vector3()
  function batch(model,cap){
    const parts=model.groups.map(obj=>{
      const inst=new T.InstancedMesh(obj.geometry,obj.material,cap)
      inst.instanceMatrix.setUsage(T.DynamicDrawUsage)
      inst.frustumCulled=false
      scene.add(inst)
      return inst
    })
    return {cap,parts,n:0}
  }
  const hi=batch(near,5),lo=batch(mid,80)
  scene.add(new T.HemisphereLight(0xc4d9f9,0x59688d,1.02))
  function light(c,k,x,y,z){
    let o=new T.DirectionalLight(c,k)
    o.position.set(x,y,z);scene.add(o)
  }
  light(0xfff4df,3.12,.14,.92,.5)
  light(0x62b3ff,3.1,.31,.42,-.9)
  light(0x3976c5,1.05,-.65,-.6,.38)
  // Transparent, tapered plumes. Depth testing lets the hull obscure the nozzles.
  const cone=new T.CylinderGeometry(.65,.008,1,20,6,1,true)
  cone.rotateZ(-Math.PI/2);cone.translate(-.5,0,0)
  const plume=new T.InstancedMesh(cone,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec3 hue;
      varying float power;
      varying float edge;
      void main(){
        vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
        vec3 n=normalize(mat3(modelViewMatrix*instanceMatrix)*normal);
        edge=abs(dot(normalize(-v.xyz),n));
        power=clamp(1.+position.x,0.,1.);
        hue=instanceColor;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec3 hue;
      varying float power;
      varying float edge;
      void main(){
        float strength=smoothstep(0.,.92,edge);
        float a=pow(power,1.34)*(.1+.95*strength);
        vec3 c=mix(hue,vec3(1.),pow(power,6.)*strength);
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`
  }),400)
  const halo=document.createElement('canvas');halo.width=halo.height=96
  const g=halo.getContext('2d'),q=g.createRadialGradient(48,48,0,48,48,48)
  for(let [r,c] of [[0,'#fff'],[.14,'#fffd'],[.42,'#fff5'],[1,'#fff0']])q.addColorStop(r,c)
  g.fillStyle=q;g.fillRect(0,0,96,96)
  const glow=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:new T.CanvasTexture(halo),transparent:true,depthWrite:false,blending:T.AdditiveBlending}),400)
  glow.frustumCulled=plume.frustumCulled=false;scene.add(glow,plume)
  const tint=new T.Color()
  function begin(){
    const cy=Math.cos(battle.camYaw),sn=Math.sin(battle.camYaw)
    const cp=Math.cos(battle.camPitch),sk=Math.sin(battle.camPitch)
    const scale=Math.min(DPR,1.6,2048/Math.max(W,H)),w=Math.round(W*scale),h=Math.round(H*scale)
    if(canvas.width!==w||canvas.height!==h)gl.setSize(w,h,false)
    camera.fov=360/Math.PI*Math.atan(.5*H/battleFocal)
    camera.aspect=W/H;camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[9]=-.1
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    basis.set(cy,0,-sn,0,-sn*sk,cp,-cy*sk,0,-cp*sn,-sk,-cy*cp,-battle.camDist,0,0,0,1)
    if(S07Flight.tracking){
      const {f,u,r}=S07Flight.axes
      basis.multiply(local.set(...f,0,...u,0,-r[0],-r[1],-r[2],0,0,0,0,1))
    }
    eye.set(battle.tx||0,battle.ty||0,battle.tz||0)
    hi.n=lo.n=plume.count=glow.count=0
  }
  function add(s){
    let b=s.length>=155&&hi.n<hi.cap?hi:lo
    if(b.n>=b.cap)return false
    const {f,u,r}=s.bs,k=s.k*.130
    matrix.set(f[0]*k,u[0]*k,r[0]*k,s.x-eye.x,
               f[1]*k,u[1]*k,r[1]*k,s.y-eye.y,
               f[2]*k,u[2]*k,r[2]*k,s.z-eye.z,0,0,0,1).premultiply(basis)
    for(let p of b.parts)p.setMatrixAt(b.n,matrix)
    b.n++
    tint.set(s.col)
    for(let [x,y,z,radius] of near.lumens){
      const n=plume.count++,L=radius*(s.flag?7.9:5.9)*(1+.046*Math.sin(battle.frame*4+x))
      tmp.makeScale(L,radius,radius).setPosition(x,y,z).premultiply(matrix)
      plume.setMatrixAt(n,tmp);plume.setColorAt(n,tint)
      const gx=tmp.elements[12],gy=tmp.elements[13],gz=tmp.elements[14],side=radius*k*(s.flag?6:4.5)
      tmp.makeScale(side,side,1).setPosition(gx,gy,gz)
      glow.setMatrixAt(n,tmp);glow.setColorAt(n,tint);glow.count++
    }
    return true
  }
  function flush(){
    if(context.isContextLost())throw Error('WebGL context lost')
    if(hi.n+lo.n===0)return
    for(const b of [hi,lo])for(const p of b.parts){p.count=b.n;p.instanceMatrix.needsUpdate=true}
    for(const p of [glow,plume]){p.instanceMatrix.needsUpdate=true;p.instanceColor.needsUpdate=true}
    gl.render(scene,camera)
    ctx.drawImage(canvas,0,0,W,H)
  }
  function paint(){if(hi.n+lo.n)ctx.drawImage(canvas,0,0,W,H)}
  return {begin,add,flush,hi,lo,paint,available:()=>!context.isContextLost()}
}

const S07Flight=(()=>{
  const bar=$('s07-flight'),label=$('s07-name'),info=$('s07-info')
  const classic=Q.get('hull')==='classic'
  let layer,owner=null,follow=Q.get('camera')==='follow',id=Number(Q.get('ship'))||0
  let active=false,yaw=.59,pitch=-.35,zoom=1,saved=null,live=[],ships=[],pins=[],hits=[],faction='',sky
  let stats={},lastKey=null,axes=null,skyYaw=0,skyPitch=0
  const tactical=S07Tactical.create(()=>({ctx,camDist:battle.camDist,camYaw:battle.camYaw,camPitch:battle.camPitch,
    tx:battle.tx||0,ty:battle.ty||0,tz:battle.tz||0,focal:battleFocal,W,H}))
  function reset(){yaw=.59;pitch=-.35;zoom=1}
  function set(v){follow=v;reset()}
  function step(n){
    if(!live.length)return
    id=live[(live.indexOf(id)+n+live.length)%live.length];set(true)
  }
  $('s07-follow').onclick=()=>set(true)
  $('s07-wide').onclick=()=>set(false)
  $('s07-prev').onclick=()=>step(-1)
  $('s07-next').onclick=()=>step(1)
  cv.addEventListener('dblclick',e=>{
    if(!battle||battle.sysOnly||classic)return
    if(active){reset();return}
    let min=52,pick=null
    for(const p of hits){
      const d=Math.hypot(p.x-e.clientX,p.y-e.clientY)
      if(d<min){pick=p;min=d}
    }
    if(pick){id=pick.id;set(true)}
  })
  function stars(){
    if(!sky){
      sky=document.createElement('canvas')
      sky.width=1740;sky.height=1080
      const g=sky.getContext('2d'),rand=mulberry32(7859)
      for(let [x,y,r,c] of [[1280,240,800,'#12305b'],[400,880,720,'#0d2946']]){
        const grad=g.createRadialGradient(x,y,0,x,y,r)
        grad.addColorStop(0,c);grad.addColorStop(1,'#03081500')
        g.fillStyle=grad;g.fillRect(0,0,1740,1080)
      }
      for(let i=0;i<2200;i++){
        const s=rand()**6*1.5+.5
        g.fillStyle='rgba(195,222,255,'+(rand()*.7+.27)+')'
        g.fillRect(rand()*1740,rand()*1080,s,s)
      }
    }
    ctx.save();ctx.globalAlpha=.8
    ctx.drawImage(sky,W*(-.1+.075*Math.sin(skyYaw)),H*(-.1+.075*Math.sin(skyPitch)),W*1.2,H*1.2)
    ctx.restore()
  }
  function prepare(U,heading,r,COLA){
    if(classic||battle.sysOnly||!U)return
    if(owner!==battle){lastKey=null;owner=battle;reset();saved=null;active=false}
    live=[]
    for(let i=0;i<U.length;i++)if(U[i][4]<3)live.push(i)
    if(!live.includes(id))id=live.find(i=>i>=id)??live[0]??0
    if(follow&&live.length){
      if(!active)saved={camDist:battle.camDist,camPitch:battle.camPitch,camYaw:battle.camYaw,
        tx:battle.tx,ty:battle.ty,tz:battle.tz,userZoom:battle.userZoom}
      active=true
      const f=heading(id,id<r.na),u=U[id]
      const t=battle.frame
      // A local camera keeps the dorsal deck in view as the formation turns in 3D.
      axes=rollBasis(basisOf(f),Math.sin(t*.045+id*2.1)*.33)
      battle.camYaw=yaw+.11*Math.sin(t*.48)
      battle.camPitch=clamp(pitch-.14+.105*Math.cos(t*.42),-1.51,1.51)
      skyYaw=battle.camYaw-Math.atan2(f[2],f[0])+.12*t
      skyPitch=battle.camPitch+Math.atan2(f[1],Math.hypot(f[0],f[2]))
      battle.camDist=7.42*battleFocal/(Math.min(W*(W<H?.77:.49),H*.84)*zoom)
      battle.tx=u[0];battle.ty=u[1];battle.tz=u[2]
      stars()
    }else{
      if(active&&saved)Object.assign(battle,saved)
      active=false
    }
    if(layer===undefined){
      try{layer=Q.get('gpu')==='off'?null:makeFleetLayer()}catch(err){console.warn(err);layer=null}
    }
    const atk=id<r.na
    faction=atk?(battle.nmA||sim.civs[battle.civ]?.short||'攻方'):(battle.nmB||sim.civs[battle.civ2]?.short||'守方')
    const team=COLA(atk)
    if(!active)faction=""
    bar.dataset.focus=active?'yes':'no'
    $('s07-follow').setAttribute('aria-pressed',String(active))
    $('s07-wide').setAttribute('aria-pressed',String(!active))
    label.textContent=faction+'  /  '+String(id-(atk?0:r.na)+1).padStart(2,'0')
    label.style.color=team
    info.textContent=(layer?'':'简化显示 · ')+(active?'拖动环绕  ·  滚轮缩放  ·  双击复位':'双击旗舰进入随舰视角')
    ships=[];pins=[];hits=[]
  }
  function queue(x,y,z,bs,k,str,sp,col,alpha,sx,sy,noFlame,i,hp){
    const p=bproj(x,y,z,sx,sy)
    if(!p||p.z<k*1.25)return
    const length=p.s*k*2.26
    if(p.x<-length||p.y<-length||p.x>W+length||p.y>H+length)return
    const hero=active&&i===id&&!noFlame
    if(active&&!hero&&noFlame&&p.z<battle.camDist&&Math.hypot(p.x-W*.5,p.y-H*.45)<length*.44+Math.min(W,H)*.12)return
    if(active&&!hero&&noFlame&&length>Math.min(W*.85,H*1.12))return
    const initial=battle.res.trace[0]?.u[i]?.[3]
    if(initial)hp=clamp(100*hp/initial,0,1)
    const s={x,y,z,bs,k,col,alpha,i,hp,p,length,flag:!noFlame,hero}
    ships.push(s)
    if(s.flag){hits.push({x:p.x,y:p.y,id:i});pins.push(s)}
  }
  function local(x,y,z){
    const dot=a=>x*a[0]+y*a[1]+z*a[2]
    return [dot(axes.f),dot(axes.u),-dot(axes.r)]
  }
  function small(s){
    let {x,y,z,bs,k,col,p,length}=s
    const at=d=>bproj(x+bs.f[0]*k*d,y+bs.f[1]*k*d,z+bs.f[2]*k*d,0,0)
    const a=at(-.97),b=at(-1.94),nose=at(1.15)
    if(!a||!b||!nose)return
    const d=ctx.createLinearGradient(a.x,a.y,b.x,b.y)
    d.addColorStop(0,col);d.addColorStop(1,rgba(col,0))
    ctx.save();ctx.globalAlpha=s.alpha;ctx.lineCap='round';ctx.lineWidth=clamp(length*.088,1.35,6)
    ctx.strokeStyle=d;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()
    if(length<10){
      ctx.lineWidth=clamp(length*.19,1.05,2)
      ctx.strokeStyle='#c0cedc';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(nose.x,nose.y);ctx.stroke()
    }else{
      if(active){
        const pos=local(x-battle.tx,y-battle.ty,z-battle.tz)
        x=battle.tx+pos[0];y=battle.ty+pos[1];z=battle.tz+pos[2]
        bs={f:local(...bs.f),r:local(...bs.r),u:local(...bs.u)}
      }
      tactical(x,y,z,bs,k,1.25,1.1,'#bccbd7',s.alpha,0,0,true)
    }
    ctx.restore()
  }
  function health(s){
    const {length,p,col,hp,hero}=s
    if(active&&!hero&&(length<28||length>H))return
    const w=hero?Math.min(W*.46,188):clamp(length*.85,21,76)
    const x=hero?24:p.x-w/2
    let y=hero?H-118:p.y-length*.3-7
    if(active&&!hero&&Math.abs(p.x-W*.5)<W*.22&&Math.abs(y-H*.45)<H*.12)y=H*.31
    ctx.save();ctx.globalAlpha=s.alpha
    if(hero){
      const g=ctx.createLinearGradient(x-9,y,x+w+45,y)
      g.addColorStop(0,'#020916b0');g.addColorStop(.8,'#02091687');g.addColorStop(1,'#02091600')
      ctx.fillStyle=g;ctx.fillRect(x-9,y-32,w+54,46)
    }
    ctx.fillStyle='rgba(5,10,21,.7)';ctx.fillRect(x-1,y-1,w+2,5)
    ctx.fillStyle='#ffffff42';ctx.fillRect(x,y,w,3)
    ctx.fillStyle=col;ctx.fillRect(x,y,w*clamp(hp,0,1),3)
    if(hero){
      ctx.shadowBlur=6;ctx.shadowColor='#010510';ctx.font='12px ui-monospace,monospace';ctx.textAlign='left'
      ctx.fillText('S – 07   /   溯光',x,y-13)
      ctx.textAlign='right';ctx.fillText(Math.round(100*hp)+'%',x+w,y-13)
    }
    ctx.restore()
  }
  function flush(){
    if(classic||battle.sysOnly)return
    ctx.save();ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1
    ships.sort((a,b)=>Number(b.hero)-Number(a.hero)||b.length-a.length)
    try{
      const key=layer?[battle.seed,battle.frame,W,H,DPR,active,id,battle.camYaw,battle.camPitch,battle.camDist,battle.tx,battle.ty,battle.tz].join('|'):null
      const cached=layer&&lastKey===key&&layer.available()&&layer.lo.n<layer.lo.cap
      if(layer&&!cached)layer.begin()
      for(const s of ships){
        if(layer&&s.length>=(active?42:24)&&(cached||layer.add(s)))continue
        small(s)
      }
      if(layer){
        if(cached)layer.paint()
        else layer.flush()
        lastKey=key
      }
    }catch(e){
      layer=null;console.warn(e)
      for(const s of ships)small(s)
    }
    for(const s of pins)if(!s.hero)health(s)
    for(const s of pins)if(s.hero)health(s)
    ctx.restore()
    stats={frame:battle.frame,follow:active,id,team:faction,hi:layer?.hi.n||0,mid:layer?.lo.n||0,ships:ships.length,
      flags:hits,mode:layer?'webgl':'canvas',zoom,yaw,pitch}
  }
  if(classic)bar.hidden=true
  return {prepare,queue,flush,classic,local,get axes(){return axes},get tracking(){return active&&owner===battle},
    orbit(dx,dy){yaw-=dx*.0045;pitch=clamp(pitch+dy*.0038,-1.45,1.45)},
    wheel(d){zoom=clamp(zoom*Math.exp(-d*.0012),.26,2.35)},
    stats:()=>stats}
})()
window.S07Flight=S07Flight
