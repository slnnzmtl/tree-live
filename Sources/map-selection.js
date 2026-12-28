// What is selected in step 3 of Map: nothing, a whole contour, or one of its points. It holds the contour itself and not its number, so after a change of the mask it can never mean another one.
// hushed: it was selected by a drag, and its points wait for a click. Near a thin tip they lie so close that the next drag would take one instead of the branch.
let picked={s:null,i:-1};
const choose=()=>picked.s,pointNo=()=>picked.i;
function pickNone(){picked={s:null,i:-1}}
function pickWhole(s,hushed=false){picked={s:s||null,i:-1,hushed}}
function pickPoint(s,i){picked={s,i}}
// Only what is in the mask and visible can be selected, and a point only while points are shown.
const seen=()=>m.groups.filter(s=>m.on[s.g]);
function normalizeSelection(){
 const {s,i}=picked;if(!s)return;
 if(!m.groups.includes(s)||!m.on[s.g])pickNone();else if(i>=0&&!$('nodes').checked)pickWhole(s);else if(i>=s.p.length)pickPoint(s,s.p.length-1)
}
// The step history keeps copies of the mask, and with each the selection of that moment, as numbers.
const pickedWas=new WeakMap;
const keepPicked=was=>pickedWas.set(was,[m.groups.indexOf(picked.s),picked.i,picked.hushed]);
function pickAsWas(){const [n,i,hushed]=pickedWas.get(m)||[-1,-1];picked={s:m.groups[n]||null,i,hushed};normalizeSelection()}
const kindOf=s=>s.cut?'cutout':s.g===0?'trunk':s.g===1?'branch':'contour';
// A contour down to its last points goes as a whole.
const spare=s=>s.p.length>(s.poly?3:2);
function selectionText(){
 const {s,i}=picked;if(!m.groups.length)return 'No wood drawn yet';if(!s)return 'No selection';
 return s.n+(i<0?'':' · point '+(i+1)+' of '+s.p.length)
}
