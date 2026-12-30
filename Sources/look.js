// Two small pictures on the console's own picture, never on the output: the scene that comes next over the background that will play with it, and, during Blackout, what Restore brings back. Both are stills made like those of the pads, with the sliders as they are now but without Motion and sound.
const LOOK_W=384,LOOK_H=216,CORNERS=['br','bl','tl','tr'];
// key: the numbers of the frame that was drawn; pair: what it shows.
const looks={};for(const [k,id] of [['next','nextStill'],['dark','darkStill']])looks[k]={ctx:$(id).getContext('2d'),key:'',map:null,pair:''};
// Only on the picture can the look be folded: the other layouts have a place for it.
const folded=()=>layoutNow()==='standard'&&lookKept.fold;
let lookAt=0,lookShown='',lookKept={fold:false,at:'br'};
try{const k=JSON.parse(localStorage.getItem('treelive2.look'));if(k&&typeof k==='object')lookKept={fold:k.fold===true,at:CORNERS.includes(k.at)?k.at:'br'}}catch{}
// What the next change shows, whether it comes by itself or waits for “Go”: a scene and a background, -1 while that layer is off and -2 for a random one, with the turn of its colour that the pair brings.
function nextPair(){
 const id=goItem('tree'),scene=sceneOf(id);if(id<0)return null;
 if(!back.on)return {scene,back:-1,shift:0};
 const b=backComes(id);return b.back<0?{scene,back:-2,shift:0}:{scene,...b}
}
const darkPair=()=>({scene,back:back.on?back.mode:-1,shift:backPairShift(),...(palmsUp()?{palm:palmLookNow()}:{})});
function lookFrame({scene:i,back:k,shift}){
 const B=back.sets[k],[r,g,b]=tint(i);
 const o=orbUniform([0,1,2,3,4,5].map(()=>[0,0]),airCircles()),orb=k=>o.slice(k*4,k*4+4),hit=k=>strikes.slice(k*4,k*4+4);
 return packFrame({zoneA:orb(0),zoneB:orb(1),zoneC:orb(2),zoneD:orb(3),zoneE:orb(4),zoneF:orb(5),knobs:{gain:num('gain')/100,hue:num('hue')/360,react:0,previous:i},audio:{},clockData:{time:21.3,beat:0,drift:.3,drop:0},show:{scene:i,mix:0,white:0,master:1},
  backA:B?{id:k+1,gain:B[0]/100,time:k===10?2.96:21.3,hue:(B[2]+shift)/360}:{},backB:B?{scale:B[3]/100,react:0,gap:B[5],follow:+back.follow}:{scale:1},backC:{r,g,b,vignette:num('vignette')/100*.45},backD:{angle:B?B[6]/360:0,shade:orbs.shade/100},fx:{},
  tgA:hit(0),tgB:hit(1),tgC:hit(2),tgD:hit(3),drift2:tipLen.slice(0,4),fly:[0,0,+(B?.[8]>0),0],parts:{tree:+parts.tree,circles:+parts.orbs,tip5:tipLen[4],tip6:tipLen[5]},clk:{reach:mapData.reach,inside:+backInside()}})
}
// The picture that has to be drawn, looked for five times a second.
function lookDue(now){
 if(now-lookAt<200)return null;lookAt=now;
 const look=looks[black?'dark':'next'],pair=black?darkPair():folded()?null:nextPair();if(!pair)return null;
 const v=lookFrame(pair),key=v.join()+(pair.palm?pair.palm+palmPower:'');
 return key===look.key&&look.map===mapData?null:{v,key,look,palm:!!pair.palm,pair:JSON.stringify(pair)}
}
function lookDone({key,look,pair},img){look.ctx.putImageData(img,0,0);look.key=key;look.map=mapData;look.pair=pair;lookShown=''}
const over=k=>k===-1?'':'over '+(backNames[k]||'a random background');
function showLook(){
 const pair=nextPair(),left=pair?Math.max(1,Math.ceil(treeSpan()-phrase%treeSpan())):0,auto=treeNext()>-2,c=cue.tree>=0||cue.back>=0&&pair?.back===cue.back,random=goPeek('tree')===-1;
 const d=black?darkPair():null,key=JSON.stringify([pair,left,auto,c,random,onHold.tree,holding(),black,d,darkStrobe,parts,lookKept,layoutNow(),paused]);if(key===lookShown)return;lookShown=key;
 const card=$('nextLook');card.hidden=black;card.className='peek '+lookKept.at+(folded()?' fold':'')+(pair?'':' none')+(c?' cued':'');
 $('lookWhen').textContent=pair&&!folded()?auto?(paused?'PAUSED · ':c?'CUED · ':'NEXT · ')+dol(left).toUpperCase():onHold.tree?'HELD · GO':c?'CUED · GO':'NEXT · GO':'NEXT';
 $('lookName').textContent=pair?names[pair.scene]:random?'A random scene':holding()?'Waits for Program':'The queue is empty';
 $('lookBack').textContent=pair?over(pair.back):'';
 // Until the picture has caught up with the words it steps back.
 $('nextStill').classList.toggle('late',!!pair&&looks.next.pair!==JSON.stringify(pair));
 $('lookFold').setAttribute('aria-expanded',!folded());$('lookFold').textContent=folded()?'+':'−';
 $('darkCard').hidden=!black;document.body.classList.toggle('dark',black);
 if(!d)return;
 const what=parts.tree?names[scene]:parts.orbs?'the circles':'';
 $('darkSay').textContent='The output is black. '+(paused?'The show is paused.':'The show runs on.');
 // The palm show lies over the rest.
 $('darkName').textContent=d.palm?'the palm show':what||(d.back<0?'nothing: every layer is off':backNames[d.back]);$('darkBack').textContent=d.palm&&what?'over '+what:d.palm||what?over(d.back):'';
 $('darkStrobe').hidden=!darkStrobe;$('darkStill').classList.toggle('late',looks.dark.pair!==JSON.stringify(d))
}
function keepLook(o){Object.assign(lookKept,o);lookAt=0;try{localStorage.setItem('treelive2.look',JSON.stringify(lookKept))}catch{}showLook()}
$('lookFold').onclick=()=>{$('lookFold').blur();if($('lookFold').getClientRects().length)keepLook({fold:!folded()})};
$('lookMove').onclick=()=>{$('lookMove').blur();keepLook({at:CORNERS[(CORNERS.indexOf(lookKept.at)+1)%4]})};
