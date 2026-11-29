// Only the cast referenced by the current URL is temporary. The catalogue stays read-only.
globalThis.LayerDrafts = (() => {
  const P=PinePresets, L=PineLooks;
  let cast=new Map();

  function person(id) { return cast.get(id) || P.person(id); }
  function referenced(params) {
    const from=new URLSearchParams(params.get('from') || '');
    return new Set([params.get('actor') || params.get('person') || params.get('preset'),
      params.get('partner'),from.get('actor'),from.get('partner')].filter(Boolean));
  }
  function same(stored,recipe) {
    return stored && JSON.stringify(L.prepare(stored).recipe)===JSON.stringify(recipe);
  }
  function use(raw) {
    const doc=L.prepare(raw).recipe;
    if(PineMotion.characters.has(doc.id)) {
      const preset=P.people.get(doc.id);
      if(same(preset,doc)) { cast.clear();return preset; }
      doc.id=L.newId();
    }
    const previous=cast.get(doc.id);
    if(previous && !same(previous.recipe,doc)) doc.id=L.newId();
    const actor=previous?.id===doc.id ? previous : L.build(doc);
    cast=new Map([[doc.id,actor]]);
    return actor.recipe;
  }
  function attach(params) {
    const docs=[];
    for(const id of referenced(params)) {
      const actor=cast.get(id);
      if(actor) {
        const {baseNotice,...portable}=actor.recipe;
        docs.push(portable);
      }
    }
    params.delete('looks');
    if(docs.length) params.set('looks',JSON.stringify(docs));
    return params;
  }
  function restore(params) {
    const ids=referenced(params), next=new Map(), raw=params.get('looks');
    try {
      const docs=raw ? JSON.parse(raw) : [];
      if(!Array.isArray(docs) || docs.length>4 || new Set(docs.map(d=>d.id)).size!==docs.length)
        throw Error('Invalid cast');
      for(const input of docs) {
        if(!ids.has(input.id)) continue;
        const doc=L.prepare(input).recipe;
        if(PineMotion.characters.has(doc.id)) {
          if(!same(P.people.get(doc.id),doc)) throw Error('Preset ID conflict');
          continue;
        }
        const previous=cast.get(doc.id);
        next.set(doc.id,same(previous?.recipe,doc)?previous:L.build(doc));
      }
      for(const id of ids) if(!next.has(id) && cast.has(id)) next.set(id,cast.get(id));
    } catch {
      cast.clear();
      return false;
    }
    cast=next;
    return true;
  }
  function action(clip,actor,partnerId) {
    const partner=person(partnerId);
    return P.cast(clip,actor,P.canPartner(clip,actor,partner)?partner:undefined);
  }
  function previewParams(url) {
    const params=new URLSearchParams(url.search), fragment=new URLSearchParams(url.hash.slice(1));
    params.delete('looks');
    for(const key of ['actor','partner','looks']) if(fragment.has(key)) params.set(key,fragment.get(key));
    return params;
  }
  return {person,has:id=>cast.has(id),use,attach,restore,action,previewParams};
})();
