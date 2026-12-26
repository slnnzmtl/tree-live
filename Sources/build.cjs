// Builds Tree-Live.html from page.template.html. Usage: node build.cjs [out-dir]
// /*include:file*/ stands for the file without its last line break, and may be
// used inside included files too. "as json" and "as base64" put the raw file in
// as a JavaScript string or as base64.
const fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,f)),used=new Set();
function include(from,text){
 return text.replace(/\/\*include:(.*?)\*\//g,(marker,what)=>{
  const [,file,as]=/^([\w./-]+?)(?: as (json|base64))?$/.exec(what)||[];
  if(!file)throw Error(from+': cannot read '+marker);
  if(used.has(file))throw Error(from+': '+file+' is included twice');
  used.add(file);
  if(!fs.existsSync(path.join(__dirname,file)))throw Error(from+': there is no '+file);
  if(as==='base64')return read(file).toString('base64');
  if(as==='json')return JSON.stringify(read(file).toString('utf8'));
  return include(file,read(file).toString('utf8').replace(/\n$/,''))
 })
}
const page=include('page.template.html',read('page.template.html').toString('utf8'));
if(page.includes('/*include'))throw Error('an include marker was left in the page');
if(!page.includes('const initial=')||page.match(/<script>/g)?.length!==1)throw Error('page.template.html: one <script> with the mask editor in it is needed');
new Function(page.split('<script>')[1].split('</script>')[0]);
fs.writeFileSync(path.join(process.argv[2]||path.join(__dirname,'../../outputs'),'Tree-Live.html'),page);
