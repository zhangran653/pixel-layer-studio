// Curated presets. Register extensions here, or load a separate pack after this script.
(() => {
  const P = PinePresets, M = PineMotion, W = PineWorld;
  const runner = structuredClone(P.people.get('look_style_runner'));
  runner.id = 'look_court_club';
  runner.label = '橘红运动衫与白球鞋';
  delete runner.parts.bag;
  Object.assign(runner.colors,{top:'#c75f41',bottom:'#354b56',shoes:'#eae3ce',accent:'#dda650'});
  P.addPerson(runner);
  const swimmer = structuredClone(runner);
  swimmer.id = 'look_pool_lane';
  swimmer.label = '蓝绿背心与深蓝运动短裤';
  Object.assign(swimmer.parts,{top:'rib-tank',shoes:'slip-on-canvas',glasses:'goggles'});
  Object.assign(swimmer.colors,{top:'#3f8a8a',bottom:'#32495c',shoes:'#486e75',accent:'#a7c7b0'});
  P.addPerson(swimmer);

  for (const [id, realm, actor, actions] of [
    ['garden','modern','look_style_florist',['look-around']],
    ['pavilion','historic','look_workshop_child',['drink']],
    ['street','modern','look_guide',['guide-flag']],
    ['market','historic','look_scholar',['unroll-map']],
    ['grove','fantasy','look_mage',['raise-crystal']],
    ['station','scifi','look_astronaut',['scan-air']],
    ['study','modern','look_programmer',['desk-code']],
    ['stairs','modern','look_guide',['ascend-stairs','turn-on-landing','descend-stairs']],
    ['airfield','modern','look_pilot',['dock-check']]
  ]) {
    const {label,objects:scene,actorPlacement} = W.scenes[id];
    const steps = actions.map(action=>M.prepareAction(action,{actor,scene,actorPlacement}).step);
    P.addScene(id,label,realm,{version:1,loop:true,scene,...(actorPlacement ? {actorPlacement} : {}),steps});
  }
  const pool = [W.place('swim-lane'),W.place('bench',-18,30,0,Math.PI/2)];
  P.addScene('pool','练习泳池','modern',{
    version:1,loop:true,scene:pool,
    steps:[M.prepareAction('swim-freestyle',{actor:swimmer.id,scene:pool}).step]
  });
})();
