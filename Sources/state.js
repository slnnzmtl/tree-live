// The show's own values: tempo, sliders, change and motion of the tree. The show, the settings file and the project read them here; the controls only show them and send in what was chosen, so a number that is half typed never reaches the show.
const vals={auto:'64',order:'all'},valKeys=[...Object.keys(ranges),...Object.keys(choices),'vignette'];
const valOf=(id,v)=>choices[id]?String(v):+v;
// From the control into the show. False for a value that is not one yet.
function take(id){
 const s=$(id),[lo,hi]=ranges[id]||[-1e9,1e9];if(!s||!valKeys.includes(id))return false;
 if(!choices[id]&&(s.value===''||!(+s.value>=lo&&+s.value<=hi)))return false;
 vals[id]=valOf(id,s.value);return true
}
for(const id of valKeys)take(id);
// Before the control's own handler.
for(const type of ['input','change'])document.addEventListener(type,e=>take(e.target.id),true);
const num=id=>id in vals?+vals[id]:+$(id).value;
