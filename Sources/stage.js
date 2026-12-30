// How the tree and the background answer what the music engine hears (music.js) and what the creature does. Numbers in, numbers out: at 0 every factor is exactly 1.
const newStage=()=>({hush:0,swell:0,blow:0,push:0,held:0,strike:false,tree:{gain:1,pace:1},back:{gain:1,speed:1,scale:1}});
/**
 * One frame. s changes; s.strike is true on the frame that sets off the impulse of the tree.
 * how: {music: as musicTake() gives it, or null without an input; amount 0-1; act 0-1: how much the creature charges or acts; dt: seconds; tree, back: whether each reacts to sound}
 */
function stageStep(s,{music,amount,act,dt,tree=true,back=true}){
 const heard=music&&music.state!=='none',ease=(from,to,seconds)=>{const v=from+(to-from)*(1-Math.exp(-dt/seconds));return Math.abs(v-to)<.001?to:v};
 // A break sinks over its first 8 beats; the music back again lifts it at once. Tension stays over a kick, so it is eased slowly.
 const hush=heard&&music.state==='break'?Math.min(1,music.stateBeats/8):0;
 s.hush=ease(s.hush,hush,hush<s.hush?.1:.3);
 const swell=heard?music.tension:0;s.swell=ease(s.swell,swell,swell<s.swell?.2:.5);
 const dropped=!!(heard&&amount&&music.events.dropCandidate);s.strike=dropped&&tree;
 // The expansion is there after some 80 ms and gone after a second and a half.
 s.blow=dropped?1:ease(s.blow,0,.32);s.push=ease(s.push,s.blow,.04);
 s.held=ease(s.held,act,act>s.held?.12:.3);
 const kick=heard?Math.min(1,music.kickEnvelope):0,t=tree?amount:0,b=back?amount:0;
 s.tree={gain:(1+.22*kick*t)*(1+.35*s.swell*t),pace:1-.5*s.hush*t};
 // The dark behind the creature is not a reaction to sound: it has no part in “Audio reactive”.
 s.back={gain:(1-.2*kick*b)*(1-.35*s.hush*b)*(1-.6*s.held*amount),speed:(1-.55*s.hush*b)*(1+1.5*s.push*b),scale:(1-.14*s.swell*b)*(1+.42*s.push*b)};
 return s
}
// The page's side.
let stageNow=newStage();
/** Once a frame, not while paused. A creature that shows dims the background as far as it is drawn back, and all through its act; a strike does it by half. */
function stageFrame(dt){
 const amount=num('stageResp')/100,a=beastie.attack,act=creLevel*Math.max(beastie.charge,a?a.strike?.5:1:0);
 stageStep(stageNow,{music:sharp||native||demo?music:null,amount,act,dt,tree:tSnd,back:back.snd});if(stageNow.strike)drop=1
}
function setStage(v){$('stageResp').value=v;$('stageResp').oninput()}
{const s=$('stageResp');s.title='Double-click to reset';s.oninput=()=>$('stageRespO').textContent=s.value+'%';s.onchange=()=>s.blur();s.ondblclick=()=>setStage(0);s.oninput()}
