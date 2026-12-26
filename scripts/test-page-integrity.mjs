import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Script } from "node:vm";
import {WORKSPACE_CATALOG} from "../backend/launch-capability-catalog.js";
import {WORKSPACE_GROUPS} from "../js/workspace-navigator.js";
import {SPEC_CATEGORIES,recordCategories,filterSpecRecords} from "../js/oem-spec-categories.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const temp = await mkdtemp(join(tmpdir(), "ironknuckle-page-check-"));
let htmlCount = 0;
let inlineScriptCount = 0;
let sourceFileCount = 0;

try {
  // Validate the exact controlled-preview import graph in the fast quality gate.
  // Browser acceptance remains a separate required check.
  const preview=spawnSync(process.execPath,["--experimental-vm-modules",join(root,"scripts/build-hosting-preview.mjs"),"--check"],{encoding:"utf8"});
  assert.equal(preview.status,0,"Preview dependency integrity failed:\n"+preview.stdout+preview.stderr);
  console.log(preview.stdout.trim());
  // Parse every shipped JavaScript source file, including test and helper scripts.
  for (const directory of [root, join(root, "js"), join(root, "scripts")]) {
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || ![".js", ".mjs"].includes(extname(entry.name))) continue;
      const file = join(directory, entry.name);
      const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
      assert.equal(result.status, 0,
        "JavaScript syntax failed in " + file + "\n" + result.stderr + result.stdout);
      sourceFileCount++;
    }
  }

  const rootEntries = await readdir(root, { withFileTypes: true });
  const htmlFiles = rootEntries
    .filter(entry => entry.isFile() && extname(entry.name).toLowerCase() === ".html")
    .map(entry => join(root, entry.name));
  assert.ok(htmlFiles.length > 0, "Expected shipped HTML pages to validate");

  for (const file of htmlFiles) {
    const html = await readFile(file, "utf8");
    htmlCount++;
    const tags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];

    for (let index = 0; index < tags.length; index++) {
      const [, attributes, source] = tags[index];
      const src = attributes.match(/\bsrc\s*=\s*(["'])(.*?)\1/i);
      if (src) {
        const value = src[2].trim();
        if (!/^(?:[a-z]+:)?\/\//i.test(value) && !value.startsWith("data:")) {
          const localUrl = new URL(value, pathToFileURL(file));
          if (localUrl.protocol === "file:") {
            const localPath = fileURLToPath(localUrl);
            try { await stat(localPath); }
            catch { assert.fail("Missing local script " + value + " referenced by " + file); }
          }
        }
        continue;
      }

      if (!source.trim()) continue;
      const typeMatch = attributes.match(/\btype\s*=\s*(["'])(.*?)\1/i);
      const type = (typeMatch?.[2] || "").toLowerCase();
      if (type && !["text/javascript", "application/javascript", "text/ecmascript",
        "application/ecmascript", "module"].includes(type)) continue;

      const label = file + " inline script #" + (index + 1);
      if (type === "module") {
        const moduleFile = join(temp, "inline-" + inlineScriptCount + ".mjs");
        await writeFile(moduleFile, source, "utf8");
        const result = spawnSync(process.execPath, ["--check", moduleFile], { encoding: "utf8" });
        assert.equal(result.status, 0, "JavaScript syntax failed in " + label + "\n" + result.stderr);
      } else {
        assert.doesNotThrow(() => new Script(source, { filename: label }), label + " must parse");
      }
      inlineScriptCount++;
    }
  }

  // OEM Specs uses the existing records; categories are browse lenses, not approval.
  assert.deepEqual(SPEC_CATEGORIES.map(c=>c.id),["mechanical","electrical","diagnostic","programming","configuration"]);
  const samples=[
   {measurement_name:"Cylinder head bolt torque",system:"Engine",manufacturer:"Mack",vehicle_model:"Anthem",model_year:"2019",status:"approved"},
   {measurement_name:"Solenoid resistance",system:"Fuel supply pressure",manufacturer:"Volvo",vehicle_model:"VN (4)",status:"candidate"},
   {measurement_name:"Idle shutdown configuration",system:"Accessory kit",manufacturer:"Volvo",vehicle_model:"VN (4)",status:"candidate"},
   {measurement_name:"Controller identity",system:"Vehicle",manufacturer:"Volvo",status:"reviewed"},
   {measurement_name:"Unclassified item",status:"candidate"}
  ];
  assert.deepEqual(recordCategories(samples[1]),["electrical","diagnostic"]);
  assert.deepEqual(filterSpecRecords(samples,{category:"programming"}),[samples[2]]);
  assert.deepEqual(filterSpecRecords(samples,{category:"uncategorized"}),[samples[4]]);
  assert.deepEqual(filterSpecRecords(samples,{category:"configuration",vehicle:{manufacturer:"Volvo",vehicle_model:"VN (4)"}}),[]);
  assert.deepEqual(filterSpecRecords(samples,{status:"approved",vehicle:{manufacturer:"mack",model_year:"2019"}}),[samples[0]]);
  assert.deepEqual(filterSpecRecords(samples,{category:"electrical",status:"candidate",vehicle:{manufacturer:"Volvo"}}),[samples[1]]);
  const specs=await readFile(join(root,"oem-specification-assistant.html"),"utf8");
  assert.match(specs,/id="specCategories"/);assert.match(specs,/id="recordVehicleMatch"/);
  assert.match(specs,/oem_specification_records/);assert.match(specs,/id="authPanel"/);
  assert.match(specs,/id="saveCandidate"/);assert.match(specs,/id="saveApproved"/);
  const homeSpecs=await readFile(join(root,"index.html"),"utf8");
  assert.equal((homeSpecs.match(/href="\.\/oem-specification-assistant\.html"/g)||[]).length,1);
  // Every current workspace is reachable through one shared route registry.
  const navigationRoutes=WORKSPACE_GROUPS.flatMap(group=>group.items.map(item=>item[0]));
  const canonicalRoutes=WORKSPACE_CATALOG.filter(item=>item.kind!=="legacy-redirect").map(item=>item.route);
  assert.equal(new Set(navigationRoutes).size,navigationRoutes.length,"Duplicate site navigation routes");
  assert.deepEqual([...navigationRoutes].sort(),[...canonicalRoutes].sort());
  for(const route of canonicalRoutes){
    const page=await readFile(join(root,route),"utf8");
    const expected=route==="index.html"?1:2;
    assert.equal(page.split('src="./js/workspace-navigator.js"').length,expected,"Site navigator module (homepage excluded): "+route);
    assert.equal(page.split('href="./css/workspace-navigator.css"').length,expected,"Site navigator stylesheet (homepage excluded): "+route);
  }
  // Production navigation no longer uses the retired disclosure menu.
  // Archived snapshots are retained but must not become runtime dependencies.
  const runtimeSources = [...htmlFiles];
  for (const directory of [root, join(root, "js"), join(root, "css")]) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (entry.isFile() && [".js", ".mjs", ".css"].includes(extname(entry.name))) {
        runtimeSources.push(join(directory, entry.name));
      }
    }
  }
  for (const file of runtimeSources) {
    const source = await readFile(file, "utf8");
    assert.doesNotMatch(source, /\bik-nav-(?:menu|links)\b/, "Retired navigation selector in " + file);
    assert.doesNotMatch(source, /(?:^|["'\x60(\s])(?:\.\.?\/|\/)*backups\//m,
      "Production source references archived backup directory: " + file);
  }
  const forgedCss = await readFile(join(root, "css/forged-workspace.css"), "utf8");
  assert.match(forgedCss, /\.ik-forged-header :is\(a,summary\):focus-visible\{outline:3px solid #ffb34d;outline-offset:3px\}/,
    "Shared keyboard focus indicator must remain available for links and summaries");

  // Keep the Diagnostic Command Center transparent about the evidence behind its recommendations.
  const diagnosticsHtml = await readFile(join(root, "diagnostics.html"), "utf8");
  const dccController = await readFile(join(root,"js","dcc-workspace.js"), "utf8");
  // Premium DCC is a presentation layer, not a second diagnostic engine.
  const dccPremiumCss=await readFile(join(root,"css/dcc-command-center.css"),"utf8");
  assert.match(diagnosticsHtml,/class="hero dcc-hero"/);
  assert.match(diagnosticsHtml,/href="\.\/css\/dcc-command-center\.css"/);
  assert.match(diagnosticsHtml,/href="#dccFaults"/);
  for(const id of ["year","make","engineMake","engine","vin","emissions","workflow","complaint","intakeFaultCodes","start","openWiring","resumePanel","resumeLast","cloudState","work"]){
    assert.equal(diagnosticsHtml.split('id="'+id+'"').length,2,"DCC must retain exactly one "+id);
  }
  assert.match(diagnosticsHtml, /id="vin" maxlength="6"/);
  assert.match(diagnosticsHtml,/id="dccVinGroup"/);
  assert.match(diagnosticsHtml,/class="dcc-architecture"/);
  assert.match(dccController,/mountDccIntake\(\)/);
  const dccIntakeNav=await readFile(join(root,"js/dcc-intake-navigation.js"),"utf8");
  assert.match(dccIntakeNav,/vehicle\.hidden=isFaults;faults\.hidden=!isFaults/);
  assert.match(dccPremiumCss,/aria-current="step"/);
  assert.match(dccPremiumCss,/\.ik-guided\.case-active \.dcc-hero[^}]*display:none/);
  assert.match(dccPremiumCss,/\.dcc-hero-art\{[^}]*pointer-events:none/);
  const dccArt=await readFile(join(root,"assets/dcc-branded-hero.webp"));
  assert.equal(dccArt.subarray(0,4).toString(),"RIFF");
  assert.equal(dccArt.subarray(8,12).toString(),"WEBP");
  assert.ok(dccArt.length<=200000,"Branded hero must stay within its image budget");
  assert.match(dccPremiumCss,/@media\(max-width:680px\)\{[^]*?dcc-branded-hero\.webp/);
  assert.match(dccPremiumCss,/\.dcc-start-link\{grid-row:6;justify-self:stretch;width:100%;margin-top:8px;min-height:44px\}/);
  assert.match(dccPremiumCss,/background-size:100% 100%,contain/);
  assert.match(diagnosticsHtml,/src="\.\/assets\/dcc-machined-wordmark\.svg"/);
  assert.match(dccPremiumCss,/url\("\.\.\/assets\/dcc-system-art-hd\.webp"\)/);
  assert.equal((diagnosticsHtml.match(/class="dcc-system-art"/g)||[]).length,4);
  assert.match(diagnosticsHtml,/id="dccVinAlternatives"/);
  const dccComponents=await readFile(join(root,"assets/dcc-system-art-hd.webp"));
  assert.equal(dccComponents.subarray(0,4).toString(),"RIFF");
  assert.equal(dccComponents.subarray(8,12).toString(),"WEBP");
  assert.ok(dccComponents.length<=120000,"System artwork must stay within its image budget");
  assert.match(dccPremiumCss,/\.dcc-system-art\{[^}]*aspect-ratio:336\/160/);
  const diagnostics = diagnosticsHtml + "\n" + dccController;
  assert.equal(diagnosticsHtml.split('src="./js/dcc-workspace.js"').length,2);
  assert.match(diagnosticsHtml, /<script type="module" src="\.\/js\/dcc-workspace\.js"><\/script>/);
  assert.ok(diagnosticsHtml.indexOf('src="./js/dcc-workspace.js"') < diagnosticsHtml.indexOf('src="./js/cloud-vault.js"'), "DCC initialization must precede cloud vault");
  assert.doesNotMatch(dccController,/from "\.\/js\//,"DCC module imports must resolve relative to js directory");
  assert.match(diagnostics, /recommendation\.explanation\|\|recommendation\.reason/,
    "Diagnostic Command Center must display the shared brain's evidence-based explanation");
  const sharedPresentation = await readFile(join(root,"js","diagnostic-presentation.js"),"utf8");
  assert.match(dccController,/renderRecommendationEvidence\(recommendation,"dcc"\)/);
  assert.match(sharedPresentation,/FINDINGS USED IN THIS DECISION/);
  assert.match(sharedPresentation,/item\.testPoints&&"Test points: "/);
  assert.match(sharedPresentation,/item\.actual&&"Measured: "/);
  assert.match(sharedPresentation,/item\.condition&&"Condition: "/);
  assert.match(sharedPresentation,/not independently validated measurements/);


  // Fault codes entered on the intake form must be seeded into the first step of the new case.
  assert.match(diagnostics, /const intakeCodes=plan\.codes/);
  assert.match(diagnostics, /startRecommendedFault/);
  assert.match(diagnostics, /launchFaultGuidanceFor\(row\.stepId,row\.index\)/);
  assert.match(diagnostics, /active\.entries\[firstStep\.id\]=\{choice:"",measurements:\{\},notes:"Fault codes entered during investigation intake\."/);
  assert.match(diagnostics, /faultCodes:plan\.ranked\.map\(row=>\(\{id:/);
  assert.match(diagnostics, /\.\.\.row\.fault,source:"intake"/);
  assert.match(diagnostics, /intakeRowKey\(\{code:row\.code,controller:fields\.controller\}\)/);
  assert.match(diagnostics, /plan\.ranked\.findIndex\(x=>x\.intakeKey===directKey\)/);

  // Both diagnostic intake forms must share manufacturer-filtered engine options.
  const vehicleIdentity = await readFile(join(root, "js/vehicle-identity-ui.js"), "utf8");
  assert.match(vehicleIdentity, /function modelsForManufacturer\(value\)/,
    "Engine model suggestions must be filtered by the selected engine manufacturer");
  assert.match(vehicleIdentity, /engineManufacturerAliases/,
    "Common engine manufacturer aliases must resolve to the correct engine family");
  assert.match(vehicleIdentity, /refreshEngineModels\(\{clearInvalid:true\}\)/,
    "Changing engine manufacturer must clear a model that belongs to another manufacturer");
  assert.match(vehicleIdentity, /Select engine manufacturer first/,
    "Engine model intake must prompt for manufacturer before suggesting models");
  const vehiclePrefill = await readFile(join(root, "js/vehicle-intake-prefill.js"), "utf8");
  assert.match(vehiclePrefill, /ironknuckle\.vehicle-intake\.last\.v1/,
    "DCC and WiringHound must share one local vehicle profile");
  assert.match(vehiclePrefill, /function latestSavedCase\(\)/,
    "Vehicle intake must be able to recover identity from saved diagnostic cases");
  assert.match(vehiclePrefill, /function fromQuery\(\)/,
    "Vehicle details passed between workspaces must be restored from the URL");
  assert.match(vehiclePrefill, /field\.dispatchEvent\(new Event\("input"/,
    "Prefilled values must refresh dependent engine suggestions and identity validation");
  assert.match(diagnostics, /applyVehiclePrefill\(\)/);
  assert.match(diagnostics, /rememberVehiclePrefill\(\)/);
  assert.match(diagnostics, /vehiclePrefillStatus/);
  assert.match(diagnostics, /clearVehiclePrefill/);
  const wiringPage = await readFile(join(root, "wiringhound.html"), "utf8");
  assert.match(wiringPage, /<section class="hero ik-hound-hero"><div class="ik-hound-copy">/);
  assert.match(wiringPage, /<span class="ik-flagship-emblem ik-hound-emblem" aria-hidden="true"><img src="\.\/hound\.png" alt=""/);
  assert.match(wiringPage, /\.ik-forged-header \+ \.ik-hound-hero\{[^}]*grid-template-columns:minmax\(0,1fr\) minmax\(0,clamp\(190px,24vw,290px\)\)/);
  assert.match(wiringPage, /\.ik-hound-hero::before\{content:none\}/);
  assert.match(wiringPage, /\.wh-mobile-art\{[^}]*aspect-ratio:1[^}]*object-fit:contain[^}]*pointer-events:none/);
  assert.match(wiringPage, /\.ik-guided\.case-active \.ik-hound-hero\{display:none\}/);
  assert.match(wiringPage, /class="wh-mobile-art" src="\.\/hound\.png"/);
  assert.match(wiringPage, /class="wh-mobile-start" href="#whVehicle"/);
  assert.doesNotMatch(wiringPage,/FIELD WORKFLOW \/\/ BETA/);
  assert.match(wiringPage,/<footer>[\s\S]*?class="notice wh-beta-notice"[\s\S]*?<\/footer>/);
  assert.match(wiringPage,/\.ik-forged-header \+ \.ik-hound-hero\{[^}]*padding:14px 12px 14px/);
  assert.match(wiringPage,/\.wh-mobile-start\{[^}]*justify-self:stretch;width:100%/);
  assert.match(wiringPage, /@media\(max-width:680px\)\{[^]*?\.wh-mobile-art\{[^}]*object-fit:contain/);
  const houndImage=await readFile(join(root,"hound.png"));
  assert.equal(houndImage.subarray(0,8).toString("hex"),"89504e470d0a1a0a","Hound branding must resolve to the original PNG");

  assert.match(wiringPage, /vehiclePrefillStatus/,
    "WiringHound must explain when vehicle details were prefilled");
  assert.match(wiringPage, /clearVehiclePrefill/,
    "WiringHound must let technicians clear a prefilled vehicle");
  const wiringWorkspace = await readFile(join(root, "js/wiringhound-workspace.js"), "utf8");
  assert.match(wiringWorkspace,/mountDccIntake\("wh"\)/);
  for(const id of ["whVehicle","whFaults","whVinGroup","whVinAlternatives","startCase","complaint","workflowSelect","resumePanel","resumeLast","cloudState","similarPanel"]){assert.equal(wiringPage.split('id="'+id+'"').length,2,"Single WiringHound "+id);}
  assert.match(wiringPage,/src="\.\/hound\.png"/);
  assert.match(wiringWorkspace,/renderRecommendationEvidence\(d,"wiringhound"\)/);
  assert.match(wiringWorkspace, /applyVehiclePrefill\(\)/,
    "WiringHound must restore shared vehicle details on intake");
  assert.match(wiringWorkspace, /rememberVehiclePrefill\(\)/,
    "WiringHound must remember vehicle details for the next case");
  assert.match(wiringWorkspace, /bindVehicleIdentity\(\)/,
    "WiringHound must initialize the shared vehicle and engine selectors");
  assert.match(diagnostics, /bindVehicleIdentity\(\)/,
    "DCC must initialize the same shared vehicle and engine selectors");

  // The DCC must connect fault intake, source discovery and actionable test guidance.
  assert.match(diagnostics, /function currentGuidedFault\(\)/,
    "DCC must resolve the active fault while a fault-specific path is open");
  assert.match(diagnostics, /searchPublicBulletinsForActiveFault\(\)/,
    "DCC must automatically search public sources when a fault path launches");
  assert.match(diagnostics, /faultResearchMarkup\(\)/,
    "DCC must display source matches inside the active fault diagnosis");
  assert.match(diagnostics, /CODE-SPECIFIC OEM REFERENCE/,
    "DCC must distinguish a code-specific OEM reference from general search results");
  assert.match(diagnostics, /POSSIBLE SOURCE MATCH — NOT YET VERIFIED/,
    "DCC must label public search results as unverified leads");
  assert.match(diagnostics, /WHAT TO CHECK \/ MEASURE/,
    "DCC must surface the concrete check/test target from each diagnostic step");
  assert.match(diagnostics, /WHERE \/ HOW TO CHECK/,
    "DCC must surface the method/location guidance from each diagnostic step");
  const dccWorkflowEngineText = await readFile(join(root, "js/diagnostic-engine.js"), "utf8");
  const celStart = dccWorkflowEngineText.indexOf("check_engine_light:");
  const celWorkflowText = dccWorkflowEngineText.slice(celStart, dccWorkflowEngineText.indexOf("\n};", celStart));
  assert.match(celWorkflowText, /id:"complaint"[\s\S]*?test:/);
  assert.match(celWorkflowText, /id:"prioritize"[\s\S]*?prompt:/);
  assert.match(celWorkflowText, /id:"verify"[\s\S]*?terminal:true/);
  assert.match(diagnostics, /active\.workflowId==="check_engine_light"&&step\.id==="complaint"\)\{renderWork\(\);return\}/,
    "The CEL intake must allow all scan codes to be attached before opening one code-specific path");
  assert.match(diagnostics, /data-diagnose-fault/,
    "Each attached CEL fault must remain individually openable for guided diagnostics");
  const {parseFaultIntake}=await import(pathToFileURL(join(root,"js/dcc-fault-queue.js")).href);
  assert.deepEqual(parseFaultIntake("P20EE00;P204713, P040100\nSPN 639 FMI 2").codes,["P20EE00","P204713","P040100","SPN 639 FMI 2"],"Intake must recognize multiple codes and preserve SPN/FMI identity");
  const routingText=await readFile(join(root,"js/fault-guidance-routing.js"),"utf8");
  assert.ok(routingText.includes("SPN\\s*63[89]"),"Canonical SPN classification must accept whitespace before 638/639");
  assert.match(diagnostics,/routing\.system==="network"/,"DCC must use the canonical network classification");
  const complaintTriageWorkflowText = dccWorkflowEngineText.slice(dccWorkflowEngineText.indexOf("complaint_triage:"), dccWorkflowEngineText.indexOf("j1939_dropout:"));
  assert.match(complaintTriageWorkflowText, /id:"complaint_baseline"[\s\S]*?test:/);
  assert.match(complaintTriageWorkflowText, /id:"controller_scan"[\s\S]*?prompt:/);
  assert.match(complaintTriageWorkflowText, /id:"triage_verify"[\s\S]*?terminal:true/);
  const enginePowerLossWorkflowText = dccWorkflowEngineText.slice(dccWorkflowEngineText.indexOf("engine_power_loss:"), dccWorkflowEngineText.indexOf("aftertreatment_fault:"));
  assert.match(enginePowerLossWorkflowText, /id:"airfuel"[\s\S]*?test:/);
  assert.match(enginePowerLossWorkflowText, /id:"exhaust"[\s\S]*?prompt:/);
  assert.match(enginePowerLossWorkflowText, /id:"verify"[\s\S]*?terminal:true/);
  const aftertreatmentWorkflowText = dccWorkflowEngineText.slice(dccWorkflowEngineText.indexOf("aftertreatment_fault:"), dccWorkflowEngineText.indexOf("drivetrain_fault:"));
  const drivetrainWorkflowText = dccWorkflowEngineText.slice(dccWorkflowEngineText.indexOf("drivetrain_fault:"), dccWorkflowEngineText.indexOf("light_inop:"));
  assert.match(drivetrainWorkflowText, /id:"data"[\s\S]*?test:/);
  assert.match(drivetrainWorkflowText, /id:"inspection"[\s\S]*?prompt:/);
  assert.match(drivetrainWorkflowText, /id:"verify"[\s\S]*?terminal:true/);
  assert.match(aftertreatmentWorkflowText, /id:"codes"[\s\S]*?test:/);
  assert.match(aftertreatmentWorkflowText, /id:"data"[\s\S]*?prompt:/);
  assert.match(aftertreatmentWorkflowText, /id:"verify"[\s\S]*?terminal:true/);
  const crankWorkflowText = dccWorkflowEngineText.slice(dccWorkflowEngineText.indexOf("crank_no_start:"), dccWorkflowEngineText.indexOf("engine_power_loss:"));
  assert.match(crankWorkflowText, /id:"codes"[\s\S]*?test:/);
  assert.match(crankWorkflowText, /id:"fuel_isolation"[\s\S]*?optional:true/);
  assert.match(crankWorkflowText, /id:"fuel_retest"[\s\S]*?optional:true/);
  assert.match(crankWorkflowText, /id:"verify"[\s\S]*?terminal:true/);
  assert.doesNotMatch(diagnostics, /FIND PUBLIC OEM BULLETINS/,
    "Public source discovery must not remain buried in the fault-entry accordion");
  const celWorkflow = dccWorkflowEngineText.slice(dccWorkflowEngineText.indexOf("check_engine_light:"), dccWorkflowEngineText.indexOf("\n  }", dccWorkflowEngineText.indexOf("check_engine_light:")));
  assert.match(celWorkflow, /Verify the Check Engine Light and attach fault codes/,
    "Check Engine Light workflow must begin by verifying the lamp and capturing faults");
  assert.match(celWorkflow, /add or import every relevant .*fault code/i,
    "First Check Engine Light step must direct technicians to attach or import fault codes");
  assert.doesNotMatch(celWorkflow, /id:"codes",title:"Retrieve and document fault codes"/,
    "Check Engine Light workflow must not repeat fault retrieval as a separate second step");
  assert.match(diagnostics, /active\.workflowId==="check_engine_light"&&step\.id==="complaint"\?"open":""/,
    "Fault code capture panel must open automatically on the first Check Engine Light step");

  // P016F00 must progress from a proven low-side pass to commanded-vs-actual rail pressure.
  const faultRouting = await readFile(join(root, "js/fault-guidance-routing.js"), "utf8");
  assert.match(faultRouting, /export function getP016F00Guidance/);
  assert.match(faultRouting, /Verify low-side fuel supply pressure/);
  assert.match(faultRouting, /compare commanded vs. actual rail pressure/i);
  assert.match(faultRouting, /Never loosen a high-pressure line/);
  assert.match(diagnostics, /secondChoices=\["Supply pressure below OEM specification"/, "Fuel supply fault intake must retain its own first-step choices");
  assert.match(diagnostics, /choices:secondChoices\|\|\[/, "Fuel supply follow-up choices must not overwrite the first step");
  const procedureSelection=await readFile(join(root,"js/fault-procedure-selection.js"),"utf8");
  assert.match(diagnostics,/resolveExistingFaultGuidance\(fault,active\)/,"New fault launches use the shared selector");
  assert.match(diagnostics,/resolveExistingFaultGuidance\(fault,session\)/,"Restored fault paths use the same selector");
  assert.match(procedureSelection,/getP016F00Guidance\(fault,record\)/,"Mack P016F00 retains its staged fuel-pressure workflow");
  const diagnosticBrain = await readFile(join(root, "js/diagnostic-brain.js"), "utf8");
  assert.match(diagnosticBrain, /step\.id==="p016f_low_side"/);
  assert.match(diagnosticBrain, /low-side pressure meets oem specification under the fault conditions/i,
    "A verified low-side pass must advance to high-side rail-pressure testing");
  assert.match(diagnosticBrain, /step\.id==="p016f_high_side"/,
    "High-side commanded-versus-actual rail pressure must have explicit outcome branches");
  assert.match(faultRouting, /id: "p016f_low_side_isolate"/,
    "A failed low-side pressure test must lead to a dedicated isolation stage");
  assert.match(faultRouting, /id: "p016f_low_side_retest"/,
    "A corrected low-side fault must be retested before high-side diagnosis");
  assert.match(diagnosticBrain, /step\.id==="p016f_low_side_isolate"/);
  assert.match(diagnosticBrain, /step\.id==="p016f_low_side_retest"/);
  assert.match(diagnosticBrain, /return go\(steps\.find\(item=>item\.id==="p016f_high_side"\)/,
    "A proven low-side pass must route directly to high-side rail-pressure testing");
  assert.match(diagnostics, /const evidence=procedureSourceEvidence\(flow\)/,
    "Fault research must use the shared procedure evidence classifier");
  assert.match(procedureSelection, /Array\.isArray\(flow\.relatedSources\)\?flow\.relatedSources:\[\]/,
    "The evidence classifier must collect related procedure references from the selected flow");
  assert.match(diagnostics, /evidence\.related\.map\(source=>/,
    "All valid related OEM references must be rendered in the fault research panel");
  assert.match(diagnostics, /Open broader web search/,
    "A zero-result public index search must provide a broader search fallback");

  // DCC engine low-power and WiringHound whole-vehicle power loss must use distinct workflow IDs.
  const dccComplaintEngineText = await readFile(join(root, "js/diagnostic-complaint-engine.js"), "utf8");
  assert.match(dccWorkflowEngineText, /engine_power_loss:\s*\{/);
  assert.match(dccComplaintEngineText, /workflowId:\s*"engine_power_loss"/);
  assert.match(diagnostics, /function normalizeDccSession\(row\)/);
  assert.match(diagnostics, /next\.workflowId==="power_loss"/);
  assert.match(diagnostics, /relatedCaseRecords\(\[sessions,saved,cloud\],normalizeDccSession\)/,
    "Related DCC records must retain legacy workflow normalization through the shared helper");
  assert.match(diagnostics, /currentStep>=3\?currentStep\+2:currentStep/);
  assert.match(diagnostics, /step\.optional\?"OPTIONAL BRANCH"/);
  assert.match(diagnostics, /requiredSteps\.filter\(s=>active\.entries\[faultEntryKey\(active,s\.id\)\]\?\.choice\)/);

  // Public OEM source discovery must distinguish zero matches from provider failure and retain fallback diagnostics.
  const publicSearch = await readFile(join(root, "supabase/functions/public-oem-search/index.ts"), "utf8");
  const publicSearchParser = await readFile(join(root, "supabase/functions/public-oem-search/search-parser.js"), "utf8");
  assert.match(publicSearch, /searchBingRss/);
  assert.match(publicSearch, /format=rss/);
  assert.match(publicSearch, /provider-unavailable/);
  assert.match(publicSearch, /providerDiagnostics/);
  assert.match(publicSearchParser, /parseBingRssResults/);
  assert.match(publicSearchParser, /parseDuckDuckGoResults/);
  assert.match(diagnostics, /research\.searchStatus==="provider-unavailable"/);
  assert.match(diagnostics, /research\.providerDiagnostics/);

  // The Technical Library must OCR scanned sources and expose a reviewable, page-cited bulletin draft.
  const technicalLibraryPage = await readFile(join(root, "technical-library.html"), "utf8");
  const technicalLibrary = technicalLibraryPage + "\n" + await readFile(join(root, "js\/technical-library-workspace.js"), "utf8");
  assert.match(technicalLibraryPage, /<script type="module" src="\.\/js\/technical-library-workspace\.js"><\/script>/);
  const localVaultPage = await readFile(join(root, "case-vault.html"), "utf8");
  assert.match(localVaultPage, /<script type="module" src="\.\/js\/local-case-history\.js"><\/script>/);
  assert.match(technicalLibrary, /tesseract\.js@5/,
    "Technical Library must use open-source browser OCR for scanned pages");
  assert.match(technicalLibrary, /worker\.recognize\(canvas\)/,
    "Scanned PDF pages must be rendered and passed to OCR");
  assert.match(technicalLibrary, /function pdfTextLines\(items\)/,
    "PDF text extraction must retain line boundaries for numbered procedures");
  assert.match(technicalLibrary, /line=pdfTextLines\(content\.items\)/,
    "Bulletin parsing must receive line-preserving PDF text");
  assert.match(technicalLibrary, /\[Page \"\+pageNo/,
    "Extracted text must preserve page markers");
  assert.match(technicalLibrary, /parseBulletinIntelligence\(/,
    "Technical Library must create structured bulletin extraction drafts");
  assert.match(technicalLibrary, /data-bulletin=/,
    "Technical bulletin records must expose the bulletin reader");
  assert.match(technicalLibrary, /bulletin_intelligence/,
    "Bulletin review drafts must be saved in the private review table");
  assert.match(technicalLibrary, /sourcePage/,
    "Bulletin steps must retain their source page references");
  assert.match(technicalLibrary, /Approve verified bulletin/,
    "Bulletin approval must require an explicit reviewer action");

  // Guard the Learning Center's highest-risk interactive paths against silent regressions.
  const learningHtml = await readFile(join(root, "learning.html"), "utf8");
  const learning = [learningHtml, ...await Promise.all(["academy-electrical.js","academy-system-explorer.js","academy-differential-3d.js"].map(name => readFile(join(root,"js",name),"utf8")))].join("\n");
  for (const system of ["electrical", "engine", "aftertreatment", "transmission", "differential", "summary"]) {
    assert.match(learning, new RegExp("data-system=[\\\"']" + system + "[\\\"']"),
      "Learning Center system tab is missing: " + system);
  }
  assert.match(learning, /document\.querySelectorAll\("\[data-system\]"\)/);
  for(const system of ["electrical","engine","aftertreatment","transmission","differential","summary"]){
    const destination=["electrical","summary"].includes(system)?"system="+system:"view=paths&amp;track="+system;
    assert.ok(learningHtml.includes('data-system="'+system+'" href="./learning.html?'+destination+'"'),"Subject must have a native destination: "+system);
  }
  assert.match(learning, /function renderModule\(key\)/);
  assert.match(learning, /wireDrivelineControls\(key\)/,
    "Newly rendered drivetrain controls must be wired after rendering");
  for (const gear of ["1", "2", "3", "4", "R", "N"]) {
    assert.match(learning, new RegExp("data-amt-gear=[\\\"']" + gear + "[\\\"']"),
      "AMT selector is missing gear " + gear);
  }
  for (const mode of ["straight", "turn"]) {
    assert.match(learning, new RegExp("data-diff-mode=[\\\"']" + mode + "[\\\"']"),
      "Differential mode control is missing: " + mode);
  }
  assert.match(learning, /root\.querySelectorAll\("\[data-amt-gear\]"\)\.forEach\(b=>b\.addEventListener\("click"/,
    "AMT gear buttons must have click handlers");
  assert.match(learning, /root\.querySelectorAll\("\[data-diff-mode\]"\)\.forEach\(b=>b\.addEventListener\("click"/,
    "Differential mode buttons must have click handlers");

  console.log("IronKnuckle page-integrity checks passed: " +
    htmlCount + " HTML pages, " + inlineScriptCount + " inline scripts, " +
    sourceFileCount + " JavaScript source files; Learning Center controls verified.");
} finally {
  await rm(temp, { recursive: true, force: true });
}
