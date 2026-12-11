// Controlled development preview only, NOT a protected commercial release.
// Only intentionally reviewed browser files may leave the repository.
import assert from "node:assert/strict";
import {copyFile, lstat, mkdir, realpath, readFile} from "node:fs/promises";
import {constants} from "node:fs";
import {dirname, isAbsolute, relative, resolve, sep} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import * as vm from "node:vm";
import {WORKSPACE_CATALOG} from "../backend/launch-capability-catalog.js";

const root=await realpath(fileURLToPath(new URL("../",import.meta.url)));
const files=Object.freeze([
  ...WORKSPACE_CATALOG.map(x=>x.route),
  "circuit-engine.js",
  "diagnostic-intake.css",
  "mobile-ergonomics.css",
  "vehicle-architecture.css",
  "ironknuckle-logo.jpeg",
  "logo.png",
  "assets/case-vault-emblem.svg",
  "assets/chassis-lab-emblem.svg",
  "assets/dcc-emblem.svg",
  "assets/learning-emblem.svg",
  "assets/academy-electrical.svg",
  "assets/academy-engine.svg",
  "assets/academy-turbo-cutaway.svg",
  "assets/academy-aftertreatment.svg",
  "assets/academy-transmission.svg",
  "assets/academy-differential.svg",
  "assets/academy-network.svg",
  "assets/academy-truck.svg",
  "css/academy-dashboard.css",
  "assets/technical-library-emblem.svg",
  "assets/wiringhound-emblem.svg",
  "css/academy-workspace.css",
  "css/forged-workspace.css",
  "css/mobile-workspace.css",
  "css/precision-test-layout.css",
  "data/fault-catalog.json",
  "data/fault-overrides.json",
  "data/j1939-spn-reference.json",
  "data/obd2-standard-codes.json",
  "data/oem-fault-catalog.json",
  "data/public-oem-document-registry.json",
  "data/standard-fmi-reference.json",
  "js/academy-differential-3d.js",
  "js/academy-electrical.js",
  "js/academy-navigation.js",
  "js/academy-paths.js",
  "js/academy-activities.js",
  "js/academy-multi-fault.js",
  "js/academy-live-data.js",
  "js/academy-component-visuals.js",
  "js/academy-progress.js",
  "js/academy-course-home.js",
  "js/academy-system-explorer.js",
  "js/app.js",
  "js/bulletin-intelligence.js",
  "js/case-history-integrity.js",
  "js/case-schema.js",
  "js/cloud-vault.js",
  "js/contextual-training.js",
  "js/database.js",
  "js/dcc-fault-queue.js",
  "js/dcc-step-bulletins.js",
  "js/dcc-workspace.js",
  "js/diagnostic-brain.js",
  "js/diagnostic-complaint-engine.js",
  "js/diagnostic-engine.js",
  "js/diagnostic-handoff.js",
  "js/diagnostic-presentation.js",
  "js/diagnostic-similar-cases.js",
  "js/diagnostic-unexpected-shutdown.js",
  "js/diesel-combustion-audio.js",
  "js/electrical-measurement-evidence.js",
  "js/electrical-network.js",
  "js/electrical-retest-evidence.js",
  "js/engine-cycle.js",
  "js/expanded-training-view.js",
  "js/fault-evidence-scope.js",
  "js/fault-guidance-routing.js",
  "js/fault-interpreter.js",
  "js/fault-report-importer.js",
  "js/fault-studio.js",
  "js/fault-submissions.js",
  "js/focused-electrical-handoff.js",
  "js/fuel-isolation-guidance.js",
  "js/guided-test-library.js",
  "js/html-escape.js",
  "js/learning-profiles.js",
  "js/local-case-history.js",
  "js/mack-functional-fault-guidance.js",
  "js/mack-measurement-profiles.js",
  "js/oem-fault-guidance.js",
  "js/recorded-vehicle-markup.js",
  "js/supabase-client.js",
  "js/technical-library-workspace.js",
  "js/touch-probes.js",
  "js/vehicle-architecture-panel.js",
  "js/vehicle-context.js",
  "js/vehicle-identity-ui.js",
  "js/vehicle-intake-prefill.js",
  "js/vehicle-platform-registry.js",
  "js/wiringhound-complaint-engine.js",
  "js/wiringhound-decision-engine.js",
  "js/wiringhound-workspace.js",
]);
// Check the same explicit deployment manifest, rather than maintaining a second
// list of required dependencies. Parse static module imports without executing
// browser code; remote and import-map/bare specifiers are outside this check.
async function verifyPreviewModules(){
  assert.equal(typeof vm.SourceTextModule,"function","Run --check with node --experimental-vm-modules");
  const included=new Set(files),visited=new Set();
  function localDependency(specifier,owner,{scriptSrc=false}={}){
    if(/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(specifier))return null;
    if(!scriptSrc&&!/^(?:\.{1,2}\/|\/)/.test(specifier))return null;
    const url=specifier.startsWith("/")?new URL("."+specifier,pathToFileURL(root+sep)):new URL(specifier,pathToFileURL(resolve(root,owner)));
    const path=relative(root,fileURLToPath(url));
    assert.ok(included.has(path),"Preview dependency missing from explicit manifest: "+path+" (imported by "+owner+")");
    return path;
  }
  async function checkSource(source,owner){
    const parsed=new vm.SourceTextModule(source,{identifier:owner});
    const requests=parsed.moduleRequests?.map(request=>request.specifier)||parsed.dependencySpecifiers;
    for(const specifier of requests){
      const path=localDependency(specifier,owner);
      if(path&&/\.(?:m?js)$/i.test(path))await visitModule(path);
    }
  }
  async function visitModule(path){
    if(visited.has(path))return;
    visited.add(path);
    await checkSource(await readFile(resolve(root,path),"utf8"),path);
  }
  // A missing packaged import must fail even if the source exists in the repo.
  assert.throws(()=>localDependency("./__missing_preview_fixture__.js","js/dcc-workspace.js"),/Preview dependency missing from explicit manifest/);
  for(const file of files.filter(path=>/\.html$/i.test(path))){
    const html=await readFile(resolve(root,file),"utf8");
    for(const [,attributes,source] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){
      const src=attributes.match(/\bsrc\s*=\s*(["'])(.*?)\1/i)?.[2];
      const type=attributes.match(/\btype\s*=\s*(["'])(.*?)\1/i)?.[2]?.toLowerCase();
      if(src){
        const path=localDependency(src,file,{scriptSrc:true});
        if(path&&type==="module")await visitModule(path);
      }else if(type==="module"&&source.trim())await checkSource(source,file);
    }
  }
  console.log("Preview static module dependency check passed ("+visited.size+" reachable modules).");
}

const target=process.argv[2];
if(target==="--check"){
  await verifyPreviewModules();
}else{

assert.ok(target && isAbsolute(target), "Provide an absolute path to a NEW preview directory outside the repository");
const parent=await realpath(dirname(resolve(target)));
const out=resolve(parent,resolve(target).split(sep).pop());
assert.ok(out!==root&&!out.startsWith(root+sep),"Preview must be outside the source repository");
assert.equal(new Set(files).size,files.length,"Duplicate preview files");
for (const file of files) {
  assert.match(file,/^(?:[a-z0-9._-]+\/)*[a-z0-9._-]+$/i,"Unsafe preview path");
  const source=resolve(root,file);
  assert.equal(relative(root,source),file,"Unexpected source path");
  assert.ok((await lstat(source)).isFile(),"Not a regular file: "+file);
  assert.equal(await realpath(source),source,"Symlink not permitted: "+file);
}
// Exclusive creation; never delete or overwrite a user directory.
await mkdir(out);
for (const file of files) {
  const dest=resolve(out,file);
  await mkdir(dirname(dest),{recursive:true});
  await copyFile(resolve(root,file),dest,constants.COPYFILE_EXCL);
}
console.log("Prepared "+files.length+" explicitly listed preview files outside the repository.");

}
