const {chromium}=require('playwright');const fs=require('fs');(async()=>{const [,,a=0,b=96,step=1]=process.argv.map(Number);const O=__dirname+'/desk';fs.mkdirSync(O,{recursive:true});
const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const c=await br.newContext({viewport:{width:390,height:844},deviceScaleFactor:1080/390}),p=await c.newPage();p.setDefaultTimeout(120000);p.on('pageerror',e=>console.log('ERR',e.message));
await p.addInitScript(()=>{const real=performance.now.bind(performance);window.__t=0;performance.now=()=>window.__t?window.__t:real()});
await p.goto('http://localhost:3600/');await p.addStyleTag({content:'.nav,.hud,.guide,.mark,.atmosphere,.desk ol,.motion-hint{display:none!important}.desk .pin::after{display:none!important}'});await p.waitForTimeout(3000);
const set=k=>p.evaluate(k=>{const e=document.querySelector('.desk');scrollTo({top:e.getBoundingClientRect().top+scrollY+(e.offsetHeight-innerHeight)*k,behavior:'instant'})},k);
await set(.05);await p.waitForTimeout(6000);
for(let i=a;i<b;i+=step){const f=i/95*6;/* film position -> scroll position */const k=f<5?Math.max(0,(f-.1)/.98):5+(f-5)*.9;await p.evaluate(t=>{window.__t=t},20000+i*75);await set(Math.min(1,k/5.9));await p.waitForFunction(()=>1);await p.waitForTimeout(i===a?5000:2600);await p.screenshot({path:`${O}/${String(i+1).padStart(2,'0')}.png`,timeout:120000})}
await br.close()})()
