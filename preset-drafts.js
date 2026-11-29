// Custom actors share the preset rig and motion registry. A link carries only its own cast.
globalThis.LayerDrafts = (() => {
  const P=PinePresets, L=PineLooks, drafts=new Map();
  function add(raw) {
    const recipe=L.prepare(raw).recipe;
    if(PineMotion.characters.has(recipe.id)) {
      const existing=P.people.get(recipe.id);
      if(existing && JSON.stringify(L.prepare(existing).recipe)===JSON.stringify(recipe)) return existing;
      recipe.id=L.newId();
    }
    const doc=P.addPerson(recipe);
    drafts.set(doc.id,doc);
    return doc;
  }
  function attach(params) {
    const from=new URLSearchParams(params.get('from') || '');
    const ids=new Set([params.get('actor'),params.get('partner'),from.get('actor'),from.get('partner')]);
    const docs=[...ids].filter(id=>drafts.has(id)).map(id=>{
      const {baseNotice,...portable}=drafts.get(id);
      return portable;
    });
    if(docs.length) params.set('looks',JSON.stringify(docs));
    return params;
  }
  function restore(params) {
    const raw=params.get('looks');
    if(!raw) return true;
    try {
      const docs=JSON.parse(raw);
      if(!Array.isArray(docs) || docs.length>4) return false;
      const clean=docs.map(doc=>L.prepare(doc).recipe);
      if(new Set(clean.map(d=>d.id)).size!==clean.length) return false;
      for(const doc of clean) {
        if(!PineMotion.characters.has(doc.id)) continue;
        if(!P.people.has(doc.id) || JSON.stringify(L.prepare(P.people.get(doc.id)).recipe)!==JSON.stringify(doc)) return false;
      }
      for(const doc of clean) if(!P.people.has(doc.id)) add(doc);
      return true;
    } catch {return false;}
  }
  return {drafts,add,attach,restore};
})();
