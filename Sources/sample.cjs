// Writes the Tripfoundation sample as a project file. Usage: node sample.cjs <file.treelive>
const fs=require('fs'),path=require('path'),read=(f,as='utf8')=>fs.readFileSync(path.join(__dirname,f),as);
const {newProject,importLegacyMask,upgradeProject}=new Function(['paths.js','lists.js','objects/table.js','project.js'].map(f=>read(f)).join('\n')+';return {newProject,importLegacyMask,upgradeProject}')();
// One fixed id, so that every build writes the same file.
const p={...importLegacyMask(JSON.parse(read('geometry.json')),newProject('Tripfoundation')),id:'tripfoundation-sample',photo:read('ref.jpg','base64')};
fs.writeFileSync(process.argv[2],JSON.stringify(upgradeProject(p)));
