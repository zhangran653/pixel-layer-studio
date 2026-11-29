// These controls use the same ranges, part packs and age-specific modifiers as the renderer.
const layerCreatorOptions = (() => {
  const L=PineLooks,I=LayerLocale,t=I.text;
  const names={
    occiput:['后脑深度','Back of head'],headDepth:['头部前后径','Head depth'],faceRelief:['面部起伏','Facial relief'],
    crownHeight:['眉上颅顶高度','Crown height'],headScale:['头部大小','Head size'],trunkLength:['肩到骨盆长度','Torso length'],
    noseLipSpacing:['鼻底到上唇间距','Nose-to-lip distance'],mouthHeight:['嘴部高低','Mouth height'],chinHeight:['下巴高低','Chin height'],
    chinProjection:['下巴前后','Chin projection'],chinRoundness:['下巴圆钝度','Chin roundness'],jawPosition:['下颌后角前后','Jaw hinge depth'],
    jawAngle:['下颌后角高低','Jaw angle'],jawNeck:['颌颈接点前后','Jaw–neck junction'],formMix:['脸型强度','Face shape mix'],
    outline:['脸型轮廓','Face outline'],iris:['虹膜纹理','Iris pattern'],complexion:['面部印记','Skin details'],makeup:['妆容','Makeup'],facialHair:['胡须','Facial hair'],
    skull:['颅骨','Skull'],torso:['躯干部件','Torso build'],arms:['上肢部件','Arm build'],legs:['下肢部件','Leg build']
  };
  const dims={...L.morphs,...L.profileControls};
  const choices=o=>Object.entries(o).map(([id,v])=>[id,I.option(id,v.label || v)]);
  const current=()=>['',t('随配方','Recipe default')];
  function bodyHeight(doc) {
    return Math.round(pineDesignerBody.standingHeight(doc.base,doc.shape.height,L.hasSculptedHead(doc),
      pinePortraitStyles.hasFigureRatios(doc.packs[L.core])?doc.shape:undefined)*PineMotion.rig.centimetersPerUnit);
  }
  function controls(group,{draft:d,area,change,select,field,cap}) {
    const pin=d.packs[L.core], S=pinePortraitStyles, animated=L.portraitStyleOf(d)==='animation';
    const section=(zh,en)=>{const h=document.createElement('h3');h.textContent=t(zh,en);area.append(h);};
    const title=k=>names[k]?t(...names[k]):dims[k]?t(dims[k][0],I.human(k)):cap(k);
    const selectOpts=(id,label,opts,value,apply,blank=false)=>select(id,label,[...(blank?[current()]:[]),...choices(opts)],value,apply);
    const face=(recipe,key,value)=>{recipe.face={...(recipe.face || L.facePresets.classic.face)};if(value)recipe.face[key]=value;else delete recipe.face[key];};
    function slider(k) {
      const mix=k==='formMix',[lo,hi,neutral]=mix?[0,1,1]:L.figureRatioRanges[k] || L.shape[k];
      const input=document.createElement('input'), out=document.createElement('output');
      input.type='range';input.min=lo;input.max=hi;input.step=.01;input.value=(mix?d.face:d.shape)?.[k] ?? neutral;
      field(title(k),input,k);
      const readout=()=>{
        out.value=k==='height'?bodyHeight({...d,shape:{...d.shape,height:+input.value}})+' cm':Math.round(+input.value*100)+'%';
        input.setAttribute('aria-valuetext',out.value);
      };
      input.parentNode.append(out);readout();
      input.oninput=()=>{readout();change(n=>{
        if(mix)face(n,k,input.valueAsNumber);
        else n.shape[k]=input.valueAsNumber;
      });};
    }
    const presets=(id,label,opts,keys)=>selectOpts(id,label,opts,'',v=>{if(v)change(n=>{
      keys.forEach(k=>delete n.shape[k]);Object.assign(n.shape,opts[v].shape);
    },true);},true);
    if(group==='form') {
      for(const k of ['height','shoulders','arms','legs']) slider(k);
      if(S.hasFigureRatios(pin)) for(const k of ['headScale','trunkLength']) slider(k);
      section('身体部件','Body parts');
      for(const [slot,values] of Object.entries(L.anatomyParts)) {
        if(slot==='skull' && animated && S.hasGameFace(pin)) continue;
        selectOpts('anatomy-'+slot,title(slot),values,d.anatomyParts?.[slot] || 'balanced',v=>change(n=>{
          (n.anatomyParts ??= {})[slot]=v;
        }));
      }
      select('body-finish',t('身体着色','Body shading'),[current(),['painted',t('四肢与衣边色块','Painted limbs and clothing edges')]],d.bodyFinish || '',v=>change(n=>{
        if(v)n.bodyFinish=v;else delete n.bodyFinish;
      }));
    } else if(group==='face') {
      selectOpts('style',t('人物画风','Portrait style'),L.portraitStyles,L.portraitStyleOf(d),v=>change(n=>L.setPortraitStyle(n,v),true));
      if(animated) {
        selectOpts('finish',t('面部画法','Face finish'),L.faceFinishes,d.face?.finish || 'original',v=>change(n=>L.withFaceFinish(n,v),true));
        selectOpts('ink',t('像素笔触','Pixel brushwork'),L.portraitInks,d.portraitInk || '',v=>change(n=>v?L.withPortraitInk(n,v):L.withoutPortraitInk(n),true),true);
        if(d.portraitInk) select('surface',t('眼眶与口周','Eye and mouth surface'),[current(),['linked',t('联动曲面','Linked features')],['contour',t('连续轮廓','Continuous profile')]],d.faceSurface || '',v=>change(n=>v?L.withFaceSurface(n,undefined,v):L.withoutFaceSurface(n),true));
        if(d.faceSurface) select('sprite-mouth',t('小尺寸唇线','Small-sprite lip line'),[current(),['accent',t('保留中央一笔','Central lip accent')]],d.spriteMouth || '',v=>change(n=>L.withFaceSurface(n,v==='accent')));
        if(d.face?.finish && d.face.finish!=='original') selectOpts('mouth-rest',t('静止唇线','Resting lip line'),L.mouthRests,d.face.mouthRest,v=>change(n=>face(n,'mouthRest',v)),true);
        if(S.hasFacialActing(pin)) selectOpts('expression',t('平时神情','Resting expression'),L.restExpressions,d.face?.restExpression,v=>change(n=>face(n,'restExpression',v)),true);
        if(d.base==='baby') {
          select('infant-chin',t('婴儿下巴','Infant chin'),[['original',t('原有','Original')],['short',t('短圆','Short and soft')],['full',t('饱满','Full')],['round',t('圆润','Rounded')]],S.infantChinStyle(d),v=>change(n=>L.withInfantChinStyle(n,v),true));
          select('infant-nose',t('婴儿鼻部','Infant nose'),[current(),['nursery',t('浅鼻根与圆鼻头','Shallow bridge and round tip')]],d.infantNose,v=>change(n=>v?L.withInfantNose(n):L.withoutInfantNose(n),true));
        }
      }
      section('脸型与细节','Facial details');
      for(const [key,opts] of Object.entries(L.faceDetails)) {
        if(d.base==='baby' && key==='facialHair')continue;
        selectOpts(key,title(key),opts,d.face?.[key],v=>change(n=>face(n,key,v)),true);
      }
    } else if(group==='profile') {
      if(animated) {
        const forms=L.baseFaceForms(d.base);
        selectOpts('face-form',t('分龄基础脸型','Age-specific face shape'),forms,d.face?.form || d.anatomyParts?.skull || 'balanced',v=>change(n=>{
          if(!S.hasBaseFace(pin))return L.withBaseFace(n,v);
          face(n,'form',v);
        },true));
        slider('formMix');
      }
      section('颅顶与侧面','Skull and profile');
      for(const k of ['faceWidth','headDepth','occiput','faceRelief',...(S.hasFigureRatios(pin)?['crownHeight','noseLipSpacing']:[])])slider(k);
      section('嘴唇、下巴与下颌','Lips, chin and jaw');
      presets('jaw-preset',t('下颌组合','Jaw preset'),L.jawPresets,L.jawControls);
      for(const k of ['mouthHeight','mouthWidth','upperLipFullness','lowerLipFullness','lipProjection','jaw','jawDefinition',...L.jawControls]) slider(k);
      section('颧骨与脸颊','Cheeks');
      const cheeks=Object.keys(dims).filter(k=>k.startsWith('cheek'));
      presets('cheek-preset',t('面颊组合','Cheek preset'),L.cheekPresets,cheeks);
      cheeks.forEach(slider);
      section('眼眶、眉毛与鼻子','Eyes, brows and nose');
      for(const k of ['eyeSpacing','eyeDepth','eyeWidth','eyeOpening','eyeTilt','browHeight','noseBridge','noseWidth'])slider(k);
    } else if(group==='clothes') {
      section('裙围与剪裁','Cut and fit');
      if(L.isSkirt(d.parts.bottom)) selectOpts('skirt-ease',t('裙围','Skirt ease'),L.skirtEaseModes,d.skirtEase || 'fixed',v=>change(n=>{n.skirtEase=v;}));
      const cut=!L.usesClothingCut(d)?'original':S.hasGarmentFits(pin) && d.clothingCut!=='age'?'patterns':'age';
      select('cut',t('衣物轮廓','Garment cut'),[['original',t('原有剪裁','Original cut')],['age',t('分龄剪裁','Age-specific cut')],['patterns',t('分款剪裁','Pattern-specific cut')]],cut,v=>change(n=>{
        // The fitted edition can switch cuts without replacing face, body or palette.
        const next=S.hasInfantChin(pin)?n:L.withFittedPortrait(n);
        if(v==='patterns')delete next.clothingCut;else{delete next.garmentFit;next.clothingCut=v;}
        return next;
      },true));
      if(cut==='patterns') for(const [slot,opts] of Object.entries(L.garmentFits)) {
        if(slot==='legs' && !pineFigurePaint.longPants.has(d.parts.bottom))continue;
        selectOpts('fit-'+slot,slot==='top'?t('上衣版型','Top fit'):t('裤腿版型','Trouser fit'),opts,d.garmentFit?.[slot],v=>change(n=>{
          if(v)(n.garmentFit ??= {})[slot]=v;else if(n.garmentFit){delete n.garmentFit[slot];if(!Object.keys(n.garmentFit).length)delete n.garmentFit;}
        }),true);
      }
      section('借用图鉴穿搭','Borrow a catalogue outfit');
      select('borrow',t('穿搭来源','Source character'),[current(),...[...PinePresets.people.values()].map(doc=>[doc.id,I.name('people',doc)])],'',v=>{if(v)change(n=>L.applyOutfit(n,L.outfitFrom(PinePresets.people.get(v))),true);});
    } else if(group==='identity') {
      for(const [key,opts,label] of [['era',PineWorld.realms,t('时代','Era')],['series',L.library.series,t('系列','Collection')],['field',L.library.fields,t('职业领域','Field')]]) {
        selectOpts('identity-'+key,label,opts,d.identity?.[key],v=>change(n=>{
          n.identity ??= {}; if(v)n.identity[key]=v;else delete n.identity[key];
        }),true);
      }
      const role=document.createElement('input');role.maxLength=48;role.value=d.identity?.role || '';
      field(t('身份描述','Role description'),role,'role');role.onchange=()=>change(n=>{
        n.identity ??= {};if(role.value.trim())n.identity.role=role.value.trim();else delete n.identity.role;
      });
      section('活动场景','Activity settings');
      for(const [key,label] of Object.entries(L.library.settings)) {
        const box=document.createElement('input');box.type='checkbox';box.checked=d.identity?.settings?.includes(key) || false;
        field(I.option(key,label),box,'setting-'+key);
        box.onchange=()=>change(n=>{
          const values=new Set(n.identity?.settings || []);if(box.checked)values.add(key);else values.delete(key);
          n.identity ??= {};if(values.size)n.identity.settings=[...values];else delete n.identity.settings;
        });
      }
    }
  }
  return {controls};
})();
