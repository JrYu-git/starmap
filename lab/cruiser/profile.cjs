// Paused frame 16. Time the game's synchronous animation callback including draw submission.
// Does not measure GPU completion or guarantee any particular frame rate.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
async function profile(){
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  await page.route('http**/*',r=>r.abort())
  await page.addInitScript(()=>{
   const next=window.requestAnimationFrame.bind(window)
   window.costs=null
   window.requestAnimationFrame=cb=>next(t=>{
    if(!window.costs||cb.name!=='frame')return cb(t)
    const begin=performance.now()
    cb(t)
    window.costs.push(performance.now()-begin)
   })
  })
  await page.goto(pathToFileURL(process.argv[2]).href+'?seed=6&t=2500&bt=16')
  const btn=page.locator('#s07-toggle')
  await btn.waitFor({state:'visible'})
  const samples=[[],[]]
  for(const mode of [0,1,1,0]){
   if((await btn.getAttribute('aria-pressed')==='true')!==!!mode)await btn.click()
   await page.evaluate(()=>{window.costs=[]})
   await page.waitForFunction(()=>window.costs.length>=150,null,{timeout:30000})
   samples[mode].push(...await page.evaluate(()=>window.costs.slice(30,150)))
   assert.equal(await page.locator('#bt-scrub').inputValue(),'16')
  }
  for(const [i,s] of samples.entries()){
   s.sort((a,b)=>a-b)
   console.log(i?'S07':'original',s.length,'samples, callback ms, median',s[119].toFixed(2),'p95',s[227].toFixed(2))
  }
 }finally{await browser.close()}
}
profile().catch(e=>{console.error(e);process.exitCode=1})
