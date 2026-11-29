// Project the same slice volumes for scene cards, prop close-ups and the rotating scene preview.
const presetWorldView = (() => {
  const W = PineWorld, M = PineMotion, rad = Math.PI / 180;
  function camera(yaw, tilt) {
    const a = Math.cos(yaw),
      b = Math.sin(yaw),
      c = Math.cos(tilt),
      s = Math.sin(tilt);
    return (x, y, z) => [-b * x + a * y, (a * x + b * y) * s - c * z, (a * x + b * y) * c + s * z];
  }
  function corners(d) {
    const { body: b, model: m } = d,
      q = m.bounds || [0, 0, 0, b.nx, b.ny, b.nz],
      c = Math.cos(d.heading),
      s = Math.sin(d.heading),
      pts = [];
    for (const x of [q[0], q[3]])
      for (const y of [q[1], q[4]])
        for (const z of [q[2], q[5]]) {
          const dx = (x - b.nx * 0.5) / b.density,
            dy = (y - b.ny * 0.5) / b.density;
          pts.push([d.x + c * dx - s * dy, d.y + s * dx + c * dy, d.z + z / b.density]);
        }
    return pts;
  }
  function tile(canvas, id, direction = 37) {
    const b = W.geometry(id, 'standard'),
      ctx = canvas.getContext('2d'),
      w = canvas.width,
      h = canvas.height;
    const yaw = direction * rad,
      tilt = 24 * rad,
      P = camera(yaw, tilt),
      d = { ...b, x: 0, y: 0, z: 0, heading: 0 };
    const pts = corners(d).map((p) => P(...p)),
      xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    const loX = Math.min(...xs),
      hiX = Math.max(...xs),
      loY = Math.min(...ys),
      hiY = Math.max(...ys);
    const scale = Math.min((w - 6) / (hiX - loX), (h - 6) / (hiY - loY));
    ctx.clearRect(0, 0, w, h);
    b.body.draw(
      ctx,
      b.model,
      w / 2 - (scale * (loX + hiX)) / 2,
      h / 2 - (scale * (loY + hiY)) / 2,
      yaw,
      tilt,
      scale
    );
  }
  const grounds = {modern:['#acc1a0','#819d82'],historic:['#d7be94','#ac906e'],
    fantasy:['#b3b0c2','#91869d'],scifi:['#acbfc4','#859ca6']};
  function sceneView(def) {
    const plan = M.compile(def.score), compositor = createSceneCompositor();
    let lastTime, layerDetail, actors, layers;
    return (canvas, bearing=34, u=.15, inside=false, detail='figure') => {
      const t = u*plan.duration, yaw = bearing*rad, elevation = 24*rad;
      if (t !== lastTime || detail !== layerDetail) {
        lastTime = t; layerDetail = detail;
        actors = plan.sample(t).map(e=>{
          const actor=M.performer(M.characters.get(e.character),e.pose);
          return {...e, actor, body:actor.body, model:actor.body.makePose(e.pose)};
        });
        layers = actors.flatMap(p=>placeSliceLayers(p, detail==='figure' && M.figureLayers(p.actor,p.pose,p.model)));
      }
      const ctx=canvas.getContext('2d'), w=canvas.width, h=canvas.height;
      const placements = plan.scenery(t);
      const objects = placements.flatMap(p=>(inside ? W.cutaway(p.kind,detail,yaw-p.heading) :
        [W.geometry(p.kind,detail)]).map(geometry=>({...p,...geometry})));
      const points = placements.flatMap(p=>corners({...p,...W.geometry(p.kind,'standard')}));
      points.push(...actors.flatMap(corners));
      const route = plan.routeAt(t);
      if (route?.kind==='stairs') points.push(...W.stairs.routeBounds(route,actors[0].actor.rig.height));
      if(!points.length) points.push([-6,-6,0],[6,6,0]);
      const extent = (axis, fn) => fn(...points.map(p=>p[axis]));
      const x0=extent(0,Math.min)-5, x1=extent(0,Math.max)+5, y0=extent(1,Math.min)-5,y1=extent(1,Math.max)+5;
      const ground=[[x0,y0,0],[x1,y0,0],[x1,y1,0],[x0,y1,0]], base=ground.map(([x,y])=>[x,y,-3]);
      const project=camera(yaw,elevation), projected=[...points,...base,...ground].map(p=>project(...p));
      const xs=projected.map(p=>p[0]), ys=projected.map(p=>p[1]);
      const left=Math.min(...xs), top=Math.min(...ys), right=Math.max(...xs), bottom=Math.max(...ys);
      const scale=.91*Math.min(w/(right-left),h/(bottom-top));
      const ox=(w-scale*(left+right))*.5, oy=(h-scale*(top+bottom))*.5;
      function polygon(vertices,ink) {
        ctx.fillStyle=ink; ctx.beginPath();
        vertices.forEach((p,i)=>{ const [x,y]=project(...p); ctx[i?'lineTo':'moveTo'](ox+scale*x,oy+scale*y); });
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle='#eee9dc'; ctx.fillRect(0,0,w,h);
      const [turf,edge]=grounds[def.realm];
      for(let i=0;i<4;i++){ const j=(i+1)%4; polygon([ground[i],ground[j],base[j],base[i]],edge); }
      polygon(ground,turf);
      compositor.draw(ctx,{x:ox,y:oy,yaw,elevation,scaleX:scale,scaleY:scale,floorZ:0},objects,layers);
    };
  }
  return { camera,corners,tile,sceneView };
})();
