// What the audience gets, in three parts that are never mixed: where the picture goes, what is in it, and whether it moves on by itself.
// lost says why a connection that was on is gone. unanswered counts the frames in a row that Syphon did not take.
let lost='',unanswered=0,airShown='';
// The master level, 0 to 100, dims the whole output and leaves the layers their balance. It fits the room and not the show, so it is remembered on this computer and is in no file.
const MASTER='treelive2.master',masterOf=v=>/^\d+(\.\d)?$/.test(v??'')&&+v<=100?+v:100;
let master=100;try{master=masterOf(localStorage.getItem(MASTER))}catch{}
// The white mask and the outline are for aiming and stay at full light.
const outLevel=white=>black||venueDark?0:white?1:master/100;
function setMaster(){master=masterOf($('master').value);$('masterO').textContent=master+'%'}
$('master').value=master;setMaster();
$('master').oninput=setMaster;
$('master').onchange=()=>{setMaster();try{localStorage.setItem(MASTER,master)}catch{}$('master').blur()};
$('master').title='Double-click to reset';
$('master').ondblclick=()=>{$('master').value=100;$('master').onchange();fillBars()};
const projecting=()=>!!projection&&!projection.closed;
function outputState(){
 const next=treeNext(),left=Math.max(1,Math.ceil(treeSpan()-phrase%treeSpan()));
 return {
  to:lost?'Disconnected':bridge?(syphon?'Syphon':'Preview only'):projecting()?'Projector':'Preview only',
  // Blackout comes before everything.
  what:black?'Blackout':venueDark?mapFault?'Black · no map':'Black · preparing':{program:'Program',draft:'Draft',outline:'Outline',white:'White mask',align:'Dim mask'}[outMode],
  play:paused?'Paused':holding()?'Scenes wait':kitOn()?'Running · '+$('fps').textContent.replace(/[^\d]/g,'')+' fps':!tSeq?'Running':next>-2?'Next in '+dol(left):'Changes wait'
 }
}
function showOutput(){
 // A projector window that was closed, or that its reload has emptied, shows nothing.
 if(projection&&!lost){let gone=true;try{gone=projection.closed||!screenCtx.canvas.isConnected||projection.document!==screenCtx.canvas.ownerDocument}catch{}if(gone)loseOutput('The projector window was closed.')}
 const s=outputState(),low=master<100&&['Program','Draft'].includes(s.what)?'· '+master+'%':'',key=[s.to,s.what,s.play,lost,low].join();if(key===airShown)return;airShown=key;
 $('airTo').textContent=s.to;$('airWhat').textContent=s.what;$('airLevel').textContent=low;$('airLevel').hidden=!low;$('airPlay').textContent=s.play;
 $('air').className='air '+(lost?'bad':s.what!=='Program'||paused?'hold':s.to==='Preview only'?'':'on');
 $('air').title=lost?lost+' Press Reconnect.':s.to==='Syphon'?'Syphon · Tree Live · 1920 × 1080':s.to==='Projector'?'The projector window is open':'Nothing leaves this window yet';
 const b=$(bridge?'syphon':'screen');b.textContent=lost?'Reconnect':bridge?'Syphon':'Projector ↗';b.classList.toggle('active',!lost&&s.to!=='Preview only');b.classList.toggle('lost',!!lost)
}
function loseOutput(why){keysLost();lost=why;projection=null;unanswered=0;say(why+' Press Reconnect.')}

// Blackout is the emergency stop. It also puts the output back on Program and ends the strobe, so that lifting it brings back the program and nothing else. The clock of the show runs on.
// It is kept until it is lifted: a page that crashed and was loaded again must not light up a tree that was dark.
const DARK='treelive.blackout';
// Whether this Blackout turned the strobe off.
let darkStrobe=false;
$('black').onclick=()=>{
 black=!black;try{black?keep.set(DARK,'1'):localStorage.removeItem(DARK)}catch{}active('black',black);$('black').textContent=black?'Restore · B':'Blackout · B';
 darkStrobe=black&&fxs.strobe;
 if(black){setOut('program');strobeHold=false;if(fxs.strobe){fxs.strobe=false;fxShow()}}
 if(black)creDrop();$('strobe').disabled=$('strobeF').disabled=$('strobeArm').disabled=black;showDraft()
};

// One place for the keys of both windows. In Map the arrows and Space belong to the drawing, everywhere else to the show; B is Blackout in both.
function keyDown(e){
 // While Cmd is down macOS tells of no other key that is let go.
 if(e.key==='Meta')creDrop();
 if(nyeStopKey(e))return;
 if(sequencing&&kitOn())kitSeqKey(e);else if(sequencing)seqKey(e);else if(editing&&e.code!=='KeyB')mapKey(e);else shortcut(e)
}
function keyUp(e){if(e.code==='KeyF')strobeHold=false;if(e.code==='Space')space=false;creKeyUp(e)}
// A key that is released while another window has the focus is never heard of. What is being dragged or traced in Map goes back: without its end it would stay moved, with no step to undo.
function keysLost(){strobeHold=space=false;creDrop();strokeDrop();dragDrop();drag=null}
onkeydown=keyDown;onkeyup=keyUp;onblur=keysLost;

if(bridge){
 let stopping=false;
 $('syphon').onclick=()=>{stopping=syphon&&!lost;$('syphon').disabled=true;bridge.postMessage({kind:stopping?'stop':'start'})};
 window.syphonState=(on,msg)=>{
  const was=syphon||!!lost;syphon=on;sending=false;unanswered=0;$('syphon').disabled=false;
  farMaps.clear();farFrom=farNo;if(mapNext)putAir(mapNext);if(on){lost='';sendShapes();sendMap()}else if(stopping){lost='';say(msg)}else if(was)loseOutput(msg);else say(msg);
  stopping=false
 };
 // The app's answer to a frame brings the audio levels along while the output runs, so they need no message of their own.
 window.frameAck=(lo,mid,hi,amp)=>{sending=false;unanswered=0;if(lost===SILENT)lost='';if(lo!==undefined)window.nativeLevels(lo,mid,hi,amp)}
}else $('screen').onclick=()=>{
 projection=window.open('','tripLive','width=960,height=540');if(!projection){say('Allow pop-up windows to use the projector output');return}
 lost='';const d=projection.document;d.title='TRIP · LIVE';d.body.style='background:black;margin:0;overflow:hidden;cursor:none';
 const C=d.createElement('canvas');C.width=W;C.height=H;C.style='width:100vw;height:100vh;object-fit:contain';d.body.replaceChildren(C);
 screenCtx=C.getContext('2d',{alpha:false});C.ondblclick=()=>d.fullscreenElement?d.exitFullscreen():d.documentElement.requestFullscreen();
 projection.onkeydown=keyDown;projection.onkeyup=keyUp;projection.onblur=keysLost;say('Double-click the projector window for full screen.')
};
// The numbers of the maps that were sent since Syphon was switched on, and those maps. The app says when it has unpacked one; the page then goes over to it, and the app with the first frame that names it.
// They go on from the clock, eight a second: a page that was loaded again must not start below what the app has had.
const farMaps=new Map;let farNo=Math.floor((Date.now()-Date.UTC(2026,0))/125),farFrom=farNo;
window.mapReady=n=>{
 const got=farMaps.get(n);if(!got||!mapNext)return;
 // While a mask is dragged each map is late by one: the newest that is there is shown, and the next one after it. One of another mode or project is not.
 if(got.map===mapNext||got.mode===onDraft()&&n>(mapData.no??0)&&got.map.venue===mapNext.venue){const next=mapNext===got.map?null:mapNext;putAir(got.map);mapNext=next}
};
// The app could not read a map. It goes on with the one before, and so does the page.
window.mapRefused=n=>{if(n===undefined||mapNext?.no===n)mapNext=null;say('The output could not read this map and keeps the last good map. Change the map and send it again.')};
const SILENT='Syphon stopped answering.';
// A frame that got no answer in a quarter of a second is given up, so one lost answer cannot stop the output. Eight in a row are a lost output; it is tried on, and one answer ends the alarm.
// The shapes of the creatures go to the app once, before its first map; a frame then brings only the list of what goes where.
const sendShapes=()=>bridge.postMessage({kind:'shapes',data:base64(creatureMesh().data)});
function base64(numbers){const b=new Uint8Array(numbers.buffer,numbers.byteOffset,numbers.byteLength);let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode.apply(null,b.subarray(i,i+32768));return btoa(s)}
function sendFrame(v,now){
 if(!syphon||sending&&now-sentAt<=250)return;
 if(sending&&++unanswered>=8&&!lost)loseOutput(SILENT);
 sending=true;sentAt=now;const P=nyeInto(palmNumbers(mapData,mapData.table,palmWhite,palmStrobe),true);bridge.postMessage({kind:'frame',v,map:mapData.no,...(creThings.length?{plates:base64(creThings)}:{}),...(venue?{venue:mapData.venue??0}:{}),...(P?{palms:base64(P)}:{}),...(P&&castNow?{cast:base64(castNow)}:{})})
}
