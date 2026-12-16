"""Create a new stand-alone HTML from the frozen v0.9.14-4 with the S07.2 layer.
For an already integrated game, refresh ONLY the marked asset blocks.
"""
from pathlib import Path
import argparse,hashlib
d=Path(__file__).resolve().parent
base=d/'../../archive/network-v0.9.14-4-2026-12-11.html'
def read(name):return (d/name).read_text()
def assets():
    vendor=read('vendor/three.r160.min.js')
    js='\n'.join('<script>\n'+s+'\n</script>' for s in (vendor,read('hull.js'),read('tactical.js')))
    return {'assets':('<!--','-->',read('flight.html')+'\n<!--\n'+read('vendor/THREE-LICENSE.txt')+'\n-->\n'+js),
      'flight':('/*','*/',read('flight.js'))}
def refresh(src):
    for name,(a,b,value) in assets().items():
        start=f'{a} S07 {name} BEGIN {b}'
        end=f'{a} S07 {name} END {b}'
        assert src.count(start)==src.count(end)==1
        src=src.split(start)[0]+start+'\n'+value+'\n'+end+src.split(end)[1]
    return src
def build():
    assert hashlib.sha256(base.read_bytes()).hexdigest()=='47e1800f584ed35afa304048f06e4af7754f2f008e1aec6932a8543d61d66e6f'
    src=base.read_text()
    def change(old,new):
        nonlocal src
        if src.count(old)!=1:raise ValueError(old)
        src=src.replace(old,new)
    def before(old,prefix):change(old,prefix+'\n'+old)
    change('v0.9.14-4</title>', 'v0.9.14-5</title>')
    change('v0.9.14-4 · 2026-12-11 · 基线 archive/network-v0.9.14-3-2026-12-11.html','v0.9.14-5 · 2026-12-15 · 基线 archive/network-v0.9.14-4-2026-12-11.html')
    before('<script>\n"use strict";','<!-- S07 assets BEGIN --><!-- S07 assets END -->')
    before('function drawHull(px,py,pz,bs,k,str,sp,col,alpha,sx,sy,noFlame){','/* S07 flight BEGIN *//* S07 flight END */')
    before('    battle.camYaw-=dx*0.0045;', '    if(S07Flight.tracking){S07Flight.orbit(dx,dy);return;}')
    before('    battle.camDist=clamp(battle.camDist*Math.exp(e.deltaY*0.0012),30,2400);','    if(S07Flight.tracking){S07Flight.wheel(e.deltaY);return;}')
    change('x-=(battle.tx||0); y-=(battle.ty||0); z-=(battle.tz||0);','''x-=(battle.tx||0); y-=(battle.ty||0); z-=(battle.tz||0);
  if(S07Flight.tracking)[x,y,z]=S07Flight.local(x,y,z);''')
    change('if(rl<0.2){ rx=1; ry=0; rz=0; }','if(rl<(S07Flight.classic?0.2:1e-6)){ rx=1; ry=0; rz=0; }')
    start=src.index('      const nv=(nxtS.u&&nxtS.u[i])||null;')
    code=src[start:src.index('      drawShip3D(u[0]',start)]
    change(code,'      const fwd=s07Heading(i,atk);\n')
    before('  // 背景星（真三维，转视角会有视差）','  function s07Heading(i,atk){\n'+code+'''      if(!S07Flight.classic&&i1===i0&&i0>0){
        const p=tr[i0-1].u[i],q=curS.u[i];
        if(p&&q&&Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])>.01)
          return [q[0]-p[0],q[1]-p[1],q[2]-p[2]];
      }
      return fwd;
  }
  S07Flight.prepare(U,s07Heading,r,COLA);''')
    change('  if(U){\n    let gx=0','  if(U&&!S07Flight.tracking){\n    let gx=0')
    before('  // 黄道面：同心圈 + 辐条，给空间一个"地面"','  if(!S07Flight.tracking){')
    before('  if(nebula){\n    ctx.globalAlpha=0.26;', '  }')
    before('    // 瞄准线：让"有意图"这件事可见','    if(!S07Flight.tracking){')
    before('  // 战舰：按深度排序，远的先画','  }')
    change('      const sz=clamp(p.s*3.4,7,30);','      const sz=S07Flight.tracking?30:S07Flight.classic?clamp(p.s*3.4,7,30):clamp(p.s*4.5,10,31);')
    before('      const wx=px+(f[0]*(lf+jx)', '      // S07 offsets are visual only. Leave the centreline clear behind the flagship.')
    change('      const jx=Math.sin(ph)*amp;', '      const jx=Math.sin(ph)*amp-(S07Flight.classic?0:G===FORM[0]&&j===1?1.4:j*.19);')
    change('      const jy=Math.sin(ph*1.31+1.7)*amp;', '      const jy=Math.sin(ph*1.31+1.7)*amp+(S07Flight.classic?0:G===FORM[0]&&j===1?-.95:lr*.18);')
    change('      const jz=Math.sin(ph*0.87+3.1)*amp;', '      const jz=Math.sin(ph*0.87+3.1)*amp+(S07Flight.classic?0:G===FORM[0]&&j===1?1.1:lu*.3);')
    change('      const amp=1.5;','      const amp=S07Flight.classic?1.5:(G===FORM[0]&&j===0?0:.18);')
    before('      const p=drawHull(wx,wy,wz,bb,size,1.25,1.1,col,alpha*(isFlag?1:0.9),sx,sy,!isFlag);',
      '      if(!S07Flight.classic){S07Flight.queue(wx,wy,wz,bb,size,1.25,1.1,col,alpha,sx,sy,!isFlag,i,hp);continue;}')
    change('ctx.fillStyle="rgba(127,220,255,.6)"; ctx.textAlign="right";','ctx.fillStyle=S07Flight.classic?"rgba(127,220,255,.6)":rgba(CIA,.88); ctx.textAlign="right";')
    change('ctx.fillStyle="rgba(255,179,71,.6)"; ctx.textAlign="left";','ctx.fillStyle=S07Flight.classic?"rgba(255,179,71,.6)":rgba(CIB,.88); ctx.textAlign="left";')
    before('  // 击毁\n  if(cur){','  if(U)S07Flight.flush();')
    before('  // 双方标签（只看星系时不需要）','  if(S07Flight.tracking)return;')
    before('if(Q.get("bplay")){','''if(Q.get("shot")==="s07"){
  $("bt-spd").value=415;btSetSpeed(415);
}
$("bt-play").addEventListener("click",()=>{
  if(battle&&battle.playing&&battle.frame>=battle.res.trace.length-1)battle.frame=0;
});''')
    change('if(document.activeElement!==sl) sl.value=f;', 'if(battle.playing||document.activeElement!==sl) sl.value=f;')
    return refresh(src)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('mode',choices=['game','demo','refresh'])
    p.add_argument('out',type=Path)
    a=p.parse_args()
    src=refresh(read('../../network.html')) if a.mode=='refresh' else build()
    if a.mode=='demo':
        src=src.replace('</head>',"""<script>if(!location.search)location.replace(location.pathname+'?seed=6&t=2500&bt=8&ship=10&camera=follow&shot=s07&bplay=1')</script></head>""",1)
    with a.out.open('x',encoding='utf8') as f:f.write(src)
