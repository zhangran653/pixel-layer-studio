(() => {
  const P=PinePresets, M=PineMotion, W=PineWorld, $=id=>document.getElementById(id);
  const sections={
    people:['人物图鉴','挑一位人物，环视穿搭，再看看能演哪些动作。','人物'],
    actions:['动作图鉴','选动作、换演员，同一段表演可以由不同人物出演。','动作'],
    world:['世界图鉴','环视预设场景，查看建筑内部和场景物件。','世界'],
    skills:['创作 Skills','用同一套预设和像素切片，为自己的项目继续创作。','Skills']
  };
  const people=[...P.people.values()].map(doc=>pineCharacterGallery.entry(doc.id,doc)).sort((a,b)=>a.priority-b.priority);
  const featured=['tennis-forehand','swim-freestyle','ski-carve','drink','highfive','cradle','walk','type','wave'];
  const clips=[...new Set([...featured.map(id=>M.actions.get(id)),...M.actions.values()])];
  const peopleById=new Map(people.map(e=>[e.key,e]));
  const preview=$('preview'), pageSize=9;
  const peopleFacets=['era','series','hair','garment','gear','season','region','field','setting','profile'];
  const groupNames=roles=>roles.map(tags=>tags.map(t=>P.ages[t] || (t==='mandible'?'可开合下颌':t)).join('、')).join(' ＋ ');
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
    for(const [k,v] of Object.entries(values)) if(v!==undefined && v!==null && v!=='') p.set(k,v);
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
    const q=new URLSearchParams(location.search), f=new URLSearchParams(location.hash.slice(1));
    const p=f.has('view') ? f : q;
    const view=p.get('view') || (p.has('scene')?'world':'people');
    const actor=P.person(p.get('actor') || p.get('person') || p.get('preset'))?.id;
    const from=new URLSearchParams(p.get('from') || '');
    return {view:Object.hasOwn(sections,view)?view:'people',actor,partner:P.person(p.get('partner'))?.id,
      action:M.actions.has(p.get('action'))?p.get('action'):undefined,
      scene:P.scenes.has(p.get('scene'))?p.get('scene'):undefined,item:W.items.has(p.get('item'))?p.get('item'):undefined,
      shelf:p.get('shelf')==='items'||p.has('item')?'items':'scenes',scope:p.get('scope')==='actor' && actor?'actor':'all',
      ...(view==='people' ? {list:readPeopleList(p)} : {}),
      ...(view==='actions' && from.get('view')==='people' && P.people.has(from.get('actor')) ? {from:from.toString()} : {}),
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
    if(location.hash!==address) history.replaceState(history.state,'',address);
    $('main-nav').querySelector('[data-view="people"]').href=address;
    for(const a of document.querySelectorAll('#person-actions, #main-nav [data-view="actions"]')) {
      const target=new URLSearchParams(a.hash.slice(1));
      target.set('from',address.slice(1));
      a.hash=target.toString();
    }
  }
  function update() {
    const old=route; route=read();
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
    actor=P.person(actorId) || P.person(people[0].key);
    clip=M.actions.get(route.action) || clips[0];
    if(view==='actions') {
      if(route.scope==='actor' && !P.compatible(clip,actor)) clip=M.findActions(actor,{eitherRole:true})[0];
      if(!actorId) actor=preferred(clip);
      if(P.compatible(clip,actor)) {
        const companion=P.partners(clip,actor).find(p=>p.id===route.partner);
        take=P.cast(clip,actor,companion);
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
    const [title,subtitle,short]=sections[view];
    document.title=title+' · 松溪像素世界'; $('title').textContent=title; $('subtitle').textContent=subtitle;
    const back=$('return-person');
    back.hidden=!route.from;
    if(route.from) {
      const origin=new URLSearchParams(route.from), page=readPeopleList(origin).page;
      const label='返回人物图鉴'+(page ? ' · 第 '+page+' 页' : '');
      back.href='#'+route.from;
      back.textContent='← '+label;
      back.title=P.people.get(origin.get('actor')).label;
      back.setAttribute('aria-label',label+'，'+back.title);
    }
    $('total').textContent=({people:P.people.size+' 位预设人物',actions:M.actions.size+' 段独立动作',world:P.scenes.size+' 个场景 · '+W.items.size+' 件物品',skills:'MIT 许可'})[view];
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
    $('skills').hidden=view!=='skills'; $('work-area').hidden=view==='skills';
    cancelThumbs();
    if(view==='skills') return;
    $('browse-title').textContent=view==='world'?'浏览预设':'浏览'+short;
    $('preview-title').textContent=(view==='world'?(shelf==='items'?'物件':'场景'):short)+'预览';
    $('query').placeholder=({people:'搜索人物、穿搭或系列',actions:'搜索动作、器材或关键词',items:'搜索名称、类型或时代',scenes:'搜索场景、物件或时代'})[shelf];
    $('query').value=activeFilter.q;
    buildFilters(); buildInspector(); drawGrid(); paint();
    if(view==='people' && old?.from && '#'+old.from===location.hash) {
      const target=[...$('grid').children].find(card=>card.dataset.id===actor.id) || $('browse-title');
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'nearest'});
    } else if(view==='actions' && old?.view==='people' && route.from) back.focus({preventScroll:true});
  }
  function facet(key,label,entries) {
    const wrapper=make('label',label+' '), select=make('select');
    select.setAttribute('aria-label',label);select.dataset.filter=key;
    select.add(new Option('全部',''));
    for(const [id,name] of Object.entries(entries)) select.add(new Option(name,id));
    select.value=activeFilter[key] || '';
    select.onchange=()=>{activeFilter[key]=select.value; if(key==='domain') activeFilter.group='';
      activeFilter.page=1; buildFilters();drawGrid();};
    wrapper.append(select);return wrapper;
  }
  function chips(entries, key) {
    for(const [id,label] of Object.entries(entries)) $('quick').append(button(label,()=>{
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
      const more=make('details'), summary=make('summary','穿搭与系列筛选');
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
        row.append(button(route.scope==='actor'?'✓ 仅此人物可演':'仅此人物可演',()=>{
          go({...route,scope:route.scope==='actor'?'all':'actor'});
        },route.scope==='actor'));
      }
      facets.append(row);
    } else {
      for(const [id,name] of [['scenes','场景'],['items','物件']]) quick.append(button(name,()=>{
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
  function found() {
    const f=activeFilter;
    if(shelf==='people') return people.filter(e=>contains(e.text,f.q) && Object.entries(e.facets).every(([k,vs])=>!f[k] || vs.includes(f[k])));
    if(shelf==='actions') {
      const matches=new Set(M.findActions(route.scope==='actor'?actor:null,{...f,query:f.q,eitherRole:true}));
      return clips.filter(c=>matches.has(c));
    }
    if(shelf==='items') return [...W.items.values()].filter(d=>(!f.era||d.realms.includes(f.era)) &&
      (!f.family||d.family===f.family) && contains([d.id,d.label,W.families[d.family],...d.realms.map(k=>W.realms[k])].join(' '),f.q));
    return [...P.scenes.values()].filter(d=>(!f.era||f.era===d.realm) &&
      contains([d.id,d.label,W.realms[d.realm],...d.score.scene.map(p=>W.items.get(p.kind).label)].join(' '),f.q));
  }
  function clearFilters() {
    Object.keys(activeFilter).forEach(k=>delete activeFilter[k]);Object.assign(activeFilter,{q:'',page:1});
    $('query').value=''; buildFilters();drawGrid();$('query').focus();
  }
  function pager(parent,page,count,onTurn) {
    parent.replaceChildren(); if(count<=1) return;
    for(const [label,num] of [['上一页',page-1],['下一页',page+1]]) {
      const b=button(label,()=>onTurn(num));b.disabled=num<1 || num>count;
      if(num>page) {
        const jump=make('select');jump.setAttribute('aria-label','跳到页码');
        for(let i=1;i<=count;i++) jump.add(new Option(i+' / '+count,i));
        jump.value=String(page);jump.onchange=()=>onTurn(Number(jump.value));parent.append(jump);
      }
      parent.append(b);
    }
  }
  function cardData(e) {
    if(shelf==='people') return [e.key,e.doc.label,[P.ages[e.doc.base],PineLooks.library.series[e.doc.identity?.series]].filter(Boolean).join(' · ')];
    if(shelf==='actions') return [e.id,e.label,e.group+' · '+e.seconds+' 秒'];
    if(shelf==='items') return [e.id,e.label,W.families[e.family]];
    return [e.id,e.label,W.realms[e.realm]+' · '+e.score.scene.length+' 件物品'];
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
    let im=thumbCache.get(key);
    if(!im) {
      im=make('canvas'); im.width=162; im.height=90;
      if(kind==='people') atelierPreview.thumbnail(im,P.person(id),18,'face');
      else if(kind==='actions') {
        const companion=P.partners(e,previewActor).find(p=>p.id===route.partner);
        atelierPreview.actionCard(e,P.cast(e,previewActor,companion).cast,sportView(e))(im,e.group==='游泳'?.10:.46);
      }
      else if(kind==='scenes') presetWorldView.sceneView(e)(im,35,.17,false,'standard');
      else presetWorldView.tile(im,id);
      if(thumbCache.size>=100) thumbCache.delete(thumbCache.keys().next().value);
      thumbCache.set(key,im);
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
    $('matches').textContent='共 '+results.length+({people:' 位',actions:' 段',items:' 件',scenes:' 个'})[shelf];
    const grid=$('grid');grid.replaceChildren();
    if(!results.length) {const empty=make('div','没有符合条件的预设。','empty'); empty.append(button('清除筛选',clearFilters));grid.append(empty);}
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
      card.append(im,make('strong',name),make('small',sub+(shelf==='actions' && route.actor && !P.compatible(e,actor)?' · 需换演员':''))); grid.append(card);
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
    for(const [name,fn,on] of options) $('frame-modes').append(button(name,fn,on));
  }
  function buildInspector() {
    const desc=$('description'), details=$('details'), controls=$('controls'), modes=$('frame-modes');
    details.replaceChildren(); controls.replaceChildren(); modes.replaceChildren();
    $('incompatible').hidden=true; preview.hidden=false;
    const title=$('selection');
    if(shelf==='people') {
      const doc=P.people.get(actor.id);
      title.textContent=doc.label;
      desc.textContent=[P.ages[doc.base],W.realms[doc.identity?.era],PineLooks.library.series[doc.identity?.series]].filter(Boolean).join(' · ');
      frameModes([['全身',()=>{face=false;buildInspector();paint();},!face],['头像',()=>{face=true;buildInspector();paint();},face]]);
      const palette=make('div',undefined,'swatches'); palette.setAttribute('aria-label','服装及头发配色');
      for(const slot of ['hair','top','bottom','shoes','accent']) {
        const swatch=make('i');swatch.style.backgroundColor=doc.colors[slot];palette.append(swatch);
      }
      details.append(palette);
      const available=M.findActions(actor,{eitherRole:true});
      const action=available.find(c=>c.id===route.action) || available.find(c=>c.id===(doc.base==='baby'?'cradle':'wave')) || available[0];
      const a=link('用此人物选动作 →',{view:'actions',actor:doc.id,action:action.id,scope:'actor',partner:route.partner,
        from:hash(peopleAddress(doc.id)).slice(1)});
      a.id='person-actions'; a.className='primary'; controls.append(a,make('small',available.length+' 段可演'));
    } else if(shelf==='actions') {
      title.textContent=clip.label;desc.textContent=[M.domainLabels[clip.domain],clip.group,clip.seconds+' 秒',clip.roles.length===2?'双人':'单人'].filter(Boolean).join(' · ');
      const member=(name,p,kind)=>{
        const line=make('div',undefined,'cast-row');
        line.append(make('span',name),link(p.label,{view:'people',actor:p.id,action:clip.id}),
          button(kind==='partner'?'换搭档':'换人物',()=>openPicker(kind)));
        details.append(line);
      };
      member('出演人物 · '+P.ages[actor.recipe.base],actor,'actor');
      if(!take) {
        $('incompatible').hidden=false;
        $('requirement').textContent='所需角色为 '+groupNames(clip.roles)+'。当前选中的是'+P.ages[actor.recipe.base]+'。';
      } else {
        if(clip.roles.length===2) {
          const other=take.cast.find(p=>p.id!==actor.id);
          member('搭档 · '+P.ages[other.recipe.base],other,'partner');
        }
        if(take.items.length || take.wear.length) {
          const kit=make('div',undefined,'resource-list');
          kit.append(make('span','随动作配备'));
          for(const {id,count,label} of take.items) kit.append(link(label+(count>1?' ×'+count:''),{view:'world',shelf:'items',item:id,actor:actor.id,action:clip.id,partner:route.partner}));
          for(const wearable of take.wear) kit.append(make('span',wearable.label));
          details.append(kit);
        }
        transport(clip.seconds);
      }
    } else if(shelf==='items') {
      title.textContent=item.label;
      desc.textContent=W.families[item.family]+' · '+item.realms.map(k=>W.realms[k]).join('、');
      const related=clips.filter(c=>c.resources.items.includes(item.id) || c.resources.fixtures.some(p=>p.kind===item.id) || c.route===item.id || c.station===item.id);
      if(related.length) {
        const line=make('div',undefined,'resource-list');line.append(make('span','相关动作'));
        for(const c of related.slice(0,4)) line.append(link(c.label,{view:'actions',action:c.id,
          actor:P.compatible(c,P.person(route.actor))?route.actor:undefined,partner:route.partner}));
        details.append(line);
      }
    } else {
      title.textContent=scene.label; desc.textContent=W.realms[scene.realm]+' · '+scene.score.scene.length+' 件预设物品';
      if(scene.score.scene.some(p=>W.items.get(p.kind).interior?.cutHeight!==undefined))
        frameModes([['外观',()=>{inside=false;buildInspector();paint();},!inside],['内部',()=>{inside=true;buildInspector();paint();},inside]]);
      const set=make('div',undefined,'resource-list');
      for(const id of new Set(scene.score.scene.map(p=>p.kind))) set.append(link(W.items.get(id).label,{view:'world',shelf:'items',item:id,scene:scene.id}));
      details.append(set);
      const mode=make('label','精细度 '), select=make('select');select.setAttribute('aria-label','场景精细度');
      select.add(new Option('精细','figure'));select.add(new Option('标准','standard'));select.value=detail?'figure':'standard';
      select.onchange=()=>{detail=select.value==='figure';paint();};mode.append(select);details.append(mode);
      const lead=scene.score.steps[0];
      if(lead) {
        const line=make('div',undefined,'cast-row');
        line.append(make('span','场景表演'),link(M.actions.get(lead.action).label,{view:'actions',actor:P.person(lead.actors[0])?.id,action:lead.action}));
        details.append(line); transport(scene.duration);
      }
    }
    if(location.protocol!=='file:' && shelf!=='items' && (shelf!=='actions' || take)) {
      const page=new URL('three.html',location.href);
      const params=shelf==='scenes' ? {scene:scene.id,from:'world'} : {
        actor:actor.id,action:shelf==='people'?'idle':clip.id,from:shelf==='people'?'atelier':'studio'};
      if(take?.cast.length===2) params.partner=take.cast.find(p=>p.id!==actor.id).id;
      page.search=new URLSearchParams({...params,show:'studio',play:'0'});
      const three=make('a','三维预览 ↗','three-view');three.href=page;controls.append(three);
    }
    preview.setAttribute('aria-label',title.textContent+' 可旋转预览');
    for(const id of ['turn-left','turn-right']) $(id).disabled=shelf==='actions' && !take;
  }
  let duration=1;
  function transport(seconds) {
    duration=seconds;
    const row=make('div',undefined,'transport'), play=button(playing?'暂停':'播放',togglePlay);
    play.id='play'; play.className='primary';
    const scrub=make('input');scrub.id='scrub';scrub.type='range';scrub.min=0;scrub.max=1000;scrub.value=Math.round(phase*1000);
    scrub.setAttribute('aria-label','动作进度');
    scrub.oninput=()=>{stop();play.textContent='播放';phase=Number(scrub.value)/1000;paint();};
    const clock=make('output');clock.id='clock';row.append(play,scrub,clock);$('controls').append(row);
  }
  function togglePlay() {
    if(playing) {stop();$('play').textContent='播放';return;}
    if(phase>=1) phase=0;
    playing=true; $('play').textContent='暂停'; const start=performance.now()-phase*duration*1000;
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
      $('clock').textContent=(phase*duration).toFixed(1)+' 秒';$('scrub').value=Math.round(phase*1000);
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
    stop();if($('play')) $('play').textContent='播放';
    lastFocus=document.activeElement; pickerKind=kind;pickerPage=1;pickerAge='';
    pickerCandidates=kind==='partner'?P.partners(clip,actor):allActors().filter(p=>P.compatible(clip,p));
    $('picker-title').textContent=kind==='partner'?'为「'+actor.label+'」选搭档':'为「'+clip.label+'」选人物';
    $('pick-query').value='';drawPicker();$('picker').showModal();$('pick-query').focus();
  }
  function drawPicker() {
    const ages=new Set(pickerCandidates.map(p=>p.recipe.base)), container=$('pick-ages');
    container.replaceChildren();
    if(ages.size>1) for(const [id,name] of Object.entries({'':'全部年龄',...P.ages})) {
      if(!id || ages.has(id)) container.append(button(name,()=>{pickerAge=id;pickerPage=1;drawPicker();
        [...container.children].find(b=>b.getAttribute('aria-pressed')==='true')?.focus();},pickerAge===id));
    }
    const matches=pickerCandidates.filter(p=>(!pickerAge||p.recipe.base===pickerAge) && contains(peopleById.get(p.id).text,$('pick-query').value));
    $('pick-count').textContent=matches.length+' 位符合角色要求';
    const list=$('pick-list');list.replaceChildren();
    for(const p of matches.slice((pickerPage-1)*8,pickerPage*8)) {
      const b=button(p.label,()=>{
        $('picker').close();
        go({...route,action:clip.id,actor:pickerKind==='actor'?p.id:actor.id,
          partner:pickerKind==='partner'?p.id:undefined});
      });
      b.dataset.id=p.id;
      const im=make('canvas');im.width=54;im.height=30;im.setAttribute('aria-hidden','true');
      b.prepend(im); b.append(make('small',P.ages[p.recipe.base]));list.append(b);
      thumbJobs.push({visible:im,draw:()=>thumbnail(im,peopleById.get(p.id),'people')});
    }
    scheduleThumb();
    if(!matches.length) list.append(make('p','没有匹配的人物，试试另一个关键词。','empty'));
    pager($('pick-pager'),pickerPage,Math.ceil(matches.length/8),n=>{pickerPage=n;drawPicker();});
  }
  $('picker').onclose=()=>{if(lastFocus?.isConnected) lastFocus.focus();};
  $('dismiss').onclick=()=>$('picker').close();
  $('resolve-cast').onclick=()=>openPicker('actor');
  $('pick-query').oninput=()=>{pickerPage=1;drawPicker();};
  $('query').oninput=()=>{activeFilter.q=$('query').value;activeFilter.page=1;drawGrid();};
  $('copy-prompt').onclick=async()=>{
    const prompt=$('prompt');
    try {await navigator.clipboard.writeText(prompt.textContent);$('copy-status').textContent='已复制';}
    catch {const range=document.createRange();range.selectNodeContents(prompt);const selection=window.getSelection();
      selection.removeAllRanges(); selection.addRange(range);$('copy-status').textContent='已选中请求，可复制';}
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden && playing) togglePlay();});
  document.querySelector('.skip').onclick=e=>{e.preventDefault();$('main').focus();};
  $('jump-catalog').onclick=()=>{$('browse-title').focus({preventScroll:true});$('browse-title').scrollIntoView({block:'start'});};
  window.addEventListener('hashchange',update);
  new ResizeObserver(()=>{if(route && shelf!=='people' && shelf!=='skills') paint();}).observe($('picture'));
  update();
})();
