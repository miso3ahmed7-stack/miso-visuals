// films the robot of src/components/site/guide-scene.ts on transparency: needs bot.html with a 480 px canvas#c and a bundle that puts makeActor on window
const {chromium}=require('playwright'),fs=require('fs');
const C={idle:{pose:'idle',yaw:-.12},wave:{pose:'wave',talking:true},vibe:{pose:'vibe'},left:{pose:'point',dirX:-1,dirY:.22,lookX:-.9,lookY:-.3,talking:true},right:{pose:'point',dirX:1,dirY:.25,lookX:.9,lookY:-.2,talking:true},down:{pose:'point',dirX:-.35,dirY:-.95,lookX:-.15,lookY:.55},
jump:{pose:'jump',air:.8},pushr:{pose:'push',yaw:1.35,speed:1.15,effort:.45,lookX:.9},pushl:{pose:'push',yaw:-1.35,speed:1.15,effort:.45,lookX:-.9},runr:{pose:'run',yaw:1.2,speed:3},runl:{pose:'run',yaw:-1.2,speed:3}};
(async()=>{const want=process.argv.slice(2),b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const names=Object.keys(C).filter(k=>!want.length||want.includes(k));
await Promise.all([0,1,2,3].map(async w=>{for(const n of names.filter((_,i)=>i%4===w)){
const p=await b.newPage({viewport:{width:480,height:480},deviceScaleFactor:2});p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('file://'+__dirname+'/bot.html');
await p.evaluate(()=>{let s=7;Math.random=()=>(s=(s*16807)%2147483647)/2147483647;window.a=makeActor(document.querySelector('#c'));window.T=3000});
fs.mkdirSync('raw/'+n,{recursive:true});const N=n==='jump'?10:/run|push/.test(n)?60:130;
for(let i=-48;i<N;i++){const d=await p.evaluate(([f,save])=>{const base={yaw:0,dirX:0,dirY:0,speed:0,effort:0,air:0,sway:0,lookX:0,lookY:0,talking:false};for(let k=0;k<2;k++){T+=1000/48;a.draw({...base,...f,now:T,dt:1/48})}if(!save)return null;const c=document.createElement('canvas');c.width=c.height=480;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(document.querySelector('#c'),0,0,480,480);return c.toDataURL('image/png').slice(22)},[C[n],i>=0]);
if(d)fs.writeFileSync(`raw/${n}/${String(i).padStart(3,'0')}.png`,Buffer.from(d,'base64'))}
console.log(n);await p.close()}}));await b.close()})()
