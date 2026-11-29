// Edit an isolated recipe. The catalogue changes only when the user accepts the preview.
const createLayerCharacterStudio = () => {
  const L=PineLooks, I=LayerLocale, t=I.text, $=id=>document.getElementById(id);
  const captions={
    female:['女性','Feminine adult'],male:['男性','Masculine adult'],child:['儿童','Child'],toddler:['幼儿','Toddler'],baby:['婴儿','Baby'],
    hair:['发型','Hairstyle'],top:['上装','Top'],bottom:['下装','Bottom'],shoes:['鞋履','Shoes'],neck:['领饰','Neckwear'],hat:['帽子','Hat'],
    eyes:['眼型','Eyes'],brows:['眉型','Brows'],nose:['鼻型','Nose'],mouth:['嘴型','Lips'],height:['身高','Height'],shoulders:['肩宽','Shoulders'],
    arms:['手臂长度','Arm length'],legs:['腿长','Leg length'],faceWidth:['脸宽','Face width'],eyeSpacing:['眼距','Eye spacing'],jaw:['下颌宽度','Jaw width'],
    bag:['包袋','Bag'],attachment:['背带挂件','Pack attachment'],glasses:['眼镜','Glasses'],ears:['耳饰','Earrings'],wrist:['腕饰','Wristwear'],
    bottle:['水壶','Bottle'],phone:['手机','Phone'],laptop:['电脑','Laptop'],hairAccessory:['发饰','Hair accessory'],audio:['耳机与听辅','Audio & hearing'],belt:['腰带','Belt'],
    brooch:['胸针','Brooch'],gloves:['手套','Gloves'],charm:['挂件','Charm'],implement:['手持物','Handheld item']
  };
  const dyes={skin:['肤色','Skin'],hair:['发色','Hair'],eyes:['瞳色','Iris'],top:['上装色','Top'],bottom:['下装色','Bottom'],shoes:['鞋色','Shoes'],accent:['点缀色','Trim']};
  const groups={form:['体型','Body'],face:['五官','Face'],profile:['头型与轮廓','Head & profile'],clothes:['发型与衣装','Hair & clothes'],gear:['配饰','Accessories'],colour:['配色','Colours'],identity:['身份','Identity'],random:['随机设置','Random settings']};
  let draft, model, mirror, commit, group, angle, near, settings, previous, candidates;
  const cap=key=>t(...captions[key]);
  function paint() {
    mirror.show({actor:model,bearing:angle,view:near?'face':'body',u:.17,fit:group!=='form'});
    $('creator-frame').textContent=near?t('看全身','Full body'):t('看头像','Portrait');
  }
  function change(fn, rebuild=false) {
    try {
      const copy=structuredClone(draft), next=fn(copy) || copy;
      next.packs[L.core]=L.editingRelease(next);
      const actor=L.build(next);
      draft=next; model=actor; $('creator-status').textContent=''; paint();
      if(rebuild) fields();
    } catch {
      $('creator-status').textContent=t('这个选项和当前配方不兼容，请换一种搭配。','This option is incompatible with the current recipe. Choose another combination.');
      fields();
    }
  }
  const area=()=>$('creator-fields');
  function field(caption,input,id) {
    const label=document.createElement('label');
    label.append(document.createTextNode(caption),input); input.id='edit-'+id; area().append(label);
  }
  function select(id,title,choices,value,apply) {
    const input=document.createElement('select');
    for(const [key,name] of choices) input.add(new Option(name,key));
    input.value=value??''; input.onchange=()=>apply(input.value); field(title,input,id);
  }
  const choices=opts=>Object.entries(opts).map(([k,v])=>[k,I.option(k,v.label || v)]);
  function fields() {
    area().replaceChildren();
    for(const b of $('creator-tabs').children) b.setAttribute('aria-pressed',String(b.dataset.key===group));
    if(group==='form') {
      select('profile',t('年龄与体型','Age and build'),Object.keys(L.bodyProfiles).map(k=>[k,cap(k)]),L.bodyProfileOf(draft),v=>change(d=>{
        const next=L.withBodyProfile(d,v);
        if(v==='baby' && d.base!=='baby') L.applyFacePreset(next,L.infantFacePresets['infant-round']);
        return next;
      },true));
    } else if(group==='face') {
      const faces=draft.base==='baby'?L.infantFacePresets:L.facePresets;
      select('face',t('五官组合','Face preset'),[['',t('当前组合','Current mix')],...choices(faces)],'',v=>{if(v)change(d=>L.applyFacePreset(d,faces[v]),true);});
      for(const [key,list] of Object.entries(L.features)) select(key,cap(key),choices(list),draft.face?.[key] || 'classic',v=>change(d=>{
        d.face={...(d.face || L.facePresets.classic.face),[key]:v};
      }));
    } else if(group==='clothes') {
      select('outfit',t('整套穿搭','Outfit'),[['',t('当前搭配','Current outfit')],...choices(L.outfits)],'',v=>{if(v)change(d=>L.applyOutfit(d,L.outfits[v]),true);});
      for(const [key,list] of Object.entries(L.slots)) select(key,cap(key),choices(key==='hair'?L.hairOptions(draft.base):list),draft.parts[key],v=>change(d=>{
        if(key==='bottom') delete d.skirtEase;
        d.parts[key]=v;
      },key==='top' || key==='bottom'));
      const hats=new Map([['none',t('无帽饰','No hat')]]), packs=new Map(L.catalog);
      for(const pack of draft.embeddedPacks || []) packs.set(pack.id+'@'+pack.release,pack);
      for(const pack of packs.values()) {
        if(pack.id===L.core && pack.release!==draft.packs[L.core]) continue;
        for(const part of pack.parts) hats.set(pack.id+'/'+part.id+'@'+pack.release,I.option(part.id,part.label));
      }
      const current=draft.parts.hat, owner=current.split('/')[0];
      select('hat',cap('hat'),hats,current==='none'?'none':current+'@'+draft.packs[owner],v=>change(d=>{
        const [qualified,version]=v.split('@');
        L.applyOutfit(d,{parts:{hat:qualified},packs:{[qualified.split('/')[0]]:version},colors:{},keepAccessories:true});
      }));
    } else if(group==='gear') {
      for(const [key,list] of Object.entries(L.wearables)) {
        select(key,cap(key),[['',t('无','None')],...choices(list)],draft.parts[key],v=>change(d=>{
          if(v) d.parts[key]=v; else delete d.parts[key];
        }));
      }
    } else if(group==='colour') {
      const extras={...L.portraitColors,...L.gearColors,...(L.seasonalWardrobe.embroidered(draft.parts)?L.fabricDyes:{})};
      for(const key of [...Object.keys(dyes),...Object.keys(extras)]) {
        const label=dyes[key]?t(...dyes[key]):t(extras[key],I.human(key));
        const input=document.createElement('input');input.type='color';input.value=draft.colors[key] || L.gearColor(draft.colors,key);
        field(label,input,key);input.oninput=()=>change(n=>{n.colors[key]=input.value;});
        const colors=key==='hair'?L.hairColors:L.colorPresets[key];
        if(colors){
          const row=document.createElement('div');row.className='dye-chips';
          for(const [name,hex] of Object.entries(colors)){
            const chip=document.createElement('button');chip.style.backgroundColor=hex;chip.type='button';
            chip.title=I.lang==='en'?label+' '+hex:name;chip.setAttribute('aria-label',chip.title);
            chip.onclick=e=>{e.preventDefault();input.value=hex;input.dispatchEvent(new Event('input'));};
            row.append(chip);
          }
          input.parentNode.after(row);
        }
        if(extras[key]) {
          const reset=document.createElement('button');reset.textContent=t('随基础色','Inherit colour');reset.type='button';
          reset.onclick=e=>{e.preventDefault();change(n=>{delete n.colors[key];},true);};input.parentNode.after(reset);
        }
      }
    } else if(group==='random') randomFields();
    layerCreatorOptions.controls(group,{draft,area:area(),change,select,field,cap});
  }
  function seedOptions() {
    const seed=settings.seed.trim();
    if(seed!=='' && (!/^\d+$/.test(seed) || Number(seed)>0xffffffff)) throw Error('seed');
    return {...(seed!==''?{seed:Number(seed)}:{}),style:settings.style,portrait:settings.portrait,...(settings.family?{family:settings.family}:{})};
  }
  function randomFields() {
    const option=(id,label,options)=>select('random-'+id,label,options,settings[id],v=>{settings[id]=v;candidates=[];fields();});
    option('style',t('变化幅度','Variation'),[['natural',t('自然协调','Natural')],['expressive',t('特征鲜明','Expressive')]]);
    option('portrait',t('目标画风','Portrait style'),choices(L.portraitStyles));
    option('family',t('五官组合倾向','Feature family'),[['',t('自动搭配','Automatic')],...choices(L.portraitFamilies)]);
    const infantHair=settings.locks.has('hair') && Object.hasOwn(L.nurseryHair,draft.parts.hair);
    const age=settings.locks.has('body')?draft.base:infantHair?'baby':undefined;
    select('random-age',t('生成年龄','Generation age'),[['',t('不限年龄','Any age')],...choices(PinePresets.ages)],age || settings.base,v=>{settings.base=v;});
    $('edit-random-age').disabled=!!age;
    const seed=document.createElement('input');seed.type='number';seed.min=0;seed.max=4294967295;seed.step=1;
    seed.placeholder=t('留空每次不同','Blank for a fresh roll');seed.value=settings.seed;seed.oninput=()=>{settings.seed=seed.value;};
    field(t('随机种子','Random seed'),seed,'random-seed');
    const keep=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=t('整人随机时保留','Keep when rolling a character');keep.append(legend);
    for(const [k,zh,en] of [['body','体型与人体部件','Build & body parts'],['skin','肤色','Skin tone'],['hair','发型与发色','Hair & hair colour'],['wear','穿搭与配饰','Clothes & accessories']]) {
      const box=document.createElement('input'),label=document.createElement('label');box.type='checkbox';box.id='lock-'+k;box.checked=settings.locks.has(k);
      label.append(box,t(zh,en));keep.append(label);
      box.onchange=()=>{if(box.checked)settings.locks.add(k);else settings.locks.delete(k);fields();};
    }
    area().append(keep);
    const row=document.createElement('div');row.className='roll-actions';
    for(const [id,zh,en,fn] of [['face','只随机五官','Roll face only',()=>roll(false)],['variants','比较四张脸','Compare four faces',faceChoices],['undo','撤销随机','Undo roll',undoRoll]]) {
      const b=document.createElement('button');b.id='roll-'+id;b.textContent=t(zh,en);b.onclick=fn;b.disabled=id==='undo' && !previous;row.append(b);
    }
    area().append(row);
    if(candidates.length) {
      const list=document.createElement('div');list.className='face-choices';
      candidates.forEach((doc,i)=>{
        const b=document.createElement('button'),canvas=document.createElement('canvas');
        canvas.width=105;canvas.height=78;b.title=t('采用脸型 ','Use face ')+(i+1);b.setAttribute('aria-label',b.title);
        atelierPreview.thumbnail(canvas,L.build(doc),15,'face');b.append(canvas);b.onclick=()=>installRoll(doc,true);list.append(b);
      });area().append(list);
    }
  }
  function installRoll(doc,faceOnly) {
    const built=L.build(doc);
    previous={...draft,label:$('creator-name').value.trim() || draft.label};
    if(faceOnly)doc.label=previous.label;
    draft=doc;model=built;near=faceOnly;$('creator-name').value=draft.label;$('creator-status').textContent='';candidates=[];fields();paint();
  }
  function badRoll(error) {
    $('creator-status').textContent=error.message==='seed'?t('种子须为 0 到 4294967295 的整数。','Enter a whole seed from 0 to 4294967295.'):t('这些条件无法一起使用，请调整年龄、发型或锁定项。','These choices conflict. Adjust the age, hairstyle or locks.');
  }
  function roll(whole) {
    try {
      const opts=seedOptions();
      installRoll(whole?random(draft,opts):L.randomFace(draft,opts),!whole);
    } catch(error) {badRoll(error);}
  }
  function faceChoices() {
    try {
      const opts=seedOptions();
      candidates=Array.from({length:4},(_,i)=>L.randomFace(draft,{...opts,...(opts.seed===undefined?{}:{seed:(opts.seed+i)>>>0})}));
      $('creator-status').textContent='';fields();
    }catch(error){badRoll(error);}
  }
  function undoRoll() {
    if(!previous)return;
    draft=previous;previous=null;candidates=[];model=L.build(draft);$('creator-name').value=draft.label;$('creator-status').textContent='';fields();paint();
  }
  function download(raw) {
    const doc=L.prepare(raw).recipe, url=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)+'\n'],{type:'application/json'}));
    const a=document.createElement('a'); a.href=url; a.download=doc.id+'.json';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function recipeName(label) {
    if([...label].length<=48) return label;
    // Recipe names are limited to 48 characters. Keep whole visible traits in a shorter name.
    const lead=label.split(' · ')[0];
    return [...lead].length<=48 ? lead : [...lead].slice(0,48).join('').replace(/\s+\S*$/u,'').trimEnd();
  }
  function random(source,opts) {
    const locks=[...settings.locks];
    const base=settings.locks.has('body')?source.base:settings.locks.has('hair') && Object.hasOwn(L.nurseryHair,source.parts.hair)?'baby':settings.base || undefined;
    const doc=L.randomCharacter({source,locks,base,...opts});
    const traits=L.visibleFeatures(doc).titles[0];
    let label=traits && I.name('people',{label:traits});
    if(!label || (I.lang==='en' && /[\u3400-\u9fff]/u.test(label))) {
      label=[I.option(doc.parts.hair,L.slots.hair[doc.parts.hair]),I.option(doc.parts.top,L.slots.top[doc.parts.top])].join(' · ');
    }
    doc.label=recipeName(label);
    return doc;
  }
  function open(raw,mode,onUse) {
    settings={style:'natural',portrait:L.portraitStyleOf(raw),base:'',family:'',seed:'',locks:new Set()};
    previous=mode==='random'?structuredClone(raw):null;candidates=[];
    draft=mode==='random' ? random(raw,seedOptions()) : structuredClone(raw);
    if(mode==='edit') {
      draft.label=recipeName(I.name('people',draft));
      draft.id=L.newId();
    }
    model=L.build(draft);commit=onUse;group=mode==='random'?'random':'form';angle=18;near=false;
    $('creator-name').value=draft.label;$('creator-status').textContent='';
    const tabs=$('creator-tabs');tabs.replaceChildren();
    for(const [key,labels] of Object.entries(groups)) {
      const b=document.createElement('button');b.textContent=t(...labels);b.dataset.key=key;
      b.onclick=()=>{group=key;if(['face','profile'].includes(key))near=true;else if(key==='form')near=false;fields();paint();};tabs.append(b);
    }
    fields();$('creator').showModal();mirror=atelierPreview.create($('creator-canvas'),PineMotion);paint();
  }
  function named() {
    const input=$('creator-name'),name=input.value.trim();
    if(!name){input.value='';input.reportValidity();input.focus();return;}
    return {...draft,label:name};
  }
  $('creator-roll').onclick=()=>roll(true);
  $('creator-side').onclick=()=>{angle=angle===90?270:90;near=true;paint();};
  $('creator-left').onclick=()=>{angle-=30;paint();};$('creator-right').onclick=()=>{angle+=30;paint();};
  $('creator-frame').onclick=()=>{near=!near;paint();};
  $('creator-use').onclick=()=>{const doc=named();if(doc){commit(doc);$('creator').close();}};
  $('creator-download').onclick=()=>{const doc=named();if(doc)download(doc);};
  $('close-creator').onclick=()=>$('creator').close();
  $('creator').onclose=()=>{
    if($('creator').open) return;
    mirror?.dispose();mirror=null;draft=null;model=null;previous=null;candidates=[];commit=null;settings=null;
    $('creator-name').value='';
    area().replaceChildren();
  };
  return {open,download};
};
