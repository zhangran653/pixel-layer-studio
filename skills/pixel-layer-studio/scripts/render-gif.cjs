// Offline GIF export using the studio's posed slice volumes, equipment and per-pixel depth test.
const fs = require('node:fs');
const path = require('node:path');
const { GIFEncoder, applyPalette, quantize } = require('./vendor/gifenc-1.0.3/gifenc.cjs');

const radians = Math.PI / 180;
const rgba = (r, g, b) => new Uint32Array(Uint8Array.of(r, g, b, 255).buffer)[0];
const paper = rgba(243, 235, 219), shadow = rgba(214, 205, 185);

function volumes(runtime, plan, time, inside, yaw) {
  const { PineMotion: motion, PineWorld: world } = runtime;
  const actors = plan.sample(time).map(sample => {
    const actor = motion.performer(motion.characters.get(sample.character), sample.pose);
    return { ...sample, actor, body: actor.body, model: actor.body.makePose(sample.pose) };
  });
  const detail = plan.score.detail || 'figure';
  const figures = actors.flatMap(part => runtime.placeSliceLayers(part,
    detail === 'figure' && motion.figureLayers(part.actor, part.pose, part.model)));
  const objects = plan.scenery(time).flatMap(p => {
    const pieces = inside ? world.cutaway(p.kind, detail, yaw - p.heading) : [world.geometry(p.kind, detail)];
    return pieces.map(piece => ({ ...p, ...piece }));
  });
  return { actors, figures, objects };
}

function frameCamera(runtime, plan, width, height, angle, inside) {
  const first = runtime.PineMotion.actions.get(plan.score.steps[0].action);
  const sportAngle = { '网球': -65, '游泳': 62, '滑雪': 53 };
  const bearing = angle ?? sportAngle[first.group] ?? (first.id === 'lend-book' ? 265 : first.roles.length === 2 ? 38 : -26);
  const yaw = bearing * radians;
  const elevation = (plan.score.scene?.length ? 23 : first.group === '游泳' ? 24 : 10) * radians;
  const project = runtime.sceneView.camera(yaw, elevation);
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  function include(point) {
    const [x, y] = project(...point);
    bounds[0] = Math.min(bounds[0], x); bounds[2] = Math.max(bounds[2], x);
    bounds[1] = Math.min(bounds[1], y); bounds[3] = Math.max(bounds[3], y);
  }
  // Hold one camera across wind-up, contact, recovery, and cuts to other clips.
  for (const [i, step] of plan.score.steps.entries()) {
    for (const phase of [0, .16, .34, .5, .68, .84, .999]) {
      const time = plan.starts[i] + phase * step.seconds;
      const { figures, objects, actors } = volumes(runtime, plan, time, inside, yaw);
      for (const part of [...figures, ...objects]) {
        if (part.kind === 'swim-lane') continue;
        for (const point of runtime.sceneView.corners(part)) include(point);
      }
      for (const actor of actors) include([actor.x, actor.y, 0]);
    }
  }
  const [left, top, right, bottom] = bounds;
  const scale = .89 * Math.min(width / Math.max(1, right-left), height / Math.max(1, bottom-top));
  return { yaw, elevation, x: (width-scale*(left+right))/2, y: (height-scale*(top+bottom))/2,
    scaleX: scale, scaleY: scale, floorZ: 0, project };
}

function contactShadow(frame, view, actor) {
  const [x, y] = view.project(actor.x, actor.y, 0);
  const cx = view.x + x*view.scaleX, cy = view.y + y*view.scaleY;
  const rx = Math.max(2, actor.actor.rig.height*view.scaleX*.15), ry = Math.max(1, rx*.22);
  for (let row = Math.max(0,Math.ceil(cy-ry)); row <= Math.min(frame.height-1,Math.floor(cy+ry)); row++) {
    const span = rx*Math.sqrt(Math.max(0,1-((row-cy)/ry)**2));
    const x0 = Math.max(0,Math.ceil(cx-span)), x1 = Math.min(frame.width,Math.floor(cx+span)+1);
    if (x1 > x0) frame.colors.fill(shadow, row*frame.width+x0, row*frame.width+x1);
  }
}

function sharedPalette(histogram, totalPixels) {
  const entries = [...histogram];
  if (entries.length<=256) {
    const bytes = new Uint8Array(new Uint32Array(entries.map(([color]) => color)).buffer);
    return entries.map((_, i) => Array.from(bytes.subarray(4*i,4*i+3)));
  }
  // Keep even rare highlights and the ball when reducing all frames to one palette.
  const copies = entries.map(([, n]) => 1+Math.floor(n/totalPixels*65536));
  const pixels = new Uint32Array(copies.reduce((a,b)=>a+b,0));
  let offset = 0;
  for (const [i,[color]] of entries.entries()) {
    pixels.fill(color,offset,offset+copies[i]); offset+=copies[i];
  }
  return quantize(new Uint8Array(pixels.buffer),256);
}

function encode(runtime, plan, options, raw) {
  const size = /^(\d+)x(\d+)$/.exec(options.size ?? '256x224');
  const width = Number(size?.[1]), height = Number(size?.[2]);
  const fps = Number(options.fps ?? 12);
  const angle = options.angle === undefined ? undefined : Number(options.angle);
  if (!(width>=1 && height>=1 && width<=65535 && height<=65535 && width*height<=4096*4096))
    throw Error('Use --size WIDTHxHEIGHT (up to 16 megapixels).');
  if (!(fps>=1 && fps<=100) || (angle!==undefined && !Number.isFinite(angle))) throw Error('Invalid frame rate or angle.');
  if (!plan.duration || !plan.score.steps.length) throw Error('The animation needs at least one action.');
  const ticks = Math.max(2,Math.round(plan.duration*100)); // GIF timing uses hundredths of a second.
  const frames = Math.min(ticks,Math.max(2,Math.round(plan.duration*fps)));
  const view = frameCamera(runtime,plan,width,height,angle,options.inside);
  const frame = { width, height, colors:new Uint32Array(width*height), depth:new Float32Array(width*height) };
  const bytes = new Uint8Array(frame.colors.buffer), histogram = new Map();
  const fd = fs.openSync(raw,'w+');
  try {
    for (let n=0; n<frames; n++) {
      const time = plan.duration*n/(plan.score.loop===false ? frames-1 : frames);
      const { actors, figures, objects } = volumes(runtime,plan,time,options.inside,view.yaw);
      frame.colors.fill(paper); frame.depth.fill(-Infinity);
      for (const actor of actors) contactShadow(frame,view,actor);
      for (const piece of [...objects,...figures]) runtime.projectSceneVolume(frame,piece,view);
      for (const color of frame.colors) histogram.set(color,(histogram.get(color) || 0)+1);
      fs.writeFileSync(fd,bytes);
    }
    const palette = sharedPalette(histogram,frames*width*height);
    const gif = GIFEncoder();
    for (let n=0; n<frames; n++) {
      let at=0;
      while (at<bytes.length) {
        const read=fs.readSync(fd,bytes,at,bytes.length-at,n*bytes.length+at);
        if (!read) throw Error('Incomplete animation frame.');
        at+=read;
      }
      const delay = (Math.round((n+1)*ticks/frames)-Math.round(n*ticks/frames))*10;
      gif.writeFrame(applyPalette(bytes,palette),width,height,{palette:n===0?palette:undefined,delay,repeat:plan.score.loop===false?-1:0});
    }
    gif.finish();
    return { data:gif.bytesView(), frames, seconds:ticks/100, width, height };
  } finally { fs.closeSync(fd); }
}

module.exports = function renderGif(runtime, plan, source, options) {
  const output = path.resolve(options.out || 'pixel-animation.gif');
  if (path.extname(output).toLowerCase()!=='.gif') throw Error('The animation output must end in .gif');
  const recipe = output.slice(0,-4)+'.cast.json', dir = path.dirname(output);
  if (fs.existsSync(output) || fs.existsSync(recipe)) throw Error('Output already exists. Choose a new --out filename.');
  fs.mkdirSync(dir,{recursive:true});
  const temp = fs.mkdtempSync(path.join(dir,'.pixel-render-'));
  try {
    const { data, ...info } = encode(runtime,plan,options,path.join(temp,'frames.rgba'));
    const pendingGif=path.join(temp,'animation.gif'), pendingCast=path.join(temp,'cast.json');
    fs.writeFileSync(pendingGif,data); fs.writeFileSync(pendingCast,JSON.stringify(source,null,2)+'\n');
    fs.linkSync(pendingCast,recipe);
    try { fs.linkSync(pendingGif,output); }
    catch (error) { fs.unlinkSync(recipe); throw error; }
    return { animation:output, cast:recipe, ...info, actions:plan.score.steps.map(step=>step.action) };
  } finally { fs.rmSync(temp,{recursive:true,force:true}); }
};
