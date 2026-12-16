"""Offline packaging. Outputs are always new files, never the original network.html."""
from pathlib import Path
import re,sys,hashlib,argparse
d=Path(__file__).resolve().parent
def read(n):return (d/n).read_text()
def pack():
 return re.sub(r'<script src="(.*?)"></script>',lambda m:'<script>\n'+read(m[1])+'\n</script>',read('index.html')).replace('</body>','<!--\n'+read('vendor/THREE-LICENSE.txt')+'\n--></body>')
def candidate(src):
 if 'S07Tactical' in src:raise ValueError('Already contains adapter')
 mark='function drawHull(px,py,pz,bs,k,str,sp,col,alpha,sx,sy,noFlame){'
 if src.count(mark)!=1:raise ValueError('drawHull signature changed. Review adapter first.')
 # Only route the visual function. Unrecognized values retain the original art.
 wrapper=read('tactical.js')+"""
let S07Enabled=Q.get('hull')==='s07'
const s07Button=document.createElement('button')
s07Button.id='s07-toggle'
function syncHullLabel(){
 s07Button.textContent=S07Enabled?'样舰 · 切回原版':'原版 · 切换溯光'
 s07Button.setAttribute('aria-pressed',String(S07Enabled))
}
s07Button.onclick=()=>{S07Enabled=!S07Enabled;syncHullLabel()}
syncHullLabel()
document.body.appendChild(s07Button)

const S07Renderer=S07Tactical.create(()=>({ctx,camDist:battle.camDist,camYaw:battle.camYaw,camPitch:battle.camPitch,tx:battle.tx||0,ty:battle.ty||0,tz:battle.tz||0,focal:battleFocal,W,H}))
"""+mark+"""
 if(S07Enabled)return S07Renderer(px,py,pz,bs,k,str,sp,col,alpha,sx,sy,noFlame)
"""
 return src.replace(mark,wrapper).replace('</head>',"""<!-- 仅供对照的本地改编版。原作 JrYu-git，CC BY-NC-SA 4.0。 -->
<style>
#s07-toggle{display:none;position:fixed;top:22px;right:24px;z-index:100;cursor:pointer;color:#abeaff;border:1px solid #8bd2ee77;border-radius:5px;background:#061524de;padding:10px 16px;letter-spacing:.09em}
body.battle:not(.sysview) #s07-toggle{display:block}
</style>
<script>if(!location.search)location.replace(location.pathname+'?t=2500&seed=6&bt=16&hull=s07')</script></head>""")
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('mode',choices=['viewer','battle']);p.add_argument('out',type=Path)
 a=p.parse_args()
 src=(d/'../../archive/network-v0.9.14-4-2026-12-11.html').resolve()
 if a.mode=='battle':
  if hashlib.sha256(src.read_bytes()).hexdigest()!='47e1800f584ed35afa304048f06e4af7754f2f008e1aec6932a8543d61d66e6f':sys.exit('Different game revision. Check baseline before adapting.')
  body=candidate(src.read_text())
 else: body=pack()
 with a.out.open('x',encoding='utf8') as f:f.write(body)
