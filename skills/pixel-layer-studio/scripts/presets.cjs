#!/usr/bin/env node
// Load the checkout's catalogue in the same order as the public gallery. No browser or npm install required.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const {parseArgs} = require('node:util');

const stringOptions = ['root','actor','partner','actions','scene','from','id','label','patch','person','lang',
  'out','size','fps','angle','seconds'];
const {values,positionals} = parseArgs({allowPositionals:true,options:{
  ...Object.fromEntries(stringOptions.map(name=>[name,{type:'string'}])),
  inside:{type:'boolean'}, once:{type:'boolean'}
}});
const [command,kind,query=''] = positionals;
const help = `Usage: node presets.cjs <command> [--root path/to/pixel-layer-studio] [--lang en|zh]
  list people|actions|scenes|items [query] [--actor ID]
  inspect people|actions|scenes|items ID
  compose --actor ID --actions ID,ID [--partner ID] [--scene ID] [--person recipe.json]
  derive --from ID --id look_unique --label name [--patch changes.json]
  animate [cast.json] --out film.gif [--actor ID --actions ID,ID --partner ID --scene ID --person recipe.json]
    [--seconds 4] [--size 256x224] [--fps 12] [--angle=-65] [--inside] [--once]
  check file.json`;
const readJSON = file => JSON.parse(fs.readFileSync(file,'utf8'));
const print = data => console.log(JSON.stringify(data,null,2));

function catalogue() {
  const bundled = path.resolve(__dirname,'../runtime');
  const checkout = dir => fs.existsSync(path.join(dir,'index.html')) &&
    ['src/studio/preset-collection.js','preset-collection.js'].some(p => fs.existsSync(path.join(dir,p)));
  const root = values.root ? path.resolve(values.root) :
    [process.cwd(),path.resolve(__dirname,'../../..')].find(checkout) || bundled;
  let scripts;
  if (checkout(root)) {
    const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
    scripts = Array.from(html.matchAll(/<script defer src="([^"]+\.js)"/g), match => match[1]);
  } else if (fs.existsSync(path.join(root,'catalogue.json'))) {
    scripts = readJSON(path.join(root,'catalogue.json'));
  } else throw Error('找不到人物资源。请使用完整 Skill 下载包，或通过 --root 指定项目源码目录。');
  const uiStart = scripts.findIndex(file => path.basename(file)==='preset-world.js');
  const appearance = scripts.find(file => path.basename(file)==='appearance.js');
  if (uiStart<0 || !appearance) throw Error('找不到创作室的人物与世界预设脚本');
  const ctx = vm.createContext(vm.constants?.DONT_CONTEXTIFY ?? {});
  Object.assign(ctx,{structuredClone,crypto:webcrypto});
  function load(name) {
    vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),ctx,{filename:name});
  }
  for (const name of scripts.slice(0,uiStart)) load(name);
  if (command==='animate') {
    load(scripts[uiStart]);
    ctx.sceneView = vm.runInContext('presetWorldView',ctx);
  }
  // The portable file codec lives alongside the character SDK in both checkout layouts.
  load(path.join(path.dirname(appearance),'appearance-store.js'));
  return ctx;
}
function exercise(plan) {
  for (const [i,step] of plan.score.steps.entries()) {
    for (const u of [0,.5,.99]) {
      const at=plan.starts[i]+u*step.seconds;
      const frame=plan.sample(at);
      if (!frame.length || frame.some(p=>!p.pose.head.every(Number.isFinite))) throw Error('无效的动作帧 · '+step.action);
      plan.scenery(at);
    }
  }
  return {steps:plan.score.steps.length,seconds:plan.duration};
}
function run() {
  if(!command || command==='help'){console.log(help);return;}
  const runtime=catalogue();
  const {PinePresets:P,PineMotion:M,PineWorld:W,PineLooks:L,PineWardrobe:files,LayerLocale:i18n}=runtime;
  i18n.set(values.lang || 'zh');
  const tables={people:P.people,actions:M.actions,scenes:P.scenes,items:W.items};
  if(command==='list' || command==='inspect') {
    if(!Object.hasOwn(tables,kind)) throw Error(help);
    const table=tables[kind];
    if(command==='inspect'){
      if(!table.has(query)) throw Error('找不到预设 · '+query);
      print(table.get(query)); return;
    }
    const actor=values.actor && P.person(values.actor);
    if(values.actor && !actor) throw Error('找不到人物 · '+values.actor);
    const words=query.toLowerCase().trim().split(/\s+/);
    const eligible=kind==='actions' ? M.findActions(actor,{eitherRole:true}) : [...table.values()];
    const records=eligible.filter(d=>{
      const available=[d.id,d.label,i18n.englishName(kind,d),d.keywords,d.base,P.ages[d.base],d.group,d.group && i18n.englishOption(d.domain,d.group),
        d.identity?.role,W.families[d.family],W.realms[d.realm],...Object.values(d.parts || {})];
      if(d.resources) for(const id of [...d.resources.items,...d.resources.fixtures.map(p=>p.kind)]) {
        const item=W.items.get(id);if(item) available.push(item.id,item.label,i18n.englishName('items',item));
      }
      const text=available.filter(Boolean).join(' ').toLowerCase();
      return words.every(word=>text.includes(word));
    });
    print(records.map(d=>({id:d.id,label:i18n.name(kind,d),...(d.base?{age:d.base}:{}),
      ...(d.group?{group:i18n.category(d.group),seconds:d.seconds}:{}),...(d.family?{family:d.family}:{})})));return;
  }
  if(command==='derive') {
    const source=P.people.get(values.from);
    if(!source || !values.id || !values.label) throw Error(help);
    const changes=values.patch?readJSON(values.patch):{};
    const doc={...structuredClone(source),...changes,id:values.id,label:values.label};
    for(const key of ['colors','parts','shape','face','packs']) if(changes[key]) {
      doc[key]=Object.fromEntries(Object.entries({...source[key],...changes[key]}).filter(([,value])=>value!==null));
    }
    print(P.addPerson(doc));return;
  }
  if (command==='animate' || command==='compose') {
    let source;
    if (command==='animate' && kind) {
      if (['actor','partner','actions','scene','person'].some(key=>values[key])) throw Error('请使用编排文件或选角参数中的一种');
      source=readJSON(kind);
    } else {
      if(values.person) P.addPerson(readJSON(values.person));
      const plan=P.compose(values.actor,(values.actions || '').split(',').filter(Boolean),values.scene,values.partner);
      const docs=[...new Set(plan.score.steps.flatMap(step=>step.actors))].map(id=>P.people.get(id));
      source=files.scoreFile(plan.score,docs);
      if (command==='compose') { exercise(plan);print(source);return; }
    }
    let plan=files.readScoreFile(source);
    if (values.seconds!==undefined || values.once) {
      const score=source.score || source;
      const seconds=Number(values.seconds ?? plan.duration);
      if (!Number.isFinite(seconds) || seconds<=0 || !plan.duration) throw Error('动画时长须为正数');
      score.steps=plan.score.steps.map(step=>({...step,seconds:step.seconds*seconds/plan.duration}));
      if(values.once) score.loop=false;
      plan=files.readScoreFile(source);
    }
    exercise(plan);
    print(require('./render-gif.cjs')(runtime,plan,source,values));
    return;
  }
  if(command==='check' && kind) {
    const raw=readJSON(kind);
    if(raw.format==='pine-character') {
      const actor=L.build(raw);
      print({id:actor.id,height:actor.rig.height});return;
    }
    print(exercise(files.readScoreFile(raw)));return;
  }
  throw Error(help);

}
try {run();} catch(error) {console.error(error.message);process.exitCode=1;}
