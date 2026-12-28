// The Sequence tab edits a copy of what changes by itself: a layer's program, queue, order and length. The show takes the copy only when it is applied, at once or at its next change, so nothing here touches the scene on the output or the countdown.
// seq[layer]: draft (null: as the show has it), what waits for the next change (pend), and the steps back and forward.
const seqLayers={
 tree:{names,colors:palette,one:'scene',many:'scenes',full:allScenes,programs,live:()=>({profile,route:route.slice(),own:copy(treeOwn),order:vals.order,span:num('auto')})},
 back:{names:backNames,colors:backColors,one:'background',many:'backgrounds',full:backAll,programs:backPrograms,live:()=>{const a=back.auto;return {profile:a.profile,route:a.route.slice(),own:copy(a.own||{}),order:a.order,span:a.span,link:a.seq?a.link:'manual',pairs:a.pairs.slice(),shifts:a.shifts.slice()}}}
};
const seq={tree:{draft:null,pend:null,past:[],future:[]},back:{draft:null,pend:null,past:[],future:[]}};
let sequencing=false,seqLayer='tree',seqAt=-1,seqShown='';
// The queues that came in while Map was open. Their bar stays there until it is closed: going by itself, it would move the picture under the hand.
let seqIn=[];
const sameSeq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),seqNow=l=>seq[l].draft||seqLayers[l].live();
// What a queue's items have of their own, without the ones that are gone.
function seqTidy(d){const own={};for(const id of d.route){const o={};for(const k of ['len','back','shift'])if(d.own?.[id]?.[k]!==undefined)o[k]=d.own[id][k];if(Object.keys(o).length)own[id]=o}d.own=own}
const lenOf=(d,id)=>d.order!=='all'&&d.own?.[id]?.len||d.span;
// An edit: change gets a copy to work on.
function seqEdit(change,l=seqLayer){
 const s=seq[l],was=seqNow(l),d=copy(was);change(d);seqTidy(d);if(sameSeq(d,was))return;
 s.past.push(seqMark(was,++seqNo));if(s.past.length>70)s.past.shift();seq.tree.future=[];seq.back.future=[];seqPut(l,d)
}
// What of a queue has a say in the show: one that is not in use does not, nor does the order in a set.
const seqSays=d=>{const own=!d.link||d.link==='queue',q=own&&d.order!=='all';return {...d,own:q?Object.fromEntries(Object.entries(d.own||{}).map(([id,o])=>[id,{...o,len:o.len===d.span?undefined:o.len}]).filter(x=>Object.values(x[1]).some(v=>v!==undefined))):{},order:own&&d.order,span:own&&d.span,route:!q?[]:seqPlaced(d)?d.route:d.route.slice().sort((a,b)=>a-b)}};
// While a queue waits, going back to what plays is an edit too: it stays when that queue comes in.
function seqPut(l,d){seq[l].draft=!seq[l].pend&&sameSeq(d,seqLayers[l].live())?null:d;seq[l].idle=null;seqFollow();seqDraw()}
// A draft that changes nothing goes along when the show is changed elsewhere, so that it never becomes a change nobody made. idle: the show it was last the same as.
function seqFollow(){
 let moved=false;
 for(const l of Object.keys(seq)){
  const s=seq[l],live=s.draft&&seqLayers[l].live();
  if(live&&s.idle&&!sameSeq(s.idle,live)){
   const d={...s.draft};const same=sameSeq(d.route,s.idle.route);for(const k in live)if(sameSeq(d[k],s.idle[k])&&(k!=='own'||same))d[k]=live[k];
   s.draft=d;if(seqDrafts().includes(l))s.draft=null;moved=true
  }
  s.idle=s.draft&&!s.pend&&!seqDrafts().includes(l)?live:null
 }
 return moved
}
// Undo and redo go through the edits of both layers in the order they were made.
let seqNo=0;const seqWhen=new WeakMap(),seqMark=(d,n)=>(seqWhen.set(d,n),d);
function seqStep(a,b){
 const at=l=>seqWhen.get(seq[l][a].at(-1))||0,has=Object.keys(seq).filter(l=>seq[l][a].length);if(!has.length)return;
 const l=has.length<2||(a==='past'?at('tree')>at('back'):at('tree')<at('back'))?has[0]:has[1],n=at(l);
 seq[l][b].push(seqMark(seqNow(l),n));seqPut(l,seq[l][a].pop())
}
function seqForget(){dropCues();for(const s of Object.values(seq))Object.assign(s,{draft:null,pend:null,past:[],future:[]});seqIn=[];seqDraw()}
// A program as a queue. −1 is “No program”: the queue set by hand comes back.
function seqProgram(l,i){
 if(l==='tree'){
  const p=programs[i],man=profile<0?seqLayers.tree.live():{route:tMan.route,own:tMan.own||{},order:tMan.order,span:+tMan.auto};
  return p?{profile:i,route:p[7].map(x=>x-1),own:{},order:p[9]||'set',span:p[4]}:{profile:-1,route:man.route.slice(),own:copy(man.own),order:man.order,span:man.span}
 }
 const a=back.auto,p=backPrograms[i],o=a.profile<0?seqLayers.back.live():{...a.man},own={pairs:seqNow('back').pairs,shifts:seqNow('back').shifts};
 return p?{profile:i,route:p[7].length?p[7].map(x=>x-1):seqNow('back').route,own:p[7].length?{}:copy(seqNow('back').own),order:p[8],span:p[5],link:p[4],...own}:{profile:-1,route:o.route.slice(),own:copy(o.own||{}),order:o.order,span:o.span,link:o.link,...own}
}
const seqEdited=(l,d)=>{if(d.profile<0)return false;const p=seqProgram(l,d.profile);return !sameSeq({...d,again:undefined,pairs:0,shifts:0},{...p,...(p.link==='scene'?{route:d.route,own:d.own,order:d.order,span:d.span}:{}),pairs:0,shifts:0})};
// The motion belongs to the program on air, not to its queue: a program is “edited” when either was changed. again marks one that was chosen once more, to bring its motion back.
const progEdited=(l,d)=>seqEdited(l,d)||!d.again&&d.profile>=0&&d.profile===seqLayers[l].live().profile&&(l==='tree'?tDirty:back.auto.dirty);
// Whose queue it is not says nothing about it: a queue is only used in an order that goes by it.
const seqUses=d=>d.order!=='all'&&d.link!=='scene'&&d.link!=='manual';
const seqEmpty=d=>seqUses(d)&&!d.route.length;

// Into the show. The scene, the background and both countdowns stay as they are; the caller goes on from there.
function runTree(d){
 if(d.profile!==profile||d.again){
  if(profile<0)tMan=grabManual();
  const p=programs[d.profile];phase=0;
  if(p){const [,motion,period,depth,,fade,punch]=p;for(const [k,v] of Object.entries({motion,period,depth,fade,punch}))setControl(k,v);tMod=true}
  else putSettings(tMan);
  tDirty=false
 }
 profile=d.profile;route=d.route.slice();treeOwn=copy(d.own||{});if(!route.includes(item))item=itemFor(route,-1,scene);setControl('order',d.order);setControl('auto',d.span);tSeq=true;tDirty=profile>=0&&tDirty||seqEdited('tree',d);
 direction=1;bag=[];ord={left:[],at:0};displayAuto()
}
function runBack(d){
 const a=back.auto;
 if(d.profile!==a.profile||d.again){
  if(a.profile<0)a.man=backGrab();
  const p=backPrograms[d.profile];backPhase=0;
  if(p){const [,motion,period,depth,,,fade]=p;Object.assign(a,{motion,period,depth,fade,mod:true})}else Object.assign(a,copy(a.man));
  a.dirty=false
 }
 Object.assign(a,{profile:d.profile,route:d.route.slice(),own:copy(d.own||{}),order:d.order,span:d.span,seq:d.link!=='manual',pairs:d.pairs.slice(),shifts:d.shifts.slice()});
 if(a.seq)a.link=d.link;a.dirty=a.profile>=0&&a.dirty||seqEdited('back',d);
 backDir=1;backBag=[];backOrd={left:[],at:0};if(!a.route.includes(backItem))backItem=itemFor(a.route,-1,back.mode);backShow()
}
function seqRun(l,d){
 const s=seq[l],all=s.draft&&sameSeq(s.draft,d);seqDrag=null;(l==='tree'?runTree:runBack)(d);if(editing&&s.pend)seqIn=['tree','back'].filter(x=>x===l||seqIn.includes(x));s.pend=null;
 // What was edited after “Apply” stays a draft.
 if(all){s.draft=null;s.past=[];s.future=[]}
 else if(d.again)for(const x of [s.draft,...s.past,...s.future])if(x)delete x.again
}
// Is there a next change for this layer to wait for, and in how many beats?
const seqWithTree=()=>back.auto.link==='scene';
const seqCan=l=>l==='tree'?tSeq:back.on&&back.auto.seq&&(!seqWithTree()||tSeq);
const seqHeld=l=>seqCan(l)&&(onHold[l]||l==='back'&&seqWithTree()&&onHold.tree);
// What waits, in words.
function seqWaits(l){return 'The new '+(l==='tree'?'tree':'background')+' queue '+(holding()?'waits until the output is back on Program.':seqHeld(l)?'comes in with “Go”.':seqCan(l)?'comes in at the next change, in '+dol(seqLeft(l))+'.':l==='back'&&!back.on?'waits: the layer is off.':'waits for “Go”: “Change” is off.')}
function seqLeft(l){const [n,at]=l==='tree'||seqWithTree()?[treeSpan(),phrase]:[backSpan(),backPhrase];return Math.max(1,Math.ceil(n-at%n))}
function applyNext(l=seqLayer){const d=seq[l].draft;if(!d||seqEmpty(d)||!seqCan(l))return;seq[l].pend=copy(d);seqDraw()}
// At once. A scene that is in the new queue stays and its count runs on; another one gives way to the first of the queue.
// Both layers are in before the scene moves, so that it comes with its new background.
function applyNow(...which){
 const ls=(which.length?which:[seqLayer]).filter(l=>seq[l].draft&&!seqEmpty(seq[l].draft)),run=Object.fromEntries(ls.map(l=>[l,copy(seq[l].draft)])),{tree,back:own}=run;
 for(const l of ls){
  letGo(l);seqRun(l,run[l]);
  // A shorter length than what has passed must not make it change at once.
  if(l==='tree')phrase%=treeSpan();else backPhrase%=backSpan()
 }
 if(tree&&seqUses(tree)&&!tree.route.some(x=>sceneOf(x)===scene))select(sceneOf(route[0]),route[0]);
 // The item on air may have come back with a background of its own.
 else if(tree&&!own)backFollowScene();
 if(own&&own.link==='scene')backFollowScene();else if(own&&seqUses(own)&&!own.route.some(x=>sceneOf(x)===back.mode))backGoOn(own.route[0]);
 if(ls.length)seqDraw()
}
// The scene or the background changes by itself now: what waited for this comes in first.
function seqBoundary(l){
 const own=seq.back.pend&&(l==='back'||backWithTree()),ran=own||l==='tree'&&seq.tree.pend;
 if(l==='tree'&&seq.tree.pend)seqRun('tree',seq.tree.pend);
 if(own)seqRun('back',seq.back.pend);
 if(ran)seqDraw();
 return own
}
function openSequence(l){if(l)seqLayer=l;setEditing(false);sequencing=true;seqAt=-1;showSpace();seqDraw()}
function showSpace(){
 $('seqBox').hidden=$('seqTools').hidden=!sequencing;$('mixer').hidden=editing||sequencing;document.body.classList.toggle('sequencing',sequencing);
 active('tabLive',!editing&&!sequencing);active('tabSeq',sequencing);active('edit',editing);seqShown='';showLayout()
}
$('tabSeq').onclick=()=>openSequence();$('tSetup').onclick=()=>openSequence('tree');$('bSetup').onclick=()=>openSequence('back');
const seqPick=i=>seqEdit(d=>{
 // “By hand” with a queue made earlier: it comes back, with this one in it.
 if(d.link==='manual'&&d.order!=='all'&&d.route.length){d.link='queue';if(!d.route.some(x=>sceneOf(x)===i))d.route=[...d.route,i];seqAt=d.route.findIndex(x=>sceneOf(x)===i);return}
 // “In order” has no queue of its own: the first click starts one.
 if(!seqUses(d)){if(d.link)d.link='queue';if(d.order==='all')d.order='set';d.route=[]}
 // By place a scene may come as often as you like; a set only knows it in or out.
 if(!seqPlaced(d)&&d.route.some(x=>sceneOf(x)===i)){d.route=d.route.filter(x=>sceneOf(x)!==i);seqAt=-1;return}
 if(d.route.length<QUEUE_MAX)d.route=[...d.route,newItem(d.route,i)];seqAt=d.route.length-1
});
const seqMove=(from,to)=>seqEdit(d=>{if(!seqUses(d)||!(from in d.route)||to<0||to>=d.route.length)return;d.route.splice(to,0,...d.route.splice(from,1));seqAt=to});
// The same again, right after it, with all it has of its own.
const seqTwice=()=>seqEdit(d=>{const id=d.route[seqAt];if(!seqUses(d)||id===undefined||d.route.length>=QUEUE_MAX)return;const n=newItem(d.route,sceneOf(id));d.route.splice(++seqAt,0,n);if(d.own[id])d.own[n]=copy(d.own[id])});
const seqDrop=()=>seqEdit(d=>{if(!seqUses(d)||!(seqAt in d.route))return;d.route.splice(seqAt,1);seqAt=Math.min(seqAt,d.route.length-1)});
// The draft, drawn. Blocks are as long as they last.
const beatsTime=n=>{const s=Math.round(n*60/num('tempo'));return s<60?s+' s':Math.floor(s/60)+' min '+two(s%60)+' s'},beatsAt=n=>{const s=Math.floor(n*60/num('tempo')+1e-6);return Math.floor(s/60)+':'+two(s%60)};
const degrees=n=>(n>0?'+':n<0?'−':'')+Math.abs(n)+'°';
// The layers whose draft would change the show, or what waits to come in. A draft that differs only in a queue that is not in use is kept, but not counted.
const seqDrafts=()=>Object.keys(seq).filter(l=>{const {draft,pend}=seq[l];return draft&&[seqLayers[l].live(),pend].some(x=>x&&!sameSeq(seqSays(draft),seqSays(x)))});
// The scenes a queue goes through, by place: none for a background without a count of its own.
const seqPlaces=(l,d)=>d.link==='scene'||d.link==='manual'?[]:d.order==='all'?seqLayers[l].names.map((_,i)=>i):d.route;
// The orders that go by place, and so have a time for every block; the others only have a set. Two of those go by colour.
const seqTimed=d=>['set','all','bounce'].includes(d.order),seqByHue=d=>d.order==='contrast'||d.order==='hue',seqPlaced=d=>seqUses(d)&&!seqByHue(d)&&d.order!=='random';
// One round from the first scene of the queue, as it will play. “Shuffle” draws its own each time, so only the length holds.
function seqRound(l,d){
 const q=seqPlaces(l,d),n=q.length;if(n<2)return q;
 if(d.order==='bounce')return [...q,...q.slice(1,-1).reverse()];
 if(!smartOrders.includes(d.order))return q;
 const st={left:[],at:0},out=[q[0]];
 while(out.length<(d.order==='anchor'?2*n-2:n))out.push(orderPick(d.order,q,out.at(-1),l==='tree'?treeHues:backHues,st,true));
 return out
}
const roundBeats=(l,d)=>seqRound(l,d).reduce((n,id)=>n+lenOf(d,id),0);
// The places in the order they lie on the screen: by colour for the two orders that go by it.
function seqOrderOnScreen(l,d){const q=seqPlaces(l,d),hue=l==='tree'?treeHues:backHues,at=q.map((_,i)=>i);return seqByHue(d)?at.sort((a,b)=>hue[sceneOf(q[a])]-hue[sceneOf(q[b])]||q[a]-q[b]):at}
// The scene that is chosen in the tree lane, −1 for none.
const seqChosen=()=>seqLayer==='tree'?seqPlaces('tree',seqNow('tree'))[seqAt]??-1:-1;
// How many beats a row holds: eight blocks of one length, sixteen of the shortest when they differ. What fits into one row fills it. Two lanes share one scale, and stay in one row each down to a 32nd of it.
function seqPer(tree,back){
 const cap=(l,n)=>n*Math.min(...l),sum=l=>l.reduce((a,b)=>a+b,0),wide=cap(tree,cap(tree,1)===Math.max(...tree)?8:16),longest=Math.max(...tree,...back||[]);
 if(!back)return Math.max(Math.min(Math.max(sum(tree),cap(tree,2)),wide),longest);
 const all=Math.max(sum(tree),sum(back),cap(tree,2)),fine=Math.min(cap(tree,32),cap(back,32));
 return Math.max(all<=fine?all:Math.min(wide,fine),longest)
}
// A row ends early when the next block does not fit.
function seqRows(items,per){const rows=[];let used=per;for(const x of items){if(used+x.len>per){rows.push([]);used=0}rows.at(-1).push(x);used+=x.len}return rows}
function stillOn(c,i){c.dataset.still=i;c.getContext('2d').drawImage(stillPads[i].canvas,0,0)}
// A still that was made again, see stills.js.
function seqStill(i){for(const c of document.querySelectorAll('#seqBox [data-still="'+i+'"]'))stillOn(c,i);if(sequencing)seqPic()}
const seqItems=(l,d)=>{const q=seqPlaces(l,d),timed=seqTimed(d),round=timed?null:seqRound(l,d);let at=0;return seqOrderOnScreen(l,d).map(i=>{const x={x:sceneOf(q[i]),id:q[i],own:seqUses(d)&&d.own?.[q[i]]||{},i,len:lenOf(d,q[i]),at:timed?at:-1,no:timed?i+1:d.order==='random'?'':round.indexOf(q[i])+1};at+=x.len;return x})};
// What the chosen block has of its own; without a value it takes the queue's length, or its scene's background and shift again.
const seqOwn=(k,v,id=seqNow(seqLayer).route[seqAt],l=seqLayer)=>seqEdit(d=>{if(!d.route.includes(id)||!seqUses(d))return;const o=d.own[id]??={};if(v===undefined||k==='len'&&v===d.span)delete o[k];else o[k]=v},l);
// Without a queue there are no blocks of their own: then it is the pair of the scene.
const seqLook=(k,table,v,i=seqChosen())=>{if(seqUses(seqNow('tree')))seqOwn(k,v,i,'tree');else seqEdit(d=>d[table][sceneOf(i)]=v,'back')};
let seqBankOf='',seqDrag=null;
// What is dropped on place `to` of a lane: a block of the same lane, or a pad from below.
function seqLand(l,to){
 const g=seqDrag;seqDrag=null;if(!g||g.l!==l)return;seqLayer=l;
 if(g.from>=0){if(seqPlaced(seqNow(l))&&g.from!==to)seqMove(g.from,Math.min(to,seqNow(l).route.length-1));return}
 seqEdit(d=>{
  if(!seqUses(d)){if(d.link)d.link='queue';if(d.order==='all')d.order='set';d.route=[]}
  // A set has every scene once.
  const was=seqPlaced(d)?-1:d.route.findIndex(x=>sceneOf(x)===g.x);if(was>=0||d.route.length>=QUEUE_MAX)return;
  d.route.splice(to,0,newItem(d.route,g.x));seqAt=Math.min(to,d.route.length-1)
 },l)
}
function seqDropOn(el,l,to){
 el.ondragover=e=>{if(seqDrag?.l===l){e.preventDefault();el.classList.add('over')}};el.ondragleave=()=>el.classList.remove('over');
 el.ondrop=e=>{e.preventDefault();seqLand(l,to)}
}
const seqTake=(el,g,name)=>{el.draggable=true;el.ondragstart=e=>{seqDrag=g;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',name)};el.ondragend=()=>seqDrag=null};
// One lane: rows of blocks. `under` names the background of each scene inside its block, when there is no room for a lane of them.
function seqLane(box,l,items,per,{pairs,under,ghosts=[],slim}={}){
 const L=seqLayers[pairs?'back':l],d=seqNow(l),now=seqDrafts().includes(l)?seqPlaces(l,seqLayers[l].live()):null;
 box.classList.toggle('slim',!!slim);
 box.replaceChildren(...seqRows([...items,...ghosts],per).map(row=>{
  const r=document.createElement('div');r.className='sqRow';let used=0;
  for(const it of row){
   used+=it.len;
   const c=document.createElement('div'),b=document.createElement('button'),pair=pairOf(it.id,{[it.id]:it.own},seqNow('back').pairs,seqNow('back').shifts),x=pairs?pair.back:it.x,on=!it.ghost&&l===seqLayer&&it.i===seqAt;c.className='sqCell';c.style.flexGrow=it.len;
   if(!pairs&&it.at>=0){const m=document.createElement('span');m.className='rule';m.innerHTML='<b>'+(it.at+1)+'</b> '+beatsAt(it.at)+(it.ghost?' ↻':'');c.append(m)}
   b.className='sqItem'+(on?' active':'')+(it.ghost?' ghost':'')+(pairs?' pairOf':'');b.style.setProperty('--c','#'+L.colors[x]);
   b.innerHTML='<canvas class="still" width="192" height="108" aria-hidden="true"></canvas><i class="bar"></i><span class="marks"></span><b></b>';
   stillOn(b.querySelector('canvas'),(l==='tree'&&!pairs?0:names.length)+x);b.querySelector('b').textContent=L.names[x];
   const mark=(cls,text)=>{const q=document.createElement('i');q.className=cls;q.textContent=text;b.querySelector('.marks').append(q)};
   if(!pairs&&it.no!=='')mark('q',it.no);if(!pairs&&now&&!now.includes(it.id)&&!it.ghost)mark('fresh','NEW');
   if(!pairs&&it.own.len){const s=document.createElement('i');s.className='len';s.textContent='◆ '+it.len;b.querySelector('.marks').append(s)}
   if(pairs&&(pair.shift||it.own.back!==undefined)){const s=document.createElement('small');s.textContent=(it.own.back!==undefined||it.own.shift!==undefined?'◆ ':'')+(pair.shift?degrees(pair.shift):'');b.append(s)}
   
   if(under){const s=document.createElement('small');s.textContent=backNames[pair.back];b.append(s)}
   b.title=pairs?L.names[x]+' under '+names[it.x]:L.names[x]+(it.at>=0?', beats '+(it.at+1)+' to '+(it.at+it.len):'');
   if(it.ghost){b.disabled=true;b.setAttribute('aria-hidden','true')}
   else{
    b.setAttribute('aria-pressed',on);b.onclick=e=>{const same=l===seqLayer&&seqAt===it.i;seqLayer=l;seqAt=same&&!pairs?-1:it.i;seqDraw();if(!e.detail)[...box.querySelectorAll('.sqItem')].find(x=>x.dataset.at===String(it.i))?.focus()};b.dataset.at=it.i;
    if(!pairs&&seqPlaced(d)){seqTake(b,{l,from:it.i,x:it.x},L.names[x]);seqDropOn(b,l,it.i)}
   }
   if(it.len*12.5<per)b.classList.add('tiny',...(it.no===''&&!pairs?['bare']:[]));else if(it.len*7<per)b.classList.add('narrow');
   c.append(b);r.append(c)
  }
  if(used<per){const f=document.createElement('div');f.style.flexGrow=per-used;r.append(f)}
  return r
 }));
 if(pairs)return;
 // The end of the queue: a place to drop a pad on, or the whole lane while it is empty.
 const e=document.createElement('div');e.className='sqEnd'+(items.length?'':' only');e.textContent=items.length?'+':'Click or drag '+L.many+' here';e.title='Drop here to add at the end';seqDropOn(e,l,seqUses(d)?d.route.length:0);
 if(items.length)box.lastChild.append(e);else box.append(e)
}
const orderSay={set:'plays the blocks from left to right and starts again.',all:'goes through every scene Tree Live has.',bounce:'plays the blocks to the end and back again.',random:'plays every scene of the set once a round, in a new order each time.',contrast:'plays every scene of the set once a round, each time the farthest colour that is left.',hue:'goes round the colour wheel, to the next hue each time.',anchor:'comes back to the first scene after every other one.',skip:'plays the odd places first, then the even ones.'};
const optSay=(id,v)=>[...$(id).options].find(o=>o.value===String(v))?.textContent||'',lcm=(a,b)=>{let x=a,y=b;while(y)[x,y]=[y,x%y];return a/x*b};
function seqPic(){
 const i=seqChosen(),c=$('sqPic').getContext('2d'),b=seqNow('back'),own=seqLayer==='back'?seqPlaces('back',b)[seqAt]??-1:-1;c.globalCompositeOperation='source-over';c.fillRect(0,0,192,108);
 if(own>=0)c.drawImage(stillPads[names.length+sceneOf(own)].canvas,0,0);if(i<0)return;
 // Near enough to the look: the light of both added up.
 if(b.link==='scene'){c.drawImage(stillPads[names.length+pairOf(i,seqUses(seqNow('tree'))?seqNow('tree').own:{},b.pairs,b.shifts).back].canvas,0,0);c.globalCompositeOperation='screen'}
 c.drawImage(stillPads[sceneOf(i)].canvas,0,0)
}
// The queue of the chosen lane as a list, in two columns: every block has its row, however short it is.
let seqListed=false;
function seqTable(l,d,items){
 const L=seqLayers[l],B=seqNow('back'),under=l==='tree'&&B.link==='scene';
 $('sqTable').style.gridTemplateRows='repeat('+Math.max(1,Math.ceil(items.length/2))+',auto)';
 $('sqTable').replaceChildren(...items.map(it=>{
  const r=document.createElement('div'),b=document.createElement('button'),s=document.createElement('select'),at=document.createElement('span'),u=document.createElement('span'),on=it.i===seqAt,pair=pairOf(it.id,{[it.id]:it.own},B.pairs,B.shifts);
  r.className='sqLine'+(on?' active':'');r.style.setProperty('--c','#'+L.colors[it.x]);b.innerHTML='<i class="dot"></i><small></small><b></b>';b.querySelector('small').textContent=it.no;b.querySelector('b').textContent=L.names[it.x];
  b.setAttribute('aria-pressed',on);b.onclick=()=>{b.blur();seqAt=on?-1:it.i;seqDraw()};
  s.append(...itemSpans[l].map(n=>new Option(n)));s.value=String(it.len);s.disabled=!seqUses(d);s.classList.toggle('mine',!!it.own.len);s.setAttribute('aria-label','Beats of '+L.names[it.x]);s.onchange=()=>{seqAt=it.i;seqOwn('len',+s.value)};
  at.textContent=it.at<0?'':it.at+1+' · '+beatsAt(it.at);u.textContent=under?backNames[pair.back]+(pair.shift?' '+degrees(pair.shift):''):'';u.classList.toggle('mine',it.own.back!==undefined||it.own.shift!==undefined);
  r.append(b,s,at,u);return r
 }))
}
for(const [id,on] of [['sqAsLine',false],['sqAsList',true]])$(id).onclick=()=>{$(id).blur();seqListed=on;seqDraw()};
let seqTempo=0;
function seqDraw(){
 seqShown='';$('tabSeq').classList.toggle('dot',!!seqDrafts().length);if(!sequencing)return;
 const l=seqLayer,L=seqLayers[l],d=seqNow(l),uses=seqUses(d),T=seqNow('tree'),B=seqNow('back'),with_=B.link==='scene';seqTempo=num('tempo');
 for(const b of document.querySelectorAll('[data-layer]')){b.classList.toggle('active',b.dataset.layer===l);b.setAttribute('aria-pressed',b.dataset.layer===l)}
 if(seqBankOf!==l){
  seqBankOf=l;$('sqBank').className=l;$('sqBank').replaceChildren(...L.names.map((n,i)=>{const b=document.createElement('button');b.style.setProperty('--c','#'+L.colors[i]);b.innerHTML='<canvas class="still" width="192" height="108" aria-hidden="true"></canvas><i class="bar"></i><span class="marks"><i class="q" hidden></i></span><b></b>';b.querySelector('b').textContent=n;stillOn(b.querySelector('canvas'),(l==='tree'?0:names.length)+i);b.onclick=()=>{seqPick(i);b.blur()};seqTake(b,{l,from:-1,x:i},n);return b}));
  $('sqPrograms').replaceChildren();[null,...L.programs].forEach((p,i)=>button('sqPrograms',p?p[0]:'No program',e=>{const now=seqNow(l),same=now.profile===i-1,edited=progEdited(l,now),to=same&&!edited?-1:i-1;seqEdit(d=>{for(const k in d)delete d[k];Object.assign(d,seqProgram(l,to),same&&edited?{again:true}:{})});e.currentTarget?.blur()}))
 }
 [...$('sqBank').children].forEach((b,i)=>{const at=uses?d.route.flatMap((x,k)=>sceneOf(x)===i?[k+1]:[]):[],q=b.querySelector('.q');q.hidden=!at.length;q.textContent=!seqPlaced(d)?'✓':at.length>3?at.length+'×':at.join(' · ');b.setAttribute('aria-pressed',!!at.length);b.title=seqPlaced(d)||!at.length?'Add to the queue':'Take out of the set'});
 const own=B.link==='queue';
 // The two lanes, on one scale when both fit into a row.
 const places=seqPlaces(l,d);seqAt=Math.min(seqAt,places.length-1);
 const ti=seqItems('tree',T),bi=seqItems('back',B),lanes=[ti,bi].filter(x=>x.length).map(x=>x.map(y=>y.len)),per=lanes.length?seqPer(...lanes):1;
 const sum=l=>l.reduce((n,x)=>n+x.len,0),tAll=sum(ti),bAll=sum(bi),rows=ti.length?seqRows(ti,per).length:1,bRows=bi.length?seqRows(bi,per).length:1;
 const straight=d=>d.order==='set'||d.order==='all',one=ti.length&&bi.length&&rows===1&&bRows===1&&seqTimed(T)&&seqTimed(B);
 // The start of the shorter round again, faded, as far as it fits under the longer one.
 const again=(items,all,to)=>{const out=[];for(let at=all,i=0;at+items[i].len<=to&&out.length<64;at+=items[i].len,i=(i+1)%items.length)out.push({...items[i],at,ghost:true});return out};
 seqLane($('sqList'),'tree',ti,per,{under:with_&&rows>1?B:null,slim:rows>2,ghosts:one&&straight(T)&&tAll<bAll?again(ti,tAll,bAll):[]});
 if(with_&&rows===1&&ti.length)seqLane($('sqBackList'),'tree',ti,per,{pairs:B});else if(bi.length||B.link==='queue')seqLane($('sqBackList'),'back',bi,per,{slim:bRows>1,ghosts:one&&straight(B)&&bAll<tAll?again(bi,bAll,tAll):[]});else $('sqBackList').replaceChildren();
 document.querySelector('.lane[data-lane=back]').classList.toggle('named',!own&&!(with_&&rows===1&&ti.length));
 for(const [id,on] of [['sqAsLine',!seqListed],['sqAsList',seqListed]]){active(id,on);$(id).setAttribute('aria-pressed',on)}
 $('sqLanes').hidden=seqListed;$('sqTable').hidden=!seqListed;if(seqListed)seqTable(l,d,l==='tree'?ti:bi);
 const wheel=$('sqWheel');wheel.hidden=!seqByHue(T)||!ti.length;if(!wheel.hidden){
  // Markers of close hues step aside for each other.
  const spots=ti.map(x=>treeHues[x.x]/3.6),gap=Math.min(2.4,100/ti.length);for(let i=1;i<spots.length;i++)spots[i]=Math.max(spots[i],spots[i-1]+gap);for(let i=spots.length-1,top=100;i>=0;i--,top-=gap)spots[i]=Math.min(spots[i],top);
  wheel.replaceChildren(...ti.map(x=>{const m=document.createElement('i');m.style.left=spots.shift()+'%';m.textContent=x.no;return m}))}
 const say=(l,d)=>d.order==='all'?'all '+seqLayers[l].names.length+', every '+dol(d.span):'every '+dol(d.span)+', '+(d.order==='set'?'as queued':optSay('sqOrder',d.order).toLowerCase());
 $('sqTreeSay').textContent=say('tree',T);$('sqBackSay').textContent=(B.link==='manual'?'changes only by hand':with_?rows>1?'with the tree, named in each block':'with the tree':say('back',B))+(back.on?'':' · layer off');
 const tr=roundBeats('tree',T),br=roundBeats('back',B);
 $('sqCount').textContent=own?'Tree '+dol(tr)+' · Background '+dol(br):ti.length+' '+(ti.length===1?'scene':'scenes')+' · '+dol(tr)+' · '+beatsTime(tr);
 const meet=own&&tr&&br&&tr!==br&&seqTimed(T)&&seqTimed(B)?lcm(tr,br):0;
 $('sqHint').textContent=!uses&&l==='back'?(d.link==='manual'?'The background changes only by hand. Click one below to give it a queue of its own.':with_?'The background changes with the tree scene. Click a block to choose its background.':meet?'The two rounds start together again after '+dol(meet)+', '+beatsTime(meet)+'.':'All 11 backgrounds in order. Click one below to start a queue of your own.')
  :!places.length?'The queue is empty. Click '+L.many+' below in the order you want.':seqTimed(d)?(meet?'The two rounds start together again after '+dol(meet)+', '+beatsTime(meet)+'.':!uses?'All 24 scenes in order. Click one below to start a queue of your own.':'Drag blocks to reorder, or click one and use the buttons or Shift+← →.')
  :d.order==='random'?'Shuffle draws a new order each round.':'A round from '+L.names[sceneOf(d.route[0])]+': '+seqRound(l,d).map(i=>L.names[sceneOf(i)]).join(' → ')+'.';
 $('sqHint').title=$('sqHint').textContent;
 const at=seqAt,placed=seqPlaced(d);$('sqSel').textContent=at<0?'':(uses?at+1+' · ':'')+L.names[sceneOf(places[at])];
 $('sqEarlier').disabled=!placed||at<1;$('sqLater').disabled=!placed||at<0||at>=d.route.length-1;$('sqRemove').disabled=!uses||at<0;$('sqTwice').disabled=!placed||at<0||d.route.length>=QUEUE_MAX;$('sqClear').disabled=!uses||!d.route.length;$('sqAll').textContent='All '+L.names.length;
 $('sqAddSay').textContent=placed||!uses?(d.route.length>=QUEUE_MAX?'The queue is full: '+QUEUE_MAX+' blocks.':'Click adds at the end, drag places it. Nothing here changes the output.'):'Click puts one into the set or takes it out. Nothing here changes the output.';
 $('sqUndo').disabled=!seq.tree.past.length&&!seq.back.past.length;$('sqRedo').disabled=!seq.tree.future.length&&!seq.back.future.length;
 // The chosen block.
 const id=places[at]??-1,x=sceneOf(id),tree=l==='tree',it=(tree?ti:bi).find(k=>k.i===at),mine=it?.own||{},pair=x>=0&&tree?pairOf(id,{[id]:mine},B.pairs,B.shifts):null;$('sqItemCard').classList.toggle('none',x<0);
 $('sqItemNo').textContent=x<0?'':(tree?'SCENE ':'BACKGROUND ')+(at+1)+' OF '+places.length;$('sqItemName').textContent=x<0?'No block chosen':L.names[x]+(tree&&with_?' over '+backNames[pair.back]:'');
 $('sqItemSay').textContent=x<0?'Click a block to see its look.':it.at>=0?'Starts '+beatsAt(it.at)+' into the round':'Its place follows from the order';
 $('sqItemPair').hidden=x<0||!tree||!with_;if(!$('sqItemPair').hidden){$('sqItemBack').selectedIndex=pair.back;if(!$('sqItemShift').matches(':active')){$('sqItemShift').value=pair.shift;$('sqItemShiftO').textContent=degrees(pair.shift)}$('sqBackOwn').disabled=!uses||mine.back===undefined;$('sqShiftOwn').disabled=!uses||mine.shift===undefined}
 $('sqItemLen').hidden=x<0||!uses;if(x>=0&&uses){$('sqLen8').hidden=!tree;[...$('sqLens').children].forEach(b=>{const n=+b.textContent;b.classList.toggle('active',n===it.len);b.setAttribute('aria-pressed',n===it.len)});$('sqLenOwn').disabled=mine.len===undefined}
 seqPic();
 [...$('sqPrograms').children].forEach((b,i)=>{b.classList.toggle('active',d.profile===i-1);b.setAttribute('aria-pressed',d.profile===i-1)});
 $('sqProgHead').textContent=tree?'Tree program':'Background program';$('sqProgState').textContent=progSay(l,d);
 $('sqExplain').textContent=d.profile<0?'Your own queue. By default, every '+L.one+' in order.':L.programs[d.profile][tree?8:9]+' It brings its own motion and transition length.';
 $('sqEverySay').textContent=dol(T.span)+' = '+beatsTime(T.span);$('sqAuto').value=String(T.span);$('sqOrder').value=T.order;$('sqOrderSay').textContent=optSay('sqOrder',T.order)+' '+orderSay[T.order];
 $('sqLink').value=B.link;$('sqSpan').value=String(B.span);$('sqBackOrder').value=B.order;$('sqSpanRow').hidden=$('sqBackOrderRow').hidden=!own;$('sqPairs').hidden=!with_;
 seqPairs.forEach(([a,h],i)=>{a.selectedIndex=B.pairs[i];if(h!==document.activeElement)h.value=B.shifts[i]});
 const diff=seqDiff();$('sqDiff').replaceChildren(...diff.map(([k,text])=>{const li=document.createElement('li');li.dataset.k=k;li.textContent=text;return li}));
 syncChips()
}
const progSay=(l,d)=>d.profile<0?'':seqLayers[l].programs[d.profile][0]+(progEdited(l,d)?' · edited':'');
// What applying changes, in words: + comes in, − goes, ~ is different.
function seqDiff(){
 const out=[];
 for(const l of seqDrafts()){
  const L=seqLayers[l],a=L.live(),b=seq[l].draft,tree=l==='tree',who=tree?'':'Background: ',name=i=>L.names[sceneOf(i)],p=seqPlaces(l,a),q=seqPlaces(l,b);
  if(a.profile!==b.profile||b.again)out.push(['~',who+(tree?'Program: ':'program ')+(L.programs[a.profile]?.[0]||'none')+' → '+(L.programs[b.profile]?.[0]||'none')+', with its motion']);
  if(a.link!==b.link)out.push(['~',who+optSay('sqLink',a.link).toLowerCase()+' → '+optSay('sqLink',b.link).toLowerCase()+(b.link==='queue'?', every '+dol(b.span)+', '+optSay('sqOrder',b.order).toLowerCase():'')]);
  const own=tree||b.link==='queue';
  if(own&&(tree||a.link==='queue')&&a.span!==b.span)out.push(['~',who+(tree?'Every ':'every ')+a.span+' → '+dol(b.span)]);
  if(own&&(tree||a.link==='queue')&&a.order!==b.order)out.push(['~',who+(tree?'Order: ':'order ')+optSay('sqOrder',a.order)+' → '+optSay('sqOrder',b.order)]);
  if(own){
   const plus=q.filter(i=>!p.includes(i)),minus=p.filter(i=>!q.includes(i));
   if(plus.length+minus.length>4)out.push(['~',who+(tree?'The queue: ':'the queue: ')+p.length+' → '+q.length+' '+(q.length===1?L.one:L.many)]);
   else{for(const i of plus){const k=q.indexOf(i);out.push(['+',who+name(i)+(!seqPlaced(b)?' joins the set':k?' after '+name(q[k-1]):' comes first')+(b.own[i]?.len?': '+dol(b.own[i].len):'')+(b.own[i]?.back!==undefined?' over '+backNames[b.own[i].back]:'')])}for(const i of minus)out.push(['−',who+name(i)+' goes'])}
   if(seqPlaced(b)&&plus.length+minus.length<5&&!sameSeq(p.filter(i=>q.includes(i)),q.filter(i=>p.includes(i))))out.push(['~',who+(tree?'The blocks':'the blocks')+' change places'])
  }
  if(own){
   // What blocks that stay have of their own now. A new block says so in one line with it.
   const [ao,bo]=[a,b].map(d=>seqUses(d)?d.own:{}),lens=q.filter(i=>p.includes(i)&&lenOf(b,i)!==lenOf(a,i)&&(bo[i]?.len||0)!==(ao[i]?.len||0)),looks=tree?q.filter(i=>p.includes(i)&&(bo[i]?.back!==ao[i]?.back||bo[i]?.shift!==ao[i]?.shift)):[],B=seqNow('back');
   if(lens.length>4)out.push(['~',who+lens.length+' blocks last another time']);else for(const i of lens)out.push(['~',who+name(i)+' lasts '+dol(lenOf(b,i))+', not '+lenOf(a,i)]);
   if(looks.length>4)out.push(['~','The looks of '+looks.length+' blocks']);else for(const i of looks){const k=pairOf(i,bo,B.pairs,B.shifts);out.push(['~',name(i)+' over '+backNames[k.back]+(k.shift?' at '+degrees(k.shift):'')])}
  }
  if(!tree){const i=names.map((_,i)=>i).filter(i=>a.pairs[i]!==b.pairs[i]||a.shifts[i]!==b.shifts[i]);if(i.length>4)out.push(['~','The backgrounds of '+i.length+' scenes']);else for(const k of i)out.push(['~',names[k]+' over '+backNames[b.pairs[k]]+(b.shifts[k]?' at '+degrees(b.shifts[k]):'')])}
  if(tree){const x=roundBeats(l,a),y=roundBeats(l,b);if(x&&y&&x!==y)out.push(['=','A round: '+beatsTime(x)+' → '+beatsTime(y)])}
 }
 return out
}
function seqThen(){
 if(!seqDrafts().length)return 'Nothing: the draft is what plays.';
 const d=seqDrafts().includes('tree')&&seq.tree.draft;if(!d||seqEmpty(d))return '';
 if(!seqCan('tree'))return '“Change” of the tree is off. “Apply now” turns it on.';
 if(holding())return 'Changes wait until the output is back on Program.';
 const n=cue.tree>=0?cue.tree:peekNext(d);return (onHold.tree?'With “Go” ':'At the next change ')+names[scene]+' ends as planned, and '+(n<0?'a random scene of the new queue':names[sceneOf(n)]+(cue.tree>=0?', the cued scene,':''))+' starts.'
}
// Up to five scenes from a place on. “Back and forth” turns round at the ends.
function seqAhead(q,from,bounce){const out=[];for(let at=from,step=direction||1;out.length<Math.min(5,q.length);at+=step){if(!bounce){out.push(q[at%q.length]);step=1;continue}out.push(q[at]);if(at===0)step=1;if(at===q.length-1)step=-1}return out}
// The queue on the output, with the place it is at.
function seqAir(){
 const d=seqLayers.tree.live(),q=seqPlaces('tree',d),i=q.indexOf(item),nx=treeNext(),timed=seqTimed(d),with_=back.on&&back.auto.seq&&back.auto.link==='scene',span=treeSpan();
 // Up to five: a window that starts where the show is, or only now and next when the order is not by place.
 const from=q.length>5?Math.max(0,i):0,list=i<0||!timed?[item,...(nx>-2?[goItem('tree')]:[])]:seqAhead(q,from,d.order==='bounce'&&q.length>5);
 $('sqAirProg').textContent=d.profile<0?'Your own queue':'Program '+progSay('tree',d);
 $('sqAirList').replaceChildren(...list.map((id,k)=>{
  const x=sceneOf(id),s=document.createElement('span'),on=id===item&&(timed&&i>=0||!k);s.className='airItem'+(on?' on':'')+(id===goItem('tree')&&!on?' next':'');
  s.innerHTML='<i class="fill"></i><i class="dot"></i><b></b><span></span><em></em>';s.querySelector('b').textContent=x<0?'Random':names[x];s.querySelector('.dot').style.background=x<0?'#a9b5b9':'#'+palette[x];
  s.querySelector('span').textContent=x<0||!with_?'':backNames[on?back.mode:pairOf(id,usesQueue()?treeOwn:{},back.auto.pairs,back.auto.shifts).back];
  if(on&&tSeq){s.querySelector('em').textContent=Math.floor(phrase%span)+1+' / '+span;s.querySelector('.fill').style.width=phrase%span/span*100+'%'}
  return s
 }));
 const more=q.length-list.length,n=seqRound('tree',d).length,beats=roundBeats('tree',d);if(more>0&&i>=0&&timed){const m=document.createElement('small');m.textContent=more+' more';$('sqAirList').append(m)}
 $('sqAirRound').innerHTML=tSeq?(beats===n*d.span?n+' × '+dol(d.span):n+' blocks, '+dol(beats))+'<br>'+beatsTime(beats)+' a round':'“Change” is off'
}
// The layer the bar speaks of, and that “Open Sequence” opens: what waits comes before what came in.
const seqTold=()=>seq.tree.pend?'tree':seq.back.pend?'back':seqIn[0]||'tree';
// The bar under the header, for both layers, and the state of the show in the tab. Once a frame.
function seqShow(){
 if(!editing)seqIn=[];
 if(seqFollow())seqDraw();
 const pend=Object.keys(seq).filter(l=>seq[l].pend),drafts=seqDrafts(),show=sequencing||!!pend.length||seqIn.length>0,todo=drafts.filter(l=>!seq[l].pend||!sameSeq(seqSays(seq[l].draft),seqSays(seq[l].pend))),can=todo.filter(seqCan),empty=drafts.find(l=>seqEmpty(seq[l].draft)),left=can.length?Math.min(...can.map(seqLeft)):0;
 if(sequencing&&num('tempo')!==seqTempo&&!seqDrag&&!$('sqTable').contains(document.activeElement))seqDraw();
 const key=[show,seqIn.join('+'),holding(),onHold.tree,onHold.back,back.on,pend.map(seqWaits),drafts,todo,can,left,empty,sequencing&&[scene,back.mode,back.auto.seq,treeNext(),Math.floor(phrase),tSeq,tDirty,cue.tree,direction]].join();if(key===seqShown)return;seqShown=key;
 $('seqBar').hidden=!show;$('seqBar').dataset.state=pend.length?'follow':drafts.length?'draft':'same';if(!show)return;
 const n=drafts.length?seqDiff().filter(x=>x[0]!=='=').length:0,no=l=>l==='back'&&!back.on?' No next change for the background: its layer is off.':' No next change for the '+(l==='tree'?'tree':'background')+': “Change” is off.';
 $('seqText').textContent=pend.length||seqIn.length?['tree','back'].flatMap(x=>seq[x].pend?seqWaits(x):seqIn.includes(x)?'The new '+(x==='tree'?'tree':'background')+' queue plays now.':[]).join(' ')+(todo.length?' Later edits are only in the draft.':''):empty?'The '+(empty==='tree'?'':'background ')+'queue is empty: add '+seqLayers[empty].many+' before you apply it.':drafts.length?'Draft: '+n+(n===1?' change':' changes')+'. The output keeps its queue until you apply.'+todo.filter(l=>!seqCan(l)).map(no).join(''):'This is what plays. Edits stay here until you apply them.';
 $('seqCancel').hidden=!pend.length;$('seqClose').hidden=!!pend.length||!seqIn.length;$('seqGo').hidden=sequencing;for(const id of ['seqDiscard','seqNow','seqNext'])$(id).hidden=!sequencing;
 $('seqDiscard').disabled=!drafts.length;$('seqNow').disabled=!drafts.length||!!empty;$('seqNext').disabled=!can.length||!!empty;$('seqNext').title=can.length||!drafts.length?'':'It does not change by itself now. Use “Apply now”';
 $('seqNext').textContent=(pend.length&&todo.length?'Apply this instead':'Apply at next change')+(can.length&&!holding()&&!can.some(seqHeld)?' · '+dol(left):'');
 if(sequencing){seqAir();$('sqThen').textContent=seqThen()}
}
for(const [id,run] of [['seqCancel',()=>{seq.tree.pend=seq.back.pend=null;seqIn=[];seqDraw()}],['seqClose',()=>{seqIn=[];seqDraw()}],['seqGo',()=>openSequence(seqTold())],['seqNow',()=>{applyNow(...seqDrafts())}],['seqNext',()=>{for(const l of seqDrafts())applyNext(l)}],
 ['seqDiscard',()=>{const n=++seqNo;for(const l of seqDrafts()){const s=seq[l];s.past.push(seqMark(s.draft,n));s.draft=null}seq.tree.future=[];seq.back.future=[];seqDraw()}],['sqUndo',()=>seqStep('past','future')],['sqRedo',()=>seqStep('future','past')],['sqEarlier',()=>seqMove(seqAt,seqAt-1)],['sqLater',()=>seqMove(seqAt,seqAt+1)],['sqRemove',seqDrop],['sqTwice',seqTwice],['sqLenOwn',()=>seqOwn('len')],['sqBackOwn',()=>seqOwn('back')],['sqShiftOwn',()=>seqOwn('shift')],
 ['sqClear',()=>seqEdit(d=>d.route=[])],['sqAll',()=>seqEdit(d=>{d.route=seqLayers[seqLayer].full.slice();if(d.link)d.link='queue';if(d.order==='all')d.order='set'})],['sqPairsReset',()=>seqEdit(d=>{d.pairs=backPairs0.slice();d.shifts=backShifts0.slice()},'back')]])$(id).onclick=()=>{$(id).blur();run()};
for(const b of document.querySelectorAll('[data-layer]'))b.onclick=()=>{b.blur();openSequence(b.dataset.layer)};
for(const [id,key,l] of [['sqAuto','span','tree'],['sqOrder','order','tree'],['sqLink','link','back'],['sqSpan','span','back'],['sqBackOrder','order','back']])$(id).onchange=()=>{const v=$(id).value;$(id).blur();seqEdit(d=>d[key]=key==='span'?+v:v,l)};
$('sqItemBack').append(...backNames.map(x=>new Option(x)));
$('sqItemBack').onchange=()=>{const i=seqChosen(),v=$('sqItemBack').selectedIndex;$('sqItemBack').blur();if(i>=0)seqLook('back','pairs',v)};
// The draft follows the slider only when it is let go, so that one pull is one step back.
// The scene that was chosen when the pull began gets it, whatever comes in meanwhile.
let seqPull=-1;$('sqItemShift').onpointerdown=()=>{seqPull=seqChosen()};$('sqItemShift').onkeydown=()=>{seqPull=-1};
$('sqItemShift').oninput=()=>{$('sqItemShiftO').textContent=degrees(+$('sqItemShift').value)};
$('sqItemShift').onchange=()=>{const i=seqPull<0?seqChosen():seqPull,v=+$('sqItemShift').value;$('sqItemShift').blur();seqPull=-1;if(i>=0)seqLook('shift','shifts',v,i)};
for(const n of itemSpans.tree){const b=button('sqLens',String(n),()=>{b.blur();seqOwn('len',n)});if(n===8)b.id='sqLen8'}
// One row a tree scene: its background and how far that background's colour is turned while the pair is on screen.
const seqPairs=names.map((n,i)=>{
 const l=document.createElement('div'),t=document.createElement('span'),s=document.createElement('select'),h=document.createElement('input');
 t.textContent=two(i+1)+' '+n;s.setAttribute('aria-label','Background for scene '+n);s.append(...backNames.map(x=>new Option(x)));
 s.onchange=()=>{const v=s.selectedIndex;seqEdit(d=>d.pairs[i]=v,'back');s.blur()};
 h.type='number';h.min=-180;h.max=180;h.step=5;h.title='Colour shift of the background in this pair, from −180° to 180°';h.setAttribute('aria-label','Background colour shift for scene '+n+', degrees');
 h.onchange=()=>{const v=Math.max(-180,Math.min(180,Math.round(+h.value||0)));h.value=v;seqEdit(d=>d.shifts[i]=v,'back');h.blur()};
 l.append(t,s,h);$('sqPairRows').append(l);return [s,h]
});
// The keys of this tab. Digits, brackets and arrows never launch anything here; the ones for time, impulse, strobe and Blackout work as in Live.
function seqKey(e){
 const field=e.target?.type==='text'||e.target?.type==='number'||e.target?.tagName==='SELECT';
 if((e.metaKey||e.ctrlKey)&&e.code==='KeyZ'){if(!field){e.preventDefault();seqStep(...(e.shiftKey?['future','past']:['past','future']))}return}
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
  const list=seqOrderOnScreen(seqLayer,seqNow(seqLayer));if(field||e.metaKey||e.ctrlKey||e.altKey||!list.length)return;const step=e.code==='ArrowLeft'?-1:1;e.preventDefault();
  if(e.shiftKey){if(seqPlaced(seqNow(seqLayer)))seqMove(seqAt,seqAt+step)}else{seqAt=list[Math.max(0,Math.min(list.length-1,seqAt<0?0:list.indexOf(seqAt)+step))];seqDraw()}$(seqListed?'sqTable':'sqLanes').querySelector('.active')?.scrollIntoView({block:'nearest'});return
 }
 if(e.code==='Delete'||e.code==='Backspace'){if(!field&&seqAt>=0){e.preventDefault();seqDrop()}return}
 if(['Space','KeyT','KeyD','KeyS','KeyF','KeyB'].includes(e.code)&&!(e.shiftKey&&e.code!=='KeyB')||e.code==='Slash'&&e.shiftKey)shortcut(e)
}
