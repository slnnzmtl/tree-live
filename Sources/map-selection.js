// What is selected in step 3 of Map: nothing, a whole contour, or points, of one contour or of several. It holds the contours themselves and not their numbers, so after a change of the mask it can never mean another one.
// s and i are the contour and the point the panel speaks of; i is -1 for a whole contour. all has every selected point: a set of numbers for each contour. It is never changed, only replaced.
// palm: a whole palm is selected, by its id, and no contour; see palm-edit.js.
// hushed: it was selected by a drag, and its points wait for a click. Near a thin tip they lie so close that the next drag would take one instead of the branch.
let picked={s:null,i:-1,all:new Map};
const choose=()=>picked.s,pointNo=()=>picked.i;
function pickNone(){picked={s:null,i:-1,all:new Map}}
function pickWhole(s,hushed=false){picked={s:s||null,i:-1,hushed,all:new Map}}
function pickPoint(s,i){picked={s,i,all:new Map([[s,new Set([i])]])}}
// Selects all of these points. The panel speaks of point i of s if it is one of them, else of the last. With no point left, s is selected whole.
function pickSet(all,s,i){
 for(const [c,l] of all)if(!l.size)all.delete(c);
 if(!all.size)return s?pickWhole(s):pickNone();
 if(!all.get(s)?.has(i)){if(!all.has(s))s=[...all.keys()].at(-1);i=[...all.get(s)].at(-1)}
 picked={s,i,all}
}
const isPicked=(s,i)=>!!picked.all.get(s)?.has(i),pickedAll=()=>new Map([...picked.all].map(([s,l])=>[s,new Set(l)])),everyPoint=s=>new Set(s.p.keys());
const pickedCount=()=>[...picked.all.values()].reduce((n,l)=>n+l.size,0),many=()=>pickedCount()>1;
// Adds a point to the selection or takes it out.
function togglePoint(s,i){const all=pickedAll(),l=all.get(s)||new Set,had=l.delete(i);if(!had)l.add(i);all.set(s,l);pickSet(all,s,had?-1:i)}
// The same for all points of a contour. Another one that was selected whole stays, with all of its points.
function toggleWhole(s){
 if(s.lock)return;
 const all=pickedAll(),before=choose();if(before&&pointNo()<0&&before!==s&&!before.lock)all.set(before,everyPoint(before));
 if(all.get(s)?.size===s.p.length){all.delete(s);return pickSet(all,null,-1)}
 all.set(s,everyPoint(s));pickSet(all,s,0)
}
// All points of the selected contours, or with nothing selected of all that can be seen. Locked ones have none to select.
function pickEvery(){const from=picked.all.size?[...picked.all.keys()]:choose()?[choose()]:seen();pickSet(new Map(from.filter(s=>!s.lock).map(s=>[s,everyPoint(s)])),choose(),pointNo())}
// Only what is in the mask and visible can be selected, and a point only while points are shown.
const seen=()=>m.groups.filter(s=>m.on[s.g]);
function normalizeSelection(){
 const {s,i,all}=picked,gone=c=>!m.groups.includes(c)||!m.on[c.g];if(!s)return;
 if(i<0||!$('nodes').checked){if(gone(s))pickNone();else if(i>=0)pickWhole(s);return}
 const left=new Map([...all].filter(([c])=>!gone(c)&&!c.lock).map(([c,l])=>[c,new Set([...l].filter(j=>j<c.p.length))]).filter(([,l])=>l.size));
 if(!left.size)gone(s)?pickNone():s.lock?pickWhole(s):pickPoint(s,s.p.length-1);
 else if([...left.values()].reduce((n,l)=>n+l.size,0)<pickedCount())pickSet(left,s,i)
}
// The step history keeps copies of the mask, and with each the selection of that moment, as numbers.
const pickedWas=new WeakMap;
const keepPicked=was=>pickedWas.set(was,[m.groups.indexOf(picked.s),picked.i,picked.hushed,[...picked.all].map(([s,l])=>[m.groups.indexOf(s),[...l]]),picked.palm]);
function pickAsWas(){
 const [n,i,hushed,all,palm]=pickedWas.get(m)||[-1,-1,false,[]];
 picked={s:m.groups[n]||null,i,hushed,all:new Map(all.filter(([n])=>m.groups[n]).map(([n,l])=>[m.groups[n],new Set(l)]))};if(palmById(palm))picked.palm=palm;normalizeSelection()
}
// Locks what is selected, or unlocks it when all of it is locked: a contour, or every one with selected points.
// Locked ones show no points, so shut keeps which were selected: another L unlocks the same ones and selects them again.
function toggleLock(){
 const {s,i}=picked,all=picked.shut||picked.all,of=all.size?[...all.keys()]:s?[s]:[];if(!of.length)return;
 const on=!of.every(s=>s.lock);saveState();for(const s of of)if(on)s.lock=true;else delete s.lock;
 if(!on&&all.size)pickSet(new Map(all),s,i);else{pickWhole(s);if(all.size)picked.shut=all}
 say((of.length===1?'“'+of[0].n+'” is ':of.length+' contours are ')+(on?'locked. L unlocks what is selected.':'unlocked.'));sync()
}
const rowOf=s=>s.n+(s.lock?' · locked':'');
const kindOf=s=>s.cut?'cutout':s.g===0?'trunk':s.g===1?'branch':'contour';
// A contour down to its last points goes as a whole.
const spare=s=>s.p.length>(s.poly?3:2);
function selectionText(){
 const {s,i}=picked;if(!m.groups.length)return 'No wood drawn yet';if(!s)return 'No selection';
 const n=pickedCount(),of=[...picked.all.keys()],shut=picked.shut?[...picked.shut.keys()]:[],some=l=>l.length+(l.every(s=>kindOf(s)==='branch')?' branches':' contours');
 if(shut.length>1)return some(shut)+' · locked';
 if(n>1)return of.length>1?n+' points · '+some(of):s.n+' · '+n+' of '+s.p.length+' points';
 return s.n+(i<0?s.lock?' · locked':'':' · point '+(i+1)+' of '+s.p.length)
}
