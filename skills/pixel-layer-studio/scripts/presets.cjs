#!/usr/bin/env node
// Load the checkout's catalogue in the same order as the public gallery. No browser or npm install required.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const {parseArgs} = require('node:util');

const {values,positionals} = parseArgs({allowPositionals:true,options:Object.fromEntries(
  ['root','actor','partner','actions','scene','from','id','label','patch','person','lang'].map(name=>[name,{type:'string'}]))});
const [command,kind,query=''] = positionals;
const help = `Usage: node presets.cjs <command> [--root path/to/pixel-layer-studio] [--lang en|zh]
  list people|actions|scenes|items [query] [--actor ID]
  inspect people|actions|scenes|items ID
  compose --actor ID --actions ID,ID [--partner ID] [--scene ID] [--person recipe.json]
  derive --from ID --id look_unique --label name [--patch changes.json]
  check file.json`;
const readJSON = file => JSON.parse(fs.readFileSync(file,'utf8'));
const print = data => console.log(JSON.stringify(data,null,2));

function catalogue() {
  const root = path.resolve(values.root || '.');
  if (!fs.existsSync(path.join(root,'preset-collection.js'))) throw Error('请在项目源码根目录运行，或通过 --root 指定目录');
  const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
  const ctx = vm.createContext({structuredClone,crypto:webcrypto});
  function load(name) {
    vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),ctx,{filename:name});
  }
  for (const [,name] of html.matchAll(/<script defer src="([^"]+\.js)"/g)) {
    if(name==='preset-world.js') break;
    load(name);
  }
  load('appearance-store.js'); // Use its portable file codec without hydrating browser storage.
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
  const {PinePresets:P,PineMotion:M,PineWorld:W,PineLooks:L,PineWardrobe:files,LayerLocale:i18n}=catalogue();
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
  if(command==='compose') {
    if(values.person) P.addPerson(readJSON(values.person));
    const plan=P.compose(values.actor,(values.actions||'').split(',').filter(Boolean),values.scene,values.partner);
    exercise(plan);
    const docs=[...new Set(plan.score.steps.flatMap(step=>step.actors))].map(id=>P.people.get(id));
    print(files.scoreFile(plan.score,docs));return;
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
