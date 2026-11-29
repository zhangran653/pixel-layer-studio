// Public preset catalogue and composition API, shared by the browser and the authoring skill.
globalThis.PinePresets = (() => {
  const M = PineMotion, W = PineWorld, L = PineLooks;
  const people = new Map(L.templates.filter(doc => doc.id !== 'look_body_female').map(doc => [doc.id,doc]));
  const scenes = new Map();
  const ages = {adult:'成人', child:'儿童', toddler:'幼儿', baby:'婴儿'};
  function person(id) {
    const key = M.characters.get(id)?.recipeId || id;
    return people.has(key) ? M.characters.get(key) : undefined;
  }
  function addPerson(raw) {
    const doc = L.prepare(raw).recipe;
    if (M.characters.has(doc.id)) throw Error('重复的人物 ID · '+doc.id);
    const actor = L.build(doc);
    people.set(doc.id,doc);
    M.characters.set(doc.id,actor);
    return doc;
  }
  function compatible(clip, actor) {
    return !!actor && clip.roles.some((_,i) => M.accepts(clip,i,actor));
  }
  function canPartner(clip, actor, partner) {
    return !!actor && !!partner && clip.roles.length===2 && actor.id!==partner.id &&
      ((M.accepts(clip,0,actor) && M.accepts(clip,1,partner)) || (M.accepts(clip,1,actor) && M.accepts(clip,0,partner)));
  }
  function partners(clip, actor) {
    if (!actor || clip.roles.length !== 2) return [];
    return [...people.keys()].map(person).filter(p => canPartner(clip,actor,p));
  }
  function cast(clip, actor, companion, {scene,actorPlacement} = {}) {
    if (!compatible(clip,actor)) throw Error('这位人物不能出演「'+clip.label+'」');
    let partner=companion;
    if (clip.roles.length === 2) {
      if (!partner) {
        const preferred=person(actor.tags.includes('adult') ? 'look_workshop_child' : 'look_workshop_mother');
        partner=canPartner(clip,actor,preferred) ? preferred : partners(clip,actor)[0];
      }
      if (!canPartner(clip,actor,partner)) throw Error('请选择符合动作要求的搭档');
    }
    return M.prepareAction(clip,{actor,partner,scene,actorPlacement});
  }
  function addScene(id, label, realm, score) {
    if (!/^[a-z][a-z0-9_-]*$/.test(id) || scenes.has(id) || typeof label!=='string' || !label.trim() || !Object.hasOwn(W.realms,realm))
      throw Error('无效或重复的场景 ID、名称或时代');
    const plan = M.compile({...score,scene:score.scene ?? []});
    scenes.set(id,{id,label,realm,score:plan.score,duration:plan.duration});
  }
  function compose(actorId, actionIds, sceneId, partnerId) {
    const actor = person(actorId), partner = partnerId ? person(partnerId) : undefined;
    if (!actor || (partnerId && !partner)) throw Error('找不到预设人物');
    if (!actionIds.length) throw Error('至少需要一个动作');
    const scene = sceneId ? scenes.get(sceneId) : undefined;
    if (sceneId && !scene) throw Error('找不到预设场景 · '+sceneId);
    const score = {version:1, loop:true, scene:structuredClone(scene?.score.scene || []),
      ...(scene?.score.actorPlacement ? {actorPlacement:structuredClone(scene.score.actorPlacement)} : {})};
    score.steps = actionIds.map(id=>{
      const clip = M.actions.get(id);
      if (!clip) throw Error('找不到动作 · '+id);
      return cast(clip,actor,partner,score).step;
    });
    return M.compile(score);
  }
  return { people, scenes, ages, person, addPerson, compatible, canPartner, partners, cast, compose, addScene };
})();
