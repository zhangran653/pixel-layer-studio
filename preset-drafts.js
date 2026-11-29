// A trial belongs to this document. Its navigation key carries no character data.
globalThis.LayerDrafts = (() => {
  const P=PinePresets, L=PineLooks;
  let actor, key;

  function has(id) { return !!actor && (id===key || id===actor.id); }
  function person(id) { return has(id) ? actor : P.person(id); }
  function clear() { actor=undefined;key=undefined; }
  function use(raw) {
    const doc=L.prepare(raw).recipe;
    if(PineMotion.characters.has(doc.id)) {
      const preset=P.people.get(doc.id);
      if(preset && JSON.stringify(L.prepare(preset).recipe)===JSON.stringify(doc)) {
        clear();
        return preset;
      }
      doc.id=L.newId();
    }
    actor=L.build(doc);
    key=L.newId().replace('look_','trial_');
    return actor.recipe;
  }
  function retain(params) {
    const from=new URLSearchParams(params.get('from') || '');
    if(![params.get('actor') || params.get('person') || params.get('preset'),params.get('partner'),
      from.get('actor'),from.get('partner')].some(has)) clear();
  }
  function cleanSelection(params) {
    let changed=false;
    for(const field of ['looks','actor','partner','person','preset']) {
      if(params.has(field) && (field==='looks' || !person(params.get(field)))) {
        params.delete(field);
        changed=true;
      }
    }
    return changed;
  }
  function cleanParams(params) {
    let changed=cleanSelection(params);
    const from=new URLSearchParams(params.get('from') || '');
    if(from.get('view')==='people' && cleanSelection(from)) {
      if(from.has('actor')) params.set('from',from.toString()); else params.delete('from');
      changed=true;
    }
    return changed;
  }
  function pageURL() {
    const url=new URL(location.href), fragment=new URLSearchParams(url.hash.slice(1));
    const queryChanged=cleanParams(url.searchParams), hashChanged=cleanParams(fragment);
    if(hashChanged) url.hash=fragment.toString();
    if(hashChanged || queryChanged) history.replaceState(history.state,'',url);
    return url;
  }
  function action(clip,lead,partnerId) {
    const partner=person(partnerId);
    return P.cast(clip,lead,P.canPartner(clip,lead,partner)?partner:undefined);
  }
  return {person,has,clear,use,retain,pageURL,action,routeId:id=>has(id)?key:id};
})();
