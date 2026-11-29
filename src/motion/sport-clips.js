// All equipment is registered once and can be held, placed in a world, or inspected on its own.
const sportActions = (() => {
  const { hand, entry, solo, contact, prop, school, sides, tau } = activityMotion;
  const { pose, frame, point, ramp } = studioRig;
  const grip = [0, 0, 0];
  function gear(id, label, box, lift, paint, anchors = { grip }) {
    PineWorld.register({ id, label, family: 'sport', realms: ['modern', 'scifi'], box, lift, anchors }, paint);
  }
  gear('tennis-racket', '穿线网球拍', [6, 12, 21], 2.2, ({ line, k }) => {
    line([0, 0, -1.6], [0, 0, 2.8], .65, k.iron);
    for (const sign of sides) line([0, 0, 2.3], [0, 2.15 * sign, 5.45], .52, k.teal);
    const rim = i => [0, 3.65 * Math.cos(i * tau / 24), 9 + 4.7 * Math.sin(i * tau / 24)];
    for (let i = 0; i < 24; i++) line(rim(i), rim(i + 1), .54, i < 12 ? k.teal : k.iron);
    for (const t of [-.65, -.32, 0, .32, .65]) {
      const edge = Math.sqrt(1 - t * t);
      line([0, t * 3.65, 9 - 4.7 * edge], [0, t * 3.65, 9 + 4.7 * edge], .22, k.linen);
      line([0, -3.65 * edge, 9 + 4.7 * t], [0, 3.65 * edge, 9 + 4.7 * t], .22, k.linen);
    }
  }, { grip, strings: [0, 0, 9] });
  gear('tennis-ball', '草绿色网球', [5, 5, 5], 1.35, ({ oval, k }) => {
    oval(grip, [1.3, 1.3, 1.3], (x,y,z) => Math.abs(z-.64*Math.cos(y*2)) < .27 ? k.paper : k.sprout);
  });
  gear('ski-runner', '双向滑雪板', [36, 5, 5], .7, ({ box, line, k }) => {
    box([0,0,0], [13.7,1.24,.45], k.rose);
    box([0,0,.4], [9.4,.49,.16], k.linen);
    box([0,0,.69], [2.7,1.13,.46], k.iron);
    for (const sign of sides) {
      line([sign*13.2,0,.1], [sign*15.8,0,.84], .83, k.rose);
      line([sign*15.8,0,.84], [sign*16.6,0,1.38], .66, k.rose);
    }
  });
  gear('ski-pole', '滑雪杖', [5, 5, 26], 21.3, ({ line, oval, k }) => {
    line([0,0,-20.8], [0,0,1.5], .41, k.steelBlue);
    line([0,0,-1.9], [0,0,1.6], .65, k.iron);
    oval([0,0,-18.5], [1.22,1.22,.36], k.rose);
  });
  gear('swim-lane', '波纹泳道', [84, 33, 6], .6, ({ box, oval, k }) => {
    box([0,0,1.15], [40,14,1.4], k.teal);
    box([0,0,2.70], [39.8,13.8,.57], k.crystal);
    for (const edge of sides) {
      for (let i = -7; i <= 7; i++)
        oval([i*5.1,edge*14,2.76], [2.6,.85,.86], (i+8)%3 ? k.linen : k.rose);
    }
    for (let i = 0; i < 11; i++)
      box([i*6.8-34, 8.4*Math.sin(i*2.2), 3.32], [1.85,.49,.61], k.shine);
  }, {});

  function tennis(volley, u, a) {
    const r = a.rig, h = r.height, s = h/50;
    const wind = ramp(u,0,.31), hit = ramp(u,.31,.54), recover = ramp(u,.57,.96);
    const turn = (.55*wind - 1.01*hit + .46*recover) * (volley ? .48 : 1);
    const ch = { pitch:.14, yaw:turn, headYaw:-turn*.68, hipOffset:[0,0,-.046*h],
      feet:[[.054*h,-r.hip[1]-.019*h,r.ankle],[-.032*h,r.hip[1]+.018*h,r.ankle]] };
    const rest = pose(r,ch);
    ch.hands = [hand(r,rest,0,volley ? [.55+.34*hit-.34*recover,.18,.03+.22*wind-.22*recover] :
      [.34-.49*wind+1.06*hit-.57*recover,.23+.44*wind-.98*hit+.54*recover,-.29+.4*hit-.4*recover]),
      hand(r,rest,1,[.36,.19+.19*wind-.19*recover,-.27])];
    const body = pose(r,ch);
    const bat = prop('tennis-racket',body.arms[0].hand,s,turn+.17,
      volley ? .29+.38*hit-.38*recover : .28+.79*wind-.75*hit-.04*recover,
      .45+.73*wind-1.77*hit+1.04*recover);
    // Meet the string bed at the strike. The ball then leaves along the return path.
    const ball = contact(bat, PineWorld.items.get('tennis-racket').anchors.strings);
    const flight = Math.abs(u-.5)*2;
    ball[0] += flight*.31*h;
    ball[1] += (u-.5)*.25*h;
    ball[2] += (volley ? .05 : -.13)*h*flight + .074*h*Math.sin(Math.PI*flight);
    body.props.push(bat,prop('tennis-ball',ball,s));
    return [entry(a,body)];
  }

  function swim(crawl, u, a) {
    const r = a.rig, h = r.height, t = tau*u;
    const pitch = crawl ? 1.48 : 1.37+.10*Math.cos(t);
    const ch = { pitch, roll:crawl ? .18*Math.sin(t) : 0, headPitch:crawl ? -.26 : -.39-.18*Math.sin(t),
      headYaw:crawl ? 1.18*Math.max(0,Math.sin(t+.52)) : 0,
      hipOffset:[-.08*h,0,.135*h-r.pelvis[2]], standing:0 };
    const spine = frame(r.pelvis,ch.hipOffset,0,pitch,ch.roll);
    ch.feet = sides.map((side,i) => {
      const kick = crawl ? side*Math.sin(2*t) : Math.sin(t);
      const bend = crawl ? .045 : .115*(1-Math.cos(t))*.5;
      return point(spine,[r.hip[0]+h*.073*kick,side*(r.hip[1]+h*bend),r.ankle+h*(.028+bend)]);
    });
    ch.kneePoles = sides.map(side=>[.1, side*(crawl ? .19 : .69), -1]);
    const rest = pose(r,ch);
    ch.hands = sides.map((side,i) => {
      const phase = t+i*Math.PI;
      const target = crawl ? [.56*Math.sin(phase),.24+.17*Math.sin(phase)**2,.89*Math.cos(phase)] :
        [.30+.27*Math.sin(t),.2+.65*(1-Math.cos(t))*.5,.32+.55*Math.cos(t)];
      return hand(r,rest,i,target);
    });
    return [entry(a,pose(r,ch),h*(u-.5)*.22)];
  }

  function ski(turning, u, a) {
    const r = a.rig, h = r.height, s = h/50, t = tau*u, wave = Math.sin(t);
    const ch = { pitch:turning ? .29 : .34-.10*Math.cos(t), roll:turning ? .22*wave : 0,
      headRoll:turning ? -.14*wave : 0, hipOffset:[-.045*h,turning ? -.039*h*wave : 0,-h*(.09+.018*Math.cos(t))],
      feet:sides.map(side=>[turning ? side*wave*.035*h : side*.025*h,side*(r.hip[1]+.026*h),r.ankle+.018*h]) };
    const rest = pose(r,ch);
    ch.hands = sides.map((side,i) => hand(r,rest,i,[.46+(turning ? side*.19 : .36)*wave,.23,-.41+.15*Math.cos(t)]));
    const body = pose(r,ch);
    for (const [i,foot] of body.feet.entries()) {
      body.props.push(prop('ski-runner',[foot[0],foot[1],foot[2]-r.ankle-.32*s],s),
        prop('ski-pole',body.arms[i].hand,s,0,.32+(turning ? sides[i]*.21 : .46)*wave));
    }
    return [entry(a,body,(u-.5)*.3*h,turning ? h*.052*Math.sin(t) : 0,0,turning ? .24*wave : 0)];
  }
  return [
    ['tennis-forehand','网球正手回击','网球',2.45,tennis,false,['tennis-racket','tennis-ball']],
    ['tennis-volley','网前截击','网球',1.9,tennis,true,['tennis-racket','tennis-ball']],
    ['swim-freestyle','自由泳交替划水','游泳',2.65,swim,true,[]],
    ['swim-breaststroke','蛙泳收腿蹬水','游泳',3.2,swim,false,[]],
    ['ski-push','双杖撑雪滑行','滑雪',2.6,ski,false,['ski-runner','ski-pole','ski-runner','ski-pole']],
    ['ski-carve','双板换刃转弯','滑雪',3.4,ski,true,['ski-runner','ski-pole','ski-runner','ski-pole']]
  ].map(([id,label,group,seconds,sampler,variant,items]) => ({
    ...solo(id,label,group,seconds,school,(u,a)=>sampler(variant,u,a),'体育 运动 '+group),
    items, ...(group==='游泳' ? {fixtures:[PineWorld.place('swim-lane')],wear:[{slot:'glasses',fallback:'goggles',accept:['goggles']}]} : {})
  }));
})();
