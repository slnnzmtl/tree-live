// Palms in Map. The outlines are the contours of m, and palms is the table that says which of them are palms: both are the draft, and one step of Undo keeps both.
// The table names contours. Within the editor no two contours get the same name, and whatever renames, copies, joins or removes one does the same to its row, so a row never comes to mean another contour.
// A file may still bring rows without a contour, or two contours of one name. Those give no light until somebody settles them here.
const PALM_COLORS={leaf:'#6dff9e',trunk:'#ffb35c',hole:'#ff6d6d',rib:'#5fd2ff',line:'#8b9a9f',none:'#8b9a9f'},PALM_WORDS={leaf:'Leaves',trunk:'Trunk',hole:'Cutout',rib:'Rib',line:'Line',none:'Not a palm'};
const ROLE_WORDS={left:'Leads, left',right:'Leads, right',reveal:'Main crown',echo:'Answering crown',far:'Background'};
const PALM_TOOLS={leaf:['Draw leaf','D','From the crown to the tip and back: hold the button and draw around it, or click points. Enter closes it; Esc ends.'],trunk:['Draw trunk','T','Draw around the trunk with the button held, or click points. Enter closes it; Esc ends.'],rib:['Draw rib','P','From the crown to the tip, along the middle of the leaf. Ribs lead the light and give none. Esc ends.'],hole:['Cutout','C','Draw around what must stay dark: a pole, a lamp, a wall. Enter closes it; Esc ends.'],edge:['Redraw edge','E','Trace the new edge: begin and end on the outline of the selected part. Esc ends.'],split:['Split','X','Draw a line across the selected part, from edge to edge. Esc ends.'],hub:['Centre','','Click where the leaves of this palm meet. Esc ends.'],seat:['Creature','','Click where the creature of this palm sits. Esc ends.']};
const ZONE_WORDS=['Left','Centre','Right'],RIG_WORDS={none:'No creature',watcher:'Watcher',spirit:'Spirit'},CHARACTER_WORDS={curious:'Curious',dominant:'Dominant',conductor:'Conductor',shy:'Shy',predator:'Predator'};
const PALM_REACH=170,LONE='No light: ';
// tool: {what, p, at, held}: points in mask coordinates. palmSolo: one palm on its own, for aligning; never saved. palmAim: what the dim mask shows. palmFresh: ribs that were made and wait for a look.
let palmTool=null,palmSolo='',palmAim='all',palmFresh=[],palmShut=new Set,palmWasOn=new Map,palmDrawn='',lightPic=null,palmSeen={text:'',rows:new Map},palmAsk='',lostPic=null;
const palmsWas=new WeakMap;
const rowFor=s=>s.g===0?palms?.surfaces.find(r=>r.contour===s.n):undefined,ribFor=s=>s.g===1&&!s.poly?palms?.guides.find(r=>r.line===s.n):undefined;
const palmKind=s=>s.g===2?'hole':s.g===1?ribFor(s)?'rib':'line':rowFor(s)?.kind??'none',palmIdOf=s=>(rowFor(s)??ribFor(s))?.palm??'',palmById=id=>palms?.palms.find(p=>p.id===id);
const partsIn=id=>m.groups.filter(s=>palmIdOf(s)===id),curveOf=s=>shapeOf(s,m.width[s.g]).middle??shapeOf(s,m.width[s.g]).line;
// The contours the panel speaks of, and the palm they are of when it is one.
const palmPicked=()=>!palms?[]:picked.palm?partsIn(picked.palm):picked.all.size?[...picked.all.keys()]:choose()?[choose()]:[];
const palmShown=()=>{const ids=new Set(palmPicked().map(palmIdOf));return ids.size===1?palmById([...ids][0]):palmById(picked.palm)??null};
const nameTaken=n=>m.groups.some(s=>s.n===n)||!!palms&&(palms.surfaces.some(r=>r.contour===n)||palms.guides.some(r=>r.line===n));
function freeName(n){n=n.slice(0,180);let name=n,i=2;while(nameTaken(name))name=n+' '+i++;return name}
const freeId=(l,c)=>{let i=l.length+1;while(l.some(r=>r.id===c+i))i++;return c+i};
const palmWhole=id=>{pickNone();picked.palm=id;palmTool=null;sync()};

/** One edit of the outlines and the table, and one step of Undo. What a file could not hold is taken back at once. */
function palmEdit(run){
 const was=maskNow();
 try{if(run()===false)throw 0;maskShape(projectMask(m),'The mask');if(palms)playerShape(palms,'The table of the palms')}
 catch(e){m=was;palms=copy(palmsWas.get(was)??null);pickAsWas();sync();if(e)say('Taken back. '+e.message);return false}
 remember(was);sync();return true
}
// Contours that go take their rows with them.
function palmGone(list){if(!palms)return;const names=new Set(list.map(s=>s.n));palms.surfaces=palms.surfaces.filter(r=>!names.has(r.contour)||m.groups.some(s=>s.n===r.contour));palms.guides=palms.guides.filter(r=>!names.has(r.line)||m.groups.some(s=>s.n===r.line))}
function bindPart(s,kind,id,on=true,own=null){if(kind==='rib')palms.guides.push({id:freeId(palms.guides,'g'),line:s.n,palm:id});else palms.surfaces.push({id:freeId(palms.surfaces,'s'),contour:s.n,kind,palm:id,on,...partOwn(own)})}
function addPalm(name,role='far'){
 if(palms.palms.length>=PALMS_MAX)throw Error('There are '+PALMS_MAX+' palms already, the most there can be.');
 let n=name,i=2;while(palms.palms.some(p=>p.name===n))n=name+' '+i++;const p={id:freePalmId(palms),name:n,hub:null,role};palms.palms.push(p);return p
}
// Where a new part goes: to the palm that is selected, else to the one it lies on or next to, else to a new one. The first two of a kind get the leading parts of the show.
function palmUnder(p,what){
 const mine=palmShown()??palmById(palmSolo);if(mine)return mine;
 const c=palmKit.middle(p),l=m.groups.filter(s=>rowFor(s)&&(what==='rib'||rowFor(s).kind===what)),on=l.find(s=>palmKit.inside(curveOf(s),c));if(on)return palmById(palmIdOf(on));
 if(what!=='trunk'){const by=l.map(s=>[Math.min(...s.p.map(q=>palmKit.gap(q,c))),s]).sort((a,b)=>a[0]-b[0])[0];if(by&&by[0]*k()<PALM_REACH)return palmById(palmIdOf(by[1]))}
 const roles=what==='trunk'?['left','right']:['reveal','echo'];return addPalm(what==='trunk'?'Trunk':'Crown',roles.find(r=>!palms.palms.some(q=>q.role===r)))
}
const ribLines=()=>m.groups.filter(ribFor).map(curveOf);
// Ribs for leaves that are to be lit and have none near. They are in the draft at once, and marked until somebody has looked.
function suggestRibs(list){
 const made=[];
 for(const s of list){
  const r=rowFor(s),p=palmById(r?.palm);if(!p||r.kind!=='leaf'||!r.on||s.lock)continue;
  const {hub,ribs}=palmKit.ribsFor(curveOf(s),{lines:ribLines(),hub:p.hub,step:k(),room:Math.min(100-palms.guides.length,MAXGROUPS-m.groups.length)});p.hub=hub;
  for(const q of ribs){const c={n:freeName(p.name+' · rib'),g:1,poly:false,p:q.map(v=>[...v,4])};m.groups.push(c);m.on[1]=true;bindPart(c,'rib',p.id);made.push(c.n)}
 }
 palmFresh=made;return made.length
}

// Drawing. A line drawn with the button held, or points clicked one by one. The tool stays for the next leaf or rib until Esc.
function palmStart(what){
 if(!palms)return;const again=palmTool?.what===what;penStop();if(again)return sync();
 if((what==='hub'||what==='seat')&&!palmShown())return say('Select a palm first.');if(what==='seat'&&!palmShown().hub)return say('Set the centre of this palm first.');
 if($('mode').selectedIndex===3||$('mode').selectedIndex===1){$('mode').selectedIndex=0;syncChips()}
 palmTool={what,p:[],at:null,palm:palmShown()?.id};sync()
}
function palmStop(){if(!palmTool)return false;palmTool=null;if(drag?.palm)drag=null;sync();return true}
// Without a button, or with Esc: what is drawn goes first, then the tool.
function palmBack(){if(!palmTool)return;if(drag?.palm)drag=null;if(palmTool.p.length)palmTool.p=[];else palmTool=null;sync()}
const palmDot=()=>onView(1)/k();
function palmDown(e,p){
 if(e.button!==0)return;const t=palmTool,q=inv(p);
 if(t.what==='seat'){const palm=palmById(t.palm);palmTool=null;if(palm?.hub)palmSet(palm,{offset:palmKit.round([q[0]-palm.hub[0],q[1]-palm.hub[1]])});return sync()}
 if(t.what==='hub'){const palm=palmById(t.palm);palmTool=null;if(palm)palmEdit(()=>{palm.hub=palmKit.round(q)});return}
 if(t.what==='edge'||t.what==='split'){
  const s=choose();if(!s?.poly||s.lock){const hit=palmAt(p);if(hit?.poly&&!hit.lock){pickWhole(hit);sync()}else say('Click the part first, then draw the line.');return}
  t.p=[q];drag={palm:true,start:1};return refresh()
 }
 if(t.p.length>2&&t.what!=='rib'&&dist(xy(t.p[0]),p)<onView(10))return palmDone();
 t.p.push(q);drag={palm:true,start:t.p.length};sync()
}
function palmMove(e,p){
 const t=palmTool;t.at=inv(p);if(!drag?.palm)return refresh();
 if(!e.buttons)return palmUp();
 const between=e.getCoalescedEvents?.()||[];for(const c of between.length?between:[e]){const q=inv(pos(c));if(palmKit.gap(q,t.p.at(-1))>2.5*palmDot())t.p.push(q)}refresh()
}
function palmUp(){
 const t=palmTool,start=drag?.start;drag=null;if(!t||!start)return;const u=palmDot();
 if(t.what==='edge'||t.what==='split'){
  const s=choose(),line=t.p;t.p=[];if(!s||line.length<3)return refresh();
  if([line[0],line.at(-1)].some(p=>palmKit.toLine(curveOf(s),p,true)>24*u)){say('Begin and end the line on the edge of the selected part.');return refresh()}
  if(t.what==='edge'){palmEdit(()=>{s.p=palmKit.redrawn(s,palmKit.thin(line,1.2*u))});return}
  palmTool=null;palmSplit(s,palmKit.thin(line,1.2*u));return
 }
 // Thinned out; a rib ends with the line, an outline when the line comes back to its start.
 const run=t.p.slice(start-1),free=run.length>6;if(free)t.p.splice(start-1,run.length,...palmKit.thin(run,1.2*u));
 if(free&&(t.what==='rib'||t.p.length>3&&palmKit.gap(t.p.at(-1),t.p[0])<22*u))return palmDone();sync()
}
function palmDone(){
 const {what,p:raw}=palmTool,p=raw.map(palmKit.round);if(p.length<(what==='rib'?2:3))return say(what==='rib'?'A rib needs at least two points.':'An outline needs at least three points.');
 palmTool.p=[];let made=0;
 const ok=palmEdit(()=>{
  const palm=what==='hole'?null:palmUnder(p,what),n=freeName(palm?palm.name+' · '+PALM_WORDS[what].toLowerCase():'Cutout');
  const s=what==='rib'?{n,g:1,poly:false,p:p.map(q=>[...q,4])}:what==='hole'?{n,g:2,poly:true,cut:true,p}:{n,g:0,poly:true,p};m.groups.push(s);m.on[s.g]=true;
  if(palm){bindPart(s,what,palm.id);if(what==='leaf')made=suggestRibs([s])}pickWhole(s)
 });
 if(ok&&made)say(made+(made===1?' rib was':' ribs were')+' added for this leaf. Look at '+(made===1?'it':'them')+' in the picture, then keep or remove '+(made===1?'it.':'them.'));
 if(what==='trunk'||what==='hole')palmTool=null;sync()
}

// Edits of parts.
function palmSplit(s,line){
 palmEdit(()=>{const [a,b]=palmKit.halves(s,line),r=rowFor(s);if(a.length<3||b.length<3)return false;const n=freeName(s.n),t={...copy(s),n,p:b};s.p=a;m.groups.splice(m.groups.indexOf(s)+1,0,t);if(r)bindPart(t,r.kind,r.palm,r.on,r);pickWhole(s)})
}
const palmJoinable=()=>{const l=palmPicked().filter(rowFor);return !picked.palm&&l.length>1&&l.every(s=>!s.lock&&rowFor(s).kind===rowFor(l[0]).kind&&rowFor(s).palm===rowFor(l[0]).palm&&rowFor(s).on===rowFor(l[0]).on)?l:null};
/** The different owners among parts that are to be joined: one row for each. */
const palmOwners=l=>l.map(rowFor).filter((r,i,all)=>all.findIndex(q=>sameOwn(q,r))===i);
/** Several parts of one kind become one, or as many as do not touch. A gap between them stays a gap. own: the row whose owners the whole keeps; without it the panel asks when they differ. */
function palmJoin(own){
 const l=palmJoinable();if(!l)return;const {outer,holes}=palmKit.united(l.map(curveOf),k());if(!outer.length)return;
 const seenIn=m.groups.find(s=>!l.includes(s)&&rowFor(s)&&holes.some(h=>palmKit.showsIn(sample(h,true),curveOf(s))));
 if(seenIn)return say('Not joined: “'+seenIn.n+'” shows through a hole between them and would go dark.');
 if(!own&&palmOwners(l).length>1){palmAsk=l.map(s=>s.n).join('\n');palmPanel(true);return say('These parts have different owners. Choose which the joined part keeps.')}
 palmAsk='';palmEdit(()=>{
  const row={...copy(rowFor(l[0]))},at=m.groups.indexOf(l[0]),first=l[0].n;ownWith(row,{light:undefined,creature:undefined,ribs:undefined,...partOwn(own??rowFor(l[0]))});m.groups=m.groups.filter(s=>!l.includes(s));palmGone(l);
  const made=outer.map((p,i)=>{const s={n:freeName(i?first+' part':first),g:0,poly:true,p};m.groups.splice(at+i,0,s);bindPart(s,row.kind,row.palm,row.on,row);return s});
  for(const p of holes)m.groups.push({n:freeName('Cutout'),g:2,poly:true,cut:true,p});pickWhole(made[0])
 })
}
/** Copies of the parts, a little aside; of a whole palm with its centre and ribs, as a palm of its own. */
function palmCopy(){
 const l=palmPicked(),whole=palmById(picked.palm);if(!l.length)return;const d=36/k(),aside=q=>[Math.round((q[0]+d)*100)/100,Math.round((q[1]+d)*100)/100,...q.slice(2)];
 palmEdit(()=>{
  const to=whole&&addPalm(whole.name+' copy');if(to&&whole.hub)to.hub=aside(whole.hub);if(to&&whole.canopy)to.canopy=copy(whole.canopy);const made=[];
  for(const s of l){const r=rowFor(s),g=ribFor(s),{lock,...c}=copy(s);c.n=freeName(to&&s.n.startsWith(whole.name+' · ')?to.name+s.n.slice(whole.name.length):s.n);c.p=c.p.map(aside);m.groups.push(c);if(r||g)bindPart(c,g?'rib':r.kind,to?.id??(r??g).palm,r?.on,r);made.push(c)}
  if(to){pickNone();picked.palm=to.id}else if(made.length===1)pickWhole(made[0]);else pickSet(new Map(made.map(s=>[s,everyPoint(s)])),made[0],0)
 })
}
/** Larger, smaller, turned: around the centre of a whole palm, or around the middle of what is selected. Locked parts stay. */
function palmTurn(scale,angle){
 const l=palmPicked().filter(s=>!s.lock),whole=palmById(picked.palm);if(!l.length)return;
 palmEdit(()=>{
  const b=palmKit.box(l.flatMap(curveOf)),c=whole?.hub??[(b[0]+b[2])/2,(b[1]+b[3])/2],x=Math.cos(angle)*scale,y=Math.sin(angle)*scale;
  // The creature keeps its place on the crown.
  if(whole?.hub&&whole.canopy){const [a,b]=whole.canopy.offset;whole.canopy=canopyWith(whole.canopy,{offset:palmKit.round([a*x-b*y,a*y+b*x])});if(!whole.canopy)delete whole.canopy}
  for(const s of l)s.p=s.p.map(q=>[...palmKit.round([c[0]+(q[0]-c[0])*x-(q[1]-c[1])*y,c[1]+(q[0]-c[0])*y+(q[1]-c[1])*x]),...q.slice(2).map(r=>Math.max(1,Math.min(70,r*scale)))])
 })
}
function palmRemove(id){
 const p=palmById(id),l=partsIn(id);if(!p)return;if(l.some(s=>s.lock))return say('“'+p.name+'” has locked parts. Unlock them first.');
 if(palmEdit(()=>{m.groups=m.groups.filter(s=>!l.includes(s));palms.surfaces=palms.surfaces.filter(r=>r.palm!==id);palms.guides=palms.guides.filter(r=>r.palm!==id);palms.palms=palms.palms.filter(q=>q!==p);pickNone()})){if(palmSolo===id)palmSolo='';say('“'+p.name+'” removed. Undo brings it back.')}
}
// On and off is for the show and is saved; Solo is only for looking.
function palmSwitch(rows,on,id){
 palmEdit(()=>{if(id&&!on)palmWasOn.set(id,rows.filter(r=>r.on).map(r=>r.id));const were=id&&on&&palmWasOn.get(id);for(const r of rows)r.on=on&&(!were?.length||were.includes(r.id));if(on)suggestRibs(m.groups.filter(s=>rows.includes(rowFor(s))))})
}
function palmAssign(id){
 palmEdit(()=>{
  const to=id==='new'?addPalm('Palm').id:id;
  for(const s of palmPicked()){const r=rowFor(s)??ribFor(s);if(!to){palmForget(s)}else if(r)r.palm=to;else if(s.g===0)bindPart(s,'leaf',to);else if(s.g===1&&!s.poly)bindPart(s,'rib',to)}
 })
}
function palmForget(s){palms.surfaces=palms.surfaces.filter(r=>r!==rowFor(s));palms.guides=palms.guides.filter(r=>r!==ribFor(s))}
function palmRename(s,n){
 n=n.trim();if(!n||n===s.n)return palmPanel(true);if(nameTaken(n)){say('Another part is called “'+n+'”.');return palmPanel(true)}
 palmEdit(()=>{const r=rowFor(s),g=ribFor(s);if(r)r.contour=n;if(g)g.line=n;s.n=n})
}

// Owners and creatures.
const canopyOf=p=>({...canopy0(),...canopyMore(),...p?.canopy});
function palmPut(p,change){const o=canopyWith(p.canopy,change);if(o)p.canopy=o;else delete p.canopy}
/** The settings of a palm, changed as one edit. A palm that followed this one goes along when this one follows another: nobody follows a follower. */
function palmSet(p,change){
 const along=change.follow?palms.palms.filter(q=>q!==p&&q.canopy?.follow===p.id):[];
 if(palmEdit(()=>{palmPut(p,change);for(const q of along)palmPut(q,{follow:change.follow===q.id?null:change.follow})})&&along.length)say(along.map(q=>'“'+q.name+'”').join(', ')+(along.length===1?' followed it and goes':' followed it and go')+' along.')
}
const palmOwn=change=>palmEdit(()=>{for(const s of palmPicked()){const r=rowFor(s);if(r)ownWith(r,Object.fromEntries(Object.entries(change).map(([k,v])=>[k,k!=='ribs'&&v===r.palm?undefined:v])))}});
/** The surfaces in the order that puts what is selected in front, or behind. Among leaves the last one is in front, among trunks the first, and trunks stand in front of all leaves. */
function palmOrder(front){
 const mine=new Set(palmPicked().map(rowFor)),l=kind=>palms.surfaces.filter(r=>mine.has(r)&&r.kind===kind),rest=palms.surfaces.filter(r=>!mine.has(r));
 return front?[...l('trunk'),...rest,...l('leaf')]:[...l('leaf'),...rest,...l('trunk')]
}
/** Is it there already? Only the order within a kind says what is in front. */
const palmOrdered=front=>{const l=palmOrder(front),of=(l,kind)=>l.filter(r=>r.kind===kind).map(r=>r.id).join();return ['leaf','trunk'].every(k=>of(l,k)===of(palms.surfaces,k))};
/** Zones, lights and creatures for the palms that have no settings yet. What was set by hand stays. */
function palmSuggest(){
 const bare=palms.palms.filter(p=>!p.canopy);if(!bare.length)return say('Every palm has settings already. Select one to change them.');
 if(!drafted())return say('The map of the draft is still being made. Try again in a moment.');
 const t=suggestObjects(projectMask(m),palms,draftMap.grove);let crews=0;
 if(palmEdit(()=>{
  for(const p of bare){const o=t.palms.find(q=>q.id===p.id).canopy,to=palmById(o.follow)?.canopy?.follow;palmPut(p,to&&bare.every(q=>q.id!==o.follow)?{...o,follow:to===p.id?null:to}:o);crews+=o.rig!=='none'}
  for(const r of palms.surfaces)if(!r.light&&bare.some(p=>p.id===r.palm)){const {light}=t.surfaces.find(q=>q.id===r.id);if(light)ownWith(r,{light})}
 }))say(bare.length+(bare.length===1?' palm has':' palms have')+' suggested settings now, '+crews+(crews===1?' creature':' creatures')+' among them. Look at them before you apply the map; Undo takes them back.')
}
const palmGoneId=id=>!!id&&!palmById(id);
/** Takes out of the settings of a palm or a part what names a palm that is not there. */
function palmUnbind(id){palmEdit(()=>{
 const p=palmById(id),r=palms.surfaces.find(r=>r.id===id);
 if(p?.canopy)palmPut(p,{...palmGoneId(p.canopy.follow)?{follow:null}:{},...palmGoneId(p.canopy.centre)?{centre:null}:{}});
 if(r)ownWith(r,{...palmGoneId(r.light)?{light:undefined}:{},...palmGoneId(r.creature)?{creature:undefined}:{}})
})}
/** Bindings that lead nowhere, for the same list. */
function palmUnbound(){
 if(!palms||!draftMap?.grove)return [];
 return boundFaults(draftMap,palms.palms).map(f=>{const r=palms.surfaces.find(r=>r.id===f.id),p=palms.palms.find(p=>p.id===f.id);return {id:f.id,palm:p?.id??r?.palm,row:r??{contour:p?.name??f.id},s:r&&m.groups.find(s=>s.n===r.contour),text:f.text,fix:[p?.canopy?.follow,p?.canopy?.centre,r?.light,r?.creature].some(palmGoneId)?'bound':'',about:f.id}})
}
/** What is not in order, with the part it is about: rows a file brought that mean nothing or two things, parts without light, leaves far from every rib. */
function palmWarnings(){
 const out=[];if(!palms)return out;const lit=palmLit();
 for(const f of tableFaults(projectMask(m),palms)){const r=palms.surfaces.find(r=>r.id===f.id)??palms.guides.find(r=>r.id===f.id),n=r.contour??r.line,l=m.groups.filter(s=>s.n===n);out.push({id:r.id,palm:r.palm,row:r,s:l[0],text:LONE+f.text,fix:l.length>1?'twins':'row'})}
 const bad=new Set(out.map(w=>w.id)),lines=ribLines();
 for(const r of palms.surfaces){
  if(!r.on||bad.has(r.id))continue;const s=m.groups.find(s=>s.g===0&&s.n===r.contour),got=lit.get(r.id);if(got===undefined)continue;
  const l=curveOf(s),size=palmKit.area(l)*k()*k(),bare=r.kind==='leaf'&&!l.some((p,i)=>i%4===0&&lines.some(q=>palmKit.toLine(q,p)*k()<PALM_REACH));
  if(!got)out.push({id:r.id,palm:r.palm,row:r,s,text:LONE+(bare?'no rib is near it':'too narrow for its inset, or behind another part'),fix:bare?'rib':''});
  else if(got<size*.12)out.push({id:r.id,palm:r.palm,row:r,s,text:'Little light: '+(bare?'far from its ribs':'too narrow for its inset, or mostly behind another part'),fix:bare?'rib':''})
 }
 for(const s of m.groups)if(s.g===0&&!rowFor(s))out.push({id:'c'+m.groups.indexOf(s),palm:'',s,text:LONE+'it belongs to no palm',fix:'bind'});
 return out
}
/** Lit pixels by the id of each surface, of the map that was computed last. */
function palmLit(){
 if(palmSeen.map!==draftMap){const g=draftMap?.grove,t=g&&draftText?JSON.parse(draftText).table:null;palmSeen={map:draftMap,rows:new Map(t?t.surfaces.map((r,i)=>[r.id,g.lit[i]]):[]),order:t?t.surfaces.map(r=>r.id):[],dark:new Map(t?t.surfaces.map((r,i)=>[r.id,g.dark?.[i]??0]):[])}}return palmSeen.rows
}
/** How much of the selected parts gets no light because they follow only ribs of their own palm: 0 to 1. */
const palmLost=()=>{const lit=palmLit(),l=palmPicked().map(rowFor).filter(Boolean),sum=of=>l.reduce((s,r)=>s+(of.get(r.id)??0),0),lost=sum(palmSeen.dark);return lost?lost/(lost+sum(lit)):0};
const palmShare=id=>{const lit=palmLit();let got=0,size=0;for(const r of palms.surfaces)if(r.on&&r.palm===id){const s=m.groups.find(s=>s.g===0&&s.n===r.contour);if(s){size+=palmKit.area(curveOf(s))*k()*k();got+=lit.get(r.id)??0}}return size?Math.min(100,Math.round(got/size*100)):null};
/** The surfaces the dim mask shows, as their numbers in the map that is drawn; null for all. */
function alignRows(){
 if(!palms||palmAim==='all'&&!palmSolo)return null;palmLit();const at=l=>l.map(r=>palmSeen.order.indexOf(r.id)).filter(i=>i>=0);
 if(palmAim==='part'){const l=palmPicked().map(rowFor).filter(Boolean);if(l.length)return at(l)}
 const id=palmSolo||palmShown()?.id;return id?at(palms.surfaces.filter(r=>r.palm===id)):null
}

// On the picture.
function palmAt(p){
 const q=inv(p),reach=onScreen(7),l=m.groups.filter(s=>m.on[s.g]&&(!palmSolo||palmIdOf(s)===palmSolo||s.g===2)),line=l.filter(s=>s.g===1&&!s.poly&&palmKit.toLine(curveOf(s),q)<reach).at(-1);if(line)return line;
 return l.filter(s=>(s.poly||s.g!==1)&&palmKit.inside(shapeOf(s,m.width[s.g]).line,q)).sort((a,b)=>palmKit.area(curveOf(a))-palmKit.area(curveOf(b)))[0]??null
}
/** What a drag of a whole palm moves: its parts but for the locked ones, its ribs and its centre. */
const palmParts=id=>{const p=palmById(id);return {all:partsIn(id).filter(s=>!s.lock),i:-1,only:null,root:null,hub:p?.hub?{palm:p,was:[...p.hub]}:null}};
const palmHubAt=p=>{const o=canEdit()&&palms?palmShown():null;return o?.hub&&dist(xy(o.hub),p)<onView(11)?o:null};
function palmPaint(mode){
 const u=Math.max(1.3,W/(stage.clientWidth||960))/view.k,line=(l,closed)=>{ctx.beginPath();for(const z of l)ctx.lineTo(...xy(z));if(closed)ctx.closePath()},mine=new Set(palmPicked());
 // White on black is the light itself, as the gate lets it through.
 if(mode===1){
  const g=draftMap?.grove;if(!g)return;if(lightPic?.map!==draftMap){const c=make(),x=c.getContext('2d'),d=x.createImageData(W,H);for(let i=0;i<W*H;i++){const v=g.permit[i];d.data[4*i]=d.data[4*i+1]=d.data[4*i+2]=v;d.data[4*i+3]=255}x.putImageData(d,0,0);lightPic={map:draftMap,c}}
  ctx.drawImage(lightPic.c,0,0);return
 }
 const cover=mode===0?+$('opacity').value/100:0;ctx.lineJoin=ctx.lineCap='round';
 for(const s of m.groups){
  if(!m.on[s.g])continue;const kind=palmKind(s),id=palmIdOf(s),out=palmSolo&&id!==palmSolo&&kind!=='hole',on=kind==='hole'||kind==='rib'||rowFor(s)?.on,closed=s.poly||s.g!==1,sel=mine.has(s),fresh=palmFresh.includes(s.n);
  line(shapeOf(s,m.width[s.g]).middle&&!closed?curveOf(s):shapeOf(s,m.width[s.g]).line,closed);
  ctx.globalAlpha=out?.12:1;if(closed&&!out){ctx.fillStyle=PALM_COLORS[kind];ctx.globalAlpha=cover*(on?.42:.1)*(sel?1.5:1);ctx.fill('evenodd')}
  ctx.globalAlpha=out?.15:sel?1:on?.9:.6;ctx.setLineDash(on?[]:[6*u,5*u]);
  for(const [c,w] of sel?[['#111',4],['#fff',2]]:[[fresh?'#ffd34d':PALM_COLORS[kind],fresh?2.4:kind==='rib'?1.6:1.3]]){ctx.strokeStyle=c;ctx.lineWidth=u*w;ctx.stroke()}
  ctx.setLineDash([]);if(kind==='rib'&&!out)palmArrow(s,u,sel?'#fff':fresh?'#ffd34d':PALM_COLORS.rib)
 }
 ctx.globalAlpha=1;const p=palmShown();
 // What goes dark because a part keeps to the ribs of its own palm.
 const lost=draftMap?.grove?.lost;if(lost?.length){if(lostPic?.map!==draftMap){const c=make(),x=c.getContext('2d'),d=x.createImageData(W,H);for(const i of lost)d.data.set([255,60,60,190],4*i);x.putImageData(d,0,0);lostPic={map:draftMap,c}}ctx.drawImage(lostPic.c,0,0)}
 // Where the creatures sit: an eye on each crown that has one.
 for(const q of palms.palms)if(q.hub&&q.canopy&&q.canopy.rig!=='none'&&(!palmSolo||q.id===palmSolo)){
  const [x,y]=xy([q.hub[0]+q.canopy.offset[0],q.hub[1]+q.canopy.offset[1]]),r=15*u*q.canopy.scale/100;for(const [c,w] of [['#111',4.5],[q===p?'#fff':'#d59bff',2.2]]){ctx.strokeStyle=c;ctx.lineWidth=u*w;ctx.beginPath();ctx.ellipse(x,y,1.5*r,r,0,0,7);ctx.stroke();ctx.beginPath();ctx.arc(x,y,.35*r,0,7);ctx.stroke()}
 }
 for(const q of palms.palms)if(q.hub&&(q===p||q.id===palmSolo)){const [x,y]=xy(q.hub),z=10*u;for(const [c,w] of [['#111',4.5],['#ffd34d',2.2]]){ctx.strokeStyle=c;ctx.lineWidth=u*w;ctx.beginPath();ctx.moveTo(x-z,y);ctx.lineTo(x,y-z);ctx.lineTo(x+z,y);ctx.lineTo(x,y+z);ctx.closePath();ctx.stroke()}}
}
// Which way the light runs along a rib: away from the centre of its palm, or as it was drawn.
const ribBack=s=>{const h=palmById(palmIdOf(s))?.hub;return !!h&&palmKit.gap(s.p[0],h)>palmKit.gap(s.p.at(-1),h)};
function palmArrow(s,u,color){
 const l=curveOf(s),b=ribBack(s),i=b?Math.min(l.length-2,Math.floor(l.length*.28)):Math.max(1,Math.floor(l.length*.72)),a=xy(l[b?i+1:i-1]),c=xy(l[i]),n=Math.hypot(c[0]-a[0],c[1]-a[1])||1,x=(c[0]-a[0])/n*7*u,y=(c[1]-a[1])/n*7*u;
 ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(c[0]+x,c[1]+y);ctx.lineTo(c[0]-x*.6-y*.7,c[1]-y*.6+x*.7);ctx.lineTo(c[0]-x*.6+y*.7,c[1]-y*.6-x*.7);ctx.closePath();ctx.fill()
}
function palmPaintTool(){
 const t=palmTool;if(!t)return;const u=Math.max(1.3,W/(stage.clientWidth||960))/view.k,p=t.at&&!drag?.palm&&t.p.length?[...t.p,t.at]:t.p;if(!t.p.length)return;
 for(const [c,w] of [['#111',4],['#ffd34d',2]]){ctx.strokeStyle=c;ctx.lineWidth=u*w;ctx.beginPath();for(const z of p)ctx.lineTo(...xy(z));ctx.stroke()}
 if(t.what!=='edge'&&t.what!=='split')for(const z of t.p.length>60?[t.p[0]]:t.p){ctx.fillStyle='#ffd34d';ctx.beginPath();ctx.arc(...xy(z),4*u,0,7);ctx.fill()}
}
const palmHint=()=>palmTool?PALM_TOOLS[palmTool.what][2]:picked.palm?palmById(picked.palm)?.name+' · drag any of its parts to move all of it, with its centre and ribs.':'';

/** The keys of the palm tools; true when it was one. */
function palmKey(e){
 if(!palms||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return false;const what=Object.keys(PALM_TOOLS).find(k=>PALM_TOOLS[k][1]&&'Key'+PALM_TOOLS[k][1]===e.code);
 if(what){e.preventDefault();if(!e.repeat&&!mouseDown){if(stepNo!==3)setStep(3);palmStart(what)}return true}
 if(!palmTool)return false;
 if(e.code==='Escape'){e.preventDefault();if(!e.repeat)palmBack();return true}
 if((e.code==='Enter'||e.code==='NumpadEnter')&&!e.target.closest?.('button')){e.preventDefault();if(palmTool.p.length)palmDone();return true}
 if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();palmTool.p.pop();sync();return true}
 return false
}

// The panel. It is built anew only when what it shows is another.
const palmTell=()=>{palmPanel();canopyShow()};
const palmEl=(tag,o={},...kids)=>{const {on,cls,css,...rest}=o,el=Object.assign(document.createElement(tag),rest);if(cls)el.className=cls;for(const n in css)el.style.setProperty(n,css[n]);if(on)el.onclick=e=>{e.stopPropagation();el.blur();on(e)};el.append(...kids);return el};
const palmTick=(on,name,run,title)=>{const b=palmEl('button',{cls:'switch bare palmTick',on:run,title},palmEl('i',{cls:'tgl'}));b.setAttribute('role','switch');b.setAttribute('aria-checked',on);b.setAttribute('aria-label',name);b.classList.toggle('on',on);return b};
function palmPanel(force){
 document.body.classList.toggle('palms',!!palms);$('outAlign').hidden=!palms;$('toPalms').hidden=!!palms;$('toTree').hidden=!palms;
 $('step3').lastChild.data=palms?'Palms':'Branches';if(!palms){palmDrawn='';return}
 const warn=[...palmWarnings(),...palmUnbound()],one=palmPicked(),p=palmShown(),key=JSON.stringify([m.groups.map(s=>[s.n,s.g,!!s.lock]),palms,[...palmLit()],one.map(s=>s.n),picked.palm,palmSolo,palmAim,[...palmShut],palmFresh,palmTool?.what,warn.map(w=>w.text),outMode,palmAsk,[...palmSeen.dark??[]]]);
 if(key===palmDrawn&&!force)return;palmDrawn=key;
 for(const b of document.querySelectorAll('[data-palm]')){active(b.id,palmTool?.what===b.dataset.palm);b.setAttribute('aria-pressed',palmTool?.what===b.dataset.palm)}
 $('palmEdge').disabled=$('palmSplit').disabled=!!picked.palm||one.length!==1||!one[0].poly||one[0].lock;
 const total=draftMap?.grove?.total;$('palmTotal').textContent=palms.palms.length+(palms.palms.length===1?' palm':' palms')+(total?' · '+(total/20736).toFixed(1)+'% of the frame lit':'');
 for(const b of $('palmAims').children)active(b.id,b.dataset.aim===palmAim);
 const bad=new Map;for(const w of warn)if(w.palm)bad.set(w.palm,[...bad.get(w.palm)??[],w]);
 const order={trunk:0,leaf:1,rib:2},name=(s,p)=>p&&s.n.startsWith(p.name+' · ')?s.n.slice(p.name.length+3):s.n||'(no name)';
 const item=(s,p)=>{const r=rowFor(s),kind=palmKind(s),w=warn.find(w=>w.s===s),b=palmEl('button',{cls:'palmPart'+(one.includes(s)&&!picked.palm?' active':'')+(r&&!r.on?' off':''),css:{'--c':PALM_COLORS[kind]},title:w?w.text:s.n,on:e=>{if(e.shiftKey)toggleWhole(s);else pickWhole(s);sync()}},palmEl('i'),palmEl('span',{textContent:name(s,p)+(s.lock?' · locked':'')+(r?.light?' → '+(palmById(r.light)?.name??'?'):'')}),palmEl('small',{textContent:w?'⚠':PALM_WORDS[kind]}));
  return palmEl('div',{cls:'palmLine'},b,...r?[palmTick(r.on,s.n+' on',()=>palmSwitch([r],!r.on),r.on?'Gets light in the show':'Off: gets no light')]:[])};
 const rows=palms.palms.flatMap(q=>{
  const open=!palmShut.has(q.id),l=partsIn(q.id).sort((a,b)=>order[palmKind(a)]-order[palmKind(b)]),surfaces=palms.surfaces.filter(r=>r.palm===q.id),share=palmShare(q.id),w=bad.get(q.id),lit=surfaces.some(r=>r.on);
  const fold=palmEl('button',{cls:'palmFold',textContent:open?'▾':'▸',on:()=>{open?palmShut.add(q.id):palmShut.delete(q.id);palmPanel()}});fold.setAttribute('aria-expanded',open);fold.setAttribute('aria-label',q.name+', parts');
  const solo=palmEl('button',{cls:'palmSolo'+(palmSolo===q.id?' active':''),textContent:'Solo',title:'Only this palm in the picture and in the dim mask. Not saved, and not in the show',on:()=>{palmSolo=palmSolo===q.id?'':q.id;if(palmSolo)palmWhole(q.id);else sync()}});solo.setAttribute('aria-pressed',palmSolo===q.id);
  const head=palmEl('div',{cls:'palmHead'+(p===q?' at':'')+(lit?'':' off')},fold,palmEl('button',{cls:'palmName',title:w?w.map(w=>(w.row?.contour??w.row?.line??'')+' · '+w.text).join('\n'):'Select the whole palm',on:()=>palmWhole(q.id)},palmEl('b',{textContent:q.name}),palmEl('small',{textContent:[ROLE_WORDS[q.role],...q.canopy?.follow?['→ '+(palmById(q.canopy.follow)?.name??'?')]:[],...q.canopy&&q.canopy.rig!=='none'?[RIG_WORDS[q.canopy.rig]]:[]].join(' · ')})),palmEl('output',{textContent:(w?'⚠ '+w.length+' ':'')+(share===null?'off':share+'%'),title:'Light on '+(share??0)+'% of its outlines'}),solo,...surfaces.length?[palmTick(lit,q.name+' on',()=>palmSwitch(surfaces,!lit,q.id),lit?'The palm is in the show':'The palm gets no light')]:[]);
  return [head,...open?l.map(s=>item(s,q)):[]]
 });
 const rest=[['Cutouts',m.groups.filter(s=>s.g===2)],['No palm, no light',m.groups.filter(s=>s.g===0&&!rowFor(s))],['Lines, not used',m.groups.filter(s=>s.g===1&&!ribFor(s))]].filter(([,l])=>l.length).flatMap(([n,l])=>[palmEl('h4',{textContent:n}),...l.map(s=>item(s))]);
 const keep=$('palmList').scrollTop;$('palmList').replaceChildren(...rows,...rest);$('palmList').scrollTop=keep;$('palmNone').hidden=!!m.groups.length;
 // What to settle by hand.
 const said=warn.filter(w=>w.fix!=='bind').slice(0,40);$('palmFix').hidden=!said.length;$('palmFixNo').textContent=warn.length+(warn.length===1?' part needs a look':' parts need a look');
 $('palmFixList').replaceChildren(...said.map(w=>palmEl('div',{cls:'palmLine'},palmEl('button',{cls:'palmPart',css:{'--c':'#ffb454'},title:w.text,on:()=>{if(w.s){pickWhole(w.s);sync()}else if(palmById(w.palm))palmWhole(w.palm)}},palmEl('i'),palmEl('span',{textContent:(w.row?.contour??w.row?.line)+' · '+w.text})),...w.fix==='twins'?[palmEl('button',{textContent:'Rename copies',title:'The first one keeps the name and its place in the palm; the others get names of their own and no light',on:()=>palmEdit(()=>{m.groups.filter(s=>s.n===w.s.n&&s!==w.s).forEach(s=>s.n=freeName(s.n))})})]:w.fix==='row'?[palmEl('button',{textContent:'Forget',title:'Takes the entry out of the table',on:()=>palmEdit(()=>{palms.surfaces=palms.surfaces.filter(r=>r!==w.row);palms.guides=palms.guides.filter(r=>r!==w.row)})})]:w.fix==='rib'?[palmEl('button',{textContent:'Suggest ribs',on:()=>palmRibs([w.s])})]:w.fix==='bound'?[palmEl('button',{textContent:'Clear',title:'Takes out what names a palm that is not there',on:()=>palmUnbind(w.about)})]:[])));
 $('palmFresh').hidden=!palmFresh.some(n=>m.groups.some(s=>s.n===n));$('palmFreshNo').textContent=palmFresh.length+(palmFresh.length===1?' suggested rib':' suggested ribs')+', yellow in the picture';
 // What is selected.
 const s=one.length===1&&!picked.palm?one[0]:null,rs=one.map(rowFor).filter(Boolean),same=l=>new Set(l).size===1?l[0]:'',about=s&&warn.find(w=>w.s===s);
 $('palmSel').textContent=!one.length&&!p?'Nothing selected':s?PALM_WORDS[palmKind(s)]:picked.palm?p.name+' · whole palm':one.length+' parts';$('palmSelBody').hidden=!one.length&&!p;
 $('palmPartRow').hidden=!s;if(s&&document.activeElement!==$('palmPartName'))$('palmPartName').value=s.n;$('palmPartName').disabled=!!s?.lock;
 $('palmBindRow').hidden=!one.length||!!picked.palm||one.some(s=>s.g===2);$('palmOf').replaceChildren(new Option('No palm, no light',''),...palms.palms.map(q=>new Option(q.name,q.id)),new Option('New palm','new'));$('palmOf').value=same(one.map(palmIdOf));$('palmKindBox').hidden=!rs.length;$('palmKindIn').value=same(rs.map(r=>r.kind));
 $('palmHint').hidden=!about;$('palmHint').textContent=about?.text??'';
 $('palmJoin').hidden=!palmJoinable();$('palmWhole').hidden=!p||!!picked.palm;$('palmRibs').hidden=!rs.some(r=>r.kind==='leaf'&&r.on);$('palmFlip').hidden=!s||palmKind(s)!=='rib'||!!palmById(palmIdOf(s))?.hub;
 $('palmLock').textContent=one.length&&one.every(s=>s.lock)?'Unlock':'Lock';$('palmLock').disabled=$('palmCopy').disabled=$('palmDel').disabled=!one.length;for(const id of ['palmL','palmR','palmLess','palmMore'])$(id).disabled=!one.some(s=>!s.lock);
 $('palmBox').hidden=!p;if(p){if(document.activeElement!==$('palmNameIn'))$('palmNameIn').value=p.name;$('palmRole').value=p.role;$('palmHub').textContent=p.hub?'Move the centre':'Set the centre'}
 palmOwnersPanel(one,rs,p,warn);
 for(const [id,n] of PALM_FITS){$(id).value=palms.fit[n];$(id+'O').textContent=palms.fit[n]+' px'}for(const w of ['calm','breeze','wind'])active('wind-'+w,palms.wind===w)
}
/** Fills a menu with palms. first: the choice for “none of them”. values: what is set for each thing that is selected; when they differ, nothing is chosen. A palm that is gone stays to be seen. */
function palmMenu(id,first,values,skip,note=()=>'',off=()=>false){
 const all=new Set(values.map(v=>v??'')),now=all.size===1?[...all][0]:null;
 $(id).replaceChildren(new Option(first,''),...palms.palms.filter(q=>!skip.includes(q.id)).map(q=>{const o=new Option(q.name+note(q),q.id);o.disabled=off(q)&&q.id!==now;return o}));
 if(palmGoneId(now))$(id).append(new Option('A palm that is not there',now));if(now===null)$(id).selectedIndex=-1;else $(id).value=now
}
const PALM_DIALS=[['cvDelay','delay',v=>v+(v===1?' beat':' beats')],['cvPhase','phase',v=>Math.round(v*100)+'%'],['cvScale','scale',v=>v+'%'],['cvBlink','blink',v=>v+'%'],['cvGain','gain',v=>v+'%']];
/** The part of the panel about owners and creatures. */
function palmOwnersPanel(one,rs,p,warn){
 const parts=!picked.palm&&rs.length>0,names=[...new Set(rs.map(r=>r.palm))],l=palmJoinable(),ask=!!l&&palmAsk===l.map(s=>s.n).join('\n')&&palmOwners(l).length>1;if(!ask)palmAsk='';
 $('palmAsk').hidden=!ask;$('palmAskList').replaceChildren(...!ask?[]:[...palmOwners(l).map(r=>{const say=[r.light?'light of '+(palmById(r.light)?.name??'?'):'light of its palm',...r.creature?['creature of '+(palmById(r.creature)?.name??'?')]:[],...r.ribs?['own ribs']:[]].join(', ');return palmEl('button',{textContent:say[0].toUpperCase()+say.slice(1),title:'As “'+r.contour+'” has it',on:()=>palmJoin(r)})}),palmEl('button',{textContent:'Do not join',on:()=>{palmAsk='';palmPanel(true)}})]);
 $('palmOwnBox').hidden=!parts;
 if(parts){
  palmMenu('palmLightOf','Its own palm',rs.map(r=>r.light===r.palm?null:r.light),names.length===1?names:[]);palmMenu('palmCastOf','As its crown has it',rs.map(r=>r.creature===r.palm?null:r.creature),names.length===1?names:[],q=>q.canopy&&q.canopy.rig!=='none'?'':' (no creature)');
  $('palmOwnRibs').hidden=!rs.some(r=>r.kind==='leaf');sw('palmOwnRibs',rs.filter(r=>r.kind==='leaf').every(r=>r.ribs==='own'));
  const lost=palmLost();$('palmLost').hidden=!lost;$('palmLost').textContent=lost?(lost<.01?'Less than 1':Math.round(lost*100))+'% of it goes dark: no rib of its own palm is near. It is red in the picture, and dark on the output after “Apply map”.':'';
  $('palmFront').disabled=palmOrdered(true);$('palmBack').disabled=palmOrdered(false)
 }
 if(!p)return;const o=canopyOf(p),fault=warn.filter(w=>w.about===p.id);
 $('cvFault').hidden=!fault.length;$('cvFault').textContent=fault.map(w=>w.text).join(' ');
 $('cvZone').value=o.zone??'';palmMenu('cvFollow','Its own',[o.follow===p.id?null:o.follow],[p.id],q=>q.canopy?.follow?' (follows '+(palmById(q.canopy.follow)?.name??'?')+')':'',q=>!!q.canopy?.follow);palmMenu('cvCentre','As its light',[o.centre],[]);
 $('cvRig').value=o.rig;$('cvCharacter').value=o.character??'';$('cvSeat').disabled=o.rig==='none'||!p.hub;active('cvSeat',palmTool?.what==='seat');$('cvSeatBack').hidden=!o.offset.some(Boolean);sw('cvSmall',o.small);
 for(const [id,n,say] of PALM_DIALS){$(id).value=o[n];$(id+'O').textContent=say(o[n])}
}
const PALM_FITS=[['fitTrunk','trunk'],['fitLeaf','leaf'],['fitFade','fade']];
function palmRibs(list){let n=0;palmEdit(()=>{n=suggestRibs(list);return n>0});say(n?n+(n===1?' rib':' ribs')+' suggested, yellow in the picture. Keep or remove '+(n===1?'it.':'them.'):'The ribs there are already reach these leaves.')}
for(const b of document.querySelectorAll('[data-palm]'))b.onclick=()=>{b.blur();palmStart(b.dataset.palm)};
for(const b of $('palmAims').children)b.onclick=()=>{b.blur();palmAim=b.dataset.aim;palmPanel()};
for(const [id,run] of [['palmAdd',()=>{palmEdit(()=>{const p=addPalm('Palm');pickNone();picked.palm=p.id})}],['palmFold',()=>{palmShut=palmShut.size?new Set:new Set(palms.palms.map(p=>p.id));palmPanel()}],['palmJoin',()=>palmJoin()],['palmSuggest',palmSuggest],['cvSeat',()=>palmStart('seat')],['cvSeatBack',()=>palmSet(palmShown(),{offset:[0,0]})],['cvSmall',()=>palmSet(palmShown(),{small:!canopyOf(palmShown()).small})],
 ['palmOwnRibs',()=>{const l=palmPicked().map(rowFor).filter(r=>r?.kind==='leaf'),on=!l.every(r=>r.ribs==='own');palmEdit(()=>{for(const r of l)ownWith(r,{ribs:on?'own':undefined})})}],['palmFront',()=>palmEdit(()=>{palms.surfaces=palmOrder(true)})],['palmBack',()=>palmEdit(()=>{palms.surfaces=palmOrder(false)})],['palmCopy',palmCopy],['palmWhole',()=>palmWhole(palmShown().id)],['palmL',()=>palmTurn(1,-Math.PI/90)],['palmR',()=>palmTurn(1,Math.PI/90)],['palmLess',()=>palmTurn(1/1.03,0)],['palmMore',()=>palmTurn(1.03,0)],['palmHub',()=>palmStart('hub')],
 ['palmRibs',()=>palmRibs(palmPicked())],['palmFlip',()=>palmEdit(()=>{const s=choose();s.p.reverse()})],['palmDel',()=>{if(picked.palm)return palmRemove(picked.palm);const l=palmPicked().filter(s=>!s.lock);if(!l.length)return say('Locked parts stay. Unlock them first.');palmEdit(()=>{m.groups=m.groups.filter(s=>!l.includes(s));palmGone(l);pickNone()})}],
 ['palmLock',()=>{const l=palmPicked(),on=!l.every(s=>s.lock);palmEdit(()=>{for(const s of l)if(on)s.lock=true;else delete s.lock})}],['palmKeepRibs',()=>{palmFresh=[];sync()}],['palmDropRibs',()=>{const l=m.groups.filter(s=>palmFresh.includes(s.n));palmFresh=[];palmEdit(()=>{m.groups=m.groups.filter(s=>!l.includes(s));palmGone(l)})}]])$(id).onclick=()=>{$(id).blur();run()};
$('palmPartName').onchange=()=>{const s=palmPicked()[0];if(s)palmRename(s,$('palmPartName').value)};$('palmOf').onchange=()=>{$('palmOf').blur();palmAssign($('palmOf').value)};
$('palmKindIn').onchange=()=>{$('palmKindIn').blur();const l=palmPicked().map(rowFor).filter(Boolean);palmEdit(()=>{for(const r of l)r.kind=$('palmKindIn').value})};
$('palmNameIn').onchange=()=>{const p=palmShown(),n=$('palmNameIn').value.trim();if(!p||!n)return palmPanel(true);palmEdit(()=>{p.name=n})};$('palmRole').append(...palmRoles.map(r=>new Option(ROLE_WORDS[r],r)));$('palmRole').onchange=()=>{$('palmRole').blur();const p=palmShown();if(p)palmEdit(()=>{p.role=$('palmRole').value})};
for(const id of ['palmPartName','palmNameIn'])$(id).onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();$(id).blur()}};
$('cvZone').append(...ZONE_WORDS.map((n,i)=>new Option(n,i)));$('cvRig').append(...canopyRigs.map(r=>new Option(RIG_WORDS[r],r)));$('cvCharacter').append(...Object.keys(canopyCharacters).map(c=>new Option(CHARACTER_WORDS[c],c)));
for(const [id,run] of [['palmLightOf',v=>palmOwn({light:v||undefined})],['palmCastOf',v=>palmOwn({creature:v||undefined})],...[['cvZone',v=>({zone:v===''?null:+v})],['cvFollow',v=>({follow:v||null})],['cvCentre',v=>({centre:v||null})],['cvRig',v=>({rig:v})],
 // A character sets its values, and each can be changed after that. Without one they are those of a palm without settings.
 ['cvCharacter',v=>{const {phase,delay,scale}=canopy0(),{blink}=canopyMore();return {character:v||null,...canopyCharacters[v]??{phase,delay,scale,blink}}}]].map(([id,change])=>[id,v=>{const p=palmShown();if(p)palmSet(p,change(v))}])])$(id).onchange=()=>{$(id).blur();run($(id).value)};
// A slider is one step of Undo from where it was taken; the maps in between are dropped when a newer value waits.
for(const [id,put] of [...PALM_FITS.map(([id,n])=>[id,v=>{palms.fit[n]=v}]),...PALM_DIALS.map(([id,n])=>[id,v=>{const p=palmShown();if(p)palmPut(p,{[n]:v})}])]){let was=null;$(id).onpointerdown=$(id).onkeydown=e=>{if(e.type==='pointerdown'||/^(Arrow|Page|Home|End)/.test(e.code)&&!e.repeat)was=maskNow()};$(id).oninput=()=>{if(was){remember(was);was=null}put(+$(id).value);sync()};$(id).onchange=()=>$(id).blur()}
for(const w of ['calm','breeze','wind'])$('wind-'+w).onclick=()=>{$('wind-'+w).blur();palmEdit(()=>{palms.wind=w})};

// A tree becomes palms, or palms a tree, only by these buttons, and only in the draft: Undo and “Discard draft” bring it back.
$('toPalms').onclick=()=>{
 $('toPalms').blur();let off=0;penStop();
 if(!palmEdit(()=>{palms=playerFor(projectMask(m));off=palms.surfaces.filter(r=>!r.on).length;m.on=m.on.map(()=>true);pickNone()}))return;
 palmFresh=[];palmShut=new Set;setStep(3);const warn=palmWarnings().length;
 say('In the draft these outlines are palms now: '+(palms.surfaces.length-off)+' get light'+(off?', '+off+' are off because no rib is near':'')+(warn?', '+warn+' need a look':'')+'. Branches drawn as lines are ribs and give no light. “Apply map” makes it so; Undo takes it back.')
};
$('toTree').onclick=()=>{$('toTree').blur();if(palmEdit(()=>{palms=null;palmSolo='';pickNone()}))say('In the draft this is a tree again. Its outlines stay; what they were as palms goes when you apply it. Undo brings it back.')};
/** A project came in: nothing of the one before stays. */
function palmClear(){palmTool=null;palmSolo='';palmAim='all';palmFresh=[];palmShut=new Set((palms?.palms.length??0)>4?palms.palms.map(p=>p.id):[]);palmWasOn=new Map;palmDrawn='';lightPic=lostPic=null;palmAsk=''}
