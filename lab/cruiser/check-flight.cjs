// Offline regression. node lab/cruiser/check-flight.cjs [game.html] [demo.html]
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const url=p=>pathToFileURL(path.resolve(p)).href
const base=url(path.join(__dirname,'../../archive/network-v0.9.14-4-2026-12-11.html'))
const game=url(process.argv[2]||path.join(__dirname,'../../network.html'))
const demo=process.argv[3]?url(process.argv[3]):null
async function check(){
  const b=await chromium.launch({channel:'chrome',args:['--disable-background-networking']})
  try{
    const p=await b.newPage({viewport:{width:1440,height:900}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,180))})
    await p.route('http**/*',r=>r.abort())
    const read=()=>p.evaluate(()=>window.S07Flight.stats())
    const ok=async()=>{
      assert.equal(await p.evaluate(()=>window.__ERR),undefined)
      assert.deepEqual(errors,[])
    }
    let digest
    for(let file of [base,game]){
      await p.goto(file+'?selftest=1',{timeout:90000})
      const out=(await p.locator('#diag').textContent()).replace(/[\d.]+ms/g,'ms')
      const hashes=[...out.matchAll(/chk=([a-f0-9]+)/g)].map(a=>a[1])
      assert.equal(hashes.length,8);assert.match(out,/frames=\d+ OK/)
      console.log(hashes.join(' '),out.split('\n').at(-1))
      if(digest)assert.equal(out,digest)
      digest=out
    }
    p.setDefaultTimeout(14000)
    const sample='?seed=6&t=2500&bt=8&ship=10'
    await p.goto(game+sample+'&camera=follow')
    await p.waitForFunction(()=>window.S07Flight?.stats().hi>0)
    const start=await read()
    assert.equal(start.mode,'webgl');assert(start.follow);assert.equal(start.id,10)
    assert.equal(start.frame,8)
    console.log('initial',start.team,start.hi,start.mid)
    await p.mouse.move(640,360);await p.mouse.down();await p.mouse.move(718,440);await p.mouse.up()
    await p.mouse.wheel(0,-160)
    await p.waitForFunction(()=>S07Flight.stats().zoom>1)
    assert.notEqual((await read()).yaw,start.yaw)
    await p.mouse.dblclick(750,480)
    await p.waitForFunction(()=>S07Flight.stats().zoom===1)
    await p.click('#s07-next')
    await p.waitForFunction(()=>S07Flight.stats().id===11)
    await p.click('#s07-prev')
    await p.waitForFunction(()=>S07Flight.stats().id===10)
    await p.click('#s07-wide')
    await p.waitForFunction(()=>!S07Flight.stats().follow)
    await p.waitForTimeout(520)
    const wide=await read()
    assert.equal(wide.frame,8)
    const flag=wide.flags.find(a=>a.id<8&&a.x>35&&a.x<1350&&a.y>110&&a.y<760)
    assert(flag);await p.mouse.dblclick(flag.x,flag.y)
    await p.waitForFunction(()=>S07Flight.stats().follow)
    assert.notEqual((await read()).team,start.team)
    await ok()
    console.log('view, orbit, zoom, reset, switched factions OK')
    await p.goto(game+sample+'&camera=follow&ships=2')
    await p.waitForFunction(()=>S07Flight.stats().hi>0)
    await p.click('#bt-play')
    console.log('dense playback',await p.evaluate(async()=>{
      let stamps=[]
      for(let i=0;i<91;i++)stamps.push(await new Promise(requestAnimationFrame))
      return {frame:S07Flight.stats().frame,msPerFrame:(stamps[90]-stamps[0])/90}
    }))
    await ok()
    await p.goto(game+sample+'&camera=follow&gpu=off')
    await p.waitForFunction(()=>S07Flight.stats().mode==='canvas')
    await ok()
    await p.goto(game+sample+'&hull=classic')
    await p.waitForTimeout(330)
    assert.equal(await p.locator('#s07-flight').isVisible(),false);await ok()
    console.log('fallback and classic OK')
    await p.goto(demo||game+sample+'&camera=follow&shot=s07&bplay=1')
    await p.waitForFunction(()=>S07Flight.stats().frame>8.1)
    assert.equal((await read()).mode,'webgl')
    await p.click('#bt-play')
    await p.evaluate(()=>{
      const el=document.getElementById('bt-scrub')
      el.value=0;el.dispatchEvent(new Event('input'))
      const sp=document.getElementById('bt-spd')
      sp.value=667;sp.dispatchEvent(new Event('input'))
    })
    await p.click('#bt-play')
    const full=await p.evaluate(async()=>{
      const el=document.getElementById('bt-scrub')
      const ids=new Set(),frames=new Set(),times=[]
      const until=performance.now()+28000
      while(performance.now()<until){
        times.push(await new Promise(requestAnimationFrame))
        const s=S07Flight.stats()
        ids.add(s.id);frames.add(Math.floor(s.frame))
        if(s.frame>=Number(el.max))break
      }
      return {max:+el.max,end:S07Flight.stats().frame,ids:[...ids],ticks:frames.size,samples:times.length,mean:(times.at(-1)-times[0])/(times.length-1)}
    })
    console.log('replay',full)
    assert.equal(full.end,full.max);await ok()
    await p.click('#bt-play')
    await p.waitForFunction(()=>S07Flight.stats().frame<4)
    await p.click('#bt-close')
    await p.waitForFunction(()=>!document.body.classList.contains('battle'))
    await ok()
    await p.goto(game+'?sys=1&skip=1')
    await p.waitForSelector('body.sysview');await p.waitForTimeout(500);await ok()
    console.log('restart, exit and system view OK')
  }finally{await b.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
