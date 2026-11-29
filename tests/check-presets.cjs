// Exercise the shipped site over HTTP and file://, with browser storage unavailable.
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os'), http=require('node:http');
const {spawn}=require('node:child_process'), {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'), temp=fs.mkdtempSync(path.join(os.tmpdir(),'pine-presets-'));
const pause=ms=>new Promise(ok=>setTimeout(ok,ms));
const chrome=process.env.CHROME_BIN || (process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'google-chrome');
const server=http.createServer((req,res)=>{
  const file=path.join(root,new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.zip':'application/zip'}[path.extname(file)];
  res.setHeader('Content-Type',type || 'application/octet-stream');fs.createReadStream(file).pipe(res);
});
let browser,socket,serial=0;
const pending=new Map(), errors=[];
function send(method,params={}) {
  return new Promise((resolve,reject)=>{const id=++serial;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
}
async function ev(expression) {
  const answer=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(answer.exceptionDetails) throw Error(answer.exceptionDetails.exception?.description || answer.exceptionDetails.text);
  return answer.result.value;
}
async function until(expression) {
  const end=Date.now()+15000;
  while(Date.now()<end){if(await ev(expression)) return;await pause(30);}
  throw Error('Timed out · '+expression);
}
async function navigate(url,expression) {
  await send('Page.navigate',{url});
  await until('document.readyState==="complete" && !!document.getElementById("selection") && ('+expression+')');
}
async function main() {
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const base='http://127.0.0.1:'+server.address().port+'/';
  browser=spawn(chrome,['--headless','--disable-gpu','--no-first-run','--disable-background-networking','--remote-debugging-port=0',
    '--user-data-dir='+temp,...(process.env.CI==='true' && process.platform==='linux'?['--no-sandbox']:[]),'about:blank'],{stdio:'ignore'});
  const portFile=path.join(temp,'DevToolsActivePort');let attempts=150;
  while(!fs.existsSync(portFile) && attempts-->0) await pause(100);
  const [port]=fs.readFileSync(portFile,'utf8').trim().split('\n');
  const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
  await new Promise((ok,fail)=>{socket.onopen=ok;socket.onerror=fail;});
  socket.onmessage=({data})=>{const msg=JSON.parse(data);
    if(msg.id && pending.has(msg.id)){const task=pending.get(msg.id);pending.delete(msg.id);msg.error?task.reject(Error(msg.error.message)):task.resolve(msg.result);}
    else if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
  };
  await send('Page.enable');await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.storageTouches=[];
    for(const key of ['localStorage','sessionStorage']) Object.defineProperty(window,key,{get(){storageTouches.push(key);throw Error(key)}});
    window.el=id=>document.getElementById(id);
    window.fire=(id,value,type='input')=>{el(id).value=value;el(id).dispatchEvent(new Event(type,{bubbles:true}));};
    window.cards=()=>[...el('grid').querySelectorAll('button[data-id]')].map(b=>b.dataset.id);
    window.ink=()=>el('preview').toDataURL();
  `});
  await navigate(base+'index.html','cards().length===9');
  assert.ok(await ev('PinePresets.people.size>=500'));
  assert.equal(await ev('PinePresets.people.has("look_body_female")'),false);
  const firstPage=await ev('cards()');await ev('el("pager").lastChild.click()');
  const secondPage=await ev('cards()');
  assert.ok(secondPage.every(id=>!firstPage.includes(id)));
  assert.ok(await ev('new URLSearchParams(el("person-actions").hash.slice(1)).get("from")===location.hash.slice(1)'));
  await ev('fire("query","绝无此预设zz")');assert.deepEqual(await ev('cards()'),[]);
  await ev('el("grid").querySelector("button").click();[...el("quick").children].find(b=>b.textContent==="婴儿").click()');
  assert.ok(await ev('cards().length>0 && cards().every(id=>PinePresets.people.get(id).base==="baby")'));
  await ev('fire("query","婴儿");const era=el("facets").querySelector("[data-filter=era]");era.value="modern";era.dispatchEvent(new Event("change"));el("pager").lastChild.click()');
  const filteredPage=await ev('cards()');
  assert.equal(await ev('el("pager").querySelector("select").value'),'2');
  const baby=await ev('cards()[0]');await ev('el("grid").querySelector("button").click()');
  await until('location.hash.includes("actor=") && el("selection").textContent===PinePresets.person('+JSON.stringify(baby)+').label');
  const origin=await ev('location.href');
  const restored='document.activeElement?.dataset.id==='+JSON.stringify(baby)+' && el("pager").querySelector("select")?.value==="2"';
  await ev('el("controls").querySelector("a").click()');await until('el("selection").textContent==="抱起轻摇"');
  assert.equal(await ev('el("return-person").href'),origin);
  await ev('history.back()');await until(restored);
  assert.deepEqual(await ev('cards()'),filteredPage);
  await ev('history.forward()');await until('el("selection").textContent==="抱起轻摇"');
  assert.ok(await ev('el("details").textContent.includes(PinePresets.person('+JSON.stringify(baby)+').label)'));
  assert.ok(await ev('el("incompatible").hidden && !!el("play")'));
  assert.ok(await ev('PinePresets.compose('+JSON.stringify(baby)+',["cradle"]).score.steps[0].actors[1]==='+JSON.stringify(baby)));
  await ev('el("details").querySelectorAll("button")[1].click()');
  assert.ok(await ev('el("picker").open && [...el("pick-list").children].every(b=>PinePresets.people.get(b.dataset.id).base==="adult")'));
  const companion=await ev('el("pick-list").firstChild.dataset.id');await ev('el("pick-list").firstChild.click()');
  await until('location.hash.includes("partner=") && !el("picker").open');
  assert.ok(await ev('el("details").textContent.includes(PinePresets.person('+JSON.stringify(companion)+').label)'));
  await ev('el("facets").querySelector("button").click()');await until('location.hash.includes("scope=all")');
  await ev('fire("query","网球正手");el("grid").querySelector("button").click()');
  await until('!el("incompatible").hidden');
  assert.ok(await ev('location.hash.includes('+JSON.stringify(baby)+') && !el("play")'));
  await ev('el("resolve-cast").click();fire("pick-query","橘红运动衫");el("pick-list").firstChild.click()');
  await until('location.hash.includes("look_court_club") && !!el("play")');
  assert.ok(await ev('el("details").textContent.includes("穿线网球拍") && el("details").textContent.includes("草绿色网球")'));
  await send('Page.reload',{ignoreCache:true});await until('!!el("play") && !el("return-person").hidden');
  assert.equal(await ev('el("return-person").href'),origin);
  await ev('el("return-person").click()');await until(restored);
  assert.equal(await ev('location.href'),origin);
  assert.deepEqual(await ev('cards()'),filteredPage);
  assert.ok(await ev('el("query").value==="婴儿" && el("facets").querySelector("[data-filter=era]").value==="modern" && el("quick").querySelector("[aria-pressed=true]").textContent==="婴儿" && el("grid").querySelector("[aria-pressed=true]").dataset.id==='+JSON.stringify(baby)));
  await ev('history.back()');await until('el("details").textContent.includes("穿线网球拍") && !!el("play")');
  const pose=await ev('ink()');await ev('fire("scrub",190)');assert.notEqual(await ev('ink()'),pose);
  await ev('el("play").click()');await until('el("scrub").value!=="190"');await ev('el("play").click()');
  await ev('fire("query","");[...el("quick").children].find(b=>b.textContent==="体育运动").click()');
  assert.ok((await ev('cards()')).length>=6);
  await ev('const s=el("facets").querySelector("[data-filter=group]");s.value="游泳";s.dispatchEvent(new Event("change"))');
  assert.ok(await ev('cards().includes("swim-breaststroke") && cards().includes("swim-freestyle") && cards().every(id=>PineMotion.actions.get(id).group==="游泳")'));
  await ev('el("grid").firstChild.click()');await until('el("details").textContent.includes("波纹泳道")');
  await ev('el("details").querySelector(".resource-list a").click()');await until('el("selection").textContent==="波纹泳道"');
  assert.ok(await ev('el("details").textContent.includes("自由泳")'));
  await ev('history.back()');await until('el("selection").textContent.includes("自由泳")');
  await ev('location.hash="view=world&scene=pavilion"');await until('el("selection").textContent==="亭中小憩"');
  const exterior=await ev('ink()');await ev('el("frame-modes").lastChild.click()');assert.notEqual(await ev('ink()'),exterior);
  assert.equal(await ev('el("details").querySelector("select").value'),'figure');
  await ev('PinePresets.addScene("quiet-garden","花圃","modern",{version:1,scene:[PineWorld.place("daisies")],steps:[]});location.hash="view=world&scene=quiet-garden"');
  await until('el("selection").textContent==="花圃" && !el("play")');
  await ev('el("main-nav").querySelector("[data-view=skills]").click()');await until('!el("skills").hidden');
  assert.equal((await fetch(base+'skills/pine-pixel-world.zip')).status,200);
  assert.deepEqual(await ev('storageTouches'),[]);
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await navigate(pathToFileURL(path.join(root,'studio.html')).href+'?actor=look_court_club&action=ski-carve','el("selection").textContent==="双板换刃转弯"');
  assert.ok(await ev('el("details").textContent.includes("雪杖 ×2") && document.documentElement.scrollWidth<=innerWidth'));
  assert.ok(await ev('el("return-person").hidden'));
  const file=pathToFileURL(path.join(root,'index.html')).href;
  await navigate(file+'#view=people&actor='+secondPage[2],'el("grid").querySelector("[aria-pressed=true]")?.dataset.id==='+JSON.stringify(secondPage[2]));
  assert.deepEqual(await ev('cards()'),secondPage);
  await ev('el("person-actions").click()');await until('!el("return-person").hidden');
  assert.ok(await ev('el("return-person").textContent.includes("第 2 页") && document.documentElement.scrollWidth<=innerWidth'));
  await ev('el("return-person").click()');await until('document.activeElement?.dataset.id==='+JSON.stringify(secondPage[2]));
  assert.deepEqual(await ev('cards()'),secondPage);
  assert.deepEqual(await ev('storageTouches'),[]);
  await navigate(pathToFileURL(path.join(root,'atelier.html')).href+'?preset=look_body_female','cards().length===9');
  assert.ok(await ev('!document.body.innerText.includes("女性体型样本") && !location.hash.includes("view=actions")'));
  assert.deepEqual(await ev('storageTouches'),[]);assert.deepEqual(errors,[]);
  console.log('Preset gallery passed · desktop and mobile, HTTP and file links, filtered page and original actor return after recasting or reload, browser back/forward, both role slots, sports, equipment, scene cutaway, Skills download and zero storage accesses.');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{
  if(browser && browser.exitCode===null && !browser.signalCode) {
    const done=new Promise(ok=>browser.once('exit',ok));
    if(socket?.readyState===WebSocket.OPEN) socket.send(JSON.stringify({id:++serial,method:'Browser.close'}));
    else browser.kill();
    const fallback=setTimeout(()=>browser.kill(),5000);
    await done; clearTimeout(fallback);
  }
  socket?.close(); server.close();
  await fs.promises.rm(temp,{recursive:true,force:true,maxRetries:10,retryDelay:180});
});
