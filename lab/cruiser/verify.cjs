// Usage: node verify.cjs path/to/fresh-battle-copy.html [evidence-folder] . Requires Playwright and Chrome.
const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict')
const {pathToFileURL}=require('url')
const original=path.resolve(__dirname,'../../archive/network-v0.9.14-4-2026-12-11.html'),candidate=path.resolve(process.argv[2])
const url=f=>pathToFileURL(f).href
async function check(){
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{
  const p=await b.newPage({viewport:{width:1440,height:900}})
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,120))});await p.route('http**/*',r=>r.abort())
  let baseline=null
  for(let [file,opt,name] of [[original,'','original'],[candidate,'','fallback'],[candidate,'&hull=s07','s07']]){
   await p.goto(url(file)+'?selftest=1'+opt,{timeout:90000})
   const out=await p.locator('#diag').textContent()
   const normalized=out.replace(/[\d.]+ms/g,'ms')
   const hashes=[...out.matchAll(/chk=([a-f0-9]+)/g)].map(a=>a[1])
   console.log(name,hashes.join(' '),out.split('\n').at(-1))
   assert.equal(hashes.length,8);assert.match(out,/frames=\d+ OK/)
   if(baseline)assert.equal(normalized,baseline);else baseline=normalized
   await p.goto(url(file)+'?seed=6&t=2500&bt=16'+opt)
   await p.waitForTimeout(950)
   assert.equal(await p.evaluate(()=>window.__ERR),undefined)
   const stats=await p.evaluate(()=>({t:window.__DBG.T,frame:Number(document.getElementById('bt-scrub').value),available:!!window.S07Tactical,enabled:document.getElementById('s07-toggle')?.getAttribute('aria-pressed')==='true'}))
   assert.equal(stats.frame,16);assert.equal(stats.t,2500);assert.equal(stats.available,name!=='original');assert.equal(stats.enabled,name==='s07')
   if(process.argv[3])await p.screenshot({path:path.resolve(process.argv[3],name+'.png')})
   if(name!=='original'){
    await p.click('#s07-toggle');await p.waitForTimeout(120)
    assert.equal(await p.locator('#s07-toggle').getAttribute('aria-pressed'),String(name!=='s07'))
    assert.equal(await p.locator('#bt-scrub').inputValue(),'16')
    await p.click('#s07-toggle')
   }
   await p.mouse.move(700,420);await p.mouse.wheel(0,-390);await p.waitForTimeout(200)
   assert.equal(await p.evaluate(()=>window.__ERR),undefined)
  }
  await p.goto(url(candidate))
  await p.waitForSelector('#s07-toggle',{state:'visible'})
  assert.equal(await p.locator('#s07-toggle').getAttribute('aria-pressed'),'true')
  assert.equal(await p.evaluate(()=>window.__ERR),undefined);assert.deepEqual(errors,[]);console.log('OK')
 }finally{await b.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
