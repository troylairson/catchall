// Checks signs/extra.json the same way the TV app does, so a sign the TV would skip fails here first.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..'),ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(root+'/tv/assets/signs.js','utf8')+'\nglobalThis.SIGNER=SIGNER;',ctx);
const f=JSON.parse(fs.readFileSync(root+'/signs/extra.json','utf8'));
test('every new sign can be drawn',()=>{const ids=new Set,titles=new Set;
for(const l of f.lessons){assert(l.title&&l.title.length<=60&&!titles.has(l.title),'lesson title: '+l.title);titles.add(l.title);assert(l.signs.length>0&&l.signs.length<=40,l.title);
for(const s of l.signs){assert.match(s.id,/^[a-z0-9-]{1,40}$/);assert(!ids.has(s.id),'used twice: '+s.id);ids.add(s.id);assert(s.word&&s.word.length<=40,s.id);assert(s.how&&s.how.length<=320,s.id);
ctx.j=JSON.stringify(s.steps);assert(vm.runInContext(`SIGNER.add('x/${s.id}',JSON.parse(j))`,ctx),'bad steps: '+s.id)}}});
test('the TV update is packed from the current files',()=>{const os=require('os'),out=path.join(os.tmpdir(),'tv-update-test.json');require('child_process').execFileSync(process.execPath,[root+'/tv/make-update.js',out]);
assert.strictEqual(fs.readFileSync(root+'/tv-update.json','utf8'),fs.readFileSync(out,'utf8'),'run: node tv/make-update.js')});
