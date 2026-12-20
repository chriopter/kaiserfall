// A small cast-metal board. Cache projected outlines, never a WebGL scene per room.
const boards = new WeakMap();
// Seen straight from above, in the map's own proportions.
const W = 800, H = 360, WIDE = { h: H, y: 176, w: 676, most: 306 };
function board(map,shape = WIDE) {
  const known = boards.get(map) || new Map(); boards.set(map,known);
  if (known.has(shape)) return known.get(shape);
  const tall = Math.min(shape.most,shape.w*map.H/map.W), wide = tall*map.W/map.H;
  // Integer half-hex coordinates make shared edges cancel exactly. Trace just
  // the remaining loops so highlights don't reveal seams inside a province.
  const corners = [[1,-1],[1,1],[0,2],[-1,1],[-1,-1],[0,-2]];
  const stride = 4096;
  const project = (x,y) => {
    const v = (y+2)/(3*map.rows+1)-.5, u = (x+1)/(2*map.cols+1)-.5;
    return [400 + u*wide, shape.y + v*tall];
  };
  const land = new Path2D();
  const areas = map.terr.map(({cells,x,y},i) => {
    const edges = new Map();
    for (const [c,r] of cells) {
      const vertices = corners.map(([dx,dy]) => (3*r+dy+2)*stride+2*c+(r&1)+dx+2);
      vertices.forEach((a,j) => {
        const b = vertices[(j+1)%6];
        if (edges.get(b)?.delete(a)) return;
        if (!edges.has(a)) edges.set(a,new Set());
        edges.get(a).add(b);
      });
    }
    const path = new Path2D();
    const point = a => project(a%stride-2,Math.floor(a/stride)-2);
    for (const [start,next] of edges) {
      if (!next.size) continue;
      let a = start;
      path.moveTo(...point(a));
      do {
        const b = edges.get(a).values().next().value;
        edges.get(a).delete(b);
        path.lineTo(...point(b));
        a = b;
      } while (a !== start);
      path.closePath();
    }
    land.addPath(path);
    const [cx,cy] = project(x*2/Math.sqrt(3),y*2);
    return {path,i,cx,cy,size:cells.length};
  });
  const routes = new Path2D();
  for (const {p,q,wrap} of map.links) {
    if (wrap) continue;
    const [x,y] = project(p[0]*2/Math.sqrt(3),p[1]*2);
    const [u,v] = project(q[0]*2/Math.sqrt(3),q[1]*2);
    routes.moveTo(x,y); routes.quadraticCurveTo((x+u)/2,(y+v)/2-14,u,v);
  }
  const result = {land,areas,routes};
  known.set(shape,result);
  return result;
}
function ramp(gradient,...colors) {
  colors.forEach((c,i) => gradient.addColorStop(i/(colors.length-1),c));
  return gradient;
}
function stroke(g,path,color,width) {
  g.strokeStyle = color; g.lineWidth = width; g.stroke(path);
}
function piece(g,{cx,cy},color,scale) {
  g.save(); g.translate(cx,cy); g.scale(scale,scale);
  const metal = ramp(g.createLinearGradient(-13,0,13,0),'#603918','#ffd791','#fffbd3','#b47a3e','#432019','#db9f53');
  const enamel = ramp(g.createLinearGradient(-8,0,8,0),'#130f14','#fff0d6',color,'#1b1115');
  function disc(x,y,w,h,fill) {
    g.beginPath(); g.ellipse(x,y,w,h,0,0,2*Math.PI); g.fillStyle = fill; g.fill();
  }
  disc(13,5,26,6,ramp(g.createRadialGradient(7,4,0,8,4,32),'#010407ee','#0000'));
  disc(0,1,14,7,'#140c09'); disc(0,-2,13,6,metal); disc(0,-5,12,5,'#ffde91'); disc(0,-5,10,4,'#40251b');
  g.beginPath(); g.moveTo(-10,-6); g.quadraticCurveTo(-3,-13,-5,-22); g.lineTo(5,-22); g.quadraticCurveTo(3,-13,10,-6); g.quadraticCurveTo(0,0,-10,-6);
  g.fillStyle = enamel; g.fill(); disc(0,-20,8,3,metal);
  disc(0,-28,9,9,'#25160e'); disc(0,-29,8.5,8.5,ramp(g.createRadialGradient(-4,-33,0,-2,-31,11),'#fffce2',color,'#201521'));
  disc(-4,-33,2,1.4,'#ffffe4'); g.restore();
}
let grain;
function patina(g,h) {
  if (!grain) {
    grain = document.createElement('canvas'); grain.width = grain.height = 192;
    const c = grain.getContext('2d'), pixels = c.createImageData(192,192);
    for (let j=0;j<pixels.data.length;j+=4) {
      const value = Math.random()*255;
      pixels.data.set([value,value,value,92],j);
    }
    c.putImageData(pixels,0,0);
  }
  g.globalCompositeOperation = 'soft-light'; g.fillStyle = g.createPattern(grain,'repeat'); g.fillRect(0,0,W,h);
  g.globalCompositeOperation = 'source-over';
}
/** Let just-conquered provinces glow for a moment: one layer above the board, faded by the compositor. */
export function glow(canvas,map,room,fresh) {
  const layer = document.createElement('canvas');
  layer.className = 'conquest'; layer.width = W; layer.height = H;
  layer.setAttribute('aria-hidden','true');
  const g = layer.getContext('2d');
  g.lineJoin = 'round';
  for (const i of fresh) {
    const {path} = board(map).areas[i];
    g.fillStyle = '#fff3c8a8'; g.fill(path);
    g.save(); g.shadowBlur = 16; g.shadowColor = '#ffd77d'; stroke(g,path,'#fff6d8',5); g.restore();
  }
  canvas.after(layer);
  setTimeout(() => layer.remove(),1800);
}
const places = new WeakMap();
export const sharpness = canvas => Math.min(2,Math.max(1,Math.ceil(canvas.clientWidth*Math.min(2,devicePixelRatio)/W*4)/4));
export function paint(canvas,map,room) {
  const shape = WIDE, {land,areas,routes} = board(map,shape), H = shape.h;
  // A featured board is wider than the drawing: render it sharp instead of stretching it.
  const scale = sharpness(canvas);
  canvas.width = W*scale; canvas.height = H*scale;
  const g = canvas.getContext('2d',{alpha:false});
  g.scale(scale,scale);
  const color = a => room.seats[room.o?.[a.i]]?.color;
  g.lineJoin = g.lineCap = 'round';
  g.fillStyle = ramp(g.createRadialGradient(245,H*.2,5,300,H*.33,H*1.4),'#52767d','#1b3d4b','#081725'); g.fillRect(0,0,W,H);
  g.save();
  g.save();
  for (let i=0;i<16;i++) {
    g.fillStyle = '#e2cc9c28'; g.fillRect(20+i*60,0,1,H); g.fillRect(0,30+i*60,W,1);
  }
  g.translate(78,shape.y+shape.most/2-40);
  for (let i=0;i<32;i++) {
    g.rotate(Math.PI/16); g.fillStyle = '#ffdc9680'; g.fillRect(0,41,1.4,i%4?4:9);
    if (i%4) continue;
    g.beginPath(); g.moveTo(0,0); g.lineTo(7,7); g.lineTo(0,i%8?28:40); g.fill();
  }
  g.restore();
  stroke(g,land,'#bcf4de24',36); stroke(g,land,'#10293785',33); stroke(g,land,'#a9ffed49',21);
  g.setLineDash([3,8]); stroke(g,routes,'#f9d99bcb',2); g.setLineDash([]);
  g.save(); g.translate(3,9); g.shadowBlur = 15; g.shadowColor = '#000'; g.fillStyle='#020811'; g.fill(land); g.restore();
  for (const [depth,ink] of [[6,'#1d1513'],[4,'#775434'],[3,'#37261a'],[1.5,'#b4864a']]) {
    g.save(); g.translate(0,depth); g.fillStyle=ink; g.fill(land); stroke(g,land,ink,3); g.restore();
  }
  g.fillStyle='#bb935f'; g.fill(land);
  for (const area of areas) {
    const {path,cx,cy,size} = area, r = 16+Math.sqrt(size)*4;
    g.fillStyle = ramp(g.createLinearGradient(cx-r*.6,cy-r,cx+r*.5,cy+r),'#ffedbd',color(area)||'#b08f60','#342524'); g.fill(path);
    stroke(g,path,'#281911',3);
    g.save(); g.translate(0,1.5); stroke(g,path,'#ffe7a99c',1); g.restore();
  }
  stroke(g,land,'#ffe4a3',1.8);
  patina(g,H);
  // Prefer one pawn per owner, then large provinces. Keep distant pieces behind near ones.
  // The places stay for the whole match: a conquest recolours a piece, it does not make them all hop.
  const known = places.get(canvas), steady = known?.map === map && known.num === room.num;
  const chosen = steady ? known.chosen : [], represented = new Set();
  const sorted = areas.slice().sort((a,b) => b.size-a.size);
  if (!steady && !room.bare) for (const unique of [true,false]) for (const a of sorted) {
    if (chosen.length >= 11 || (unique && represented.has(color(a)))) continue;
    if (chosen.some(b => Math.hypot(a.cx-b.cx,a.cy-b.cy)<58)) continue;
    chosen.push(a); represented.add(color(a));
  }
  if (room.o) places.set(canvas,{map,num: room.num,chosen});
  for (const a of chosen.sort((a,b) => a.cy-b.cy)) piece(g,a,color(a)||'#dcb677',.8+a.cy/660);
  g.restore();
  g.scale(1,H/655); g.fillStyle = ramp(g.createRadialGradient(389,300,90,400,320,480),'#fff2bd08','#0d0e180e','#020710bc'); g.fillRect(0,0,W,655);
}
