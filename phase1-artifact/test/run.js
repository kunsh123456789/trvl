// Drives the real page at phone width against stand-ins for Claude's database and asset storage.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium,devices}=require('playwright'),piexif=require('piexifjs'),exifr=require('exifr');
const root=path.join(__dirname,'..'),site=path.join(root,'site'),part=process.argv[2]||'',out=path.join(__dirname,'out',part);fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',csv:'text/csv'};
const DB=new Map(),BLOB=new Map();let mode={db:true,assets:true,fail:''},n=0,uploads=0;
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);
  if(u.startsWith('/_blob/')){const b=BLOB.get(u.slice(7));r.writeHead(b?200:404,{'content-type':'image/jpeg'});return r.end(b)}
  const f=path.join(site,u==='/'?'index.html':u);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}
  r.writeHead(200,{'content-type':types[f.split('.').pop()]});r.end(fs.readFileSync(f))}).listen(0);
let pass=0,bad=0;const ok=(c,m)=>{c?pass++:bad++;console.log(c?'  ok  ':' FAIL ',m)};
function seed(){DB.clear();BLOB.clear();for(const {files,...d} of require('../tools/demo-records.json')){const {id,...r}=d;
  r.photos=files.map(([f,date])=>{for(const s of ['','-thumb'])BLOB.set(f+s,fs.readFileSync(`${root}/tools/demo/${f}${s}.jpg`));return{key:f,full:f,thumb:f+'-thumb',w:1200,h:1500,date}});
  DB.set(id,{...r,demo:true,source:'map',createdAt:1,updatedAt:1})}}
const dms=v=>{v=Math.abs(v);const d=Math.floor(v),m=Math.floor((v-d)*60),s=Math.round(((v-d)*60-m)*60*10000);return[[d,1],[m,1],[s,10000]]};
function jpg(name,src,{lat,lng,date}={}){let s=fs.readFileSync(`${root}/tools/demo/${src}.jpg`).toString('binary');const e={'0th':{271:'TestPhone'},Exif:{},GPS:{}};
  if(date)e.Exif[36867]=date;if(lat!=null)e.GPS={1:lat<0?'S':'N',2:dms(lat),3:lng<0?'W':'E',4:dms(lng)};
  const f=`${out}/${name}`;fs.writeFileSync(f,Buffer.from(piexif.insert(piexif.dump(e),s),'binary'));return f}
const mock=()=>{let subs=[];window.__sync=()=>subs.forEach(f=>f());const call=async(...a)=>{const r=await window.__srv(...a);if(r&&r.code)throw r;return r};
  const fz=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(fz);Object.freeze(o)}return o};
  const db={collection:()=>({onSnapshot(cb){const f=async()=>{const d=await call('list');cb({docs:d.map(([id,x])=>({id,exists:true,data:()=>fz(x)})),metadata:{fromCache:false}})};subs.push(f);f();return()=>{}}}),
    doc:p=>({async set(x){await call('set',p.split('/')[1],x);window.__sync()},async delete(){await call('del',p.split('/')[1]);window.__sync()}})};
  const assets={async upload(b){const u=await new Promise(k=>{const r=new FileReader;r.onload=()=>k(r.result);r.readAsDataURL(b)});return{id:await call('up',u.split(',')[1])}},async delete(id){await call('rm',id)}};
  window.claude={use:async k=>{const m=await window.__srv('mode');return k==='db'?(m.db?db:null):(m.assets?assets:null)}}};
(async()=>{
const b=await chromium.launch(),url=`http://localhost:${srv.address().port}/`;
async function open(hash='',viewport){const c=await b.newContext({...devices['iPhone 13'],defaultBrowserType:undefined,deviceScaleFactor:1,viewport:viewport||{width:390,height:760}});const p=await c.newPage();p.setDefaultTimeout(8000);p.errs=[];
  p.on('pageerror',e=>p.errs.push(e.message));p.on('console',m=>m.type()==='error'&&!/404|ERR_/.test(m.text())&&p.errs.push(m.text()));
  await p.exposeFunction('__srv',async(op,a,x)=>{if(op==='mode')return mode;if(mode.fail&&op!=='list')return{code:mode.fail};if(op==='list')return[...DB];if(op==='set')DB.set(a,x);if(op==='del')DB.delete(a);if(op==='rm')BLOB.delete(a);if(op==='up'){uploads++;const id='asset'+ ++n;BLOB.set(id,Buffer.from(a,'base64'));return id}return null});
  await p.addInitScript(mock);await p.goto(url+hash);await p.waitForFunction(()=>!/Loading/.test(document.querySelector('#tally').textContent));await p.waitForTimeout(1800);return p}
const shot=(p,k)=>p.screenshot({path:`${out}/${k}.png`}),wide=p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('#page p,#page h1,#page button,#page input,#page a')].every(e=>{const b=e.getBoundingClientRect();return b.left>=-9&&b.right<=innerWidth+9}));
const files=async(p,btn,f)=>{await p.click('#add');const[ch]=await Promise.all([p.waitForEvent('filechooser'),p.click(btn)]);await ch.setFiles(f)};
let p;if(!part||part==='look'){seed();p=await open();
console.log('Map');ok(/5 mementos in 5 countries/.test(await p.textContent('#tally')),'tally');ok(await p.isVisible('.note.demo'),'demo is labelled on the map');await shot(p,'01-map');
const spot=()=>p.evaluate(()=>[...document.querySelectorAll('.pin')].filter(x=>!x.hidden).map(x=>x.style.transform).join());
let s0=await spot();await p.mouse.move(200,560);await p.mouse.down();await p.mouse.move(120,520,{steps:6});await p.mouse.up();await p.waitForTimeout(700);ok(s0!==await spot(),'drag turns the globe');await shot(p,'02-turned');
for(let i=0;i<3;i++){await p.click('#zoom-out');await p.waitForTimeout(350)}const few=await p.locator('.pin').count();ok(few<5&&await p.locator('.pin.many').count()>0,`pins group when zoomed out (${few})`);await shot(p,'03-grouped');
await p.locator('.pin.many:visible').first().dispatchEvent('click');await p.waitForTimeout(1600);ok(await p.locator('.pin').count()>few,'tapping a group opens it up');await shot(p,'04-ungrouped');
console.log('Memento page');await p.goto(url+'#m-demo-zermatt');await p.waitForTimeout(900);await shot(p,'05-memento');ok(await p.isVisible('.demo-tag'),'demo label');ok(await wide(p),'no sideways scroll');
const tn=await p.locator('.tn').boundingBox();await p.mouse.move(tn.x+tn.width/2,tn.y+200);await p.mouse.down();await p.mouse.move(tn.x+tn.width*.2,tn.y+200,{steps:4});await p.mouse.up();ok(Math.abs(await p.getAttribute('.tn','aria-valuenow')-20)<3,'slider follows the finger');
await p.locator('.acts').scrollIntoViewIfNeeded();await shot(p,'06-memento-low');
await p.goto(url+'#passport');await p.waitForTimeout(500);await shot(p,'07-passport');ok(await p.locator('.stamps li').count()===5,'a stamp each');ok(await wide(p),'no sideways scroll');await p.evaluate(()=>document.querySelector('#page').scrollTo(0,9999));await shot(p,'08-passport-low');
ok(!p.errs.length,'no script errors '+p.errs)}
if(!part||part==='edit'){seed();p=await open();console.log('Add with GPS');const gps=jpg('gps.jpg','lisbon',{lat:35.0116,lng:135.7681,date:'2019:04:03 09:15:00'});
await files(p,'#add-one',gps);await p.waitForSelector('#f-title');await p.waitForTimeout(300);ok(await p.inputValue('#f-date')==='2019-04-03','date read from the photo');const pl=await p.textContent('.spot');ok(/Ky[oō]to.*Japan/.test(pl)&&/GPS/.test(pl),'GPS read: '+pl);await shot(p,'09-editor');
await p.fill('#f-title','<b>Kyoto</b> & rain');await p.fill('#f-story','Line one\nLine two');await p.fill('#f-tag','temple, rain,');await p.locator('#f-tag').blur();ok(await p.locator('.tags li').count()===2,'tags split on commas');await p.locator('.savebar').scrollIntoViewIfNeeded();await p.evaluate(()=>document.querySelector('#page').scrollTo(0,9999));await shot(p,'10-editor-low');
await p.waitForTimeout(500);await p.reload();await p.waitForSelector('#resume');ok(true,'unfinished memento survives a reload');await p.click('#resume');ok(await p.inputValue('#f-title')==='<b>Kyoto</b> & rain','with its text');await p.click('#edit-save');await p.waitForFunction(()=>location.hash.startsWith('#m-'));await p.waitForTimeout(900);await shot(p,'11-saved');
let [kid,k]=[...DB].at(-1);ok(k.title==='<b>Kyoto</b> & rain'&&k.country==='JP'&&k.tags.length===2,'details in the database');ok((await p.textContent('.head h1'))===k.title,'title shown as text, not markup');
const raw=JSON.stringify([...DB]);ok(!/data:|base64|blob:/.test(raw)&&raw.length<9000,'no photo data in database records');const full=BLOB.get(k.photos[0].full);ok(full&&!(await exifr.parse(full,true).catch(()=>null))?.latitude&&!full.includes('TestPhone')&&!full.includes('Exif'),'stored photo has no metadata');
await p.reload();await p.waitForTimeout(1500);ok((await p.textContent('.head h1'))===k.title,'survives a refresh');
console.log('Edit, move pin, newer photo');await p.click('#edit');await p.fill('#f-title','Kyoto in the rain');await p.click('#edit-spot');await p.waitForTimeout(1500);await shot(p,'12-picker');await p.fill('#place-search','reykjavik');await p.waitForTimeout(400);await shot(p,'13-search');await p.locator('#place-hits button').first().click();await p.waitForTimeout(2600);await shot(p,'14-picked');
await p.mouse.click(120,300);await p.waitForTimeout(900);const pt=await p.textContent('#pick-text');ok(/Iceland|Near|Reyk/.test(pt),'tap moves the pin: '+pt.slice(0,50));await p.click('#pick-ok');await p.click('#edit-save');await p.waitForTimeout(900);ok(DB.get(kid).country==='IS'&&DB.get(kid).title==='Kyoto in the rain','edit and moved pin saved');
let [ch]=await Promise.all([p.waitForEvent('filechooser'),p.click('#newer')]);await ch.setFiles(jpg('new.jpg','venice',{date:'2025:06:01 10:00:00'}));await p.waitForSelector('#newer-save');ok(await p.inputValue('#newer-date')==='2025-06-01','newer photo date read');await shot(p,'15-newer');await p.click('#newer-save');await p.waitForTimeout(900);ok(await p.isVisible('.tn')&&DB.get(kid).photos.length===2,'then-and-now slider appears');await shot(p,'16-then-now');
console.log('Import many');await p.goto(url+'#map');fs.writeFileSync(out+'/IMG_1.HEIC','not really');
await files(p,'#add-many',[jpg('a.jpg','giza',{lat:-13.1631,lng:-72.545,date:'2018:08:02 08:00:00'}),jpg('b.jpg','venice',{lat:-33.8568,lng:151.2153}),jpg('c.jpg','santorini',{date:'2020:01:05 08:00:00'}),jpg('d.jpg','lisbon'),out+'/IMG_1.HEIC']);
await p.waitForSelector('#place-now');const it=await p.textContent('#sheet');ok(/2 pinned/.test(it)&&/2 photos had no location/.test(it)&&/HEIC/.test(it),'2 pinned, 2 unplaced, bad file explained');await shot(p,'17-imported');await p.click('#place-now');await p.waitForTimeout(400);await shot(p,'18-unplaced');ok(await p.locator('.rows li').count()===2,'needs-a-location list');
await p.locator('.rows .main').first().click();await p.waitForTimeout(500);await p.fill('#place-search','paris, france');await p.waitForTimeout(400);await p.locator('#place-hits button').first().click();await p.waitForTimeout(500);await p.click('#pick-ok');await p.waitForTimeout(700);ok(await p.locator('.rows li').count()===1&&[...DB.values()].some(r=>r.title==='Paris'&&r.country==='FR'),'placing one removes it from the list');
ok([...DB.values()].some(r=>r.country==='PE')&&[...DB.values()].some(r=>r.country==='AU'),'southern and western GPS signs');
console.log('Saving fails');mode.fail='store_unavailable';await p.goto(url+'#map');const before=uploads;mode.fail='quota_or_state';await files(p,'#add-one',jpg('q.jpg','giza',{lat:48.85,lng:2.35,date:'2021:01:01 08:00:00'}));await p.waitForSelector('#f-title');await p.fill('#f-title','Unlucky');await p.click('#edit-save');await p.waitForTimeout(700);ok(/full/.test(await p.textContent('.flag')),'page says it is not saved');await p.click('.round');await p.waitForTimeout(400);ok(/not saved/.test(await p.textContent('#notes')),'map says so too');await shot(p,'19-failed');
mode.fail='';await p.reload();await p.waitForTimeout(2500);ok([...DB.values()].some(r=>r.title==='Unlucky'),'kept on the device and saved after reload');ok(!await p.locator('.note.bad').count(),'warning goes away');
mode.db=mode.assets=false;await p.reload();await p.waitForTimeout(1200);ok(/isn’t available/.test(await p.textContent('#notes')),'says when saving is unavailable');await shot(p,'20-off');mode.db=mode.assets=true;await p.reload();await p.waitForTimeout(1500);
console.log('Delete');const blobs=BLOB.size;await p.goto(url+'#m-'+kid);await p.waitForTimeout(500);await p.click('#delete');await shot(p,'21-delete');await p.click('#ask-yes');await p.waitForTimeout(900);ok(!DB.has(kid)&&BLOB.size===blobs-4,'memento and its photos deleted');
await p.click('#clear-demo');await p.click('#ask-yes');await p.waitForTimeout(1200);ok(![...DB.values()].some(r=>r.demo)&&DB.size===5,'demo cleared, own mementos kept');await shot(p,'22-own');
ok(!p.errs.length,'no script errors '+p.errs.slice(0,3));
}
if(!part||part==='sizes'){DB.clear();p=await open('#passport',{width:360,height:640});await shot(p,'23-empty-passport');ok(await wide(p),'360px wide is fine');await p.goto(url+'#map');await p.waitForTimeout(300);await shot(p,'24-empty-map');ok(!p.errs.length,'no script errors '+p.errs);
seed();p=await open('#m-demo-zermatt',{width:1100,height:800});await shot(p,'25-desktop');
// two-finger pinch, and frame time on a slowed-down processor
{const q=await open(),t=await q.context().newCDPSession(q),two=d=>[{x:195-d,y:400},{x:195+d,y:400}];const n0=await q.locator('.pin').count();
 await t.send('Emulation.setCPUThrottlingRate',{rate:4});await q.evaluate(()=>{window.fr=[];let l=performance.now();const f=t=>{fr.push(t-l);l=t;requestAnimationFrame(f)};requestAnimationFrame(f)});
 await t.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:two(30)});for(let d=30;d<170;d+=6){await t.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:two(d)});await q.waitForTimeout(16)}await t.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const fr=(await q.evaluate(()=>fr)).sort((a,b)=>a-b);console.log('   frame ms at 4x slowdown: median',fr[fr.length>>1].toFixed(0),'p90',fr[Math.floor(fr.length*.9)].toFixed(0));await t.send('Emulation.setCPUThrottlingRate',{rate:1});await q.waitForTimeout(500);await shot(q,'27-pinched');ok(await q.locator('.pin').count()>n0,'pinch zooms in and splits groups')}
// same exact spot twice: the group must open a list, not zoom forever
DB.set('twin1',{...DB.get('demo-giza'),demo:false});DB.set('twin2',{...DB.get('demo-giza'),demo:false});p=await open();for(let i=0;i<5&&!await p.locator('#sheet[open]').count();i++){await p.locator('.pin.many:visible').last().dispatchEvent('click');await p.waitForTimeout(2600)}ok(await p.locator('#sheet .rows li').count()>=3,'mementos on one spot open as a list');await shot(p,'26-same-spot');
}
console.log(`${pass} passed, ${bad} failed`);await b.close();srv.close();process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
