(() => {
  const P=PinePresets, M=PineMotion, W=PineWorld, $=id=>document.getElementById(id);
  const sections={
    people:['人物图鉴','挑一位人物，自定义穿搭或随机生成新形象，再试试能演哪些动作。','人物'],
    actions:['动作图鉴','选动作、换演员，同一段表演可以由不同人物出演。','动作'],
    world:['世界图鉴','环视预设场景，查看建筑内部和场景物件。','世界'],
    skills:['创作 Skills','用一句话描述场景，生成可以播放和再编辑的像素动画。','Skills']
  };
  const I=LayerLocale, t=I.text, named=I.name, cat=I.category, drafts=LayerDrafts;
  const layerCharacterStudio=createLayerCharacterStudio();
  const sectionsEn={
    people:['Characters','Choose a character, change their look, or roll a new one and try an action.','Characters'],
    actions:['Actions','Pick a movement and try it with different performers.','Actions'],
    world:['World','Explore scenes, step inside buildings and inspect the objects that bring them to life.','World'],
    skills:['Creator Skills','Describe a scene to make a pixel animation you can play and edit.','Skills']
  };
  const compactLabels={'全部':'All','全部年龄':'All ages','全部分类':'All categories','穿搭与系列筛选':'Clothing & collection filters',
    '大类':'Category','细类':'Group','人数':'Performers','单人':'Solo','双人':'Pair','场景':'Scenes','物件':'Objects','时代':'Era','类别':'Type',
    '仅此人物可演':'Compatible with this character','✓ 仅此人物可演':'✓ Compatible with this character','上一页':'Previous','下一页':'Next',
    '没有符合条件的预设。':'No matches.','清除筛选':'Clear filters','全身':'Full body','头像':'Portrait','用此人物选动作 →':'Find actions for this character →',
    '换搭档':'Change partner','换人物':'Change actor','随动作配备':'Included in this action','相关动作':'Related actions','外观':'Exterior','内部':'Interior',
    '精细度 ':'Detail ','精细':'Fine','标准':'Standard','场景表演':'Scene action','三维预览 ↗':'3D preview ↗','播放':'Play','暂停':'Pause',
    '没有匹配的人物，试试另一个关键词。':'No matching performers. Try another search.'};
  const ui=s=>I.lang==='en' ? compactLabels[s] || cat(s) : s;
  const seconds=n=>n+t(' 秒',' s');
  const objects=n=>t(n+' 件物品',n+(n===1?' object':' objects'));
  const people=[...P.people.values()].map(doc=>pineCharacterGallery.entry(doc.id,doc)).sort((a,b)=>a.priority-b.priority);
  const featured=['tennis-forehand','swim-freestyle','ski-carve','drink','highfive','cradle','walk','type','wave'];
  const clips=[...new Set([...featured.map(id=>M.actions.get(id)),...M.actions.values()])];
  const peopleById=new Map(people.map(e=>[e.key,e]));
  const preview=$('preview'), pageSize=9;
  const peopleFacets=['era','series','hair','garment','gear','season','region','field','setting','profile'];
  const groupNames=roles=>roles.map(tags=>tags.map(t=>cat(P.ages[t]) || (t==='mandible'?uiMandible():t)).join(t('、',' / '))).join(' + ');
  const uiMandible=()=>t('可开合下颌','articulated jaw');
  const norm=s=>String(s||'').normalize('NFKC').trim().toLowerCase();
  const contains=(value,q)=>norm(q).split(/\s+/).every(w=>norm(value).includes(w));
  const make=(tag,text,className)=>{
    const el=document.createElement(tag);
    if(text!==undefined) el.textContent=text;
    if(className) el.className=className;
    return el;
  };
  function button(text,fn,pressed) {
    const b=make('button',text); b.type='button'; b.onclick=fn;
    if(pressed!==undefined) b.setAttribute('aria-pressed',String(pressed));
    return b;
  }
  function link(text,values) {
    const a=make('a',text); a.href=hash(values); return a;
  }
  function hash(values) {
    const p=new URLSearchParams();
    for(const [k,v] of Object.entries(values)) if(v!==undefined && v!==null && v!=='' && k!=='list' && k!=='looks')
      p.set(k,k==='actor' || k==='partner' ? drafts.routeId(v) : v);
    p.set('lang',I.lang);
    return '#'+p.toString();
  }
  function readPeopleList(p) {
    const list={q:p.get('q') || ''}, page=Number(p.get('page'));
    if(Number.isSafeInteger(page) && page>0) list.page=page;
    for(const key of ['age',...peopleFacets]) {
      const value=p.get(key);
      if(value && Object.hasOwn(pineCharacterGallery.dimensions[key][1],value)) list[key]=value;
    }
    return list;
  }
  function read() {
    const url=drafts.pageURL(), f=new URLSearchParams(url.hash.slice(1));
    const p=f.has('view') ? f : url.searchParams;
    I.set(I.detect(url,navigator.languages || [navigator.language]));
    drafts.retain(p);
    const view=p.get('view') || (p.has('scene')?'world':'people');
    const actor=drafts.person(p.get('actor') || p.get('person') || p.get('preset'))?.id;
    const from=new URLSearchParams(p.get('from') || '');
    if(from.has('view')) from.set('lang',I.lang);
    return {view:Object.hasOwn(sections,view)?view:'people',actor,partner:drafts.person(p.get('partner'))?.id,
      action:M.actions.has(p.get('action'))?p.get('action'):undefined,
      scene:P.scenes.has(p.get('scene'))?p.get('scene'):undefined,item:W.items.has(p.get('item'))?p.get('item'):undefined,
      shelf:p.get('shelf')==='items'||p.has('item')?'items':'scenes',scope:p.get('scope')==='actor' && actor?'actor':'all',
      ...(view==='people' ? {list:readPeopleList(p),edit:['random','custom'].includes(p.get('edit'))?p.get('edit'):undefined} : {}),
      ...(view==='actions' && from.get('view')==='people' && drafts.person(from.get('actor')) ? {from:from.toString()} : {}),
      domain:M.domainLabels[p.get('domain')]?p.get('domain'):''};
  }
  function go(values) {
    const target=hash(values);
    if(location.hash!==target) location.hash=target;
  }
  const filters=Object.fromEntries(['people','actions','scenes','items'].map(key=>[key,{q:''}]));
  let route, actor, clip, take, scene, item, shelf, activeFilter, currentId;
  let angle=20, phase=.17, playing=false, raf=0, lastTick=0, face=false, inside=false, detail=true;
  let personMirror, actionPaint, worldPaint, pickerKind, pickerPage, pickerAge, pickerCandidates, lastFocus;
  let pendingPaint=0, thumbsObserver, thumbJobs=[], thumbEpoch=0;
  const thumbCache=new Map();
  const allActors=()=>people.map(e=>P.person(e.key));
  function sportView(c) {
    return ({'网球':-65,'游泳':62,'滑雪':53})[c.group];
  }
  function preferred(c) {
    const athletes={'网球':'look_court_club','游泳':'look_pool_lane','滑雪':'look_weatherdesk_wind'};
    const sports=P.person(athletes[c.group]);
    return [sports,P.person('look_coffee_brewer'),P.person('look_workshop_baby'),...allActors()].find(p=>p && M.accepts(c,0,p));
  }
  function stop() { playing=false; cancelAnimationFrame(raf); raf=0; lastTick=0; }
  function peopleAddress(id) {
    const list=filters.people;
    const address={view:'people',actor:id,action:route.action,partner:route.partner,page:list.page,q:list.q};
    for(const key of ['age',...peopleFacets]) if(list[key]) address[key]=list[key];
    return address;
  }
  function syncPeopleLinks() {
    const address=hash(peopleAddress(actor.id));
    const from=address.slice(1);
    if(location.hash!==address) history.replaceState(history.state,'',address);
    $('main-nav').querySelector('[data-view="people"]').href=address;
    for(const a of document.querySelectorAll('#person-actions, #main-nav [data-view="actions"]')) {
      const target=new URLSearchParams(a.hash.slice(1));
      target.set('from',from);
      a.hash=target.toString();
    }
  }
  function update() {
    if($('trial-preview').open) $('trial-preview').close();
    const old=route; route=read();
    I.applyStatic(); $('language').value=I.lang;
    $('skill-guide').href='skills/pixel-layer-studio/'+t('guide.zh-CN.md','SKILL.md');
    const skillExample=document.querySelector('.examples a');skillExample.href=hash({view:'actions',action:'tennis-forehand',actor:'look_court_club'});
    document.querySelector('.brand').href=hash({view:'people'});
    const view=route.view;
    shelf=view==='world'?route.shelf:view;
    if(view==='people') filters.people=route.list || {q:''};
    activeFilter=filters[shelf];
    if (view!=='people' && activeFilter && (!old || old.view!==view || old.scope!==route.scope || old.domain!==route.domain)) {
      activeFilter.page=1;
      if(view==='actions' && route.domain) {activeFilter.domain=route.domain;activeFilter.group='';}
    }
    if(old?.view!==view) { window.scrollTo(0,0); face=false; }
    stop();
    take=null; actionPaint=null; worldPaint=null;
    personMirror?.dispose(); personMirror=null;
    const actorId=route.actor;
    actor=drafts.person(actorId) || P.person(people[0].key);
    clip=M.actions.get(route.action) || clips[0];
    if(view==='actions') {
      if(route.scope==='actor' && !P.compatible(clip,actor)) clip=M.findActions(actor,{eitherRole:true})[0];
      if(!actorId) actor=preferred(clip);
      if(P.compatible(clip,actor)) {
        take=drafts.action(clip,actor,route.partner);
      }
    }
    scene=P.scenes.get(route.scene) || P.scenes.values().next().value;
    item=W.items.get(route.item) || W.items.get('rover');
    const lastId=currentId;
    currentId=view==='people'?actor.id:view==='actions'?clip.id:shelf==='items'?item.id:scene.id;
    if(!old || old.view!==view || lastId!==currentId || old.shelf!==route.shelf) {
      angle=view==='world'?35:view==='actions'?(sportView(clip) ?? -30):18;
      phase=view==='actions'?(clip.group==='游泳'?.10:.46):.17; inside=false;
    }
    const [title,subtitle,short]=(I.lang==='en'?sectionsEn:sections)[view];
    document.title=title+' · '+t('像素叠境','Pixel Layer Studio'); $('title').textContent=title; $('subtitle').textContent=subtitle;
    const back=$('return-person');
    back.hidden=!route.from;
    if(route.from) {
      const origin=new URLSearchParams(route.from), page=readPeopleList(origin).page;
      const label=t('返回人物图鉴'+(page?' · 第 '+page+' 页':''),'Back to characters'+(page?' · Page '+page:''));
      back.href=hash(Object.fromEntries(origin));
      back.textContent='← '+label;
      back.title=named('people',drafts.person(origin.get('actor')).recipe);
      back.setAttribute('aria-label',label+t('，',', ')+back.title);
    }
    $('total').textContent=({people:t(people.length+' 位预设人物',people.length+' presets'),
      actions:t(M.actions.size+' 段独立动作',M.actions.size+' actions'),world:t(P.scenes.size+' 个场景',P.scenes.size+' scenes')+' · '+objects(W.items.size),skills:t('MIT 许可','MIT licensed')})[view];
    for(const a of $('main-nav').children) {
      const dest=a.dataset.view; a.toggleAttribute('aria-current',dest===view);
      if(dest===view) a.setAttribute('aria-current','page');
      if(dest==='people') {
        a.href=route.from ? back.hash : hash(peopleAddress(route.actor));
        continue;
      }
      a.href=hash({view:dest,actor:route.actor,action:route.action,partner:route.partner,
        ...(dest==='actions' && view==='people' && actorId ? {scope:'actor'} : {}),...(dest==='world'?{scene:route.scene}:{}),
        ...(dest==='actions' && route.from ? {scope:route.scope,from:route.from} : {})});
    }
    $('create-tools').hidden=view!=='people';
    $('skills').hidden=view!=='skills'; $('work-area').hidden=view==='skills';
    cancelThumbs();
    if(view==='skills') return;
    $('browse-title').textContent=t(view==='world'?'浏览预设':'浏览'+short,view==='world'?'Browse presets':'Browse '+short.toLowerCase());
    $('preview-title').textContent=t((view==='world'?(shelf==='items'?'物件':'场景'):short)+'预览',({items:'Object',scenes:'Scene',people:'Character',actions:'Action'})[shelf]+' preview');
    $('query').placeholder=t(({people:'搜索人物、穿搭或系列',actions:'搜索动作、器材或关键词',items:'搜索名称、类型或时代',scenes:'搜索场景、物件或时代'})[shelf],({people:'Search looks, clothes or collections',actions:'Search actions or equipment',items:'Search objects, types or eras',scenes:'Search scenes, objects or eras'})[shelf]);
    $('query').value=activeFilter.q;
    buildFilters(); buildInspector(); drawGrid(); paint();
    if(view==='people' && route.edit && !$('creator').open) $(route.edit==='random'?'random-person':'edit-person').click();
    if(view==='people' && old?.from && hash(Object.fromEntries(new URLSearchParams(old.from)))===location.hash) {
      const target=[...$('grid').children].find(card=>card.dataset.id===actor.id) || $('browse-title');
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'nearest'});
    } else if(view==='actions' && old?.view==='people' && route.from) back.focus({preventScroll:true});
  }
  function facet(key,label,entries) {
    label=t(label,I.fields[key] || ui(label));
    const wrapper=make('label',label+' '), select=make('select');
    select.setAttribute('aria-label',label);select.dataset.filter=key;
    select.add(new Option(ui('全部'),''));
    for(const [id,name] of Object.entries(entries)) select.add(new Option(ui(name),id));
    select.value=activeFilter[key] || '';
    select.onchange=()=>{activeFilter[key]=select.value; if(key==='domain') activeFilter.group='';
      activeFilter.page=1; buildFilters();drawGrid();};
    wrapper.append(select);return wrapper;
  }
  function chips(entries, key) {
    for(const [id,label] of Object.entries(entries)) $('quick').append(button(ui(label),()=>{
      activeFilter[key]=id; activeFilter.page=1;
      if(key==='domain') activeFilter.group='';
      buildFilters();drawGrid();
    },(activeFilter[key]||'')===id));
  }
  function buildFilters() {
    const quick=$('quick'), facets=$('facets'), wasOpen=facets.querySelector('details')?.open;
    const focus=document.activeElement, keep=quick.contains(focus) || facets.contains(focus);
    quick.replaceChildren(); facets.replaceChildren();
    const row=make('div',undefined,'filter-row');
    if(shelf==='people') {
      chips({'':'全部年龄',...P.ages},'age');
      const more=make('details'), summary=make('summary',ui('穿搭与系列筛选'));
      more.open=!!wasOpen || peopleFacets.some(key=>activeFilter[key]);
      for(const key of peopleFacets) {
        const [name,choices]=pineCharacterGallery.dimensions[key];row.append(facet(key,name,choices));
      }
      more.append(summary,row); facets.append(more);
    } else if(shelf==='actions') {
      chips({'':'全部分类',sport:'体育运动',life:'生活起居',movement:'步态与运动',together:'互动与亲子'},'domain');
      row.append(facet('domain','大类',M.domainLabels));
      const groups=[...new Set(clips.filter(c=>!activeFilter.domain || c.domain===activeFilter.domain).map(c=>c.group))];
      row.append(facet('group','细类',Object.fromEntries(groups.map(g=>[g,g]))),
        facet('people','人数',{solo:'单人',pair:'双人'}));
      if(route.actor) {
        row.append(button(ui(route.scope==='actor'?'✓ 仅此人物可演':'仅此人物可演'),()=>{
          go({...route,scope:route.scope==='actor'?'all':'actor'});
        },route.scope==='actor'));
      }
      facets.append(row);
    } else {
      for(const [id,name] of [['scenes','场景'],['items','物件']]) quick.append(button(ui(name),()=>{
        go({view:'world',shelf:id,scene:scene.id,...(id==='items'?{item:item.id}:{}),actor:route.actor,action:route.action});
      },shelf===id));
      row.append(facet('era','时代',W.realms));
      if(shelf==='items') row.append(facet('family','类别',W.families));
      facets.append(row);
    }
    if(keep) {
      const next=[...$('filters').querySelectorAll('button,select,summary')].find(el=>
        el.tagName===focus.tagName && (focus.dataset.filter ? el.dataset.filter===focus.dataset.filter : el.textContent===focus.textContent));
      next?.focus({preventScroll:true});
    }
  }
  const englishText=new WeakMap();
  function personText(entry) {
    if(!englishText.has(entry)) {
      const doc=entry.doc;
      const words=[entry.text,I.englishName('people',doc),...Object.values(doc.parts).map(value=>I.human(value))];
      for(const [key,ids] of Object.entries(entry.facets)) for(const id of ids) {
        const zh=pineCharacterGallery.dimensions[key][1][id];if(zh) words.push(I.englishOption(id,zh));
      }
      englishText.set(entry,words.join(' '));
    }
    return englishText.get(entry);
  }
  function found() {
    const f=activeFilter;
    if(shelf==='people') return people.filter(e=>contains(personText(e),f.q) && Object.entries(e.facets).every(([k,vs])=>!f[k] || vs.includes(f[k])));
    if(shelf==='actions') {
      const matches=new Set(M.findActions(route.scope==='actor'?actor:null,{...f,eitherRole:true}));
      return clips.filter(c=>{
        if(!matches.has(c)) return false;
        if(!f.q) return true;
        const ids=[...c.resources.items,...c.resources.fixtures.map(v=>v.kind),c.route,c.station,...(c.resources.seatSlots.length?['chair','stool']:[])].filter(id=>W.items.has(id));
        return contains([c.id,c.resources.seatSlots.length?'椅子 seat chair':'',I.englishName('actions',c),c.label,c.keywords,c.group,I.englishOption('',c.group),M.domainLabels[c.domain],I.englishOption(c.domain,M.domainLabels[c.domain]),
          ...ids.flatMap(id=>[id,W.items.get(id).label,I.englishName('items',W.items.get(id))])].join(' '),f.q);
      });
    }
    if(shelf==='items') return [...W.items.values()].filter(d=>(!f.era||d.realms.includes(f.era)) &&
      (!f.family||d.family===f.family) && contains([d.id,d.label,I.englishName('items',d),W.families[d.family],I.englishOption(d.family,W.families[d.family]),...d.realms.flatMap(k=>[W.realms[k],I.englishOption(k,W.realms[k])])].join(' '),f.q));
    return [...P.scenes.values()].filter(d=>(!f.era||f.era===d.realm) &&
      contains([d.id,d.label,I.englishName('scenes',d),W.realms[d.realm],I.englishOption(d.realm,W.realms[d.realm]),...d.score.scene.flatMap(p=>[W.items.get(p.kind).label,I.englishName('items',W.items.get(p.kind))])].join(' '),f.q));
  }
  function clearFilters() {
    Object.keys(activeFilter).forEach(k=>delete activeFilter[k]);Object.assign(activeFilter,{q:'',page:1});
    $('query').value=''; buildFilters();drawGrid();$('query').focus();
  }
  function pager(parent,page,count,onTurn) {
    parent.replaceChildren(); if(count<=1) return;
    for(const [label,num] of [['上一页',page-1],['下一页',page+1]]) {
      const b=button(ui(label),()=>onTurn(num));b.disabled=num<1 || num>count;
      if(num>page) {
        const jump=make('select');jump.setAttribute('aria-label',t('跳到页码','Go to page'));
        for(let i=1;i<=count;i++) jump.add(new Option(i+' / '+count,i));
        jump.value=String(page);jump.onchange=()=>onTurn(Number(jump.value));parent.append(jump);
      }
      parent.append(b);
    }
  }
  function cardData(e) {
    if(shelf==='people') return [e.key,named('people',e.doc),[P.ages[e.doc.base],PineLooks.library.series[e.doc.identity?.series]].filter(Boolean).map(cat).join(' · ')];
    if(shelf==='actions') return [e.id,named('actions',e),cat(e.group)+' · '+seconds(e.seconds)];
    if(shelf==='items') return [e.id,named('items',e),cat(W.families[e.family])];
    return [e.id,named('scenes',e),cat(W.realms[e.realm])+' · '+objects(e.score.scene.length)];
  }
  function choose(id) {
    if(shelf==='people') go(peopleAddress(id));
    if(shelf==='actions') go({...route,view:'actions',action:id});
    if(shelf==='items') go({...route,view:'world',shelf:'items',item:id});
    if(shelf==='scenes') go({view:'world',shelf:'scenes',scene:id,actor:route.actor,action:route.action});
    if(matchMedia('(max-width:600px)').matches) document.querySelector('.inspect').scrollIntoView({block:'start'});
  }
  function cancelThumbs() {
    thumbEpoch++;thumbJobs=[];thumbsObserver?.disconnect();clearTimeout(pendingPaint);pendingPaint=0;
  }
  function scheduleThumb() {
    if(pendingPaint || !thumbJobs.length) return;
    pendingPaint=setTimeout(()=>{
      pendingPaint=0;
      const next=thumbJobs.shift();
      if(next?.visible.isConnected) next.draw();
      scheduleThumb();
    },18);
  }
  function thumbnail(target,e,kind) {
    const id=e.key || e.id;
    const previewActor=kind==='actions' ? (route.actor && P.compatible(e,actor) ? actor : preferred(e)) : undefined;
    const key=[kind,id,previewActor?.id,kind==='actions' ? route.partner : ''].join('/');
    const cacheable=kind!=='actions' || !(drafts.has(previewActor?.id) || drafts.has(route.partner));
    let im=cacheable && thumbCache.get(key);
    if(!im) {
      im=make('canvas'); im.width=162; im.height=90;
      if(kind==='people') atelierPreview.thumbnail(im,P.person(id),18,'face');
      else if(kind==='actions') {
        atelierPreview.actionCard(e,drafts.action(e,previewActor,route.partner).cast,sportView(e))(im,e.group==='游泳'?.10:.46);
      }
      else if(kind==='scenes') presetWorldView.sceneView(e)(im,35,.17,false,'standard');
      else presetWorldView.tile(im,id);
      if(cacheable) {
        if(thumbCache.size>=100) thumbCache.delete(thumbCache.keys().next().value);
        thumbCache.set(key,im);
      }
    }
    target.getContext('2d').drawImage(im,0,0,target.width,target.height);
  }
  function drawGrid() {
    const focus=document.activeElement;
    const cardFocus=focus.closest('#grid .card')?.dataset.id, pageFocus=$('pager').contains(focus) && focus.textContent;
    cancelThumbs();
    const results=found(), count=Math.max(1,Math.ceil(results.length/pageSize));
    if(shelf==='people' && !activeFilter.page) {
      const index=results.findIndex(e=>e.key===actor.id);
      activeFilter.page=1+Math.floor(Math.max(0,index)/pageSize);
    }
    activeFilter.page=Math.min(count,activeFilter.page||1);
    if(shelf==='people') syncPeopleLinks();
    $('matches').textContent=t('共 '+results.length+({people:' 位',actions:' 段',items:' 件',scenes:' 个'})[shelf],results.length+(results.length===1?' result':' results'));
    const grid=$('grid');grid.replaceChildren();
    if(!results.length) {const empty=make('div',ui('没有符合条件的预设。'),'empty'); empty.append(button(ui('清除筛选'),clearFilters));grid.append(empty);}
    const jobs=new Map(), epoch=thumbEpoch;
    if(typeof IntersectionObserver==='function') thumbsObserver=new IntersectionObserver(changes=>{
      if(epoch!==thumbEpoch) return;
      for(const {target,isIntersecting} of changes) if(isIntersecting && jobs.has(target)){
        thumbJobs.push({visible:target,draw:jobs.get(target)});jobs.delete(target);thumbsObserver.unobserve(target);
      }
      scheduleThumb();
    },{rootMargin:'120px'});
    for(const e of results.slice((activeFilter.page-1)*pageSize,activeFilter.page*pageSize)) {
      const [id,name,sub]=cardData(e), card=button('',()=>choose(id),currentId===id),kind=shelf;
      card.className='card';card.dataset.id=id; card.title=name;
      const im=make('canvas'); im.width=162; im.height=90;im.setAttribute('aria-hidden','true');
      card.append(im,make('strong',name),make('small',sub+(shelf==='actions' && route.actor && !P.compatible(e,actor)?t(' · 需换演员',' · Recast') : ''))); grid.append(card);
      const draw=()=>thumbnail(im,e,kind);
      if(thumbsObserver){jobs.set(im,draw);thumbsObserver.observe(im);} else thumbJobs.push({visible:im,draw});
    }
    scheduleThumb();
    pager($('pager'),activeFilter.page,count,page=>{activeFilter.page=page;drawGrid();$('browse-title').scrollIntoView({block:'nearest'});});
    if(cardFocus) [...grid.children].find(b=>b.dataset.id===cardFocus)?.focus({preventScroll:true});
    if(pageFocus) ([...$('pager').querySelectorAll('button:enabled')].find(b=>b.textContent===pageFocus)
      || $('pager').querySelector('button:enabled'))?.focus({preventScroll:true});
  }
  function frameModes(options) {
    for(const [name,fn,on] of options) $('frame-modes').append(button(ui(name),fn,on));
  }
  function buildInspector() {
    const desc=$('description'), details=$('details'), controls=$('controls'), modes=$('frame-modes');
    details.replaceChildren(); controls.replaceChildren(); modes.replaceChildren();
    $('incompatible').hidden=true; preview.hidden=false;
    const title=$('selection');
    if(shelf==='people') {
      const doc=actor.recipe;
      title.textContent=named('people',doc);
      const traits=[P.ages[doc.base],W.realms[doc.identity?.era],PineLooks.library.series[doc.identity?.series]].filter(Boolean).map(cat);
      if(drafts.has(doc.id)) traits.unshift(t('临时人物，刷新即清除','Temporary character · cleared on refresh'));
      desc.textContent=traits.join(' · ');
      frameModes([['全身',()=>{face=false;buildInspector();paint();},!face],['头像',()=>{face=true;buildInspector();paint();},face]]);
      const palette=make('div',undefined,'swatches'); palette.setAttribute('aria-label',t('服装及头发配色','Clothing and hair colours'));
      for(const slot of ['hair','top','bottom','shoes','accent']) {
        const swatch=make('i');swatch.style.backgroundColor=doc.colors[slot];palette.append(swatch);
      }
      details.append(palette);
      const available=M.findActions(actor,{eitherRole:true});
      const action=available.find(c=>c.id===route.action) || available.find(c=>c.id===(doc.base==='baby'?'cradle':'wave')) || available[0];
      const a=link(ui('用此人物选动作 →'),{view:'actions',actor:doc.id,action:action.id,scope:'actor',partner:route.partner,
        from:hash(peopleAddress(doc.id)).slice(1)});
      a.id='person-actions'; a.className='primary'; controls.append(a,make('small',t(available.length+' 段可演',available.length+' compatible actions')));
    } else if(shelf==='actions') {
      title.textContent=named('actions',clip);desc.textContent=[cat(M.domainLabels[clip.domain]),cat(clip.group),seconds(clip.seconds),ui(clip.roles.length===2?'双人':'单人')].filter(Boolean).join(' · ');
      const member=(name,p,kind)=>{
        const line=make('div',undefined,'cast-row');
        line.append(make('span',name),link(named('people',p.recipe),{view:'people',actor:p.id,action:clip.id}),
          button(ui(kind==='partner'?'换搭档':'换人物'),()=>openPicker(kind)));
        details.append(line);
      };
      member(t('出演人物 · ','Actor · ')+cat(P.ages[actor.recipe.base]),actor,'actor');
      if(!take) {
        $('incompatible').hidden=false;
        $('requirement').textContent=t('所需角色为 '+groupNames(clip.roles)+'。当前选中的是'+P.ages[actor.recipe.base]+'。','Required cast: '+groupNames(clip.roles)+'. Selected: '+cat(P.ages[actor.recipe.base])+'.');
      } else {
        if(clip.roles.length===2) {
          const other=take.cast.find(p=>p.id!==actor.id);
          member(t('搭档 · ','Partner · ')+cat(P.ages[other.recipe.base]),other,'partner');
        }
        if(take.items.length || take.wear.length) {
          const kit=make('div',undefined,'resource-list');
          kit.append(make('span',ui('随动作配备')));
          for(const {id,count} of take.items) kit.append(link(named('items',W.items.get(id))+(count>1?' ×'+count:''),{view:'world',shelf:'items',item:id,actor:actor.id,action:clip.id,partner:route.partner}));
          for(const wearable of take.wear) kit.append(make('span',I.option(wearable.id,wearable.label)));
          details.append(kit);
        }
        transport(clip.seconds);
      }
    } else if(shelf==='items') {
      title.textContent=named('items',item);
      desc.textContent=cat(W.families[item.family])+' · '+item.realms.map(k=>cat(W.realms[k])).join(t('、',', '));
      const related=clips.filter(c=>c.resources.items.includes(item.id) || c.resources.fixtures.some(p=>p.kind===item.id) || c.route===item.id || c.station===item.id);
      if(related.length) {
        const line=make('div',undefined,'resource-list');line.append(make('span',ui('相关动作')));
        for(const c of related.slice(0,4)) line.append(link(named('actions',c),{view:'actions',action:c.id,
          actor:P.compatible(c,drafts.person(route.actor))?route.actor:undefined,partner:route.partner}));
        details.append(line);
      }
    } else {
      title.textContent=named('scenes',scene); desc.textContent=cat(W.realms[scene.realm])+' · '+t(scene.score.scene.length+' 件预设物品',objects(scene.score.scene.length));
      if(scene.score.scene.some(p=>W.items.get(p.kind).interior?.cutHeight!==undefined))
        frameModes([['外观',()=>{inside=false;buildInspector();paint();},!inside],['内部',()=>{inside=true;buildInspector();paint();},inside]]);
      const set=make('div',undefined,'resource-list');
      for(const id of new Set(scene.score.scene.map(p=>p.kind))) set.append(link(named('items',W.items.get(id)),{view:'world',shelf:'items',item:id,scene:scene.id}));
      details.append(set);
      const mode=make('label',ui('精细度 ')), select=make('select');select.setAttribute('aria-label',t('场景精细度','Scene detail'));
      select.add(new Option(ui('精细'),'figure'));select.add(new Option(ui('标准'),'standard'));select.value=detail?'figure':'standard';
      select.onchange=()=>{detail=select.value==='figure';paint();};mode.append(select);details.append(mode);
      const lead=scene.score.steps[0];
      if(lead) {
        const line=make('div',undefined,'cast-row');
        line.append(make('span',ui('场景表演')),link(named('actions',M.actions.get(lead.action)),{view:'actions',actor:P.person(lead.actors[0])?.id,action:lead.action}));
        details.append(line); transport(scene.duration);
      }
    }
    if(location.protocol!=='file:' && shelf!=='items' && (shelf!=='actions' || take)) {
      const trial=shelf==='people' ? drafts.has(actor.id) : take?.cast.some(member=>drafts.has(member.id));
      if(trial) {
        const three=button(t('三维预览','3D preview'),()=>openTrialPreview(take || drafts.action(M.actions.get('idle'),actor)));
        three.className='three-view';controls.append(three);
      } else {
        const page=new URL('three.html',location.href);
        const params=shelf==='scenes' ? {scene:scene.id,from:'world'} : {
          actor:actor.id,action:shelf==='people'?'idle':clip.id,from:shelf==='people'?'atelier':'studio'};
        if(take?.cast.length===2) params.partner=take.cast.find(p=>p.id!==actor.id).id;
        page.search=new URLSearchParams({...params,lang:I.lang,show:'studio',play:'0'});
        const three=make('a',ui('三维预览 ↗'),'three-view');three.href=page;controls.append(three);
      }
    }
    preview.setAttribute('aria-label',title.textContent+t(' 可旋转预览',' · rotatable preview'));
    for(const id of ['turn-left','turn-right']) $(id).disabled=shelf==='actions' && !take;
  }
  function openTrialPreview(selection) {
    const frame=make('iframe'), dialog=$('trial-preview');
    dialog.querySelector('iframe')?.remove();
    frame.title=t('临时人物的三维预览','Temporary character in 3D');
    frame.trialCast={step:selection.step,recipes:selection.cast.filter(member=>drafts.has(member.id)).map(member=>member.recipe)};
    frame.src='three.html?'+new URLSearchParams({lang:I.lang,show:'studio',play:'0'});
    dialog.append(frame);dialog.showModal();
  }
  $('close-trial-preview').onclick=()=>$('trial-preview').close();
  $('trial-preview').onclose=()=>{if(!$('trial-preview').open) $('trial-preview').querySelector('iframe')?.remove();};
  let duration=1;
  function transport(seconds) {
    duration=seconds;
    const row=make('div',undefined,'transport'), play=button(ui(playing?'暂停':'播放'),togglePlay);
    play.id='play'; play.className='primary';
    const scrub=make('input');scrub.id='scrub';scrub.type='range';scrub.min=0;scrub.max=1000;scrub.value=Math.round(phase*1000);
    scrub.setAttribute('aria-label',t('动作进度','Playback position'));
    scrub.oninput=()=>{stop();play.textContent=ui('播放');phase=Number(scrub.value)/1000;paint();};
    const clock=make('output');clock.id='clock';row.append(play,scrub,clock);$('controls').append(row);
  }
  function togglePlay() {
    if(playing) {stop();$('play').textContent=ui('播放');return;}
    if(phase>=1) phase=0;
    playing=true; $('play').textContent=ui('暂停'); const start=performance.now()-phase*duration*1000;
    function tick(now) {
      if(!playing) return;
      if(!lastTick || now-lastTick>=85) {
        phase=((now-start)/(duration*1000))%1;
        paint();lastTick=now;
      }
      raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
  }
  function sizePreview() {
    const box=preview.getBoundingClientRect(), scale=Math.min(1,520/Math.max(1,box.width));
    const w=Math.max(2,Math.round(box.width*scale)),h=Math.max(2,Math.round(box.height*scale));
    if(preview.width!==w || preview.height!==h){preview.width=w;preview.height=h;}
  }
  function paint() {
    if(!route || route.view==='skills') return;
    $('angle').textContent=Math.round((angle%360+360)%360)+'°';
    if($('clock')) {
      $('clock').textContent=seconds((phase*duration).toFixed(1));$('scrub').value=Math.round(phase*1000);
    }
    if(shelf==='people') {
      personMirror ||= atelierPreview.create(preview,M);
      personMirror.show({actor,bearing:angle,view:face?'face':'body',u:.17,fit:true});
      return;
    }
    sizePreview();
    if(shelf==='actions' && take) {
      actionPaint ||= atelierPreview.actionCard(clip,take.cast,angle);
      actionPaint(preview,phase);
    } else if(shelf==='scenes') {
      worldPaint ||= presetWorldView.sceneView(scene);
      worldPaint(preview,angle,phase,inside,detail?'figure':'standard');
    } else if(shelf==='items') presetWorldView.tile(preview,item.id,angle);
    else preview.getContext('2d').clearRect(0,0,preview.width,preview.height);
  }
  function rotate(degrees) {angle=(angle+degrees+360)%360;actionPaint=null;paint();}
  $('turn-left').onclick=()=>rotate(-30);$('turn-right').onclick=()=>rotate(30);
  let drag;
  preview.onpointerdown=e=>{if(!take && shelf==='actions') return;drag={x:e.clientX,angle};preview.setPointerCapture(e.pointerId);};
  preview.onpointermove=e=>{if(drag) rotate(drag.angle+(e.clientX-drag.x)*.7-angle);};
  preview.onpointerup=preview.onpointercancel=()=>{drag=null;};
  function openPicker(kind) {
    stop();if($('play')) $('play').textContent=ui('播放');
    lastFocus=document.activeElement; pickerKind=kind;pickerPage=1;pickerAge='';
    pickerCandidates=kind==='partner'?P.partners(clip,actor):allActors().filter(p=>P.compatible(clip,p));
    $('picker-title').textContent=kind==='partner'?t('为「'+actor.label+'」选搭档','Choose a partner for '+named('people',actor.recipe)):t('为「'+clip.label+'」选人物','Cast '+named('actions',clip));
    $('pick-query').value='';drawPicker();$('picker').showModal();$('pick-query').focus();
  }
  function drawPicker() {
    const ages=new Set(pickerCandidates.map(p=>p.recipe.base)), container=$('pick-ages');
    container.replaceChildren();
    if(ages.size>1) for(const [id,name] of Object.entries({'':'全部年龄',...P.ages})) {
      if(!id || ages.has(id)) container.append(button(ui(name),()=>{pickerAge=id;pickerPage=1;drawPicker();
        [...container.children].find(b=>b.getAttribute('aria-pressed')==='true')?.focus();},pickerAge===id));
    }
    const matches=pickerCandidates.filter(p=>(!pickerAge||p.recipe.base===pickerAge) && contains(personText(peopleById.get(p.id)),$('pick-query').value));
    $('pick-count').textContent=t(matches.length+' 位符合角色要求',matches.length+' compatible performers');
    const list=$('pick-list');list.replaceChildren();
    for(const p of matches.slice((pickerPage-1)*8,pickerPage*8)) {
      const b=button(named('people',p.recipe),()=>{
        $('picker').close();
        go({...route,action:clip.id,actor:pickerKind==='actor'?p.id:actor.id,
          partner:pickerKind==='partner'?p.id:undefined});
      });
      b.dataset.id=p.id;
      const im=make('canvas');im.width=54;im.height=30;im.setAttribute('aria-hidden','true');
      b.prepend(im); b.append(make('small',cat(P.ages[p.recipe.base])));list.append(b);
      thumbJobs.push({visible:im,draw:()=>thumbnail(im,peopleById.get(p.id),'people')});
    }
    scheduleThumb();
    if(!matches.length) list.append(make('p',ui('没有匹配的人物，试试另一个关键词。'),'empty'));
    pager($('pick-pager'),pickerPage,Math.ceil(matches.length/8),n=>{pickerPage=n;drawPicker();});
  }
  $('picker').onclose=()=>{if(lastFocus?.isConnected) lastFocus.focus();};
  $('dismiss').onclick=()=>$('picker').close();
  $('resolve-cast').onclick=()=>openPicker('actor');
  $('pick-query').oninput=()=>{pickerPage=1;drawPicker();};
  $('query').oninput=()=>{activeFilter.q=$('query').value;activeFilter.page=1;drawGrid();};
  $('copy-prompt').onclick=async()=>{
    const prompt=$('prompt');
    try {await navigator.clipboard.writeText(prompt.textContent);$('copy-status').textContent=t('已复制','Copied');}
    catch {const range=document.createRange();range.selectNodeContents(prompt);const selection=window.getSelection();
      selection.removeAllRanges(); selection.addRange(range);$('copy-status').textContent=t('已选中请求，可复制','Prompt selected for copying');}
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden && playing) togglePlay();});
  document.querySelector('.skip').onclick=e=>{e.preventDefault();$('main').focus();};
  $('jump-catalog').onclick=()=>{$('browse-title').focus({preventScroll:true});$('browse-title').scrollIntoView({block:'start'});};
  const selected=()=>actor.recipe;
  function useCharacter(raw) {
    const doc=drafts.use(raw);
    const address=hash({view:'people',...filters.people,actor:doc.id});
    history.replaceState(history.state,'',address);
    update();
  }
  $('edit-person').onclick=()=>layerCharacterStudio.open(selected(),'edit',useCharacter);
  $('random-person').onclick=()=>layerCharacterStudio.open(selected(),'random',useCharacter);
  $('export-person').onclick=()=>layerCharacterStudio.download(selected());
  $('import-person').onclick=()=>$('person-file').click();
  $('person-file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file) return;
    try {
      const doc=PineLooks.prepare(JSON.parse(await file.text())).recipe;
      $('file-status').textContent='';layerCharacterStudio.open(doc,'import',useCharacter);
    } catch {
      $('file-status').textContent=t('无法导入。请使用有效的人物配方 JSON 文件。','Import failed. Choose a valid character recipe JSON file.');
    }
  };
  $('language').onchange=()=>{
    const params=location.hash.includes('view=')?new URLSearchParams(location.hash.slice(1)):new URLSearchParams(location.search);
    const resume=playing;I.set($('language').value);params.set('view',route.view);params.set('lang',I.lang);
    history.replaceState(history.state,'','#'+params.toString());
    update();if(resume && $('play'))togglePlay();
  };
  window.addEventListener('hashchange',update);
  window.addEventListener('pageshow',event=>{
    if(!event.persisted) return;
    drafts.clear();
    for(const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    update();
  });
  new ResizeObserver(()=>{if(route && shelf!=='people' && shelf!=='skills') paint();}).observe($('picture'));
  update();
})();
