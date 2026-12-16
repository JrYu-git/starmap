// S-07 · 溯光. Local +X is forward, Y up, Z starboard. The mesh is independent of the simulation.
(function(){
const T=THREE,V=T.Vector3,PI=Math.PI,TAU=PI*2
function build(compact=false){
 const ship=new T.Group(),bins=new Map(),lumens=[],plumes=[],marks=[]
 const snow=0xcbd4d9,cream=0xe9e5d9,blue=0x31495d,frost=0x8096a4,coal=0x111c29,dark=0x233341,metal=0x506474,tint=0xe69540,ink=0x0b121b,ray='ice',lamp='light',burn='amber'
 const colors={ice:0x2eebff,light:0xc6fcff,amber:0xffa137}
 let seed=344918
 function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 function bin(color){if(!bins.has(color))bins.set(color,[]);return bins.get(color)}
 function poly(c,...pts){let q=bin(c);for(let i=2;i<pts.length;i++)q.push(...pts[0],...pts[i-1],...pts[i])}
 // each section: station, vertical offset, lateral offset, semi-height, semi-width, corner cut
 function ring([x,y,z,h,w,k=.36]){
  const A=w*(1-k),B=h*(1-k)
  return [[A,h],[-A,h],[-w,B],[-w,-B],[-A,-h],[A,-h],[w,-B],[w,B]].map(([a,b])=>[x,y+b,z+a])
 }
 function shell(c,rows,edge=c,bottom=c){
  let a=ring(rows[0]);poly(c,...a)
  for(let i=1;i<rows.length;i++){
   let b=ring(rows[i]);for(let j=0;j<8;j++){let k=(j+1)%8;poly(j===4?bottom:j%2?edge:c,a[j],b[j],b[k],a[k])}a=b}
  poly(c,...a.reverse())
 }
 const cube=new T.BoxGeometry(1,1,1).toNonIndexed()
 function mesh(c,g,x,y,z,w,h,d,rz=0,ry=0,rx=0){
  let a=bin(c),q=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),v=new V(),p=g.attributes.position
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);v.set(v.x*w,v.y*h,v.z*d).applyQuaternion(q);a.push(x+v.x,y+v.y,z+v.z)}
 }
 function box(c,x,y,z,w,h,d,...rot){if(compact)return;mesh(c,cube,x,y,z,w,h,d,...rot)}
 const tubes=new Map()
 function cyl(c,x,y,z,len,r,r2=r,n=24){if(compact)return;
  let key=[r,r2,n].join('_')
  if(!tubes.has(key))tubes.set(key,new T.CylinderGeometry(r2,r,1,n).rotateZ(-PI/2).toNonIndexed())
  mesh(c,tubes.get(key),x,y,z,len,1,1)
 }
 function stripe(c,x,y,z,length,dx,dz,width,height){box(c,x,y,z,length,height,width,dx,-dz)}
 function deck(c,xy,y,height,sign=1){
  let a=xy.map(([x,z])=>[x,y,z*sign]),b=xy.map(([x,z])=>[x,y+height,z*sign]);if(sign>0){a.reverse();b.reverse()}
  poly(c,...b);poly(c,...a.slice().reverse())
  for(let i=0;i<a.length;i++){let j=(i+1)%a.length;poly(c,a[i],a[j],b[j],b[i])}
 }
 function vent(x,y,z,n,len,d,rz=0){box(ink,x,y,z,len,.035,d,rz);for(let i=0;i<n;i++){let t=((i+.5)/n-.5)*len;box(metal,x+t,y+.03+t*Math.sin(rz),z,len/n*.45,.048,d*.89,-.28+rz)}}
 function engine(x,y,z,r){
  if(compact){shell(dark,[[x,y,z,r,r],[x+r*2,y,z,r,r]]);shell(lamp,[[x-r*.16,y,z,r*.68,r*.68],[x,y,z,r*.68,r*.68]]);return;}
  let last=[0,1]
  for(let [t,b,c] of [[.2,1.04,metal],[.36,1,coal],[.46,.98,ray],[.84,.93,dark],[1,.81,frost],[1.37,.94,metal],[1.55,.96,ink],[2.1,1.12,blue]]){
   cyl(c,x+r*(last[0]+t)/2,y,z,r*(t-last[0]),r*last[1],r*b,32);last=[t,b]
  }
  for(let i=0;i<20;i++){let a=i*TAU/20;box(i%5?blue:frost,x+.27*r,y+r*Math.cos(a),z+r*Math.sin(a),r*.74,r*.115,r*.22,0,0,a)}
  cyl(ink,x-.015*r,y,z,.04*r,r*.89)
  cyl(ray,x-.045*r,y,z,.04*r,r*.765)
  cyl(blue,x-.075*r,y,z,.04*r,r*.658)
  cyl(lamp,x-.115*r,y,z,.06*r,r*.547)
  lumens.push([x-.2*r,y,z,r]);plumes.push([x-.16*r,y,z,r])
 }
 // Armored central keel. The bright shell is broken into fitted pieces over a dark inner frame.
 shell(blue,[[-7.6,0,0,.56,1.06],[-5.8,0,0,1,1.45],[-2.8,0,0,1.11,1.57],[.9,0,0,.87,1.26],[4.6,.02,0,.52,.82],[7.2,.21,0,.36,.56],[8.75,.36,0,.1,.21]],metal,dark)
 shell(coal,[[-6,-.51,0,.35,1.01],[-3,-.63,0,.81,1.26],[.5,-.67,0,.53,.83],[4,-.4,0,.31,.48],[6.25,-.2,0,.09,.3]],blue,dark)
 shell(snow,[[-5.4,-1,0,.07,.9],[-3,-1.2,0,.3,.94],[.6,-.99,0,.22,.45],[2,-.78,0,.08,.36]],frost,metal)
 for(let s of [-1,1]){
  // Glacier-white, tapered bow with an open illuminated channel.
  let points=[[-3.4,1.42,1,.46],[-1.3,1.39,.94,.55],[.47,1.21,.81,.54],[.68,1.2,.8,.54],[3.58,.97,.63,.46],[4.02,.94,.59,.441],[6.5,.67,.42,.36],[7.78,.53,.39,.28],[8.68,.38,.22,.19],[9.15,.31,.072,.061]]
  for(let j=0;j<points.length-1;j++){
   const a=points[j],b=points[j+1],cut=.011;
   let c=[snow,cream,dark,snow,tint,snow,cream,blue,snow][j]
   let sections=[a,b].map(([x,z,h,w],i)=>[x+(i?-cut:cut),.045+.031*x,z*s,h,w,.5])
   shell(c,sections,c===tint?tint:c===dark?blue:c===blue?metal:frost,metal)
  }
  for(let j=0;j<18;j++){let x=-.65+j*.38;let z=1.91-.134*(x+.65);box(j%6===0?ray:ink,x,.074+x*.035,z*s,.3,.115,.064,0,.136*s)}
  for(let j=0;j<36;j++){
   let x=-2.6+j*.27,z=2.051-.115*(x+2.6);if(x<-.5)z-=.055
   let y=.315+x*.007
   box(j%7===0?lamp:j%3===0?metal:blue,x,y,z*s,.16,.046,.046,0,.11*s)
  }
  // Dark radiator fins and a sweeping, split outrigger bridge.
  deck(blue,[[-6,1],[-5.55,2.65],[-4.52,3.22],[-.1,2.25],[1.96,1.28]],-.32,.51,s)
  deck(frost,[[-5.77,1.4],[-5.25,2.56],[-4.2,2.9],[-2.74,2.3],[-2.31,1.33]],.1,.21,s)
  deck(snow,[[-2.14,1.4],[-3.35,2.97],[-2.18,3.03],[-.29,2.23],[1.92,1.3]],.16,.32,s)
  deck(cream,[[.04,1.95],[-1.95,3.1],[-1.16,3.12],[2.67,1.34],[1.9,1.23]],.18,.17,s)
  for(let j=0;j<11;j++){let x=-4.94+j*.187;box(dark,x,.35,s*1.96,.129,.15,.95,0,s*.21)}
  for(let j=0;j<3;j++)cyl(j===0?frost:coal,-4.9,.03+j*.18,s*2.34,4.1,.087)
  // Two long, independently armored drive housings.
  let pods=[[-7.56,3.36,.43,.51],[-6.9,3.26,.66,.66],[-5.88,3.23,.75,.71],[-5.57,3.21,.76,.72],[-3.62,3.07,.72,.69],[-3.26,3,.73,.66],[-2.76,2.97,.61,.63],[-1.15,2.7,.39,.51],[.51,2.29,.19,.26],[1.73,1.97,.06,.12]]
  for(let j=0;j<pods.length-1;j++){
   let c=[metal,coal,tint,cream,snow,dark,snow,frost,blue][j]
   shell(c,[pods[j],pods[j+1]].map(([x,z,h,w],i)=>[x+(i?-.011:.011),-.17,z*s,h,w,.52]),c===tint?c:c===snow?cream:c===cream?snow:blue,blue)
  }
  engine(-7.98,-.17,s*3.32,.572)
  engine(-7.85,.03,s*.73,.676)
  vent(-4.62,.588,s*3.14,8,1.22,.33,-.021)
  for(let j=0;j<4;j++)box(j===2?ray:dark,-4.49+j*.3,-.09,s*(3.882-j*.025),.23,.159,.074,0,.1*s)
  stripe(ink,-2.17,.315,s*2.91,1.34,-.142,-.154*s,.21,.055)
  stripe(tint,-2.17,.364,s*2.91,1.15,-.142,-.154*s,.087,.034)
  deck(blue,[[-6.18,3.41],[-7.91,4.53],[-7.41,4.57],[-4.52,3.41]],-.1,.17,s)
  deck(snow,[[-6.09,3.48],[-7.55,4.51],[-7.18,4.49],[-4.68,3.48]],.051,.07,s)
  // twin swept vertical stabilizers
  let fin=[[-6.96,.21,3.31],[-7.64,1.87,3.89],[-7.06,1.74,3.82],[-5.04,.32,3.31]]
  let a=fin.map(([x,y,z])=>[x,y,z*s]),b=fin.map(([x,y,z])=>[x,y,(z+.1)*s])
  poly(blue,...a);poly(blue,...b);for(let j=0;j<4;j++)poly(metal,a[j],b[j],b[(j+1)%4],a[(j+1)%4])
  for(let f of [0,.11])poly(snow,[-6.82,.56,s*(3.42+f)],[-7.35,1.62,s*(3.8+f)],[-7.11,1.55,s*(3.75+f)],[-5.81,.56,s*(3.42+f)])
  box(ray,-7.41,1.852,s*3.927,.4,.035,.092,-.14)
  // Rear heat exchanger banks
  for(let j=0;j<11;j++){
   let x=-7.43+j*.213;box(j===3?ray:metal,x,.17,1.313*s,.123,.83,.44)
   box(dark,x,.97,s*.74,.17,.126,.56)
  }
  // Deep seams, ports, serial lights and the recess under the shoulder.
  for(let j=0;j<38;j++){
   let x=-6.6+rnd()*5,y=(rnd()-.5)*.73,z=1.41+rnd()*.48
   box([metal,dark,blue,coal][j%4],x,y,z*s,.06+rnd()*.39,.11+rnd()*.21,.19)
  }
  shell(metal,[[-6.7,.48,.92*s,.16,.27],[-4.26,.73,1.25*s,.42,.54],[-2.39,.67,1.52*s,.39,.42],[-1.26,.43,1.4*s,.16,.26]],frost)
  for(let i=0;i<8;i++)box(i%4===0?lamp:ray,-4.62+i*.26,.84,s*(1.813+.03*i),.155,.053,.036)
  for(let i=0;i<6;i++)box(blue,1.53+i*.22,.805-.008*i,s*(1.1-.022*i),.142,.034,.25,0,s*.14)
  cyl(dark,-6.4,.49,2.63*s,1.8,.13);cyl(frost,-7.9,.49,2.63*s,1.24,.054)
 }
 // Central spine and observation deck
 shell(dark,[[-7.12,.35,0,.5,.61],[-5.5,.75,0,.58,1.09],[-3.94,.85,0,.59,1.22],[-1.45,.86,0,.5,1.04],[1.87,.7,0,.26,.71],[4.4,.53,0,.14,.45]],metal)
 shell(snow,[[-6.12,.91,0,.22,.7],[-5.1,1.22,0,.35,.88],[-3.67,1.25,0,.46,.92],[-2.21,1.25,0,.29,.81],[-1.14,1.16,0,.19,.58]],frost)
 shell(blue,[[-4.54,1.62,0,.12,.76],[-3.92,1.75,0,.28,.91],[-2.76,1.75,0,.26,.8],[-2.16,1.56,0,.12,.59]],dark)
 shell(ray,[[-4.42,1.84,0,.035,.79],[-3.79,1.86,0,.053,.92],[-2.85,1.84,0,.048,.83],[-2.39,1.71,0,.027,.68]])
 shell(cream,[[-4.91,1.87,0,.12,.73],[-4.07,2,0,.112,.99],[-2.68,1.98,0,.061,.87],[-2.41,1.87,0,.024,.66]],frost)
 for(let s of [-1,1]){
  for(let i=0;i<8;i++)box(blue,-4.26+i*.24,1.8,s*.855,.041,.22,.094)
  for(let j=0;j<5;j++){let x=-4.63+j*.4;box(j===3?tint:blue,x,2.12,s*.405,.302,.043,.43)}
  box(snow,-3.91,2.37,.45*s,.118,.55,.129);box(lamp,-3.91,2.66,.45*s,.075,.05,.063)
 }
 for(let j=0;j<8;j++){
  let x=-1.21+j*.64,z=.92-j*.049,y=1.24-j*.069
  shell(j===4?metal:snow,[[x,y,0,.17,z],[x+.604,y-.064,0,.168,z-.045]],frost)
  if(j<3||j===5)vent(x+.28,y+.15,0,5,.46,z*.82,-.102)
 }
 shell(ink,[[3.78,.646,0,.086,.57],[6.23,.59,0,.123,.41],[8.62,.53,0,.058,.195]])
 for(let j=0;j<14;j++){
  let x=3.89+j*.326;box(j%4===3?blue:ray,x,.762-j*.009,0,.28,.044,.3-j*.013,-.027)
 }
 // Etched registration on the outer pod panels. Built as geometry, included in GLB.
 const alphabet={S:['111','100','111','001','111'],0:['111','101','101','101','111'],7:['111','001','010','010','010']}
 for(let s of [-1,1]){
  function pod(x,y,c,a,b){box(c,x,y,(3.932-.087*(x+5.57))*s,a,b,.026,0,.087*s)}
  let I=0
  for(let letter of 'S07'){
   alphabet[letter].forEach((row,i)=>Array.from(row).forEach((ch,j)=>{
    if(ch==='1')pod(-5.018+(I+j)*.059*s,-.125-i*.063,blue,.061,.066)
   }));I+=4
  }
  for(let j=0;j<5;j++)pod(-5.47+j*.098,.178,j===0?tint:blue,.066,.047)
  for(let j=0;j<7;j++)pod(-3.94+j*.064,-.386,j===0?tint:blue,.041,.17)
  for(let j=0;j<7;j++){
   const x=1.07+j*.346,z=(1.73-(x-.68)*.107)*s,y=.025+x*.026
   box(j%4===0?frost:blue,x,y,z,.32,.086,.065,0,s*.107)
   if(j%2===0)box(ray,x+.016,y,z+.04*s,.18,.021,.017,0,s*.107)
  }
  for(let j=0;j<6;j++){
   let x=4.48+j*.291,z=(1.325-(x-4.02)*.132)*s
   box(dark,x,.17,z,.266,.104,.08,0,s*.132)
   box(j%3?metal:lamp,x,.192,z+s*.046,.199,.034,.014,0,s*.132)
  }
  for(let j=0;j<12;j++){
   let x=-2.89+j*.221
   box(j%3?metal:coal,x,1.07-j*.017,(1.44-j*.027)*s,.174,.05,.092,0,.12*s)
  }
  for(let j=0;j<7;j++){
   let x=-1.79+j*.349
   box(j%3?dark:frost,x,-.32,(1.955-.09*(x+1.79))*s,.302,.107,.052,0,s*.09)
  }
 }
 const groups=[]
 for(let [key,a] of bins){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.computeVertexNormals()
  const m=colors[key]?new T.MeshBasicMaterial({color:colors[key],side:T.DoubleSide}):new T.MeshStandardMaterial({color:key,side:T.DoubleSide,roughness:(key===snow||key===cream)?.57:.49,metalness:.21,flatShading:true})
  const o=new T.Mesh(g,m);o.name=colors[key]?'Signal-'+key:'Hull-'+key.toString(16);ship.add(o);groups.push(o)
 }
 return {ship,groups,lumens,plumes}
}
window.StarCruiser={build,version:'S07.1'}
})()
