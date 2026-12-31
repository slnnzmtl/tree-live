// A project: one tree and its show in one .treelive file, described in PROJECT-FORMAT.md. Below it, the files and saves of 2.0 and older, and how they become part of a project.
// Nothing here touches the page or changes what it is given, except the …Upgrade functions and nudgeCrown, which work in place.
// PROJECT_VERSION is the newest this program reads. What it writes is the oldest that holds the project: 4 only with bindings of objects, see versionOf.
const PROJECT_VERSION=4,OUTPUT=[1920,1080],clone=x=>JSON.parse(JSON.stringify(x));
const isObject=o=>!!o&&typeof o==='object'&&!Array.isArray(o);

// The shape of the file. Each checker takes a value and its place in the file, and returns a clean copy without unknown fields or throws an Error that names the place.
const is=(what,ok)=>(v,at)=>{if(!ok(v))throw Error((at||'it')+' must be '+what+'.');return v};
const yesNo=is('true or false',v=>typeof v==='boolean');
const inRange=(lo,hi)=>is('a number from '+lo+' to '+hi,v=>typeof v==='number'&&v>=lo&&v<=hi);
const whole=(lo,hi)=>is('a whole number from '+lo+' to '+hi,v=>Number.isInteger(v)&&v>=lo&&v<=hi);
const oneOf=l=>is('one of '+l.join(', '),v=>l.includes(v));
const label=min=>is('text of '+min+' to 200 characters',v=>typeof v==='string'&&v.trim().length>=min&&v.length<=200);
const orNull=check=>(v,at)=>v===null?null:check(v,at);
const listOf=(check,min,max=min)=>(v,at)=>is('a list of '+(min===max?min:min+' to '+max),l=>Array.isArray(l)&&l.length>=min&&l.length<=max)(v,at).map((x,i)=>check(x,at+'['+i+']'));
const fields=shape=>(v,at)=>{
 is('an object',isObject)(v,at);
 return Object.fromEntries(Object.entries(shape).map(([k,check])=>[k,check(v[k],at?at+'.'+k:k)]))
};
const numbers=l=>oneOf(l.map(Number)),place=inRange(-9000,9000);
// Width and height of a JPEG in base64, from its frame header; null when it is not one.
function jpegSize(b64){
 let d;try{d=atob(b64)}catch{return null}
 const at=i=>d.charCodeAt(i),two=i=>at(i)*256+at(i+1);
 if(two(0)!==0xffd8)return null;
 for(let i=2;i+8<d.length;){
  if(at(i)!==255)return null;
  const mark=at(i+1);
  if(mark===255){i++;continue}
  if(mark>=0xc0&&mark<=0xcf&&![0xc4,0xc8,0xcc].includes(mark))return [two(i+7),two(i+5)];
  i+=2+two(i+2)
 }
 return null
}
const photoShape=is('null or a JPEG of up to '+OUTPUT.join(' × ')+' and 9 MB, in base64',v=>{
 const s=typeof v==='string'&&v.length<=12e6&&jpegSize(v);return !!s&&s.every((n,i)=>n>0&&n<=OUTPUT[i])
});
const contourShape=(v,at)=>{
 const s=fields({n:label(0),g:whole(0,2),poly:yesNo})(v,at);
 s.p=listOf((p,where)=>listOf(place,s.poly?2:3)(p,where),s.poly?3:2,799)(v.p,at+'.p');
 if(!s.poly)s.p.forEach((p,i)=>inRange(0,9000)(p[2],at+'.p['+i+'][2]'));
 // The editor and the map know a cutout by this mark; without it the contour would be an old crown.
 if(s.g===2)s.cut=true;
 // Locked in the editor. Only there it means anything, and most contours do without the mark.
 if(v.lock===true)s.lock=true;
 return s
};
// The lines of a mask, in mask units: a real tree has about 40 thousand. The widths count too, since they carry the outline along. Without a limit, a crafted file could keep the page drawing for minutes.
const LINES=500000;
const lineLength=(groups,width)=>groups.reduce((sum,s)=>s.p.reduce((n,p,i)=>{const q=s.p[i-1]||(s.poly?s.p.at(-1):p);return n+Math.hypot(p[0]-q[0],p[1]-q[1])+(s.poly?0:Math.abs(p[2]*width[s.g]))},sum),0);
const maskFields=fields({groups:listOf(contourShape,0,150),width:listOf(inRange(0,10),3),edge:listOf(inRange(0,100),3),on:listOf(yesNo,3),dx:place,dy:place,zoom:inRange(.1,4),root:orNull(listOf(place,2))});
const ovalShape=(v,at)=>{const o=listOf(place,4)(v,at);o.slice(2).forEach((r,i)=>inRange(30,500)(r,at+'['+(i+2)+']'));return o};
const maskShape=(v,at)=>{const m=maskFields(v,at);if(lineLength(m.groups,m.width)>LINES)throw Error(at+' must hold lines of at most '+LINES+' units.');return m};
// What is edited in Map and not on the output yet.
const draftShape=fields({mask:maskShape,circles:fields({count:whole(0,ORBMAX),size:inRange(50,150),manual:listOf(orNull(ovalShape),ORBMAX)})});
const circlesShape=fields({count:whole(0,ORBMAX),size:inRange(50,150),move:inRange(0,100),shade:inRange(0,100),manual:listOf(orNull(ovalShape),ORBMAX)});
// A queue. In the file it is a list of scenes, which may repeat, and beside it `items`: what the item at a place has of its own, null for the queue's length or its scene's background and shift.
// In the page every item has a number of its own: its scene, plus a hundred for each time that scene is in the queue already. `own` holds what is set, by that number.
const QUEUE_MAX=64,sceneOf=id=>id<0?id:id%100,newItem=(route,s)=>{while(route.includes(s))s+=100;return s};
const itemSpans={tree:choices.auto.map(Number),back:backChoices.span.map(Number)};
function queueTo(list,items=[]){
 const route=[],own={};for(const s of list)route.push(newItem(route,s));
 for(const {at,span,background,shift} of items){const o={};if(span!=null)o.len=span;if(background!=null)o.back=background;if(shift!=null)o.shift=shift;if(Object.keys(o).length)own[route[at]]=o}
 return {route,...(Object.keys(own).length?{own}:{})}
}
const queueFrom=(route,own={},tree=true)=>({route:route.map(sceneOf),items:route.flatMap((id,at)=>{const o=own[id];return o?[{at,span:o.len??null,...(tree?{background:o.back??null,shift:o.shift??null}:{})}]:[]})});
const validRoute=(l,n)=>Array.isArray(l)&&l.length<=QUEUE_MAX&&new Set(l).size===l.length&&l.every(i=>Number.isInteger(i)&&i>=0&&i<100*QUEUE_MAX&&i%100<n);
const validOwn=(own,tree)=>own===undefined||isObject(own)&&Object.values(own).every(o=>isObject(o)&&(o.len===undefined||itemSpans[tree?'tree':'back'].includes(o.len))&&(!tree||(o.back===undefined||Number.isInteger(o.back)&&o.back>=0&&o.back<backNames.length)&&(o.shift===undefined||Number.isFinite(o.shift)&&Math.abs(o.shift)<=180)));
const itemOf=own=>fields({at:whole(0,QUEUE_MAX-1),span:orNull(oneOf(own.span)),...(own.tree?{background:orNull(whole(0,backNames.length-1)),shift:orNull(inRange(-180,180))}:{})});
const queued=check=>(v,at)=>{const o=check(v,at);o.items.forEach((x,i)=>is('a place in the queue, each once',n=>n<o.route.length&&o.items.findIndex(y=>y.at===n)===i)(x.at,at+'.items['+i+'].at'));return o};
const treeHand={route:listOf(whole(0,names.length-1),0,QUEUE_MAX),items:listOf(itemOf({span:itemSpans.tree,tree:true}),0,QUEUE_MAX),order:oneOf(orderNames),span:numbers(choices.auto),motion:oneOf(motionNames),period:numbers(choices.period),punch:numbers(choices.punch),depth:inRange(...ranges.depth),fade:inRange(...ranges.fade)};
const backHand={route:listOf(whole(0,backNames.length-1),0,QUEUE_MAX),items:listOf(itemOf({span:itemSpans.back}),0,QUEUE_MAX),order:oneOf(orderNames),link:oneOf(backChoices.link),span:numbers(backChoices.span),motion:oneOf(motionNames),period:numbers(backChoices.period),depth:inRange(0,100),fade:numbers(backChoices.fade)};
const laneShape=count=>({seq:yesNo,mod:yesNo,profile:whole(-1,count-1),dirty:yesNo});
// The sliders of a background by name, in the order of backIds.
const backSliders=['gain','speed','hue','scale','react','gap','rot','spin','fly'];
const sliderIds=['tempo','speed','gain','hue','pulse','sense'];
// Banks of scenes for the pads of Live. They change nothing on the output, and a show without any does without the field.
const BANKS_MAX=8,banksShape=listOf((v,at)=>{
 const b=fields({name:label(1),scenes:listOf(whole(0,names.length-1),0,names.length)})(v,at);
 is('scenes, each once',l=>new Set(l).size===l.length)(b.scenes,at+'.scenes');return b
},0,BANKS_MAX);
// The creature over the tree. A show that leaves it as the program starts it, off, does without the field. A kind from a newer version is let through: it opens switched off, see applyCreatures.
// What came later may be missing: then it is as the program starts it.
const later=(key,check)=>(v,at)=>v===undefined?creatures0()[key]:check(v,at);
// The show on Auto that Palm Live knows is a block of its own, left out while everything in it is off. A file with only that block says there when the creature acts.
const creatureKind=is('text of 1 to 40 characters',v=>typeof v==='string'&&v.trim().length>0&&v.length<=40);
const creatureAuto=(v,at)=>{const o=fields({acts:oneOf(creatureEvery),bass:yesNo,cast:oneOf(creatureCasts),order:oneOf(creatureOrders),kinds:listOf(creatureKind,0,100)})(v,at);is('kinds, each once',l=>new Set(l).size===l.length)(o.kinds,at+'.kinds');return o};
const withShow=check=>(v,at)=>{
 const o=check(v,at);if(v.auto===undefined)return o;
 const a=creatureAuto(v.auto,at+'.auto');if(v.acts===undefined)o.acts=actsOfShow(a);if(JSON.stringify(a)!==JSON.stringify(creatureShow0()))o.auto=a;return o
};
// How far a kick moves it is the one thing a new show starts with and an older file does not get: it would look different.
const creaturesShape=withShow(fields({on:yesNo,kind:creatureKind,mode:oneOf(creatureModes),surface:oneOf(creatureSurfaces),size:inRange(...creatureRanges.size),speed:inRange(...creatureRanges.speed),gain:inRange(...creatureRanges.gain),sound:yesNo,color:later('color',oneOf(creatureColors)),hue:later('hue',inRange(...creatureRanges.hue)),onBeat:later('onBeat',yesNo),hitsTree:later('hitsTree',yesNo),mood:later('mood',oneOf(creatureMoods)),acts:later('acts',oneOf(creatureActs)),response:(v,at)=>v===undefined?0:inRange(...creatureRanges.response)(v,at)}));
const putCreatures=(show,c)=>{if(c&&JSON.stringify(c)!==JSON.stringify(creatures0()))show.creatures=c;else delete show.creatures;return show};
// “Stage response”: a show without it, at 0, has no field.
const stageShape=inRange(0,100),putStage=(show,v)=>{if(v)show.stage=v;else delete show.stage};
// The palm show as a layer of Tree Live: is it on, and which look; auto goes from one to the next. Off and auto is not written.
const groveShape=fields({on:yesNo,look:oneOf(['auto','sap','helix','canopy','rest'])}),putGrove=(show,v)=>{if(v&&(v.on||v.look!=='auto'))show.grove=v;else delete show.grove};
const more=(check,own)=>(v,at)=>{const o=check(v,at);for(const k in own)if(v[k]!==undefined)o[k]=own[k](v[k],at+'.'+k);return o};
// The canopy show: settings of the show and not of the place, so an older version may drop them, as it does the palm show.
// steps: the sequence of the palm kit, left out while there is none. Each step: an effect, or a look of the palms with effect 0, for so many bars, and what it does with the crowns.
const kitStepBars=[2,4,8,16,32],taleShape=whole(24,canopyEffects.length-1),kitStepShape=more(fields({effect:whole(0,23),look:oneOf(['auto','sap','helix','canopy','rest']),bars:oneOf(kitStepBars),solo:orNull(whole(0,2)),focus:yesNo,cast:orNull(oneOf(canopyCasts))}),{tale:(v,at)=>{const n=taleShape(v,at);is('a story with an end',n=>canopySets.tales.includes(n))(n,at);return n}});
const canopyShowShape=more(fields({effect:whole(0,23),auto:yesNo,set:oneOf(Object.keys(canopySets)),bars:oneOf(canopyBars),rate:oneOf(canopyRates),mode:oneOf(canopyModes),cast:oneOf(canopyCasts),sway:inRange(0,140),drift:inRange(0,100),size:inRange(60,130),dark:inRange(0,100)}),{steps:listOf(kitStepShape,1,64),queue:yesNo,tale:taleShape,tales:yesNo}),
 // What an older version does not know has a field of its own beside one that it does, or it would take the file for damaged: a story is “Original” for it, and the sets “queue” and “tales” are “story”.
 taleOut=o=>o.effect>23?{...o,effect:0,tale:o.effect}:o,taleIn=({tale,...o})=>tale?{...o,effect:tale}:o,
 canopyOpen=({queue,tales,...v})=>({...taleIn(v),...(v.steps&&{steps:v.steps.map(taleIn)}),...(queue?{set:'queue'}:tales?{set:'tales'}:{})}),putCanopy=(show,v)=>{
 if(v){v=taleOut(v);if(v.steps)v={...v,steps:v.steps.map(taleOut)}}if(v?.set==='queue')v={...v,set:'story',queue:true};if(v?.set==='tales')v={...v,set:'story',tales:true};if(v&&JSON.stringify(v)!==JSON.stringify(canopyShow0()))show.canopy=v;else delete show.canopy;return show};
// Where the background is drawn. Around the wood is how it always was, so only “on the wood” is written.
const insideToo=check=>(v,at)=>{const b=check(v,at);if(v.inside!==undefined&&yesNo(v.inside,at+'.inside'))b.inside=true;return b};
const showShape={
 scene:whole(0,names.length-1),
 sliders:fields({...Object.fromEntries(sliderIds.map(k=>[k,inRange(...ranges[k])])),vignette:inRange(0,100)}),
 tree:queued(fields({sound:yesNo,bassImpulse:yesNo,...laneShape(programs.length),...treeHand,manual:queued(fields(treeHand))})),
 background:insideToo(queued(fields({on:yesNo,mode:whole(0,backNames.length-1),follow:yesNo,sound:yesNo,sets:listOf(fields(Object.fromEntries(backSliders.map((k,i)=>[k,inRange(...backRanges[i])]))),backNames.length),
  ...laneShape(backPrograms.length),memo:listOf(yesNo,2),...backHand,pairs:listOf(whole(0,backNames.length-1),names.length),shifts:listOf(inRange(-180,180),names.length),manual:queued(fields(backHand))}))),
 accents:fields({entry:oneOf(fxChoices.entry),rate:oneOf(fxChoices.rate),duty:inRange(5,90),dark:inRange(0,100),color:oneOf(fxChoices.color),layer:oneOf(fxChoices.layer)}),
 parts:fields({tree:yesNo,circles:yesNo})
};
// What Palm Live knows about a mask: which contours are palms, what the light follows on them, and how far inside it stays. Only a project that was in Palm Live carries the field; Tree Live keeps it as it is.
const slug=is('1 to 12 small letters and digits',v=>typeof v==='string'&&/^[a-z0-9]{1,12}$/.test(v));
const eachOnce=(l,at)=>{is('ids, each once',l=>new Set(l.map(x=>x.id)).size===l.length)(l,at);return l};
// The bindings of a palm for the canopy show. A name in them that is not in the table is no damage: resolveObjects says so, and nothing takes its place.
// A key that may be missing stays missing.
const canopyShape=more(fields({zone:orNull(whole(0,2)),follow:orNull(slug),centre:orNull(slug),rig:oneOf(canopyRigs),offset:listOf(place,2),scale:inRange(25,200),small:yesNo,phase:inRange(0,1),delay:inRange(0,8),gain:inRange(0,200)}),{character:oneOf(Object.keys(canopyCharacters)),blink:inRange(25,300)});
const playerShape=(v,at)=>{
 const o=fields({fit:fields({trunk:inRange(1,30),leaf:inRange(1,60),fade:inRange(1,20)}),wind:oneOf(Object.keys(windSway)),intensity:inRange(0,100),
  palms:listOf(more(fields({id:slug,name:label(1),hub:orNull(listOf(place,2)),role:oneOf(palmRoles)}),{canopy:canopyShape}),0,PALMS_MAX),
  surfaces:listOf(more(fields({id:slug,contour:label(0),kind:oneOf(['trunk','leaf']),palm:slug,on:yesNo}),{light:slug,creature:slug,ribs:oneOf(['own'])}),0,150),guides:listOf(fields({id:slug,line:label(0),palm:slug}),0,100)})(v,at);
 for(const k of ['palms','surfaces','guides'])eachOnce(o[k],at+'.'+k);
 for(const k of ['surfaces','guides'])o[k].forEach((r,i)=>is('one of the palms',p=>o.palms.some(q=>q.id===p))(r.palm,at+'.'+k+'['+i+'].palm'));
 return o
};
// A draft has a table of its own, because its outlines are not those of the applied mask: null when the draft is a tree. A draft without the field is from an older version, see draftTable in palm-map.js.
const withPlayer=check=>(v,at)=>{const p=check(v,at);if(v.player!==undefined)p.player=playerShape(v.player,'player');if(p.draft&&v.draft.player!==undefined)p.draft.player=orNull(playerShape)(v.draft.player,'draft.player');return p};
const projectShape=withPlayer(fields({
 format:oneOf(['treelive']),version:oneOf([3,PROJECT_VERSION]),id:is('8 to 64 letters, digits or dashes',v=>typeof v==='string'&&/^[A-Za-z0-9-]{8,64}$/.test(v)),name:label(1),
 output:fields({width:oneOf([OUTPUT[0]]),height:oneOf([OUTPUT[1]])}),photo:orNull(photoShape),mask:maskShape,draft:orNull(draftShape),circles:circlesShape,show:(v,at)=>{const s=fields(showShape)(v,at);if(v.banks!==undefined){const l=banksShape(v.banks,at+'.banks');if(l.length)s.banks=l}if(v.creatures!==undefined)putCreatures(s,creaturesShape(v.creatures,at+'.creatures'));if(v.stage!==undefined)putStage(s,stageShape(v.stage,at+'.stage'));if(v.grove!==undefined)putGrove(s,groveShape(v.grove,at+'.grove'));if(v.canopy!==undefined)putCanopy(s,canopyShowShape(v.canopy,at+'.canopy'));return s}
}));
/** The oldest version that holds a project. Bindings took somebody an evening at the place: a program that would drop them must refuse the file. */
const versionOf=p=>boundTable(p.player)||boundTable(p.draft?.player)?4:3;
/** A copy for a program that reads version 3, and what it goes without, in words. */
function compatibleCopy(p){
 const o=clone(p),left=[];
 for(const t of [o.player,o.draft?.player])if(boundTable(t)){if(!left.length)left.push('who lights and sits on which part');for(const q of t.palms)delete q.canopy;for(const r of t.surfaces)for(const k in partOwn(r))delete r[k]}
 if(o.show.canopy){left.push('the settings of the canopy show');delete o.show.canopy}
 o.version=versionOf(o);return {project:o,left}
}
// The same check, with a message that says which file is at fault.
function readShape(p,what){try{const o=projectShape(p,'');o.version=versionOf(o);return o}catch(e){throw Error('This '+what+' is damaged: '+e.message)}}
// Version 1 had no items: every scene of a queue takes the queue's length and its own pair.
function itemsFrom1(o){
 const show=isObject(o.show)?clone(o.show):o.show;
 for(const h of [show?.tree,show?.tree?.manual,show?.background,show?.background?.manual])if(isObject(h))h.items=[];
 return {...o,version:2,show}
}
// “All” in a show from before the optical backgrounds: a queue of the ones there were, in their order, so that it plays as it did.
const queueFirst=h=>{if(h.order==='all'){h.order='set';h.route=backAll.slice(0,BACKS_FIRST)}};
// Version 2 had eleven backgrounds: the others come with the sliders they start with.
function backsFrom2(o){
 const show=isObject(o.show)?clone(o.show):o.show,b=show?.background;
 for(const h of [b,b?.manual])if(isObject(h)&&h.order==='all'){queueFirst(h);h.items=[]}
 if(Array.isArray(b?.sets)&&b.sets.length===BACKS_FIRST)b.sets.push(...backDefaults.slice(BACKS_FIRST).map(s=>Object.fromEntries(backSliders.map((k,i)=>[k,s[i]]))));
 return {...o,version:3,show}
}
// A parsed .treelive file as a project of this version. Throws an Error whose message can be shown to the user.
function upgradeProject(o){
 if(!isObject(o)||o.format!=='treelive')throw Error('This is not a Tree Live project.');
 if(!Number.isInteger(o.version)||o.version<1)throw Error('This project is damaged: version must be a whole number from 1.');
 if(o.version>PROJECT_VERSION)throw Error('This project was made in a newer version of Tree Live. Update Tree Live to open it.');
 if(o.version<2)o=itemsFrom1(o);
 return readShape(o.version<3?backsFrom2(o):o,'project')
}
// What is wrong with a project, in words; empty when nothing is.
function projectProblem(o){try{upgradeProject(o);return ''}catch(e){return e.message}}
// getRandomValues and not randomUUID, which some browsers keep from pages opened as a file.
const projectId=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
// A project with no wood, and the show as the program starts it.
function newProject(name='Untitled',photo=null){
 return {
  format:'treelive',version:3,id:projectId(),name,output:{width:OUTPUT[0],height:OUTPUT[1]},photo,
  mask:{groups:[],width:[1,1,1],edge:[2,1,10],on:[true,true,true],dx:0,dy:0,zoom:1,root:null},draft:null,
  circles:{count:5,size:100,move:40,shade:0,manual:new Array(ORBMAX).fill(null)},
  show:{
   scene:0,sliders:{tempo:150,speed:100,gain:175,hue:0,pulse:72,sense:120,vignette:40},
   tree:{sound:true,bassImpulse:false,seq:false,mod:false,profile:-1,dirty:false,...treeFrom(manual0()),manual:treeFrom(manual0())},
   background:backFrom({on:false,mode:0,follow:false,snd:true,sets:backDefaults,auto:backAuto0()}),
   accents:{entry:'fade',rate:'2',duty:25,dark:100,color:'white',layer:'to'},parts:{tree:true,circles:true}
  }
 }
}

// The show of a project and the 2.0 settings file, one into the other.
const treeFrom=s=>({...queueFrom(s.route,s.own),order:s.order,span:+s.auto,motion:s.motion,period:+s.period,punch:+s.punch,depth:+s.depth,fade:+s.fade});
const treeTo=s=>({...queueTo(s.route,s.items),order:s.order,auto:String(s.span),motion:s.motion,period:String(s.period),punch:String(s.punch),depth:s.depth,fade:s.fade});
const backHandFrom=s=>({...queueFrom(s.route,s.own,false),order:s.order,link:s.link,span:+s.span,motion:s.motion,period:+s.period,depth:s.depth,fade:+s.fade});
function backFrom(o){
 const a=o.auto;
 return {on:o.on,...(o.inside===true?{inside:true}:{}),mode:o.mode,follow:o.follow,sound:o.snd,sets:o.sets.map(s=>Object.fromEntries(backSliders.map((k,i)=>[k,s[i]]))),
  seq:a.seq,mod:a.mod,profile:a.profile,dirty:a.dirty,memo:a.memo.slice(),...backHandFrom(a),pairs:a.pairs.slice(),shifts:a.shifts.slice(),manual:backHandFrom(a.man)}
}
const backHandOf=({route,items,order,link,span,motion,period,depth,fade})=>({route,items,order,link,span,motion,period,depth,fade});
function backTo(b){
 const {seq,mod,profile,dirty,memo,pairs,shifts,manual}=b,hand=({items,...s})=>({...s,...queueTo(s.route,items)});
 return clone({on:b.on,...(b.inside?{inside:true}:{}),mode:b.mode,follow:b.follow,snd:b.sound,sets:b.sets.map(s=>backSliders.map(k=>s[k])),auto:{seq,mod,memo,profile,dirty,...hand(backHandOf(b)),pairs,shifts,man:hand(manual)}})
}
// What applyConfig takes. The strobe is off: a project has no place for it.
function projectSettings(p){
 const {scene,sliders,tree,background,accents,parts}=p.show,{vignette,...rest}=sliders,{route,own,...values}=treeTo(tree);
 return {version:'TreeLive-2',values:Object.fromEntries(Object.entries({...rest,...values}).map(([k,v])=>[k,String(v)])),vignette,route,scene,
  auto:{seq:tree.seq,mod:tree.mod,profile:tree.profile,dirty:tree.dirty,manual:treeTo(tree.manual),sound:tree.sound,...(own?{own}:{})},
  back:backTo(background),fx:{...accents,strobe:false},orbs:{...clone(p.circles),six:true},parts:{tree:parts.tree,orbs:parts.circles},...(p.show.creatures?{creatures:{...p.show.creatures}}:{}),...(p.show.stage?{stage:p.show.stage}:{})}
}
// A settings file of 2.0 or older, checked: its values and the state of the tree's automation. Its blocks for the background, accents, circles and parts have checks of their own.
function readSettings(o){
 const no=()=>{throw Error('This is not a Tree Live settings file.')};
 if(!isObject(o)||o.version!=='TreeLive-2'||!allScenes.includes(o.scene)||!validRoute(o.route,names.length)||!validOwn(o.auto?.own,true))no();
 // Files from before the two lanes: “Change: none” and “One scene” become the scene lane switched off, the sound and camera motions become “Breath”.
 const v={...o.values},old=!o.auto||typeof o.auto!=='object',a=old?{seq:v.auto!=='0'&&!o.locked,mod:true,profile:-1}:o.auto;
 if(v.auto==='0')v.auto='64';if(v.motion==='sound'||v.motion==='light')v.motion='breath';
 for(const [k,[lo,hi]] of Object.entries(ranges)){const x=v[k];if(typeof x!=='string'||!x.trim()||!Number.isFinite(+x)||+x<lo||+x>hi)no()}
 for(const [k,options] of Object.entries(choices))if(!options.includes(v[k]))no();
 const profile=Number.isInteger(a.profile)&&a.profile>=0&&a.profile<programs.length?a.profile:-1;
 return {values:v,seq:!!a.seq,mod:!!a.mod,profile,dirty:profile>=0&&!!a.dirty,manual:validManual(a.manual)?{...a.manual,route:a.manual.route.slice()}:manual0(),sound:a.sound,own:clone(a.own||{})}
}
// The project with the show and the circles of a settings file. As when the page loads one, a missing or damaged block leaves that part as it was.
function importLegacySettings(file,project){
 const {values:v,...a}=readSettings(file),o=clone(file),p=clone(project),show=p.show;
 const take=(ok,put)=>{if(ok)put()};
 show.scene=o.scene;
 for(const k of sliderIds)show.sliders[k]=+v[k];
 take(Number.isFinite(o.vignette),()=>show.sliders.vignette=Math.max(0,Math.min(100,o.vignette)));
 show.tree={sound:typeof a.sound==='boolean'?a.sound:show.tree.sound,bassImpulse:show.tree.bassImpulse,seq:a.seq,mod:a.mod,profile:a.profile,dirty:a.dirty,...treeFrom({...v,route:o.route,own:a.own}),manual:treeFrom(a.manual)};
 take(validBack(backUpgrade(o.back)),()=>show.background=backFrom(o.back));
 take(validFx(o.fx),()=>{const {entry,rate,duty,dark,color,layer}=o.fx;show.accents={entry,rate,duty,dark,color,layer}});
 take(validParts(o.parts),()=>show.parts={tree:o.parts.tree,circles:o.parts.orbs});
 take(validCreatures(o.creatures),()=>putCreatures(show,creaturesShape(o.creatures,'creatures')));
 putStage(show,validStage(o.stage)?o.stage:0);
 take(validOrbs(o.orbs),()=>{
  let c=orbUpgrade(o.orbs);
  // Four circles are from before the crowns became circles: the first two of the project stay in front of them.
  if(!c.six)c=orbSix(c,[0,1].map(i=>i<p.circles.count?p.circles.manual[i]:null));
  p.circles={count:c.count,size:c.size,move:c.move,shade:c.shade,manual:c.manual}
 });
 return readShape(p,'settings file')
}
// The project with the wood and the cutouts of an old mask. The periphery lit nothing and is left out; crowns become the first two circles.
// nudge is for a mask saved in the page before 2.0 moved the right crown (see nudgeCrown), never for a file.
function importLegacyMask(file,project,{nudge=false}={}){
 if(!validMap(file))throw Error('This is not a Tree Live mask file.');
 const m=clone(file),p=clone(project);if(nudge)nudgeCrown(m);
 crownOvals(m).forEach((o,i)=>{if(o){p.circles.manual[i]=o;p.circles.count=Math.max(p.circles.count,i+1)}});
 p.mask=projectMask(m);
 return readShape(p,'mask file')
}
// The page works on a mask in the shape of 2.0, with four zones and a version. These two turn it into a project's mask, not checked, and back.
function projectMask(m){
 const groups=m.groups.filter(s=>s.g<2||(s.g===2&&s.cut)).map((s,i)=>({n:typeof s.n==='string'?s.n.slice(0,200):'Contour '+(i+1),g:s.g,poly:!!s.poly,p:s.poly?s.p:s.p.map(([x,y,r])=>[x,y,Math.abs(r)]),...(s.lock?{lock:true}:{})}));
 return {groups,width:m.width.slice(0,3),edge:m.edge.slice(0,3),on:m.on.slice(0,3).map(Boolean),dx:m.dx,dy:m.dy,zoom:m.zoom,root:m.root??null}
}
// The groups of zone 2 in a project are cutouts, marked or not.
const pageMask=mask=>({version:1,...clone(mask),groups:clone(mask.groups).map(s=>s.g===2?{...s,cut:true}:s),width:[...mask.width,1],edge:[...mask.edge,14],on:[...mask.on,false]});
// What the page of 2.0 kept between starts, put into the sample project. get reads one key of its storage; nothing is written, so 2.0 still finds its own. lost: there was a mask, but it does not read.
function importSaved(get,sample){
 const read=k=>{try{return JSON.parse(get('treelive2.'+k))}catch{return null}},mask='mask.grid0468';
 let project=sample,lost=false;
 if(get('treelive2.'+mask))try{project=importLegacyMask(read(mask),{...sample,circles:newProject().circles},{nudge:!get('treelive2.nudge.crownB2')})}catch{lost=true}
 const s=projectSettings(project),v=get('treelive2.vignette');
 for(const k of ['back','fx','orbs','parts'])s[k]=read(k);
 if(v!==null&&+v>=0&&+v<=100)s.vignette=+v;
 s.auto.sound=get('treelive2.tSnd')!=='0';
 try{project=importLegacySettings(s,project)}catch{}
 return {project:{...project,show:{...project.show,tree:{...project.show.tree,bassImpulse:get('treelive2.bassHit')==='1'}}},lost}
}
const isCrown=s=>s.g===2&&!s.cut,crownSlot=s=>s.slot??(s.p[0][0]<900?0:1);
// The two crowns of an old mask as circles [x, y, half-width, half-height] in output pixels, null where there is none. The numbers are those 2.0 arrived at.
function crownOvals(m){
 const out=[null,null],k=m.zoom*.9375,half=v=>Math.max(30,Math.min(500,Math.round(Math.max(10,v)/.9)));
 for(const s of m.groups)if(isCrown(s)){
  let l=1e9,r=-1e9,t=1e9,b=-1e9;for(const [x,y] of polygon(s,m.width[2])){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
  out[crownSlot(s)]=[Math.round(((l+r)/2-1024)*k+960+m.dx),Math.round(((t+b)/2-640)*k+540+m.dy),half((r-l)*k*.448),half((b-t)*k*.471)]
 }
 return out
}
// Moves the right crown down until it touches the bottom edge of the output.
function nudgeCrown(m){
 const k=m.zoom*.9375;
 for(const s of m.groups)if(isCrown(s)&&crownSlot(s)===1){
  const low=Math.max(...s.p.map(p=>p[1])),d=(1080-((low-640)*k+540+m.dy))/k;
  for(const p of s.p)p[1]+=d
 }
}

// Checks and upgrades for what 2.0 and older saved in the page and in files.
function validMap(t){
 try{return t.version===1&&Array.isArray(t.groups)&&t.groups.length>0&&t.groups.length<=150&&t.groups.every(s=>[0,1,2,3].includes(s.g)&&s.g<t.on.length&&(s.slot==null||[0,1].includes(s.slot))&&s.p.length>=(s.poly?3:2)&&s.p.length<800&&s.p.every(v=>v.length===(s.poly?2:3)&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<9000)))&&[t.dx,t.dy,t.zoom,...t.edge,...t.width].every(Number.isFinite)&&t.zoom>=.1&&t.zoom<=4&&[3,4].includes(t.on.length)&&t.edge.length===t.on.length&&t.width.length===t.on.length&&lineLength(t.groups,t.width)<=LINES}catch{return false}
}
function validManual(s){
 try{return validRoute(s.route,names.length)&&validOwn(s.own,true)&&['motion','order','period','auto','punch'].every(k=>choices[k].includes(String(s[k])))&&[s.depth,s.fade].every(Number.isFinite)&&s.depth>=0&&s.depth<=100&&s.fade>=0&&s.fade<=8}catch{return false}
}
// Older saves have six values a preset, no automation block, or one “armed” switch with a “Manual” change mode: all are brought to the current shape.
function backUpgrade(o){
 try{
  // A save made before a background was added gets that background's defaults; one made before a slider was added gets that slider's default.
  const first=o.sets.length<=BACKS_FIRST;
  while(o.sets.length<backDefaults.length)o.sets.push(backDefaults[o.sets.length].slice());
  o.sets.forEach((s,i)=>{while(s.length<backIds.length)s.push(s.length<8?0:backDefaults[i][s.length])});
  if(typeof o.snd!=='boolean')o.snd=true;
  const a=o.auto&&typeof o.auto==='object'&&!Array.isArray(o.auto)?{...o.auto}:{};
  if('armed' in a){a.seq=!!a.armed&&a.link!=='manual';a.mod=!!a.armed;delete a.armed}
  if(a.link==='manual')a.link='queue';
  if(a.motion==='sound')a.motion='breath';
  // A save from before pairs carried a colour shift: an untouched table gives way to the new pairs, one changed by hand is kept as it is, with no shift.
  if(!Array.isArray(a.shifts)){if(Array.isArray(a.pairs)&&a.pairs.length===backPairsOld.length&&a.pairs.every((x,i)=>x===backPairsOld[i]))delete a.pairs;else a.shifts=names.map(()=>0)}
  o.auto={...backAuto0(),...a};
  // One pair a tree scene, whatever number of scenes the save was made with.
  if(Array.isArray(o.auto.pairs)){o.auto.pairs=o.auto.pairs.slice(0,names.length);while(o.auto.pairs.length<names.length)o.auto.pairs.push(backPairs0[o.auto.pairs.length])}
  if(Array.isArray(o.auto.shifts)){o.auto.shifts=o.auto.shifts.slice(0,names.length);while(o.auto.shifts.length<names.length)o.auto.shifts.push(0)}
  if(!validBackMan(o.auto.man))o.auto.man=backMan0();
  if(first)for(const h of [o.auto,o.auto.man]){if(h.order==='all')delete h.own;queueFirst(h)}
  if(!Array.isArray(o.auto.memo)||o.auto.memo.length!==2)o.auto.memo=[true,true];
 }catch{}
 return o
}
const backInts=(l,max)=>Array.isArray(l)&&l.every(x=>Number.isInteger(x)&&x>=0&&x<max);
const backHas=(key,v)=>backChoices[key].includes(String(v));
function validBackMan(s){
 try{return validRoute(s.route,backNames.length)&&validOwn(s.own)&&backHas('link',s.link)&&backHas('span',s.span)&&backHas('order',s.order)&&backHas('motion',s.motion)&&backHas('period',s.period)&&backHas('fade',s.fade)&&Number.isFinite(s.depth)&&s.depth>=0&&s.depth<=100}catch{return false}
}
function validBack(o){
 try{
  const a=o.auto;
  return typeof o.on==='boolean'&&typeof o.follow==='boolean'&&typeof o.snd==='boolean'&&(o.inside===undefined||typeof o.inside==='boolean')&&Number.isInteger(o.mode)&&o.mode>=0&&o.mode<backDefaults.length&&Array.isArray(o.sets)&&o.sets.length===backDefaults.length&&o.sets.every(s=>Array.isArray(s)&&s.length===backIds.length&&s.every((v,i)=>Number.isFinite(v)&&v>=backRanges[i][0]&&v<=backRanges[i][1]))&&
   typeof a.seq==='boolean'&&typeof a.mod==='boolean'&&typeof a.dirty==='boolean'&&a.memo.every(x=>typeof x==='boolean')&&validBackMan(a)&&validBackMan(a.man)&&
   backInts(a.pairs,backNames.length)&&a.pairs.length===names.length&&Array.isArray(a.shifts)&&a.shifts.length===names.length&&a.shifts.every(x=>Number.isFinite(x)&&x>=-180&&x<=180)&&Number.isInteger(a.profile)&&a.profile>=-1&&a.profile<backPrograms.length
 }catch{return false}
}
const validFx=o=>{try{fxUpgrade(o);return Object.keys(fxChoices).every(k=>fxChoices[k].includes(o[k]))&&[o.duty,o.dark].every(Number.isFinite)&&o.duty>=5&&o.duty<=90&&o.dark>=0&&o.dark<=100}catch{return false}};
const validStage=v=>Number.isFinite(v)&&v>=0&&v<=100;
const validCreatures=o=>{try{creaturesShape(o,'creatures');return true}catch{return false}};
const validParts=o=>{try{return typeof o.tree==='boolean'&&typeof o.orbs==='boolean'}catch{return false}};
const validOrbs=o=>{try{if(o.move===undefined)o.move=40;if(o.shade===undefined)o.shade=0;const n=o.six===true?6:4;if(o.six!==undefined&&o.six!==true)return false;if(!(Number.isFinite(o.shade)&&o.shade>=0&&o.shade<=100))return false;return Number.isFinite(o.move)&&o.move>=0&&o.move<=100&&Number.isInteger(o.count)&&o.count>=0&&o.count<=n&&Number.isFinite(o.size)&&o.size>=50&&o.size<=150&&Array.isArray(o.manual)&&o.manual.length===n&&o.manual.every(p=>p===null||(Array.isArray(p)&&(p.length===3||p.length===4)&&p.every(Number.isFinite)&&p.slice(2).every(r=>r>=30&&r<=500)))}catch{return false}};
const orbUpgrade=o=>{for(const p of o.manual)if(p&&p.length===3)p.push(p[2]);return o};
// A four-circle save becomes a six-circle one: the two circles given (the old crowns) go first.
const orbSix=(o,first)=>({...o,count:o.count+2,manual:[...first,...o.manual],six:true});
