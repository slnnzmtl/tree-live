// Projects as documents of the Mac app. The app knows which file each project belongs to, by project id; the page knows what is in it.
// The app's File menu.
window.menuCommand=what=>{
 if(what==='new'){if($('newPanel').hidden)$('projNew').click()}
 else if(what==='save'||what==='saveAs'){closePanels();saveProject(what==='saveAs')}
};
// A file from the app: a double-click in the Finder, or its open panel. The project's id goes back, so that Save writes into this file.
window.openDocument=async(text,name,doc)=>{
 closePanels();
 try{if(typeof text!=='string')throw Error('“'+name+'” could not be read.');if(await openText(text,name)==='project')bridge.postMessage({kind:'opened',id:proj.id,doc})}catch(e){say(e.message)}
};
// Before quitting: is anything not in the project's file, and is it at least kept on this Mac?
window.quitState=()=>{document.activeElement?.blur();penStop();autosave();return {name:proj.name,dirty:unfiled,fault:blocked}};
window.saveForQuit=async()=>{let sent;try{sent=await saveProject(false)}catch(e){say(e.message)}if(!sent)bridge.postMessage({kind:'staying'})};
if(bridge)$('openFile').onclick=e=>{e.preventDefault();closePanels();bridge.postMessage({kind:'open'})};
