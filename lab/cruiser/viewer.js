(()=>{
const $=s=>document.getElementById(s),T=THREE,clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const canvas=$('cv'),bg=$('space')
let renderer
try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})}catch(e){$('msg').textContent='请用支持 WebGL 的浏览器打开';return}
const scene=new T.Scene(),cam=new T.PerspectiveCamera(31,1,.1,400),{ship,groups,lumens}=StarCruiser.build()
scene.add(ship)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
groups.forEach(o=>{o.castShadow=true;o.receiveShadow=true})
let mode=0,rot=false,az=-.61,el=.48,zoom=1,panX=0,panY=0,tween=null,dirty=true
const directions=[[-.61,.48],[0,.025],[0,Math.PI/2-.001],[-Math.PI/2-.37,.205]]
const base=groups.map(o=>o.material)
const wire=new T.MeshBasicMaterial({wireframe:true,color:0x7dd9f8,transparent:true,opacity:.31})
const hemi=new T.HemisphereLight(0xc4d9f9,0x59688d,.88);scene.add(hemi)
function light(c,k,x,y,z){const o=new T.DirectionalLight(c,k);o.position.set(x,y,z);scene.add(o);return o}
const key=light(0xfff4df,3.12,6,8,3),rim=light(0x62b3ff,3.1,-3,3,-8),bounce=light(0x3976c5,1.05,-4,-3,1)
const fx=new T.Group();ship.add(fx)
key.position.set(16,24,14);key.castShadow=true;key.shadow.mapSize.set(2048,2048)
Object.assign(key.shadow.camera,{left:-10,right:10,bottom:-8,top:8,near:5,far:60})
key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.023;key.shadow.bias=-.00028
function glowTexture(){
 let a=document.createElement('canvas');a.width=a.height=128
 const g=a.getContext('2d'),q=g.createRadialGradient(64,64,0,64,64,64)
 for(let [t,c] of [[0,'#ffffff'],[.17,'#c6ffffbc'],[.4,'#77dcff46'],[1,'#008cff00']])q.addColorStop(t,c)
 g.fillStyle=q;g.fillRect(0,0,128,128);return new T.CanvasTexture(a)
}
const glow=glowTexture()
for(let [x,y,z,r] of lumens){
 const o=new T.Sprite(new T.SpriteMaterial({map:glow,depthWrite:false,blending:T.AdditiveBlending,transparent:true}))
 o.scale.set(5.5*r,5.5*r,1);o.position.set(x-.15,y,z);fx.add(o)
 for(let i=0;i<3;i++){
 const L=r*(3.9-i*.72),m=new T.MeshBasicMaterial({transparent:true,vertexColors:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.32})
 const g=new T.CylinderGeometry(.55*r*(1-i*.26),.018,L,28,24,1)
 let colors=[]
 for(let j=0;j<g.attributes.position.count;j++){let t=g.attributes.position.getY(j)/L+.5;colors.push(.48*t**6,.83*t*t,t**1.55)}
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const o=new T.Mesh(g,m);o.rotation.z=-Math.PI/2;o.position.set(x-L/2+.075,y,z);fx.add(o)
 }
}
const rng=()=>{let i=86121;return ()=>{i=(Math.imul(1664525,i)+1013904223)>>>0;return i/4294967296}}
function space(){
 const W=bg.width,H=bg.height,rand=rng(),g=bg.getContext('2d')
 g.fillStyle=mode===1?'#112236':'#030815';g.fillRect(0,0,W,H)
 function haze(x,y,r,c){let q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,c);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r)}
 if(mode!==0){
  haze(W*.51,H*.46,W*.55,mode===1?'#344f65':'#0d2844')
  g.strokeStyle='#a3c9f314';g.lineWidth=1;g.beginPath()
  for(let x=W/2%68;x<W;x+=68){g.moveTo(x,0);g.lineTo(x,H)}
  for(let y=H/2%68;y<H;y+=68){g.moveTo(0,y);g.lineTo(W,y)}
  g.stroke();return
 }
 haze(W*.77,H*.32,W*.5,'#142b4f');haze(W*.17,H*.65,W*.49,'#112b46')
 let field=Float32Array.from({length:65536},rand)
 function noise(x,y){let a=Math.floor(x),b=Math.floor(y),t=x-a,u=y-b;t*=t*(3-2*t);u*=u*(3-2*u);const i=(x,y)=>field[(x&255)+256*(y&255)];return (i(a,b)*(1-t)+i(a+1,b)*t)*(1-u)+(i(a,b+1)*(1-t)+i(a+1,b+1)*t)*u}
 function cloud(x,y){let v=0;for(let k=0;k<7;k++){v+=(noise(x,y)-.5)*.56**k;let t=x;x=1.78*x+1.1*y;y=1.78*y-1.1*t}return v}
 const p=document.createElement('canvas'),w=p.width=Math.min(1550,W),h=p.height=Math.round(w*H/W),im=p.getContext('2d'),pic=im.createImageData(w,h)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
 let u=i/w,v=j/h,k=(i+j*w)*4,x=u*6,y=v*4,t=cloud(x*1.2,y*1.4),d=v-.79+.73*u+t*.2,l=clamp(1-Math.abs(d)*2.3,0,1)**2
 let f=l*clamp(.44+t*.72+cloud(x*2.3+t,y*3.8)*.49,0,1)**2
 let edge=v-1.07+u*.66-.28*u*u
 let q=clamp(1.26-u,0,1),a=Math.exp(-Math.abs(edge)*24),b=Math.exp(-Math.abs(edge)*380)
 let R=15*f,G=37*f,B=62*f
 if(edge>0){
 let z=Math.sqrt(edge)*6.5,gr=cloud(x*1.7+z,z*4.25),m=Math.exp(-edge*13)*Math.pow(u,1.4)
 R=(29+95*gr)*m;G=(56+105*gr)*m;B=(89+108*gr)*m
 }else if(rand()<.0019){let flux=rand()**6*192+20;R+=flux*.87;G+=flux*.92;B+=flux}
 let t2=(a*42+b*220)*Math.pow(u,2.3)
 pic.data[k]=R+t2*.64;pic.data[k+1]=G+t2*1.42;pic.data[k+2]=B+t2*2.27;pic.data[k+3]=255
 }
 im.putImageData(pic,0,0);g.globalCompositeOperation='lighter';g.drawImage(p,0,0,W,H)
 for(let i=0;i<Math.min(640,W*.4);i++){
 let u=rand(),v=rand(),x=u*W,y=v*H,r=rand()**7*1.28+.28
 if(v>1.07-u*.66+.28*u*u)continue
 if(r>1.23)haze(x,y,r*6,'#86cfff68')
 g.fillStyle='rgba(198,224,255,'+(.24+rand()*.62)+')';g.beginPath();g.arc(x,y,r,0,7);g.fill()
 }
 g.globalCompositeOperation='source-over'
 let fade=g.createLinearGradient(0,H*.72,0,H);fade.addColorStop(0,'#040b1600');fade.addColorStop(1,'#03070ff2');g.fillStyle=fade;g.fillRect(0,0,W,H)
}
let resizing
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(w,h,false)
 bg.width=renderer.domElement.width;bg.height=renderer.domElement.height
 cam.aspect=w/h;dirty=true;clearTimeout(resizing);resizing=setTimeout(space,65)
}
resize();window.addEventListener('resize',resize)
function draw(){
 const k=cam.aspect,D=Math.max(27.95,44.2/k)/(zoom)*(k<.92?.93:1)
 const c=Math.cos(el),s=Math.sin(el)
 cam.position.set(c*Math.sin(az)*D,s*D,c*Math.cos(az)*D)
 cam.lookAt(0,0,0);cam.setViewOffset(canvas.width,canvas.height,(-.054-panX)*canvas.width,(.036-panY)*canvas.height,canvas.width,canvas.height)
 cam.updateProjectionMatrix();renderer.render(scene,cam);dirty=false
}
let past=0
function frame(t){requestAnimationFrame(frame);let dt=Math.min(t-past,60);past=t
 if(tween){let f=Math.min(1,(t-tween.t)/700),v=f*f*(3-2*f);az=tween.a+tween.da*v;el=tween.e+tween.de*v;dirty=true;if(f>=1)tween=null}
 if(rot){az+=dt*.00023;dirty=true}
 if(dirty)draw()
}
requestAnimationFrame(frame)
const select=(id,i)=>Array.from($(id).children).forEach((b,j)=>b.classList.toggle('sel',j===i))
function stop(){rot=false;tween=null;$('turn').classList.remove('active')}
function magnify(f){zoom=clamp(f,.55,3.4);$('zoom').value=Math.round(zoom*100);$('ratio').textContent=Math.round(zoom*100)+'%';dirty=true}
function view(i){
 stop();select('views',i);const [a,e]=directions[i],da=Math.atan2(Math.sin(a-az),Math.cos(a-az))
 tween={a:az,e:el,da,de:e-el,t:performance.now()};panX=panY=0;magnify(1)
}
Array.from($('views').children).forEach((b,i)=>b.onclick=()=>view(i))
Array.from($('modes').children).forEach((b,i)=>b.onclick=()=>{
 mode=i;select('modes',i);groups.forEach((o,k)=>o.material=i===2?wire:base[k]);fx.visible=!i
 hemi.intensity=i===1?2.35:.88;key.intensity=i===1?2.28:3.12;rim.intensity=i===1?1.6:3.1;space();dirty=true
})
$('turn').onclick=()=>{tween=null;rot=!rot;$('turn').classList.toggle('active',rot);select('views',-1)}
$('reset').onclick=()=>view(0)
$('zoom').oninput=e=>magnify(e.target.value/100)
let pointers=new Map(),span=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{stop();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);select('views',-1)}
canvas.onpointermove=e=>{if(!pointers.has(e.pointerId))return;let p=pointers.get(e.pointerId),dx=e.x-p.x,dy=e.y-p.y,d=pointers.size===2?span():0;pointers.set(e.pointerId,e)
 if(d)magnify(zoom*span()/d)
 else if(e.buttons===2||e.shiftKey){panX+=dx/canvas.clientWidth;panY+=dy/canvas.clientHeight}
 else{az-=dx*.008;el=clamp(el+dy*.007,-1.569,1.569)}
 dirty=true}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
canvas.oncontextmenu=e=>e.preventDefault();canvas.onwheel=e=>{e.preventDefault();magnify(zoom*Math.exp(-e.deltaY*.0013))};canvas.ondblclick=()=>view(0)
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),25000)}
$('shot').onclick=()=>{draw();const a=document.createElement('canvas');a.width=canvas.width;a.height=canvas.height;let g=a.getContext('2d');g.drawImage(bg,0,0);g.drawImage(canvas,0,0);a.toBlob(b=>download(b,'溯光.png'))}
$('compare').onclick=()=>{$('sheet').showModal();window.S07Tactical.samples($('examples'))};$('close').onclick=()=>$('sheet').close()
$('dl').onclick=()=>download(exportShip(),'溯光-S07.glb')
function exportShip(){
 let parts=[],offset=0,g={asset:{version:'2.0',generator:'Starmap / S-07',copyright:'JrYu-git / Starmap · CC BY-NC-SA 4.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:'S07',mesh:0}],meshes:[{primitives:[]}],buffers:[{byteLength:0}],bufferViews:[],accessors:[],materials:[]}
 function acc(a){
 let n=g.bufferViews.length;g.bufferViews.push({buffer:0,byteOffset:offset,byteLength:a.byteLength,target:34962});let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
 for(let i=0;i<a.length;i++){let k=i%3;lo[k]=Math.min(lo[k],a[i]);hi[k]=Math.max(hi[k],a[i])}
 g.accessors.push({bufferView:n,componentType:5126,count:a.length/3,type:'VEC3',min:lo,max:hi});parts.push(a);offset+=a.byteLength;return n}
 groups.forEach((o,i)=>{let a=o.geometry.attributes,m=base[i],rgb=m.color.toArray()
 g.materials.push({name:o.name,doubleSided:true,emissiveFactor:m.isMeshBasicMaterial?rgb:[0,0,0],pbrMetallicRoughness:{baseColorFactor:[...rgb,1],metallicFactor:m.metalness||0,roughnessFactor:m.roughness||.75}})
 g.meshes[0].primitives.push({attributes:{POSITION:acc(a.position.array),NORMAL:acc(a.normal.array)},material:i})})
 g.buffers[0].byteLength=offset;let u=new TextEncoder().encode(JSON.stringify(g)),n=(u.length+3)&~3,h=new Uint32Array([0x46546c67,2,28+n+offset,n,0x4e4f534a])
 return new Blob([h,u,new Uint8Array(n-u.length).fill(32),new Uint32Array([offset,0x004e4942]),...parts],{type:'model/gltf-binary'})
}
window.S07Viewer={view,exportShip,stats:()=>({meshes:groups.length,triangles:groups.reduce((a,b)=>a+b.geometry.attributes.position.count/3,0)})}
})()
