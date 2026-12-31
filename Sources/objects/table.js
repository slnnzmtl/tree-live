// The objects on the stage: which outline belongs to whom, who lights it, and where a creature sits. Pure functions, for the editors, the show and the tests; nothing here knows the page or a venue.
// Five things are kept apart. Surface: the outline a pixel is in. Motion: the rib it follows. Light: the object whose level it takes. Centre: the middle of its effect. Creature: the object whose creature may be drawn on it.
/** What a palm without settings of its own has. zone null: from its place on the picture. follow: the object whose light it takes. centre: the object whose middle its effects use. offset: of the creature from the hub, in units of the mask. */
const canopy0=()=>({zone:null,follow:null,centre:null,rig:'none',offset:[0,0],scale:100,small:false,phase:0,delay:0,gain:100});
// What a palm has only when it is set, and what it means when it is missing.
const canopyMore=()=>({character:null,blink:100});
/** The settings of a palm with some of them changed, in the order of the file. undefined when nothing is left that a palm without settings does not have: the project then needs no version 4 for it. */
function canopyWith(was,change){
 const base={...canopy0(),...canopyMore()},o={...base,...was,...change},same=k=>JSON.stringify(o[k])===JSON.stringify(base[k]);
 return Object.keys(base).every(same)?undefined:Object.fromEntries(Object.keys(base).filter(k=>!(k in canopyMore()&&same(k))).map(k=>[k,o[k]]))
}
/** The settings of a surface that go where it goes: with a copy, and with both parts of a split. */
const partOwn=r=>Object.fromEntries(['light','creature','ribs'].filter(k=>r?.[k]!==undefined).map(k=>[k,r[k]]));
/** Other owners for a surface, in place and in the order of the file; undefined takes one away. */
function ownWith(r,change){const o={...partOwn(r),...change};for(const k of ['light','creature','ribs']){delete r[k];if(o[k]!==undefined)r[k]=o[k]}}
const sameOwn=(a,b)=>['light','creature','ribs'].every(k=>a?.[k]===b?.[k]);
/** An id for a new palm. One that a binding still names is not given out again: the binding would mean the new palm. */
function freePalmId(t){const used=new Set([...t.palms.flatMap(p=>[p.id,p.canopy?.follow,p.canopy?.centre]),...t.surfaces.flatMap(r=>[r.light,r.creature])]);let i=t.palms.length+1;while(used.has('p'+i))i++;return 'p'+i}
const boundTable=t=>!!t&&(t.palms.some(p=>p.canopy)||t.surfaces.some(r=>Object.keys(partOwn(r)).length>0));
/**
 * The bindings of one map, resolved once for each map that is applied.
 *   objects   one for each palm, by its number in the map: zone, phase, delay, gain, small, centre [x, y, size], and anchor {rig, x, y, scale} or null
 *   light, creature   for each surface the number of its object, -1 for none
 *   surfaces  for each surface what it is: leaf or trunk
 *   faults    {id, text}: what could not be resolved. Nothing else takes its place.
 * names: the palms with their names, which the table of a map leaves out.
 */
function resolveObjects(mask,table,g,names=table.palms){
 const k=mask.zoom*.9375,faults=[],say=(id,text)=>faults.push({id,text}),at=id=>g.ids.indexOf(id),name=id=>names.find(p=>p.id===id)?.name??id,of=table.palms.map(p=>({...canopy0(),...p.canopy}));
 // A palm takes the light of another one, never of one that follows somebody itself.
 const leader=table.palms.map((p,i)=>{
  const to=of[i].follow;if(!to||to===p.id)return i;const j=at(to);
  if(j<0){say(p.id,'“'+name(p.id)+'” follows a palm that is not there. It has its own light.');return i}
  if(of[j].follow&&of[j].follow!==to){say(p.id,'“'+name(p.id)+'” follows “'+name(to)+'”, which follows another palm itself. It has its own light.');return i}
  return j
 });
 const middle=i=>{const p=g.palms[i];return [p.hub?p.x:p.mid,p.hub?p.y:540,Math.max(235,Math.min(485,(p.r||380)*.9))]};
 const lit=table.palms.map((p,i)=>table.surfaces.some((r,j)=>r.palm===p.id&&r.kind==='leaf'&&r.on&&g.lit[j]>0));
 const objects=table.palms.map((p,i)=>{
  const o=of[i],q=g.palms[i],lead=leader[i],c=o.centre?at(o.centre):lead,own=lead!==i&&o.zone===null?of[lead].zone??Math.floor(middle(lead)[0]/640):Math.floor(middle(i)[0]/640);
  if(o.centre&&c<0)say(p.id,'“'+name(p.id)+'” takes its middle from a palm that is not there.');
  let anchor=null;
  if(o.rig!=='none'){
   const x=q.x+o.offset[0]*k,y=q.y+o.offset[1]*k,off=why=>say(p.id,'No creature on “'+name(p.id)+'”: '+why);
   if(!q.hub)off('it has no crown centre.');else if(!lit[i])off('none of its leaves gets light.');else if(x<60||x>1860||y<60||y>1020)off('its centre is at the edge of the picture.');else anchor={rig:o.rig,x,y,scale:o.scale/100,blink:o.blink??100}
  }
  return {id:p.id,i,zone:Math.max(0,Math.min(2,o.zone??own)),phase:o.phase,delay:o.delay,gain:o.gain/100,small:o.small,centre:middle(c<0?i:c),anchor}
 });
 const light=table.surfaces.map(r=>{const own=leader[at(r.palm)]??-1;if(!r.light)return own;const j=at(r.light);if(j<0){say(r.id,'“'+r.contour+'” takes the light of a palm that is not there. It has that of its own.');return own}return leader[j]});
 // A leaf stays with the creature of its own crown, whoever lights it; a trunk goes with the crown that lights it.
 const seat=(r,i)=>{const own=at(r.palm);if(r.kind==='leaf'&&own>=0&&of[own].rig!=='none')return own;const o=r.light&&at(r.light)>=0?at(r.light):at(r.palm);return o>=0&&of[o].rig!=='none'?o:light[i]};
 const creature=table.surfaces.map((r,i)=>{if(!r.creature)return seat(r,i);const j=at(r.creature);if(j<0){say(r.id,'“'+r.contour+'” is for the creature of a palm that is not there.');return seat(r,i)}return j});
 return {objects,light,creature,leader,faults,surfaces:table.surfaces.map(r=>r.kind)}
}
/**
 * Bindings for a table that has none, from its geometry; the table is not changed. A crown far smaller than the widest one is small: it comes a little later and no trunk is given to it.
 * A palm without a crown follows the main crown nearest to the top of its trunk. A guess, to be looked at before it is applied.
 */
function suggestObjects(mask,table,g){
 const k=mask.zoom*.9375,X=x=>(x-1024)*k+960+mask.dx,Y=y=>(y-640)*k+540+mask.dy,gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),t=clone(table);
 const crowns=g.palms.map((p,i)=>({i,id:g.ids[i],at:[p.x,p.y],r:p.r,hub:p.hub,role:t.palms[i].role})).filter(c=>c.hub),seated=crowns.filter(c=>c.at[0]>=60&&c.at[0]<=1860&&c.at[1]>=60&&c.at[1]<=1020&&t.surfaces.some((r,j)=>r.palm===c.id&&r.kind==='leaf'&&r.on&&g.lit[j]>0));
 const widest=Math.max(0,...seated.map(c=>c.r)),main=seated.filter(c=>c.r>=.8*widest),near=p=>main.reduce((a,c)=>!a||gap(c.at,p)<gap(a.at,p)?c:a,null),zone=x=>Math.max(0,Math.min(2,Math.floor(x/640)));
 const tops=new Map;for(const r of t.surfaces)if(r.kind==='trunk'&&r.on){const l=mask.groups.filter(s=>s.n===r.contour);if(l.length!==1)continue;const p=l[0].p.map(q=>[X(q[0]),Y(q[1])]).sort((a,b)=>a[1]-b[1]).slice(0,Math.max(2,Math.ceil(l[0].p.length*.08)));tops.set(r,[0,1].map(n=>p.reduce((s,q)=>s+q[n],0)/p.length))}
 t.palms.forEach((p,i)=>{
  const o=canopy0(),c=crowns.find(c=>c.i===i),stem=t.surfaces.find(r=>r.palm===p.id&&tops.has(r));
  if(c){
   const seat=seated.includes(c),big=main.includes(c);o.zone=zone(c.at[0]);o.small=seat&&!big;o.delay=!seat?1.15:big?0:.65;
   if(seat)o.rig=p.role==='reveal'||p.role==='echo'?'watcher':'spirit';else o.gain=60;
   if(o.small)o.centre=near(c.at).id
  }else if(stem&&main.length){const to=near(tops.get(stem));o.follow=to.id;o.zone=zone(to.at[0])}
  else o.zone=zone(g.palms[i].mid);
  o.phase=Math.round((o.zone*.287+o.delay*.23)%1*1000)/1000;p.canopy=o
 });
 // A trunk that stands under another crown than the rest of its palm takes the light of that one.
 for(const [r,top] of tops){const p=t.palms.find(p=>p.id===r.palm);if(p.canopy.follow&&main.length){const to=near(top).id;if(to!==p.canopy.follow)r.light=to}}
 return t
}
