import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile,mkdir } from "node:fs/promises";
import { resolve,extname,sep } from "node:path";
const repositoryRoot=process.cwd();
const root=resolve(process.env.IRONKNUCKLE_PREVIEW_ROOT||repositoryRoot);
const mime={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpeg":"image/jpeg",".jpg":"image/jpeg",".avif":"image/avif",".webp":"image/webp"};
const server=createServer(async(req,res)=>{
 try{
  const file=resolve(root,"."+decodeURIComponent(new URL(req.url,"http://localhost").pathname));
  if(!file.startsWith(root+sep))throw Error("Invalid path");
  const bytes=await readFile(file);res.writeHead(200,{"Content-Type":mime[extname(file)]||"application/octet-stream"});res.end(bytes);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
if(process.env.IRONKNUCKLE_PREVIEW_ROOT){
 for(const path of ["/learning.html","/academy-challenges.html","/virtual-workshop.html","/js/academy-navigation.js","/js/academy-activities.js","/js/academy-component-visuals.js","/academy-j1939.html","/aftertreatment-trainer.html","/academy-multi-fault.html","/js/academy-multi-fault.js","/live-data-lab.html","/js/academy-live-data.js"]){const response=await fetch(origin+path);assert.equal(response.status,200,"Academy preview dependency missing: "+path);}
 for(const path of ["/backend/entitlement-contract.js","/backups/","/supabase/MIGRATION_HISTORY_RECONCILIATION.md","/docs/product-roadmap.md","/package.json","/scripts/test-diagnostic-browser.mjs","/.git/config"]){
  const response=await fetch(origin+path);assert.equal(response.status,404,"Development-only path must not be served: "+path);
 }
}
const browser=await chromium.launch({headless:true,args:["--enable-unsafe-swiftshader"]});
await mkdir("browser-evidence",{recursive:true});
const stub='export const supabase={auth:{getSession:async()=>({data:{session:null},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},rpc:async()=>({data:[],error:null})}; export const SUPABASE_URL="https://example.invalid";export const SUPABASE_PUBLISHABLE_KEY="test";';
try{
 for(const [name,viewport] of [["desktop",{width:1440,height:900}],["shop-laptop",{width:1366,height:768}],["mobile",{width:390,height:844}]]){
  const context=await browser.newContext({viewport,isMobile:name==="mobile",hasTouch:name==="mobile"});
  await context.route("**/*",route=>{
   const url=new URL(route.request().url());
   if(["https://cdn.jsdelivr.net/npm/three@0.166.1/build/three.module.js","https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js"].includes(url.href))return route.fulfill({contentType:"text/javascript",path:resolve(repositoryRoot,"node_modules/three/build/three.module.js")});
   if(url.origin!==origin)return route.abort();
   if(url.pathname==="/js/supabase-client.js")return route.fulfill({contentType:"text/javascript",body:stub});
   return route.continue();
  });
  const page=await context.newPage(),errors=[];
  page.on("pageerror",error=>errors.push(error.message));page.on("dialog",dialog=>dialog.accept());
  page.setDefaultTimeout(10000);
  async function title(selector,pattern){try{await page.locator(selector).waitFor({state:"visible"});}catch(error){throw new Error("Missing visible "+selector+" at "+page.url()+"; page errors: "+errors.join(" | "),{cause:error});}assert.match(await page.locator(selector).innerText(),pattern);}
  async function svgTitle(selector,pattern){const node=page.locator(selector);await node.waitFor({state:"visible"});assert.match(await node.textContent(),pattern);}
  async function screen(label,selector){
   // The case may rerender after async persistence; reacquire a detached visual.
   // Retry only transient detach errors. Missing visuals and layout failures still fail.
   for(let attempt=0;;attempt++){
    try{
     await page.locator(selector).waitFor({state:"visible"});
     await page.locator(selector).scrollIntoViewIfNeeded();
     break;
    }catch(error){
     if(attempt>=2||!/not attached|detached from the DOM/i.test(String(error)))throw error;
    }
   }
   const dimensions=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,body:document.body.scrollWidth}));
   assert.ok(dimensions.body<=dimensions.viewport+2,JSON.stringify(dimensions));
   const box=await page.locator(selector).boundingBox();assert.ok(box&&box.x>=-1&&box.x+box.width<=viewport.width+1,"Control outside viewport: "+selector);
   await page.screenshot({path:"browser-evidence/"+name+"-"+label+".png"});
  }
  async function dcc(choice,expected){await page.getByLabel(choice,{exact:true}).check();await page.locator("#next").click();await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",expected);}
  async function wh(index,expected){await page.locator('[data-observation="'+index+'"]').click();await page.locator("#nextStep").click();await title(".step-title",expected);}
  try{
   await page.goto(origin+"/index.html");
   const logo=page.locator(".brand-logo-img");
   await logo.waitFor({state:"visible"});
   await page.waitForFunction(()=>{const i=document.querySelector(".brand-logo-img");return i?.complete&&i.naturalWidth>0;});
   assert.equal(await logo.getAttribute("src"),"ironknuckle-logo.jpeg");
   const account=page.locator(".ik-home-account");
   assert.equal(await account.getAttribute("href"),"./account.html");
   assert.ok(await account.isVisible());
   for(const width of name==="mobile"?[320,360,390,430,600,680]:[viewport.width]){
    await page.setViewportSize({width,height:viewport.height});
    const geometry=await page.evaluate(()=>{const a=document.querySelector(".ik-home-account").getBoundingClientRect(),l=document.querySelector(".brand-logo-img").getBoundingClientRect(),f=document.querySelector(".brand-logo-frame").getBoundingClientRect();return {account:a.toJSON(),logo:l.toJSON(),frame:f.toJSON(),position:getComputedStyle(document.querySelector(".ik-home-account")).position,overflow:document.body.scrollWidth-document.documentElement.clientWidth};});
    assert.ok(geometry.account.height>=44&&geometry.account.right<=width+1&&geometry.overflow<=2,JSON.stringify(geometry));
    assert.ok(geometry.account.right<=geometry.logo.left+1||geometry.account.left>=geometry.logo.right-1||geometry.account.bottom<=geometry.logo.top+1||geometry.account.top>=geometry.logo.bottom-1,"Account overlaps the logo: "+width);
    if(width<=680){assert.equal(geometry.position,"static");assert.ok(geometry.account.bottom<=geometry.frame.top+1,"Account must stay above logo frame");}
    else assert.equal(geometry.position,"absolute");
   }
   await page.setViewportSize(viewport);
   assert.match(await page.locator(".ik-brand-promise h1").innerText(),/^Learn\. Diagnose\. Repair\.$/i);
   const links=page.locator(".home-tools-grid a");
   assert.equal(await links.count(),6);
   for(const path of ["diagnostics.html","wiringhound.html","case-vault.html","learning.html","technical-library.html","oem-specification-assistant.html"]){
    const link=links.filter({has:page.locator('[class$="-title"]')}).and(page.locator('a[href="./'+path+'"]'));
    assert.equal(await link.count(),1);
    await link.scrollIntoViewIfNeeded();
    const bounds=await link.boundingBox();
    assert.ok(bounds&&bounds.height>=44&&bounds.x>=-1&&bounds.x+bounds.width<=viewport.width+1,"Invalid tool card bounds: "+path);
   }
   await screen("homepage-logo",".brand-logo-img");
   await screen("homepage-dcc",".command-center-card");
   await page.screenshot({path:"browser-evidence/"+name+"-homepage-full.png",fullPage:true});
   // Homepage-derived workspace branding: no navigation duplication, no clipping.
   const identities=[["diagnostics.html","diagnostics","#ffb34d"],["wiringhound.html","diagnostics","#ffb34d"],["learning.html","learning","#91d8b1"],["case-vault.html","learning","#91d8b1"],["technical-library.html","technical","#ffbd69"],["chassis-lab.html","learning","#91d8b1"],["oem-specification-assistant.html","technical","#ffbd69"]];
   for(const [path,family,accent] of identities){
    await page.goto(origin+"/"+path);
    const header=page.locator("header.ik-forged-header");
    assert.equal(await header.count(),1);
    assert.equal(await page.locator("body").getAttribute("data-ik-workspace"),family);
    assert.equal(await header.evaluate(el=>getComputedStyle(el).getPropertyValue("--ik-brand-accent").trim()),accent);
    assert.ok(await header.evaluate(el=>getComputedStyle(el).backgroundImage.includes("repeating-linear-gradient")));
    const emblemSelector=path==="wiringhound.html"?"header .ik-hound-emblem > img":"header img.ik-flagship-emblem";
    const emblem=page.locator(emblemSelector);
    assert.equal(await emblem.count(),1,"Expected one header artwork image: "+path);
    await page.waitForFunction(selector=>{const image=document.querySelector(selector);return image instanceof HTMLImageElement&&image.complete&&image.naturalWidth>0;},emblemSelector);
    if(path==="wiringhound.html"){
     assert.equal(await emblem.getAttribute("src"),"./hound.png");
     const hero=page.locator(".ik-hound-hero");
     assert.ok(await hero.isVisible(),"WiringHound hero must be visible before starting a case");
     assert.equal(await hero.locator(".beta").count(),0,"Hero must not contain the retired beta badge");
     assert.ok(await page.locator("footer .wh-beta-notice").isVisible(),"Beta status belongs in the footer");
     const mobileHound=page.locator(".wh-mobile-art"),mobileStart=page.locator(".wh-mobile-start");
     assert.equal(await mobileHound.getAttribute("src"),"./hound.png");
     if(name==="mobile"){
      await page.waitForFunction(()=>{const img=document.querySelector(".wh-mobile-art");return img?.complete&&img.naturalWidth>0;});
      for(const width of [320,390,430]){
       await page.setViewportSize({width,height:844});
       const frame=await hero.evaluate(el=>{const img=el.querySelector(".wh-mobile-art"),cta=el.querySelector(".wh-mobile-start"),copy=el.querySelector(".ik-hound-copy"),a=img.getBoundingClientRect(),b=cta.getBoundingClientRect(),c=copy.getBoundingClientRect(),style=getComputedStyle(img),heroRect=el.getBoundingClientRect(),heroStyle=getComputedStyle(el);return {insetLeft:c.left-heroRect.left,insetRight:heroRect.right-c.right,ctaLeft:b.left,ctaWidth:b.width,contentWidth:el.clientWidth-parseFloat(heroStyle.paddingLeft)-parseFloat(heroStyle.paddingRight),natural:[img.naturalWidth,img.naturalHeight],fit:style.objectFit,artLeft:a.left,artRight:a.right,artTop:a.top,artBottom:a.bottom,artHeight:a.height,copyBottom:c.bottom,ctaTop:b.top,ctaHeight:b.height,ctaRight:b.right,overlay:getComputedStyle(el,"::before").content,overflow:document.body.scrollWidth-document.documentElement.clientWidth,navRows:new Set([...document.querySelectorAll(".ik-direct-nav a")].map(x=>Math.round(x.getBoundingClientRect().top))).size};});
       assert.deepEqual(frame.natural,[1254,1254]);assert.equal(frame.fit,"contain");assert.equal(frame.overlay,"none");
       assert.ok(frame.artHeight>=180&&frame.artLeft>=0&&frame.artRight<=width+1);
       assert.ok(frame.copyBottom<=frame.artTop+1&&frame.artBottom<=frame.ctaTop&&frame.ctaHeight>=44&&frame.ctaRight<=width+1);
       assert.ok(frame.insetLeft>=12&&frame.insetRight>=12,"Mobile hero content must remain inset from border");
       assert.ok(Math.abs(frame.ctaWidth-frame.contentWidth)<=1,"Mobile CTA must span the available hero content width");
       assert.ok(await page.locator(".ik-site-trigger").isVisible(),"Compact global navigator must replace the old mobile navigation row");
       assert.ok(frame.overflow<=2,"WiringHound mobile overflow at "+width);
      }
      await page.setViewportSize(viewport);
      await screen("wh-mobile-hound-hero",".ik-hound-hero");
      await page.locator(".ik-case-tools > summary").click();
      assert.equal(await page.locator(".ik-case-tools").evaluate(el=>el.open),false);
      await mobileStart.click();
      assert.equal(new URL(page.url()).hash,"#whVehicle");
      assert.ok(await page.locator("#whVehicle").isVisible());assert.equal(await page.locator("#whFaults").isVisible(),false);
      assert.equal(await page.locator(".wh-stages [aria-current=step]").count(),1);
      assert.ok(await page.locator("#ikFullVin").isVisible());
     }else{
      await page.waitForFunction(()=>{const img=document.querySelector(".wh-mobile-art");return img?.complete&&img.naturalWidth>0;});
      assert.equal(await mobileStart.isVisible(),false);
      for(const width of [...new Set([768,1024,viewport.width])]){
       await page.setViewportSize({width,height:viewport.height});
       const frame=await hero.evaluate(el=>{const img=el.querySelector(".wh-mobile-art"),a=img.getBoundingClientRect(),c=el.querySelector(".ik-hound-copy").getBoundingClientRect(),h=el.getBoundingClientRect(),style=getComputedStyle(img);return {natural:[img.naturalWidth,img.naturalHeight],fit:style.objectFit,pointerEvents:style.pointerEvents,overlay:getComputedStyle(el,"::before").content,artWidth:a.width,artHeight:a.height,artLeft:a.left,artRight:a.right,artTop:a.top,artBottom:a.bottom,copyRight:c.right,heroLeft:h.left,heroRight:h.right,heroTop:h.top,heroBottom:h.bottom,heroHeight:h.height,overflow:document.body.scrollWidth-document.documentElement.clientWidth};});
       assert.deepEqual(frame.natural,[1254,1254]);assert.equal(frame.fit,"contain");assert.equal(frame.pointerEvents,"none");assert.equal(frame.overlay,"none");
       assert.ok(frame.artWidth>=180&&frame.artHeight>=180&&Math.abs(frame.artWidth-frame.artHeight)<=1,"Desktop Hound must retain its complete square composition at "+width);
       assert.ok(frame.copyRight<=frame.artLeft+1&&frame.artLeft>=frame.heroLeft-1&&frame.artRight<=frame.heroRight+1&&frame.artTop>=frame.heroTop-1&&frame.artBottom<=frame.heroBottom+1,"Hound must fit beside copy without clipping at "+width);
       assert.ok(frame.heroHeight<=340&&frame.overflow<=2,"Compact desktop hero without overflow at "+width);
      }
      await page.setViewportSize(viewport);
      await screen("wh-desktop-hound-hero",".ik-hound-hero");
     }
    }
    await screen(path.replace(".html","")+"-forged-header","header.ik-forged-header");
   }
   await page.goto(origin+"/index.html");
   assert.equal(await page.locator(".ik-site-nav").count(),0,"Homepage must remain the launch hub without a redundant switcher");
   assert.ok(await page.locator(".command-center-card").isVisible());
   assert.ok(await page.locator(".wiringhound-launch-card").isVisible());
   assert.equal(await page.locator(".wiringhound-launch-card img").getAttribute("src"),"./assets/wiringhound-emblem.svg");

   for(const path of ["diagnostics.html","wiringhound.html","learning.html","case-vault.html","technical-library.html","oem-specification-assistant.html","chassis-lab.html","account.html"]){
    await page.goto(origin+"/"+path);
    const siteNav=page.getByRole("navigation",{name:"IronKnuckle site navigation"});
    const trigger=siteNav.locator(".ik-site-trigger");
    await trigger.waitFor({state:"visible"});
    assert.equal(await siteNav.count(),1);
    assert.equal(await siteNav.locator(".ik-site-switcher").evaluate(el=>el.open),false);
    if(["diagnostics.html","wiringhound.html","case-vault.html","technical-library.html","oem-specification-assistant.html"].includes(path))assert.equal(await page.locator(".ik-direct-nav").isVisible(),false);
    if(path==="oem-specification-assistant.html"){
     const category=page.locator("#specCategories .spec-category");
     assert.equal(await page.locator("#findSpecMode").getAttribute("aria-pressed"),"true");
     await page.locator("#manageSpecMode").click();assert.equal(await page.locator("#manageSpecMode").getAttribute("aria-pressed"),"true");
     assert.ok(await page.locator("#app").evaluate(el=>el.classList.contains("spec-mode-manage")));
     await page.locator("#findSpecMode").click();assert.equal(await page.locator("#findSpecMode").getAttribute("aria-pressed"),"true");
     assert.ok(await page.locator("#app").evaluate(el=>el.classList.contains("spec-mode-find")));
     await category.first().waitFor({state:"visible"});
     assert.equal(await category.count(),5);
     await category.filter({hasText:"Service & Programming"}).click();
     assert.equal(await category.filter({hasText:"Service & Programming"}).getAttribute("aria-pressed"),"true");
     assert.match(await page.locator("#specCategoryHint").innerText(),/Idle shutdown configuration/);
     assert.equal(await page.locator("#recordCategory").inputValue(),"programming");
     for(const card of await category.all()){
      const bounds=await card.boundingBox();assert.ok(bounds&&bounds.width>=44&&bounds.height>=44&&bounds.x>=-1&&bounds.x+bounds.width<=viewport.width+1);
     }
    }
    if(path==="chassis-lab.html")assert.ok(await page.getByRole("navigation",{name:"Workspace navigation"}).isVisible());
    if(path==="learning.html"){
     assert.equal(await page.locator(".academy-workspace-nav").isVisible(),false,"Academy home must not duplicate Main workspace navigation");
     assert.equal(await page.locator(".academy-home-back").isVisible(),false);
     await screen("academy-clean-header","header.ik-forged-header");
    }
    const navBefore=await siteNav.evaluate(el=>{const h=el.closest("header").getBoundingClientRect(),n=el.getBoundingClientRect();return {height:h.height,navWidth:n.width,navRight:n.right,headerRight:h.right};});
    await trigger.click();
    assert.equal(await siteNav.locator(".ik-site-switcher").evaluate(el=>el.open),true);
    const navAfter=await siteNav.evaluate(el=>{const h=el.closest("header").getBoundingClientRect(),n=el.getBoundingClientRect(),p=el.querySelector(".ik-site-panel"),r=p.getBoundingClientRect();return {height:h.height,navWidth:n.width,right:r.right,left:r.left,top:r.top,navBottom:n.bottom,navRight:n.right,panelWidth:r.width,panelHeight:r.height,position:getComputedStyle(p).position,overflow:getComputedStyle(p).overflowY};});
    assert.ok(Math.abs(navBefore.height-navAfter.height)<=1&&Math.abs(navBefore.navWidth-navAfter.navWidth)<=1,"Dropdown must not expand the header");
    assert.equal(navAfter.position,"absolute");assert.equal(navAfter.overflow,"auto");
    assert.ok(Math.abs(navAfter.right-navAfter.navRight)<=1&&navAfter.top>=navAfter.navBottom,"Dropdown must align beneath the right edge of its trigger");
    assert.ok(navAfter.left>=-1&&navAfter.right<=viewport.width+1&&navAfter.panelWidth<=351&&navAfter.panelHeight<=451,"Dropdown must remain compact and inside viewport");
    if(viewport.width>680)assert.ok(navAfter.navWidth<=225,"Desktop trigger must remain compact");
    assert.equal(await siteNav.locator(".ik-site-link").count(),23);
    assert.equal(await siteNav.locator('.ik-site-link[href="./account.html"]').count(),1);
    assert.equal(await siteNav.locator(".ik-site-link[aria-current=page]").count(),1);
    assert.equal(await siteNav.locator(".ik-site-link[aria-current=page]").getAttribute("href"),"./"+path);
    for(const link of await siteNav.locator(".ik-site-primary a").all()){
     const bounds=await link.boundingBox();
     assert.ok(bounds&&bounds.height>=44&&bounds.x>=-1&&bounds.x+bounds.width<=viewport.width+1,"Site navigation link outside viewport");
    }
    if(path==="diagnostics.html"){
     await screen("dcc-universal-navigation",".ik-site-panel");
     await siteNav.getByText("Training & practice",{exact:true}).click();
     assert.ok(await siteNav.getByRole("link",{name:"J1939 trainer",exact:true}).isVisible());
     await page.keyboard.press("Escape");
     assert.equal(await siteNav.locator(".ik-site-switcher").evaluate(el=>el.open),false);
     await trigger.click();
     await siteNav.getByRole("link",{name:"WiringHound",exact:true}).click();
     await page.waitForURL(url=>url.pathname.endsWith("/wiringhound.html"));
     await page.locator(".ik-site-trigger").waitFor({state:"visible"});
     await page.locator(".ik-site-trigger").click();
     await page.getByRole("navigation",{name:"IronKnuckle site navigation"}).getByRole("link",{name:"Diagnostic Command Center",exact:true}).click();
     await page.waitForURL(url=>url.pathname.endsWith("/diagnostics.html"));
    }else{
     await trigger.focus();await page.keyboard.press("Escape");
     assert.equal(await siteNav.locator(".ik-site-switcher").evaluate(el=>el.open),false);
    }
   }
   // The legacy Subjects URL resolves to the Academy landing page, not a separate view.
   await page.goto(origin+"/learning.html?view=subjects");
   await page.locator(".ik-site-trigger").waitFor({state:"visible"});
   assert.equal(await page.locator("body").getAttribute("data-academy-view"),"home");
   assert.equal(await page.locator(".academy-workspace-nav").isVisible(),false);
   // Progress is a genuine nested view and must retain the contextual Academy back link.
   await page.goto(origin+"/learning.html?view=progress");
   await page.locator(".ik-site-trigger").waitFor({state:"visible"});
   assert.equal(await page.locator("body").getAttribute("data-academy-view"),"progress");
   await page.locator(".academy-inner-back").waitFor({state:"visible"});
   assert.equal(await page.locator(".academy-inner-back").getAttribute("href"),"./learning.html");
   assert.equal(await page.locator(".academy-home-back").isVisible(),false);
   await screen("academy-context-back","header.ik-forged-header");
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="crank_no_start"]').waitFor({state:"attached"});
   assert.ok(await page.locator(".dcc-hero").isVisible());
   assert.equal(await page.locator(".dcc-systems .dcc-system").count(),4);
   assert.equal(await page.locator(".dcc-stages li").count(),4);
   const dccArt=await page.evaluate(async()=>{const img=new Image();img.src="./assets/dcc-branded-hero.webp";await img.decode();return [img.naturalWidth,img.naturalHeight];});
   assert.deepEqual(dccArt,[1200,725],"Branded hero must use the approved high-resolution composition");
   const componentArt=await page.evaluate(async()=>{const img=new Image();img.src="./assets/dcc-system-art-hd.webp";await img.decode();return [img.naturalWidth,img.naturalHeight];});
   assert.deepEqual(componentArt,[1344,160],"Four high-resolution component frames must decode");
   const dccWordmark=page.locator(".dcc-wordmark");
   await page.waitForFunction(()=>{const image=document.querySelector(".dcc-wordmark");return image?.complete&&image.naturalWidth>0;});
   assert.ok(await dccWordmark.isVisible());
   const componentPositions=await page.locator(".dcc-system-art").evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).backgroundPosition));
   assert.equal(new Set(componentPositions).size,4,"Each DCC card must display its own artwork");
   const componentFrames=await page.locator(".dcc-system-art").evaluateAll(nodes=>nodes.map(node=>{const s=getComputedStyle(node),r=node.getBoundingClientRect();return {image:s.backgroundImage,ratio:r.width/r.height,size:s.backgroundSize};}));
   for(const frame of componentFrames){assert.match(frame.image,/dcc-system-art-hd\.webp/);assert.ok(Math.abs(frame.ratio-336/160)<.06,"Component artwork must preserve its native aspect ratio");assert.equal(frame.size,"400% 100%");}
   if(name!=="mobile"&&viewport.width>=681){
    const desktopArt=await page.locator(".dcc-hero-art").evaluate(el=>{const s=getComputedStyle(el);return {size:s.backgroundSize,mask:s.maskImage,image:s.backgroundImage,position:s.position};});
    assert.match(desktopArt.size,/contain/);assert.match(desktopArt.mask,/linear-gradient/);
    assert.match(desktopArt.image,/dcc-branded-hero\.webp/);
    assert.equal(desktopArt.position,"absolute");
    assert.ok(await page.locator(".dcc-hero").evaluate(el=>el.getBoundingClientRect().height>=320),"Desktop hero must allow the full branded truck composition");
    const desktopStart=await page.locator(".dcc-start-link").evaluate(el=>({width:el.getBoundingClientRect().width,copyWidth:el.closest(".dcc-hero-copy").getBoundingClientRect().width}));
    assert.ok(desktopStart.width<desktopStart.copyWidth,"Desktop start button must remain compact");
   }else{
    for(const width of [320,390,430]){
     await page.setViewportSize({width,height:844});
     const framing=await page.locator(".dcc-hero-art").evaluate(el=>{const s=getComputedStyle(el),art=el.getBoundingClientRect(),cta=document.querySelector(".dcc-start-link").getBoundingClientRect(),title=document.querySelector("#dccTitle").getBoundingClientRect();return {image:s.backgroundImage,size:s.backgroundSize,position:s.position,width:art.width,height:art.height,left:art.left,right:art.right,top:art.top,bottom:art.bottom,ctaTop:cta.top,ctaHeight:cta.height,ctaWidth:cta.width,ctaLeft:cta.left,titleBottom:title.bottom,overflow:document.body.scrollWidth-document.documentElement.clientWidth};});
     assert.match(framing.image,/dcc-branded-hero\.webp/);
     assert.match(framing.size,/contain/);assert.equal(framing.position,"relative");
     assert.ok(framing.width>0&&framing.height>=140&&framing.left>=0&&framing.right<=width+1,"Full mobile truck composition must fit");
     assert.ok(framing.titleBottom<=framing.top&&framing.bottom<=framing.ctaTop+1&&framing.ctaHeight>=44,"Artwork must not obscure the title or action");
     assert.ok(Math.abs(framing.ctaWidth-framing.width)<=1&&Math.abs(framing.ctaLeft-framing.left)<=1,"Mobile start button must span the artwork width");
     assert.ok(framing.overflow<=2,"Mobile hero must not overflow at "+width);
    }
    await page.setViewportSize(viewport);
   }
   await screen("dcc-concept-hero",".dcc-hero");
   await screen("dcc-concept-systems",".dcc-systems");
   await page.locator(".dcc-start-link").click();
   assert.equal(new URL(page.url()).hash,"#dccVehicle");
   assert.ok(await page.locator("#dccVehicle").isVisible());
   assert.equal(await page.locator("#dccFaults").isVisible(),false);
   assert.equal(await page.locator(".dcc-stages [aria-current=step]").count(),1);
   assert.equal(await page.locator("#dccVinGroup #ikVinLookup").count(),1);
   assert.equal(await page.locator("#dccVinGroup .ik-private-vin").count(),1);
   assert.equal(await page.locator(".dcc-architecture").evaluate(el=>el.open),false);
   assert.equal(await page.locator("#dccVinAlternatives").evaluate(el=>el.open),false);
   assert.ok(await page.locator("#ikFullVin").isVisible());
   await page.locator("#dccVinAlternatives > summary").click();
   await page.locator("#vin").fill("654321");
   await screen("dcc-premium-intake","#dccVehicle");
   await page.locator("#dccVehicle .dcc-continue").click();
   assert.equal(new URL(page.url()).hash,"#dccFaults");
   assert.ok(await page.locator("#dccFaults").isVisible());
   assert.equal(await page.locator("#dccVehicle").isVisible(),false);
   assert.match(await page.locator(".dcc-stages [aria-current=step]").innerText(),/2\s+Faults/);
   await page.locator("#complaint").fill("No crank; starter does not engage");
   await page.locator(".dcc-back").click();
   assert.equal(await page.locator("#vin").inputValue(),"654321");
   assert.equal(await page.locator("#dccFaults").isVisible(),false);
   await page.locator("#dccVehicle .dcc-continue").click();
   assert.equal(await page.locator("#complaint").inputValue(),"No crank; starter does not engage");
   await page.locator("#intakeFaultCodes").fill("P016F00");
   await page.locator("#start").click();
   // No-crank is intentionally routed to WiringHound, not an active DCC case.
   await page.waitForURL(url=>url.pathname.endsWith("/wiringhound.html")&&url.searchParams.get("handoff")==="1");
   await page.getByRole("button",{name:"Use transferred case details"}).click();
   assert.equal(new URL(page.url()).search,"?handoff=1");
   assert.equal(await page.locator("#vin").inputValue(),"654321");
   assert.equal(await page.locator("#complaint").inputValue(),"No crank; starter does not engage");
   await page.locator("#startCase").click();
   await title(".step-title",/What happens when you request a start/i);
   await page.getByText("Transferred findings — Diagnostic Command Center",{exact:true}).click();
   assert.ok(await page.getByText("Previous scan: P016F00",{exact:false}).isVisible());
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="crank_no_start"]').waitFor({state:"attached"});
   await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
   for(const [id,value] of Object.entries({year:"2020",make:"Mack",model:"Anthem",engine:"MP8",vin:"123456",complaint:"Cranks but will not start"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();if(id==="vin"&&!await page.locator("#dccVinAlternatives").evaluate(el=>el.open))await page.locator("#dccVinAlternatives > summary").click();await page.locator("#"+id).fill(value);}
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflow").selectOption("crank_no_start");await page.locator("#start").click();
   await page.locator("body.case-active").waitFor({state:"attached"});
   assert.equal(await page.locator(".dcc-hero").isVisible(),false);
   assert.equal(await page.locator(".dcc-systems").isVisible(),false);
   assert.equal(await page.locator(".dcc-stages").isVisible(),false);
   await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/Scan all relevant/i);
   await dcc("No relevant faults found",/start authorization/i);
   assert.equal(await page.locator("#work .ik-current-test").count(),1);
   assert.equal(await page.locator("#work .ik-test-result").count(),1);
   assert.equal(await page.locator("#work .ik-current-test").getAttribute("aria-labelledby"),"ikCurrentTestTitle");
   assert.equal(await page.locator("#work .ik-test-result input[name=choice]:checked").count(),0);
   await screen("dcc-forged-current-test","#work .ik-current-test");
   await screen("dcc-forged-result","#work .ik-test-result");
   await screen("dcc-authorization",".choice-list");
   await page.locator("#next").click();
   await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/start authorization/i);
   assert.ok(await page.getByText("Stage saved as incomplete.",{exact:false}).isVisible());
   await dcc("Start enable missing",/Isolate the start inhibit/i);
   await dcc("Inhibit cause corrected",/start authorization/i);
   await dcc("Enable and sync appear valid",/fuel supply/i);
   const optionalTraining=page.locator(".ik-test-training");
   await optionalTraining.locator("summary").click();
   const link=optionalTraining.locator("a");
   assert.equal(await link.getAttribute("href"),"./diesel-engine-arena.html");
   const [trainingTab]=await Promise.all([context.waitForEvent("page"),link.click()]);
   await trainingTab.waitForLoadState("domcontentloaded");
   assert.match(await trainingTab.locator("h1").innerText(),/Cranks but will not start/i);
   await trainingTab.close();
   await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/fuel supply/i);
   assert.equal(await page.locator(".choice-list input:checked").count(),0);
   await dcc("Fuel supply meets specification",/injection delivery/i);
   const injectionTraining=page.locator(".ik-test-training");assert.equal(await injectionTraining.evaluate(el=>el.open),false);await injectionTraining.locator("summary").click();const injectionLink=injectionTraining.locator("a");assert.equal(await injectionLink.getAttribute("href"),"./live-data-lab.html?system=fuel");const [fuelTab]=await Promise.all([context.waitForEvent("page"),injectionLink.click()]);await fuelTab.waitForLoadState("domcontentloaded");await fuelTab.locator("#liveFamily option").first().waitFor({state:"attached"});assert.equal(await fuelTab.locator("#liveFamily").inputValue(),"fuel");await fuelTab.locator("#liveCapture").click();await fuelTab.close();await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/injection delivery/i);assert.equal(await page.locator(".choice-list input:checked").count(),0);
   await dcc("Injection delivery and authorization meet OEM criteria",/air, exhaust/i);
   await dcc("Concern isolated and corrected; prerequisites now pass",/Confirm root cause/i);
   await page.locator("#saveOutcome").waitFor({state:"visible"});
   await page.reload();
   await page.locator("#resumeLast").click();
   await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/Confirm root cause/i);
   await page.locator("details:has(#notes) > summary").click();
   await page.locator("#notes").fill("Resume draft regression fixture");
   await page.locator("#saveProgress").click();
   await page.reload();
   await page.locator("#resumeLast").click();
   assert.equal(await page.locator("#notes").inputValue(),"Resume draft regression fixture");
   await page.locator(".ik-case-context > summary").click();
   await page.locator("[data-ik-handoff]").click();
   await page.getByRole("button",{name:"Use transferred case details"}).click();
   assert.equal(await page.locator("#vin").inputValue(),"123456");
   await page.locator("#complaint").fill("Fuel pressure sensor circuit short");
   await page.locator("#startCase").click();
   await title(".step-title",/Identify the sensor/i);
   assert.equal(await page.locator(".ik-case-tools").evaluate(el=>el.open),false);
   assert.equal(await page.locator("#observation").inputValue(),"");
   assert.ok(await page.getByText("Transferred findings — Diagnostic Command Center",{exact:true}).isVisible());
   await wh(0,/sensor supply and return/i);
   const trace=page.locator("#ikCircuitTrace");
   assert.equal(await trace.inputValue(),"");
   await trace.selectOption("return");
   assert.equal(await page.locator('[data-test-point="r"][data-trace-selected="true"]').count(),1);
   assert.equal(await page.locator('[data-test-point="a"][data-trace-selected="true"]').count(),0);
   assert.equal(await page.locator("[data-measured-reading]").count(),0);
   assert.equal(await page.locator("#ikElectrical_return").inputValue(),"");
   assert.equal(await page.locator("#observation").inputValue(),"");
   await page.locator("#ikElectrical_supply").fill("4.8");
   assert.equal(await trace.inputValue(),"supply");
   assert.match(await page.locator(".ik-circuit-trace-status").innerText(),/Entered: 4.8 V/);
   assert.equal(await page.locator('[data-test-point="a"][data-trace-selected="true"]').count(),1);
   await page.locator(".ik-limit-details > summary").click();
   await page.locator("#ikLimitMetric").selectOption("supply");
   await page.locator("#ikLimitMin").fill("4.9");
   await page.locator("#ikLimitMax").fill("5.1");
   await page.locator("#ikLimitSource").fill("Synthetic procedure only");
   await page.locator("#ikLimitCondition").fill("Synthetic condition and point");
   assert.match(await page.locator("#ikLimitResult").innerText(),/confirm applicability/i);
   await page.locator("#ikLimitConfirmed").check();
   assert.match(await page.locator("#ikLimitResult").innerText(),/Below your entered limit/);
   assert.equal(await page.locator('.ik-current-test [data-circuit-id="analog-supply"] [data-test-point="a"][data-measured-reading="true"]').count(),1);
   assert.equal(await page.locator('.ik-current-test [data-test-point="r"][data-measured-reading="true"]').count(),0);
   assert.equal(await page.locator('[data-electrical-localization] figure').count(),0);
   assert.match(await page.locator('.ik-circuit-measurement-note').innerText(),/not a proven failed part/);
   await trace.selectOption("return");
   assert.equal(await page.locator('[data-test-point="r"][data-trace-selected="true"]').count(),1);
   assert.equal(await page.locator('[data-test-point="a"][data-measured-reading="true"]').count(),1);
   assert.equal(await page.locator("#ikLimitConfirmed").isChecked(),true);
   assert.equal(await page.locator("#ikLimitMetric").inputValue(),"supply");
   await page.locator("#ikLimitMax").fill("5.2");
   assert.equal(await page.locator(".ik-current-test [data-measured-reading]").count(),0);
   assert.equal(await page.locator("#ikLimitConfirmed").isChecked(),false);
   await page.locator("#ikLimitConfirmed").check();
   assert.equal(await page.locator("#observation").inputValue(),"");
   assert.equal(await page.locator("#workspace .ik-current-test").count(),1);
   assert.equal(await page.locator("#workspace .ik-test-result").count(),1);
   assert.ok(await page.locator("#workspace .ik-test-safety").isVisible());
   assert.ok((await page.locator("#workspace .ik-test-safety").innerText()).trim().length>0);
   assert.equal(await page.locator("#workspace .ik-test-result #observation").inputValue(),"");
   await screen("wh-forged-current-test","#workspace .ik-current-test");
   await screen("wh-forged-result","#workspace .ik-test-result");
   await screen("wh-spec-comparison",".ik-electrical-readings");
   await page.locator("#saveStep").click();
   await screen("wh-sensor",'[data-observation="0"]');
   await page.locator("#workflowSelect").evaluate(el=>{el.value="light_inop";el.dispatchEvent(new Event("change"));});
   await title(".step-title",/sensor supply and return/i);
   await wh(1,/Isolate the supply or return/i);
   await wh(0,/sensor supply and return/i);
   assert.equal(await page.locator("#ikElectrical_supply").inputValue(),"4.8");
   assert.match(await page.locator("#ikLimitResult").innerText(),/Below your entered limit/);
   await page.locator("#ikElectrical_supply").fill("5.0");
   assert.equal(await page.locator("#ikLimitConfirmed").isChecked(),false);
   assert.match(await page.locator("#ikLimitResult").innerText(),/confirm applicability/i);
   await page.locator("#ikLimitConfirmed").check();
   assert.match(await page.locator("#ikLimitResult").innerText(),/Within your entered limit/);
   assert.equal(await page.locator(".ik-current-test [data-measured-reading]").count(),0);
   await wh(0,/signal and scan data/i);
   assert.equal(await page.locator("#ikElectrical_signal").inputValue(),"");
   const sensorTraining=page.locator("#workspace .ik-test-training");assert.equal(await sensorTraining.count(),1);assert.equal(await sensorTraining.evaluate(el=>el.open),false);await sensorTraining.locator("summary").click();const sensorLink=sensorTraining.locator("a");assert.equal(await sensorLink.getAttribute("href"),"./live-data-lab.html?system=sensor");const [sensorTab]=await Promise.all([context.waitForEvent("page"),sensorLink.click()]);await sensorTab.waitForLoadState("domcontentloaded");await sensorTab.locator("#liveFamily option").first().waitFor({state:"attached"});assert.equal(await sensorTab.locator("#liveFamily").inputValue(),"sensor");await sensorTab.locator("#liveCapture").click();await sensorTab.close();await title(".step-title",/signal and scan data/i);assert.equal(await page.locator("#ikElectrical_signal").inputValue(),"");
   await page.locator('[data-observation="-1"]').click();await page.locator("#nextStep").click();
   await title(".step-title",/signal and scan data/i);
   await page.locator("#outcomeDetails > summary").click();
   await page.locator("#rootCause").fill("Synthetic cause");
   await page.locator("#repairPerformed").fill("Synthetic repair");
   await page.locator("#verification").selectOption("verified");
   await page.locator("#saveOutcome").click();
   assert.equal(await page.locator("#verification").inputValue(),"pending","Do not mark untested repair verified");
   // Exercise the real Three.js engine, not a renderer stub.
   await page.goto(origin+"/engine-3d.html");
   await page.locator("#stage canvas").waitFor();
   await page.locator("#engineStop").click();
   await page.locator("#resetBtn").click();
   await page.locator("#stepBtn").click();
   assert.equal(await page.locator("#angleValue").innerText(),"30°");
   assert.match(await page.locator("#engineState").innerText(),/Study mode/);
   await page.locator("#assemblyView").selectOption("turbo");
   await page.locator("#focusCylinder").click();
   assert.equal(await page.locator("#assemblyView").inputValue(),"all");
   await page.locator("#assemblyView").selectOption("valves");
   await page.locator("#cutawayBtn").click();
   assert.equal(await page.locator("#assemblyView").inputValue(),"all");
   await page.locator("#engineLoad").fill("75");
   assert.equal(await page.locator("#loadValue").innerText(),"75%");
   await page.locator("#soundToggle").click();
   await page.waitForFunction(()=>document.getElementById("soundToggle").getAttribute("aria-pressed")==="true");
   await page.locator("#engineStart").click();
   await page.waitForFunction(()=>document.getElementById("engineState").textContent.includes("Running"),{},{timeout:15000});
   await page.locator("#engineStop").click();
   assert.equal(await page.locator("#rpmValue").innerText(),"0");
   await page.locator("#soundToggle").click();
   assert.equal(await page.locator("#soundToggle").getAttribute("aria-pressed"),"false");
   // Learning modes share one model and preserve the selected fault and cylinder.
   await page.locator('[data-mode="diagnose"]').click();
   await page.locator('[data-cylinder="3"]').click();
   await page.locator('[data-fault="compression"]').click();
   assert.match(await page.locator("#faultStatus").innerText(),/Low compression on cylinder 3/);
   assert.match(await page.locator("#contributionGrid .selected").innerText(),/35%/);
   await page.locator('[data-mode="explore"]').click();
   assert.equal(await page.locator("#faultStatus").isVisible(),false);
   assert.equal(await page.locator("#partInfo").isVisible(),true);
   await page.locator('[data-mode="operate"]').click();
   assert.equal(await page.locator("#partInfo").isVisible(),false);
   assert.equal(await page.locator("#rpm").isVisible(),true);
   await page.locator('[data-mode="diagnose"]').click();
   assert.equal(await page.locator('[data-mode="diagnose"]').getAttribute("aria-pressed"),"true");
   assert.match(await page.locator("#faultStatus").innerText(),/Low compression on cylinder 3/);
   assert.match(await page.locator("#contributionGrid .selected").innerText(),/35%/);
   await page.locator('[data-fault="none"]').click();
   // Check complete label bounds, not just the projected anchor.
   await page.waitForFunction(()=>[...document.querySelectorAll("#stage [data-engine-label]")].some(el=>getComputedStyle(el).display!=="none"&&getComputedStyle(el).visibility==="visible"));
   const engineLabels=await page.locator("#stage [data-engine-label]").evaluateAll(nodes=>{
    const stage=document.querySelector("#stage").getBoundingClientRect();
    return nodes.filter(el=>getComputedStyle(el).display!=="none"&&getComputedStyle(el).visibility==="visible").map(el=>{const r=el.getBoundingClientRect();return {name:el.textContent,left:r.left,right:r.right,top:r.top,bottom:r.bottom,inside:r.left>=stage.left-1&&r.right<=stage.right+1&&r.top>=stage.top-1&&r.bottom<=stage.bottom+1};});
   });
   assert.ok(engineLabels.length>0&&engineLabels.every(label=>label.inside),JSON.stringify(engineLabels));
   for(let i=0;i<engineLabels.length;i++)for(let j=i+1;j<engineLabels.length;j++){
    const a=engineLabels[i],b=engineLabels[j];
    assert.ok(a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1,"Overlapping engine labels: "+a.name+" / "+b.name);
   }
   await screen("engine-lab","#stage");
   const engineExpand=page.locator('[data-ik-expand="engineView"]');
   await engineExpand.click();
   assert.equal(await page.locator("#engineView").getAttribute("aria-modal"),"true");
   assert.equal(await page.locator("#stage canvas").count(),1);
   const expandedEngine=await page.locator("#engineView").boundingBox();
   assert.ok(expandedEngine&&expandedEngine.width>=viewport.width-2);
   if(name==="mobile")await screen("engine-expanded","#stage");
   await page.keyboard.press("Escape");
   assert.equal(await engineExpand.getAttribute("aria-expanded"),"false");
   assert.equal(await page.locator("#rpmValue").innerText(),"0");
   assert.equal(errors.length,0,errors.join("\n"));
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.locator("#make").fill("Mack");
   await page.locator("#dccVehicle .dcc-continue").click();
   await page.locator("#complaint").fill("Check engine light and low boost");
   await page.locator("#intakeFaultCodes").fill("P0299, P004607, P20E8-00, P204713, P245213, P242A15, P220013, P220513, P203F00, P114500, P056200, P117900, SPN789FMI9, SPN790FMI9, SPN792FMI7, U041500, U010087, P114000, P106063, P105594");
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflow").selectOption("check_engine_light");
   await page.locator("#start").click();
   const openFault=async code=>{const drawer=page.locator("#work .ik-case-context");if(!await drawer.evaluate(el=>el.open))await drawer.locator(":scope > summary").click();await page.locator(".case-fault-row").filter({hasText:code}).getByRole("button",{name:"OPEN",exact:true}).click();};
   await openFault("P0299");
   await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/Establish when the fault sets/i);
   await dcc("Only under load",/Inspect air and exhaust path/i);
   await page.getByText("Add measurements (optional)",{exact:true}).click();
   await page.locator("#measurements").fill("A-specific reading");
   await dcc("Abnormal result / discrepancy found",/Compare commanded and actual control/i);
   await openFault("P004607");
   await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/Identify turbo actuator/i);
   assert.equal(await page.locator('input[name="choice"]:checked').count(),0);
   const turboFields=async()=>{
    for(const field of await page.locator("[data-mack-reading]").all())await field.fill("Synthetic documented result");
    await page.locator("#mackTestCondition").fill("Synthetic approved test");await page.locator("#mackTestSpec").fill("Synthetic current procedure");
   };
   await turboFields();
   await dcc("Applicable definition and test procedure confirmed",/Compare commanded and actual turbo response/i);
   assert.equal(await page.locator("#measurements").inputValue(),"");
   await page.getByText("Add measurements (optional)",{exact:true}).click();
   await page.locator("#measurements").fill("B-specific reading");
   await turboFields();
   await page.locator('[data-mack-reading="Commanded actuator position"]').fill("50 %");await page.locator('[data-mack-reading="Actual actuator position"]').fill("30 %");
   await dcc("Actuator command present but position does not follow",/Isolate actuator supply/i);
   await screen("dcc-turbo-feedback",".ik-test-visual");
   await page.locator("#returnToCase").click();
   await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/Verify the Check Engine Light and attach fault codes/i);
   await openFault("P0299");
   await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/Establish when the fault sets/i);
   await dcc("Only under load",/Inspect air and exhaust path/i);
   assert.equal(await page.locator("#measurements").inputValue(),"A-specific reading");
   await openFault("P20E8-00");
   await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/Confirm DEF pressure fault/i);
   await dcc("Definition and applicable test confirmed",/Compare requested and actual DEF pressure/i);
   assert.ok(await page.locator(".ik-mack-readings").isVisible());
   assert.ok(await page.locator(".ik-test-visual svg").isVisible());
   assert.equal(errors.length,0,errors.join("\\n"));
   await openFault("P204713");
   await title(".step-focus:not(#fault-research) h2",/Identify DEF dosing valve circuit/i);
   assert.equal(await page.locator('[data-circuit-id="def-doser-boundary"]').count(),1);
   assert.equal(await page.locator("[data-procedure-source-status]").getAttribute("data-procedure-source-status"),"primary-reference");
   await page.locator(".ik-source-details > summary").click();
   const doserReferences=page.locator(".ik-source-details .case-card").filter({has:page.locator("[data-procedure-source-status]")});
   assert.match(await doserReferences.innerText(),/GDC17-014/);
   assert.equal(await doserReferences.getByRole("link",{name:/Open original reference/}).getAttribute("href"),"https://static.nhtsa.gov/odi/tsbs/2020/MC-10173153-0001.pdf");
   for(const [title,url] of [
    ["K25735323","https://static.nhtsa.gov/odi/tsbs/2021/MC-10200965-0001.pdf"],
    ["Volvo RD17-040","https://static.nhtsa.gov/odi/tsbs/2020/MC-10173492-0001.pdf"]
   ]){
    const link=doserReferences.locator("a").filter({hasText:title});
    assert.ok(await link.isVisible(),title);
    assert.equal(await link.getAttribute("href"),url);
   }
   assert.equal(await doserReferences.locator("a").count(),3);
   await page.locator(".ik-source-details > summary").click();
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/GDC17-014/);
   await dcc("Applicable circuit confirmed; related DEF sensor / communication pattern present",/Check related DEF sensor circuit/i);
   assert.equal(await page.locator('[data-circuit-id="def-doser-related"]').count(),1);
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/K25735323/);
   const recordDoserEvidence=async()=>{
    for(const field of await page.locator("[data-mack-reading]").all())await field.fill("Synthetic observed test evidence");
    await page.locator("#mackTestCondition").fill("Synthetic comparable conditions");
    await page.locator("#mackTestSpec").fill("Synthetic applicable procedure");
   };
   await dcc("Related circuit tested; no defect found",/Check related DEF sensor circuit/i);
   assert.match(await page.locator('section.guard[role="status"]').innerText(),/actual related DEF sensor/i);
   await recordDoserEvidence();
   await dcc("Related circuit tested; no defect found",/Inspect DEF dosing valve connector and harness/i);
   await dcc("No visible defect; continue circuit test",/Test DEF dosing valve circuit/i);
   assert.equal(await page.locator('[data-circuit-id="def-doser-boundary"]').count(),1);
   assert.match(await page.locator(".ik-def-decision-flow").innerText(),/Record the observed location or failed measurement/i);
   await screen("dcc-doser-circuit",".choice-list");
   await dcc("Harness or connector fails applicable test",/Test DEF dosing valve circuit/i);
   assert.match(await page.locator('section.guard[role="status"]').innerText(),/failed circuit measurement/i);
   await recordDoserEvidence();
   await dcc("Harness or connector fails applicable test",/Localize and correct/i);
   await recordDoserEvidence();
   await dcc("Defect confirmed and corrected",/Repeat failed circuit test/i);
   await recordDoserEvidence();
   await dcc("Original failed test now meets OEM criteria",/Verify circuit operation and rescan/i);
   await recordDoserEvidence();
   await dcc("Cause and repair verified",/Verify circuit operation and rescan/i);
   assert.equal(errors.length,0,errors.join("\\n"));
   for(const [code,heading,visual] of [["P245213",/Identify DPF pressure sensor A circuit/i,/Reference \/ return/],["P242A15",/Identify EGT bank 1 sensor 3 circuit/i,/EGT sensor/],["P220013",/Identify inlet NOx sensor 1 circuit/i,/NOx sensing unit/],["P220513",/Identify inlet NOx sensor 1 circuit/i,/NOx sensing unit/]]){
    await openFault(code);await title(".step-focus:not(#fault-research) h2",heading);
    await dcc("Applicable circuit and procedure confirmed",/Inspect .* connector and harness/i);
    await dcc("No visible defect; continue circuit test",/Test .* circuit/i);
    assert.match(await page.locator(".ik-test-visual svg").getAttribute("aria-label"),visual);
    assert.equal(await page.locator('[data-provenance="original-conceptual"]').count(),1);
    if(code==="P245213"){
     const chart=page.locator(".ik-def-decision-flow");assert.equal(await chart.evaluate(el=>el.open),false);
     await chart.locator("summary").click();
     assert.match(await chart.innerText(),/tube blockage alone is not proof/i);
     await chart.locator("summary").click();
    }
    if(code==="P242A15"){
     const chart=page.locator(".ik-def-decision-flow");assert.equal(await chart.evaluate(el=>el.open),false);
     await chart.locator("summary").click();
     assert.match(await chart.innerText(),/temperature deviation alone is not proof/i);
     await chart.locator("summary").click();
     await dcc("Harness or connector fails applicable test",/Test EGT bank 1 sensor 3 circuit/i);
     await page.locator('[data-mack-reading="Signal / return open or short-to-supply result"]').fill("Synthetic localized signal open");
     await page.locator('[data-mack-reading="Confirmed defect / location"]').fill("Synthetic harness defect");
     await page.locator("#mackTestCondition").fill("Synthetic authorized isolated test");
     await page.locator("#mackTestSpec").fill("Synthetic applicable OEM procedure");
     await dcc("Harness or connector fails applicable test",/Localize and correct the proven circuit defect/i);
    }
    if(code==="P220513"){
     const chart=page.locator(".ik-def-decision-flow");
     assert.equal(await chart.evaluate(el=>el.open),false);
     await dcc("Current OEM internal-failure direction established; revisit confirmation",/Identify inlet NOx sensor 1 circuit/i);
     await page.locator('[data-mack-reading="Active / OEM Confirmed status"]').fill("Synthetic active");
     await page.locator('[data-mack-reading="Current applicable OEM sensor direction"]').fill("Synthetic current applicable direction");
     await dcc("Current OEM internal-failure direction confirmed; active or confirmed fault documented",/Localize and correct the proven circuit defect/i);
     assert.equal(await page.locator("[data-ik-focused-handoff]").count(),0);
    }
   }
   for(const code of ["P203F00","P114500"]){
    await openFault(code);await dcc("Definition and level-check procedure confirmed",/Compare actual DEF level/i);
    assert.match(await page.locator(".ik-test-visual svg").getAttribute("aria-label"),/physical DEF tank quantity/i);
    await screen("dcc-"+code,["P008A00","P008700"].includes(code)?'[data-illustration="fuel-system"]':".ik-test-visual");
    const levelChart=page.locator(".ik-def-decision-flow");
    assert.match(await levelChart.innerText(),/Restore DEF quantity; inspect for loss/i);
    assert.match(await levelChart.innerText(),/Test level feedback/i);
    const recordLevelEvidence=async()=>{
     for(const field of await page.locator("[data-mack-reading]").all())await field.fill("Synthetic observed evidence");
     await page.locator("#mackTestCondition").fill("Synthetic comparable conditions");
     await page.locator("#mackTestSpec").fill("Synthetic applicable procedure");
    };
    await dcc("Actual level low and reported level agrees",/Compare actual DEF level/i);
    assert.match(await page.locator('section.guard[role="status"]').innerText(),/actual quantity, reported level/i);
    await recordLevelEvidence();
    await dcc("Actual level low and reported level agrees",/Restore DEF quantity/i);
    await recordLevelEvidence();
    await dcc("Normal low quantity corrected; no leak found",/Repeat physical level/i);
    await recordLevelEvidence();
    await dcc("Level agrees and original warning condition resolved",/Verify DEF level/i);
    await recordLevelEvidence();
    await dcc("Original condition resolved; no component defect established",/Verify DEF level/i);
   }
   await openFault("P056200");await dcc("Reporting ECU and applicable voltage test confirmed",/Check voltage at battery posts/i);
   const dccTrace=page.locator("#ikCircuitTrace");
   assert.equal(await page.locator('[data-circuit-id="battery-voltage"]').count(),1);
   await dccTrace.selectOption("Battery-post voltage (V)");
   assert.equal(await page.locator('[data-component="bank"][data-trace-selected="true"]').count(),1);
   assert.equal(await page.locator(".choice-list input:checked").count(),0);
   await dcc("Battery supply meets applicable criteria",/Measure voltage across ECU supply and return/i);
   assert.equal(await page.locator('[data-circuit-id="ecu-terminal-voltage"]').count(),1);
   assert.deepEqual(await dccTrace.locator("option").evaluateAll(els=>els.map(e=>e.value)),["","Battery-post voltage (V)","Effective ECU voltage (V)"]);
   const dccVoltageLimit=async(label,raw,min,max,unit="v")=>{
    await page.locator('[data-mack-reading="'+label+'"]').fill(raw);
    await page.locator("#mackTestSpec").fill("Synthetic procedure only");
    await page.locator("#mackTestCondition").fill("Synthetic loaded test point");
    if(!await page.locator(".ik-limit-details:has(#ikLimitReading)").evaluate(el=>el.open))await page.locator(".ik-limit-details:has(#ikLimitReading) > summary").click();
    await page.locator("#ikLimitReading").selectOption(label);
    await page.locator("#ikLimitUnit").selectOption(unit);
    await page.locator("#ikLimitLower").fill(min);
    await page.locator("#ikLimitUpper").fill(max);
    await page.locator("#ikLimitConfirmed").check();
   };
   await dccVoltageLimit("Effective ECU voltage (V)","2 V","10","14");
   assert.equal(await page.locator('[data-component="ecu-meter"][data-measured-reading="true"]').count(),1);
   assert.equal(await page.locator('[data-component="battery-meter"][data-measured-reading="true"]').count(),0);
   await dccTrace.selectOption("Battery-post voltage (V)");
   assert.equal(await page.locator('[data-component="battery-meter"][data-trace-selected="true"]').count(),1);
   assert.equal(await page.locator('[data-component="ecu-meter"][data-measured-reading="true"]').count(),1);
   await page.locator('[data-mack-reading="ECU reported voltage (V)"]').focus();
   assert.equal(await dccTrace.inputValue(),"");
   assert.equal(await page.locator("[data-trace-selected]").count(),0);
   assert.equal(await page.locator("#ikLimitConfirmed").isChecked(),true);
   await screen("dcc-ecu-terminal-voltage",".ik-circuit-illustration");
   await dcc("Effective ECU voltage low with battery supply acceptable",/Measure loaded positive-side voltage drop/i);
   assert.match(await page.locator(".ik-test-visual svg").getAttribute("aria-label"),/positive-side voltage drop/i);
   await dccVoltageLimit("Loaded positive-side voltage drop (V)","800 mV","","200","mv");
   assert.equal(await page.locator('[data-test-point][data-measured-reading="true"]').count(),2);
   await screen("dcc-ecu-positive-drop",".ik-test-visual");
   await dcc("Positive feed drop acceptable",/Measure loaded positive-side voltage drop/i);
   assert.match(await page.locator('section.guard[role="status"]').innerText(),/confirmed entered limit/i);
   assert.equal(await page.locator("#ikLimitConfirmed").isChecked(),true);
   await page.locator('[data-mack-reading="Loaded positive-side voltage drop (V)"]').fill("100 mV");
   assert.equal(await page.locator("#ikLimitConfirmed").isChecked(),false);
   assert.equal(await page.locator("[data-measured-reading]").count(),0);
   await page.locator("#ikLimitConfirmed").check();
   await dcc("Positive feed drop acceptable",/Measure loaded ECU return voltage drop/i);
   assert.match(await page.locator(".ik-test-visual svg").getAttribute("aria-label"),/return-side voltage drop/i);
   await screen("dcc-ecu-return-drop",".ik-test-visual");
   await dcc("Return drop excessive",/Correct the isolated ECU supply defect/i);
   await dcc("Defect confirmed and corrected",/Repeat battery and ECU voltage checks/i);
   await dcc("Original voltage fault corrected; loaded tests pass",/Verify ECU supply/i);
   await openFault("P117900");await dcc("Applicable PTO and start-inhibit procedure confirmed",/Compare PTO request/i);
   assert.match(await page.locator(".ik-test-visual svg").getAttribute("aria-label"),/actual PTO feedback/i);
   await screen("dcc-pto-inhibit",".ik-test-visual");
   await dcc("PTO legitimately active; start inhibited",/Disengage PTO using normal controls/i);
   await dcc("PTO inactive and normal start restored",/Recheck PTO status/i);
   await dcc("PTO status correct and normal start restored",/Verify starting behavior/i);
   await dcc("Original condition resolved; no component defect established",/Verify starting behavior/i);
   assert.equal(errors.length,0,errors.join("\\n"));
   for(const code of ["SPN789FMI9","SPN790FMI9","SPN792FMI7"]){
    await openFault(code);
    await dcc("Applicable definition and test procedure confirmed",/Compare wheel-speed channels|Inspect wheel-end response/i);
    assert.equal(await page.locator("#measurements").inputValue(),"");
    assert.match(await page.locator(".ik-test-visual svg").getAttribute("aria-label"),/Wheel speed sensor and tone ring/i);
    await screen("dcc-"+code,".ik-test-visual");
    await page.getByText("Add measurements (optional)",{exact:true}).click();
    await page.locator("#measurements").fill(code+" local reading");
    await dcc("Local wheel-speed signal missing or abnormal",/Inspect the indicated wheel end/i);
   }
   await openFault("SPN789FMI9");
   await dcc("Applicable definition and test procedure confirmed",/Compare wheel-speed channels/i);
   assert.equal(await page.locator("#measurements").inputValue(),"SPN789FMI9 local reading");
   await openFault("U041500");
   await dcc("Applicable definition and test procedure confirmed",/Compare source and receiving controller data/i);
   assert.match(await page.locator(".ik-test-visual svg").getAttribute("aria-label"),/Source ECU to Bus \/ gateway to Receiving ECU/i);
   await screen("dcc-U041500",".ik-test-visual");
   await dcc("Source controller offline or resetting",/Prove source ECU power and return/i);
   await openFault("U010087");
   await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/Can Tech Tool communicate with the engine ECU/i);
   await dcc("Engine ECU and aftertreatment ECU both offline; other controllers respond",/Check power and grounds for BOTH offline controllers/i);
   await screen("dcc-U010087",".ik-test-visual");
   await dcc("No power at supply fuse inputs / external fuse box",/Does the external fuse box have its incoming battery feed/i);
   await page.locator("#mackReading0").fill("12.6 V");
   await page.locator("#mackReading1").fill("0 V");
   await screen("dcc-U010087-main-feed",".ik-mack-readings");
   await dcc("Main incoming battery feed missing",/Trace the missing main power feed/i);
   assert.match(await page.locator(".ik-test-visual").innerText(),/firewall pass-through/i);
   const originalDccCircuit=page.locator('[data-circuit-id="distribution"]');
   assert.equal(await originalDccCircuit.getAttribute("data-provenance"),"original-conceptual");
   assert.equal(await originalDccCircuit.locator('[data-test-point="a"][data-on-wire="protected-feed"]').count(),1);
   assert.equal(await originalDccCircuit.locator('[data-test-point="b"][data-on-wire="downstream-feed"]').count(),1);

   await dcc("Broken cable / open connection found at firewall pass-through",/Correct the proven communication defect/i);
   assert.equal(await page.locator('input[name="choice"]:checked').count(),0);
   const emsReadings=await page.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).flatMap(s=>Object.values(s.entries||{})).map(e=>e.measurements?.mackTestEvidence).filter(Boolean));
   assert.ok(emsReadings.some(r=>r.values["Main incoming fuse-box voltage (V)"]==="0 V"));
   for(const [code,heading,choice,condition,retest,verify] of [
    ["P114000",/Compare oil temperature and engine-brake request/i,"Inactive code; applicable informational condition confirmed",/Record informational cold-oil event/i,/Recheck normal operating temperature/i,/Verify engine-brake condition/i],
    ["P106063",/Review starting gear, vehicle load and clutch response/i,"Event explained by starting gear or load; no independent symptom",/Record load-related operating event/i,/Recheck normal take-off conditions/i,/Verify clutch operating condition/i],
    ["P105594",/Compare service brake input and shift authorization/i,"Normal shift interlock event confirmed; no other symptom",/Record normal brake-before-shift requirement/i,/Recheck brake application/i,/Verify brake input and shift interlock/i]
   ]){
    await openFault(code);await dcc("Applicable definition and test procedure confirmed",heading);
    await screen("dcc-"+code,".ik-test-visual");
    await dcc(choice,condition);await dcc("Normal operating condition confirmed; no defect found",retest);
    await dcc("Original condition meets applicable criteria",verify);
    await dcc("Original condition resolved; no component defect established",verify);
   }
   assert.equal(errors.length,0,errors.join("\\n"));
   // Separate synthetic case for remaining Mack records. No live cloud data.
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
   for(const [id,value] of Object.entries({year:"2020",make:"Mack",model:"GR64F",engine:"MP8",emissions:"US17+OBD16",complaint:"Synthetic multi-fault test"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();if(id==="vin"&&!await page.locator("#dccVinAlternatives").evaluate(el=>el.open))await page.locator("#dccVinAlternatives > summary").click();await page.locator("#"+id).fill(value);}
   await page.locator("#intakeFaultCodes").fill("P256000, P050700, PSID40FMI7, U104407, PPID1592FMI12, SID244FMI12, PSID33FMI12, PSID104, PSID10, PSID4FMI3, PSID14FMI3, P100D62, PSID230FMI9, P008A00, P008700, P205B64, P016F00");
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflow").selectOption("check_engine_light");
   await page.locator("#start").click();
   for(const [code,heading,choice,next] of [
    ["P256000",/Compare cold coolant level/i,"Actual coolant level below applicable limit",/Locate coolant loss/i],
    ["P050700",/Compare requested and actual engine speed/i,"Commanded idle unexpectedly elevated",/Trace idle request/i],
    ["PSID40FMI7",/Compare steering wheel button operation/i,"Physical control or local input does not respond correctly",/Isolate the local steering wheel button/i],
    ["U104407",/Compare cruise control panel operation/i,"Local input correct but received command incorrect",/Trace source command/i],
    ["PPID1592FMI12",/Compare cruise control panel operation/i,"Physical control or local input does not respond correctly",/Isolate the local cruise control panel/i],
    ["SID244FMI12",/Compare cruise enable switch operation/i,"Physical control or local input does not respond correctly",/Isolate the local cruise enable switch/i],
    ["PSID33FMI12",/Compare high\/low beam switch operation/i,"Local input correct but received command incorrect",/Trace source command/i],
    ["PSID104",/Compare washer pump command/i,"Load current absent or below applicable criteria",/Isolate open load/i],
    ["PSID10",/Compare left brake lamp command/i,"Excess current or grounded path confirmed",/Isolate excessive current/i],
    ["PSID4FMI3",/Compare right low beam command/i,"Unexpected voltage present at documented test boundary",/Isolate unintended supply/i],
    ["PSID14FMI3",/Compare right-front turn signal command/i,"Unexpected voltage present at documented test boundary",/Isolate unintended supply/i],
    ["P100D62",/Compare brake source signals/i,"Physical brake state and source signal disagree",/Isolate incorrect brake source/i],
    ["PSID230FMI9",/Compare shutdown event/i,"Power interruption or reset confirmed",/Isolate VECU power/i],
    ["P008A00",/Measure approved low-side fuel supply pressure/i,"Actual low-side pressure outside specification",/Isolate low-pressure delivery/i],
    ["P008700",/Compare requested and actual rail pressure/i,"Low-side supply passes but rail pressure or feedback abnormal",/Isolate rail pressure control/i]
   ]){
    // PSID10 is also a prefix of PSID104; match the exact displayed code.
    const drawer=page.locator("#work .ik-case-context");if(!await drawer.evaluate(el=>el.open))await drawer.locator(":scope > summary").click();
    const row=page.locator(".case-fault-row").filter({has:page.getByText(code,{exact:true})});
    await row.getByRole("button",{name:"OPEN",exact:true}).click();
    if(code==="P008A00"){
     await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/Inspect the fuel supply/i);
     await screen("dcc-P008A00-inspection","[data-illustration=\"fuel-system\"]");
     await dcc("No visible supply issues found",heading);
    }else await dcc("Applicable definition and test procedure confirmed",heading);
    await screen("dcc-"+code,".ik-test-visual");
    await dcc(choice,next);
   }
   // Reconcile a conflicting catalog controller through the actual guided UI.
   await openFault("P050700");
   const controllerDetails=page.locator(".ik-controller-details");
   assert.equal(await controllerDetails.evaluate(el=>el.open),false,"Ordinary fault identity editor stays compact");
   await controllerDetails.locator(":scope > summary").click();
   await page.locator("[data-guided-controller-input]").fill("ABS");
   await page.locator("[data-save-guided-controller]").click();
   await title(".step-focus:not(#fault-research) h2",/Reconcile reporting controller/i);
   assert.equal(await controllerDetails.evaluate(el=>el.open),true,"Controller conflict exposes the correction control");
   await page.locator("[data-guided-controller-input]").fill("EMS");
   await page.locator("[data-save-guided-controller]").click();
   assert.equal(await controllerDetails.evaluate(el=>el.open),false,"Resolved controller returns to compact view");
   await dcc("Applicable definition and test procedure confirmed",/Compare requested and actual engine speed/i);
   await openFault("P205B64");
   await page.locator("[data-guided-fault-status]").selectOption("active");
   // Code-only intake has no reporting ECU. The new applicability gate must
   // hold until the technician explicitly supplies it from the scan.
   await dcc("At least one listed yellow UQLS fault active/confirmed and applicability verified",/Confirm the bulletin applies/i);
   await page.locator("[data-guided-controller-input]").fill("ACM");
   await page.locator("[data-save-guided-controller]").click();
   await title(".step-focus:not(#fault-research) h2",/Confirm the bulletin applies/i);
   await dcc("At least one listed yellow UQLS fault active/confirmed and applicability verified",/Inspect the UQLS harness connectors/i);
   await screen("dcc-uqls-connector",".ik-test-visual");
   await dcc("No pin, wire, corrosion or moisture damage found",/Verify DEF quality/i);
   await dcc("DEF quality acceptable per Mack specification",/Check the DEF tank for freezing/i);
   await dcc("Tank is not frozen",/Verify DEF tank fill level/i);
   await dcc("Tank adequately filled per Mack procedure",/Run the Mack repeat-fault check/i);
   await dcc("Repeat sequence completed; one or more listed yellow UQLS faults returned active/confirmed",/Use the result to decide/i);
   await dcc("One or more listed yellow UQLS faults returned active/confirmed after repeat test",/Verify completed UQLS repair/i);
   await dcc("Repair pending or verification incomplete",/Verify completed UQLS repair/i);
   await dcc("Authorized UQLS repair completed; fresh scan and prescribed verification pass",/Verify completed UQLS repair/i);
   await openFault("P016F00");
   await title(".step-focus:not(#fault-research) h2",/Confirm vehicle applicability/i);
   await screen("dcc-p016f",".ik-test-visual");
   await page.locator(".ik-source-details > summary").click();
   const railReferences=page.locator(".ik-source-details .case-card").filter({has:page.locator("[data-procedure-source-status]")});
   const expectedRailReferences=["K01029637","K40914241","K94743326","Mack FSB 237-021 rev 2","Mack S7567","CBR-2606-1","K12213022"];
   assert.equal(await railReferences.locator("a").count(),expectedRailReferences.length,"Every curated common-rail reference must appear once");
   for(const title of expectedRailReferences){
    const link=railReferences.locator("a").filter({hasText:title});
    assert.equal(await link.count(),1,title+" must have exactly one link");
    assert.ok(await link.isVisible(),title);
   }
   await page.locator(".ik-source-details > summary").click();

   // Reopen a generated fault workflow from a fresh document, not the in-memory catalog.
   const savedFaultCase=await page.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).find(c=>c.complaint==="Synthetic multi-fault test"));
   assert.ok(savedFaultCase?.workflowId?.startsWith("fault_guidance_"));
   assert.ok(savedFaultCase.guidedFaultFlows[savedFaultCase.workflowId]);
   await page.goto(origin+"/diagnostics.html?localCaseId="+encodeURIComponent(savedFaultCase.id));
   await title(".step-focus:not(#fault-research) h2",/Confirm vehicle applicability/i);
   assert.equal(await page.locator("#work .choice-list input:checked").count(),0);
   const restoredFaultCase=await page.evaluate(id=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).find(c=>c.id===id),savedFaultCase.id);
   assert.deepEqual(restoredFaultCase.entries,savedFaultCase.entries,"Resuming a generated fault must preserve stored evidence");
   // Correct an existing investigated code in the original scan, not its evidence.
   const correctionFixture=structuredClone(restoredFaultCase);
   correctionFixture.id="fixture-fault-identity-correction";
   correctionFixture.workflowId="check_engine_light";correctionFixture.currentStep=0;delete correctionFixture.activeFaultId;
   const oldFault=correctionFixture.entries.complaint.faultCodes.find(f=>f.code==="P008A00");
   assert.ok(oldFault);
   const oldFlow="fault_guidance_"+oldFault.id.replace(/[^a-z0-9]+/gi,"_");
   const oldKeys=Object.keys(correctionFixture.entries).filter(k=>k.startsWith(oldFlow+"::"));
   assert.ok(oldKeys.length);
   await page.evaluate(fixture=>{const cases=JSON.parse(localStorage.getItem("ironknuckle.sessions.v1"));cases.push(fixture);localStorage.setItem("ironknuckle.sessions.v1",JSON.stringify(cases));},correctionFixture);
   await page.goto(origin+"/diagnostics.html?localCaseId="+correctionFixture.id);
   const row=page.locator(".fault-code-item").filter({has:page.getByText("P008A00",{exact:true})});
   await row.locator("[data-edit-fault]").click();
   await page.locator("#faultCode").fill("P040100");
   await page.locator("#faultController").fill("EMS");
   await page.locator("#addFaultCode").click();
   const corrected=await page.evaluate(id=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).find(c=>c.id===id),correctionFixture.id);
   const replacement=corrected.entries.complaint.faultCodes.find(f=>f.code==="P040100");
   assert.ok(replacement&&replacement.id!==oldFault.id);
   for(const key of oldKeys)assert.ok(!Object.hasOwn(corrected.entries,key)&&Object.entries(corrected.entries).some(([k,e])=>k.startsWith("superseded::identity-correction::"+key)&&JSON.stringify(e)===JSON.stringify(correctionFixture.entries[key])));
   await page.locator(".fault-code-item").filter({has:page.getByText("P040100",{exact:true})}).getByRole("button",{name:"Diagnose this fault"}).click();
   await page.waitForFunction(()=>document.querySelector("#work .step-focus:not(#fault-research) h2")?.textContent.length>0);
   const newCase=await page.evaluate(id=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).find(c=>c.id===id),correctionFixture.id);
   assert.equal(newCase.workflowId,"fault_guidance_"+replacement.id.replace(/[^a-z0-9]+/gi,"_"));
   assert.equal(await page.locator("#work .choice-list input:checked").count(),0);


   assert.equal(errors.length,0,errors.join("\\n"));
   for(const make of ["Mack","Volvo"])for(const code of ["P040100","P040200"]){
    await page.goto(origin+"/diagnostics.html");
    await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
    await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
    for(const [id,value] of Object.entries({year:"2022",make,model:make==="Mack"?"Anthem":"VNL",engine:make==="Mack"?"MP8":"D13",complaint:"Check engine light"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();if(id==="vin"&&!await page.locator("#dccVinAlternatives").evaluate(el=>el.open))await page.locator("#dccVinAlternatives > summary").click();await page.locator("#"+id).fill(value);}
    await page.locator("#intakeFaultCodes").fill(code);
    await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();
    await openFault(code);
    assert.equal(await page.locator(".ik-source-details").evaluate(el=>el.open),false);
    assert.ok(await page.locator(".ik-action-list").first().isVisible());
    assert.ok(await page.locator(".ik-step-reference").isVisible());
    await page.locator(".ik-source-details > summary").click();
    if(make==="Mack"&&code==="P040100"){
     assert.equal(await page.locator("[data-procedure-source-status]").getAttribute("data-procedure-source-status"),"primary-reference");
     // Exercise an actual late source response while unsaved results are on screen.
     let finishSearch,notifyStarted;
     const pending=new Promise(resolve=>{finishSearch=resolve;});
     const started=new Promise(resolve=>{notifyStarted=resolve;});
     await page.route("**/public-oem-search",async route=>{
      const headers={"access-control-allow-origin":"*","access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"content-type"};
      if(route.request().method()==="OPTIONS")return route.fulfill({status:204,headers});
      notifyStarted();await pending;
      return route.fulfill({status:200,headers,contentType:"application/json",body:JSON.stringify({results:[],searchStatus:"no-results",searchedAt:new Date().toISOString()})});
     });
     await page.locator("#retryFaultSourceSearch").click();
     await started;
     await page.getByText("Add measurements (optional)",{exact:true}).click();
     await page.locator("#measurements").fill("Unsaved EGR reading");
     await page.getByLabel("Applicable definition and test procedure confirmed",{exact:true}).check();
     finishSearch();
     await page.getByText("The search providers returned no indexed matches. Zero results do not mean no bulletin exists.",{exact:true}).waitFor({state:"visible"});
     assert.equal(await page.locator("#measurements").inputValue(),"Unsaved EGR reading");
     assert.equal(await page.getByLabel("Applicable definition and test procedure confirmed",{exact:true}).isChecked(),true);
     await page.unroute("**/public-oem-search");
     await page.getByText("Add measurements (optional)",{exact:true}).click();
    }
    await page.locator(".ik-source-details > summary").click();
    assert.ok(await page.locator("#next").evaluate(el=>Boolean(el.compareDocumentPosition(document.querySelector(".case-summary"))&Node.DOCUMENT_POSITION_FOLLOWING)));
    const fillEgr=async()=>{for(const field of await page.locator("[data-mack-reading]").all())await field.fill("Synthetic documented result");await page.locator("#mackTestCondition").fill("Synthetic stationary test");await page.locator("#mackTestSpec").fill("Synthetic current procedure");};
    await fillEgr();
    await dcc("Applicable definition and test procedure confirmed",/Compare EGR command/i);
    await dcc("Valve response or physical EGR flow abnormal",/Compare EGR command/i);
    await fillEgr();
    await page.locator("#mackReading0").fill("35%");await page.locator("#mackReading1").fill("32%");
    if(make==="Mack"&&code==="P040100")await screen("dcc-EGR-readings",".ik-mack-readings");
    assert.match(await page.locator(".ik-test-visual svg").getAttribute("aria-label"),/EGR valve/i);
    if(code==="P040100")await screen("dcc-"+make+"-EGR",".ik-test-visual");
    await dcc("Valve response or physical EGR flow abnormal",/Isolate EGR valve (?:response|sealing)/i);
    await fillEgr();await dcc("Defect identified by applicable tests",/Correct the proven EGR flow defect/i);
    await fillEgr();await dcc("Defect confirmed and corrected",/Repeat EGR system analysis/i);
    await dcc("Original condition meets applicable criteria",/Repeat EGR system analysis/i);
    await fillEgr();await dcc("Original condition meets applicable criteria",/Verify .*EGR/i);
    if(make==="Mack"){const readings=await page.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).flatMap(s=>Object.values(s.entries||{})).map(e=>e.measurements?.mackTestEvidence).filter(Boolean));assert.ok(readings.some(r=>r.values["Commanded EGR valve position"]==="35%"&&r.condition==="Synthetic stationary test"));}
   }
   // Exact boost paths share the stage-specific visual and evidence gate.
   for(const [make,code] of [["Mack","P029900"],["Volvo","P023400"]]){
    const low=code==="P029900";
    await page.goto(origin+"/diagnostics.html");
    await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
    await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
    for(const [id,value] of Object.entries({year:"2022",make,model:make==="Mack"?"Anthem":"VNL",engine:make==="Mack"?"MP8":"D13",complaint:"Check engine light"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
    await page.locator("#intakeFaultCodes").fill(code);
    await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();
    await openFault(code);
    const fillBoost=async(actual,estimated="150 kPa")=>{
     for(const field of await page.locator("[data-mack-reading]").all())await field.fill("Synthetic documented result");
     await page.locator("#mackTestCondition").fill("Synthetic approved test");await page.locator("#mackTestSpec").fill("Synthetic current procedure");
     if(actual!==undefined){await page.locator('[data-mack-reading="Estimated boost pressure"]').fill(estimated);await page.locator('[data-mack-reading="Actual boost pressure"]').fill(actual);await page.locator('[data-mack-reading="Pressure basis for both readings"]').fill("absolute");}
    };
    await fillBoost();
    await dcc("Applicable definition and test procedure confirmed",/Compare estimated and actual boost pressure/i);
    assert.equal(await page.locator('[data-illustration="boost-air-path"]').getAttribute("data-boost-focus"),"comparison");
    assert.equal(await page.locator('figure[aria-label="Boost diagnostic flowchart"]').count(),1);
    await fillBoost(low?"200 kPa":"100 kPa");
    await dcc("Actual pressure deviation supported; feedback plausible",/Compare estimated and actual boost pressure/i);
    await fillBoost(low?"100 kPa":"200 kPa");
    await dcc("Actual pressure deviation supported; feedback plausible",low?/Trace the low-boost air and control path/i:/Trace the excessive-boost control path/i);
    assert.equal(await page.locator('[data-illustration="boost-air-path"]').getAttribute("data-boost-focus"),"air-path");
    if(low)await screen("dcc-boost-air-path",".ik-test-visual");
    await fillBoost();await dcc("Defect identified by applicable tests",/Correct the proven boost-pressure defect/i);
    await fillBoost();await dcc("Defect confirmed and corrected",/Repeat the original boost monitor test/i);
    await fillBoost("150 psi");await dcc("Original condition meets applicable criteria",/Repeat the original boost monitor test/i);
    await fillBoost("150 kPa");await dcc("Original condition meets applicable criteria",/Verify .*boost monitor/i);
   }
   for(const [make,code] of [["Volvo","P226C00"],["Mack","U010C00"],["Mack","P006964"]]){
    const actuator=code==="P226C00",map=code==="P006964";
    await page.goto(origin+"/diagnostics.html");
    await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
    await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
    for(const [id,value] of Object.entries({year:"2022",make,model:make==="Mack"?"Anthem":"VNL",engine:make==="Mack"?"MP8":"D13",complaint:"Check engine light"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
    await page.locator("#intakeFaultCodes").fill(code);await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();await openFault(code);
    const fill=async(repeat=false)=>{
     for(const field of await page.locator("[data-mack-reading]").all())await field.fill("Synthetic documented result");
     await page.locator("#mackTestCondition").fill("Synthetic approved test");await page.locator("#mackTestSpec").fill("Synthetic current procedure");
     if(await page.locator('[data-mack-reading="Commanded actuator position"]').count()){await page.locator('[data-mack-reading="Commanded actuator position"]').fill("50 %");await page.locator('[data-mack-reading="Actual actuator position"]').fill(repeat?"50 %":"30 %");}
     if(await page.locator('[data-mack-reading="MAP absolute pressure"]').count()){await page.locator('[data-mack-reading="MAP absolute pressure"]').fill(repeat?"100 kPa":"80 kPa");await page.locator('[data-mack-reading="Barometric reference pressure"]').fill("100 kPa");}
    };
    await fill();await dcc("Applicable definition and test procedure confirmed",actuator?/Compare commanded and actual boost response/i:map?/Compare MAP with an approved pressure reference/i:/Check turbo actuator availability and network scope/i);
    assert.equal(await page.locator('figure[aria-label="Turbo and feedback diagnostic flowchart"]').count(),1);
    assert.equal(await page.locator("[data-turbo-focus]").getAttribute("data-turbo-focus"),"comparison");
    const choice=actuator?"Actuator command present but position does not follow":map?"Pressure feedback mismatch; sensing path concern":"Turbo actuator offline or supply / return abnormal";
    const compareTitle=actuator?/Compare commanded and actual boost response/i:map?/Compare MAP with an approved pressure reference/i:/Check turbo actuator availability and network scope/i;
    await dcc(choice,compareTitle);
    await fill();await dcc(choice,actuator?/Isolate actuator supply/i:map?/Check sensing port and independent pressure/i:/Isolate actuator power and connector boundary/i);
    assert.equal(await page.locator("[data-turbo-focus]").getAttribute("data-turbo-focus"),"first-boundary");
    if(actuator)await screen("dcc-volvo-vgt-boundaries",".ik-test-visual");
    await fill();await dcc("Defect identified by applicable tests",/Correct the proven/i);
    await fill();await dcc("Defect confirmed and corrected",/Repeat /i);
    await fill(true);await dcc("Original condition meets applicable criteria",/Verify /i);
   }
   for(const [make,code] of [["Mack","P00C600"],["Volvo","P009400"],["Mack","P2A1700"]]){
    const crank=code==="P00C600",leak=code==="P009400";
    await page.goto(origin+"/diagnostics.html");
    await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
    await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
    for(const [id,value] of Object.entries({year:"2019",make,model:make==="Mack"?"Anthem":"VNL",engine:make==="Mack"?"MP8":"D13",complaint:"Check engine light"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
    await page.locator("#intakeFaultCodes").fill(code);await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();await openFault(code);
    const fill=async(repeat=false,notRun=false)=>{
     for(const field of await page.locator("[data-mack-reading]").all()){
      const key=await field.getAttribute("data-mack-reading");
      const pressure={"Actual low-side fuel pressure":repeat?"400 kPa":"200 kPa","Applicable low-side minimum":"300 kPa","Requested rail pressure":"500 bar","Actual rail pressure":repeat?"495 bar":"200 bar","Applicable rail minimum":"450 bar","Applicable rail tracking tolerance":"20 bar"};
      await field.fill(pressure[key]||(key.startsWith("Original independent test verdict")?(notRun?"not run":"pass"):key.startsWith("Oil / fuel safety verdict")?"safe":key.startsWith("Fresh exact DTC status")?"inactive":key.startsWith("Original monitor disposition")?"pass":key.startsWith("OEM monitor removal verified")?"not applicable":"Synthetic documented case-specific result"));
     }
     await page.locator("#mackTestCondition").fill("Synthetic approved condition");await page.locator("#mackTestSpec").fill("Synthetic current procedure");
    };
    const compare=crank?/Compare supply and cranking rail-pressure readings/i:leak?/Evaluate actual leak evidence and monitor applicability/i:/Compare supply, control and pumping contribution/i;
    await fill();await dcc("Applicable definition and test procedure confirmed",compare);
    assert.equal(await page.locator('figure[aria-label="Common-rail pressure and performance flowchart"]').count(),1);
    assert.equal(await page.locator("[data-fuel-mechanical-focus]").getAttribute("data-fuel-mechanical-focus"),"compare");
    const choice=crank?"Cranking rail pressure low and low-side supply below current minimum":leak?"Physical leakage, dilution or documented vent/filter concern":"Supply or documented electrical boundary abnormal";
    await dcc(choice,compare);
    await fill();await dcc(choice,crank?/Localize low-side delivery and prime/i:leak?/Localize actual leakage or contamination/i:/Localize supply or documented electrical control/i);
    assert.equal(await page.locator("[data-fuel-mechanical-focus]").getAttribute("data-fuel-mechanical-focus"),"first");
    await screen("dcc-fuel-"+(crank?"crank":leak?"leak":"metering"),".ik-test-visual");
    await fill();await dcc("Defect identified by applicable tests",/Correct the proven/i);
    await fill();const repeat=crank?/Repeat original cranking pressure test/i:leak?/Repeat authorized independent leak and safety evaluation/i:/Repeat original pumping contribution and pressure test/i;
    await dcc("Defect confirmed and corrected",repeat);
    await fill(true,true);await dcc("Original condition meets applicable criteria",repeat);
    await fill(true);await dcc("Original condition meets applicable criteria",/Verify /i);
   }
   for(const code of ["P008A00","P008700","P016F00","P228F00"]){
    await page.goto(origin+"/diagnostics.html");
    await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
    await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
    for(const [id,value] of Object.entries({year:"2019",make:"Volvo",model:"VNL",engine:"D13",emissions:"US17+OBD19",complaint:"Check engine light"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
    await page.locator("#intakeFaultCodes").fill(code);await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();await openFault(code);
    assert.equal(await page.locator('.ik-test-visual [data-illustration="fuel-system"], .ik-test-visual[data-illustration="fuel-system"]').count(),1);
    await page.locator(".ik-source-details > summary").click();
    const refs=page.locator(".ik-source-details .case-card").filter({has:page.locator("[data-procedure-source-status]")});
    assert.match(await refs.innerText(),/Volvo|K01029637/);
    assert.doesNotMatch(await refs.innerText(),/Mack S7567|Mack GDC25-002|CBR-2606-1/);
    await page.locator(".ik-source-details > summary").click();
    // Code-only intake must keep the matching public candidate at fault
    // level until the reported EMS is recorded. Then the existing initial
    // test can show the Volvo-specific filing without duplicating the card.
    const libraryPanel=page.locator("#dccReviewedBulletins");
    assert.equal(await page.locator("#dccCaseBulletinResearch").count(),0,"focused fault replaces the case-level panel");
    const primerCard=libraryPanel.locator(".case-card").filter({hasText:"CBR-2606-1"});
    const primerMatch=["P008A00","P016F00"].includes(code);
    assert.equal(await primerCard.count(),primerMatch?1:0);
    if(primerMatch){
     const libraryDetails=libraryPanel.locator("xpath=..");
     assert.match(await libraryDetails.locator("summary").innerText(),/1 published lead/);
     await libraryDetails.locator("summary").click();
     assert.ok(await primerCard.isVisible());
     assert.match(await libraryPanel.innerText(),/fault-level reading aids, not linked test instructions/);
     assert.match(await primerCard.getByRole("link",{name:/Technical Library/}).getAttribute("href"),/reference=CBR-2606-1/);
     assert.equal(await page.locator(".ik-step-bulletins strong").filter({hasText:"CBR-2606-1"}).count(),0);
     assert.equal(await page.locator("#work .choice-list input:checked").count(),0);
     assert.equal(await primerCard.getByRole("link",{name:/Source/}).getAttribute("href"),"https://oemdtc.com/tsb/11040297/");
     await libraryDetails.locator("summary").click();
     const identityDetails=page.locator(".ik-controller-details");
     if(await identityDetails.count())await identityDetails.locator("summary").click();
     await page.locator("[data-guided-controller-input]").fill("EMS");
     await page.locator("[data-save-guided-controller]").click();
     const stepPrimer=page.locator(".ik-step-bulletins article").filter({hasText:"CBR-2606-1"});
     assert.equal(await stepPrimer.count(),1);
     assert.ok(await stepPrimer.isVisible());
     assert.match(await stepPrimer.innerText(),/no automatic correction or test credit/);
     await stepPrimer.locator("summary").click();
     const original=stepPrimer.getByRole("link",{name:/Open original source/});
     assert.ok(await original.isVisible());
     assert.equal(await original.getAttribute("href"),"https://oemdtc.com/tsb/11040297/");
     await stepPrimer.locator("summary").click();
     assert.equal(await primerCard.count(),0,"Same filing must not be duplicated in the library disclosure");
     assert.equal(await page.locator("#work .choice-list input:checked").count(),0);
    }
    if(code==="P016F00")assert.ok(await page.getByText("Confirm related fault status from the current scan",{exact:true}).isVisible());
   }
   for(const [make,code] of [["Mack","P025900"],["Volvo","P009B13"]]){
    const relief=code==="P009B13";
    await page.goto(origin+"/diagnostics.html");
    await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
    await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
    for(const [id,value] of Object.entries({year:"2019",make,model:make==="Mack"?"Anthem":"VNL",engine:make==="Mack"?"MP8":"D13",complaint:"Check engine light"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
    await page.locator("#intakeFaultCodes").fill(code);await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();await openFault(code);
    const fill=async()=>{
     for(const field of await page.locator("[data-mack-reading]").all()){const key=await field.getAttribute("data-mack-reading");await field.fill(key.startsWith("Original circuit test verdict")||key.startsWith("Original monitor verdict")?"pass":key.startsWith("Fresh exact DTC status")?"inactive":"Synthetic documented case-specific result");}
     await page.locator("#mackTestCondition").fill("Synthetic approved condition");await page.locator("#mackTestSpec").fill("Synthetic current procedure");
    };
    await fill();await dcc("Applicable definition and test procedure confirmed",/Establish documented circuit and test availability/i);
    assert.equal(await page.locator('figure[aria-label="Common-rail control diagnostic flowchart"]').count(),1);
    assert.equal(await page.locator("[data-fuel-circuit-focus]").getAttribute("data-fuel-circuit-focus"),"prerequisite");
    const choice=relief?"Documented external defect or current authorized relief service direction":"Documented external circuit abnormal";
    await dcc(choice,/Establish documented circuit and test availability/i);
    await fill();await dcc(choice,relief?/Localize external defect or confirm relief service direction/i:/Isolate the documented external control circuit/i);
    assert.equal(await page.locator("[data-fuel-circuit-focus]").getAttribute("data-fuel-circuit-focus"),"external");
    await screen(relief?"dcc-volvo-relief-control":"dcc-mack-fuel-control",".ik-test-visual");
    await fill();await dcc("Defect identified by applicable tests",/Correct the proven/i);
    await fill();await dcc("Defect confirmed and corrected",/Repeat original control circuit and monitor/i);
    await fill();await dcc("Original condition meets applicable criteria",/Verify /i);
   }
   for(const code of ["P064200","P222613"]){
    const supply=code==="P064200";
    await page.goto(origin+"/diagnostics.html");
    await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
    await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
    for(const [id,value] of Object.entries({year:"2017",make:"Mack",model:"Anthem",engine:"MP8",complaint:"Check engine light"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
    await page.locator("#intakeFaultCodes").fill(code);await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();await openFault(code);
    const fill=async(repeat=false)=>{
     for(const field of await page.locator("[data-mack-reading]").all())await field.fill("Synthetic documented result");
     await page.locator("#mackTestCondition").fill("Synthetic approved condition");await page.locator("#mackTestSpec").fill("Synthetic current procedure");
     for(const [label,value] of Object.entries(supply?{"Measured reference voltage (V)":repeat?"4.5":"3","Applicable minimum (V)":"4","Applicable maximum (V)":"5"}:{"Reported BARO absolute pressure":repeat?"100 kPa":"80 kPa","Independent ambient absolute pressure":"100 kPa","Applicable absolute pressure difference limit":"1 kPa"})){
      const field=page.locator('[data-mack-reading="'+label+'"]');if(await field.count())await field.fill(value);
     }
    };
    await fill();const compare=supply?/Measure reference supply against current criteria/i:/Compare reported barometric pressure with actual ambient/i;
    await dcc("Applicable definition and test procedure confirmed",compare);
    assert.equal(await page.locator('figure[aria-label="Reference and barometric diagnostic flowchart"]').count(),1);
    const choice=supply?"Measured reference abnormal in exact fault direction":"Actual reference comparison or documented external boundary abnormal";
    await dcc(choice,compare);
    await fill();await dcc(choice,supply?/Localize affected reference branch/i:/Check applicable power, return and sensing boundary/i);
    assert.equal(await page.locator("[data-reference-focus]").getAttribute("data-reference-focus"),"branch");
    await screen(supply?"dcc-reference-group":"dcc-baro-architecture",".ik-test-visual");
    await fill();await dcc("Defect identified by applicable tests",/Correct the proven/i);
    await fill();await dcc("Defect confirmed and corrected",/Repeat /i);
    await fill(true);await dcc("Original condition meets applicable criteria",/Verify /i);
   }
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
   for(const [id,value] of Object.entries({year:"2020",make:"Mack",model:"Anthem",engine:"MP8",complaint:"Regeneration inhibited"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();if(id==="vin"&&!await page.locator("#dccVinAlternatives").evaluate(el=>el.open))await page.locator("#dccVinAlternatives > summary").click();await page.locator("#"+id).fill(value);}
   await page.locator("#intakeFaultCodes").fill("P208064");
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();
   await openFault("P208064");
   assert.equal(await page.locator(".ik-case-tools").evaluate(el=>el.open),false);
   assert.equal(await page.locator("#work .ik-case-context").evaluate(el=>el.open),false);
   assert.equal(await page.locator(".hero").isVisible(),false);
   assert.ok(await page.locator("#work .step-focus:not(#fault-research) h2").evaluate(el=>el.getBoundingClientRect().top-document.querySelector("#work").getBoundingClientRect().top<360),"Current test heading must be near the start of the active workspace");
   await page.locator("#work .ik-case-context > summary").click();
   const faultRow=page.locator(".case-fault-row").filter({has:page.getByText("P208064",{exact:true})});
   assert.ok(await faultRow.locator("strong").evaluate(el=>{const r=document.createRange();r.selectNodeContents(el);return r.getClientRects().length===1&&el.scrollWidth<=el.clientWidth+1;}),"Fault code must fit on one line");
   await page.locator("#work .ik-case-context > summary").click();
   await dcc("Applicable definition and test procedure confirmed",/Review software and compare EGT/i);
   assert.match(await page.locator(".ik-test-visual svg").getAttribute("aria-label"),/EGT sensor 1/i);
   await page.locator("#egt_ambient").fill("68");await page.locator("#egt_sensor1").fill("86");await page.locator("#egt_comparison").fill("70");
   await page.locator("#egtComparisonSensor").fill("EGT 2");
   await page.locator("#egtReferenceCondition").fill("Synthetic reference condition");
   await page.locator('[data-mack-reading="Active / OEM Confirmed status"]').fill("Synthetic current confirmed status");
   const egtChart=page.locator(".ik-def-decision-flow");assert.equal(await egtChart.evaluate(el=>el.open),false);
   await egtChart.locator("summary").click();
   for(const phase of ["first","second","condition"])assert.equal(await egtChart.locator('[data-next-step="functional_egt_'+phase+'"]').count(),1);
   await egtChart.locator("summary").click();

   assert.match(await page.locator("#egtDifferences").innerText(),/18.0°F/);
   await page.locator("#egtUnit").selectOption("C");
   assert.equal(await page.locator("#egt_sensor1").inputValue(),"30");
   assert.match(await page.locator("#egtDifferences").innerText(),/10.0°C/);
   await screen("dcc-P208064",".ik-egt-readings");
   await dcc("Confirmed fault or abnormal EGT response requires physical testing",/Isolate sensor location/i);
   const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).flatMap(s=>Object.values(s.entries||{})).map(e=>e.measurements?.temperatureComparison).filter(Boolean));
   assert.ok(stored.some(m=>m.unit==="C"&&m.sensor1===30&&m.ambient===20&&m.comparisonSensor==="EGT 2"&&m.referenceCondition==="Synthetic reference condition"),"Structured readings must persist with their original stage");
   for(const [code,heading,choice,next] of [
    ["P228F00",/Compare fuel supply and rail-pressure evidence/i,"Low-side delivery or applicable filter/vent defect established",/Isolate the fuel supply defect/i],
    ["P24A400",/Compare soot estimate with DPF pressure evidence/i,"Pressure feedback, soot estimate or event evidence inconsistent",/Validate DPF pressure and soot-monitor inputs/i]
   ]){
    await page.goto(origin+"/diagnostics.html");
    await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
    await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
    for(const [id,value] of Object.entries({year:"2019",make:"Mack",model:"Anthem",engine:"MP8",complaint:"Check engine light"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();if(id==="vin"&&!await page.locator("#dccVinAlternatives").evaluate(el=>el.open))await page.locator("#dccVinAlternatives > summary").click();await page.locator("#"+id).fill(value);}
    await page.locator("#intakeFaultCodes").fill(code);
    await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();
    await openFault(code);
    await dcc("Applicable definition and test procedure confirmed",heading);
    assert.ok(await page.locator(".ik-test-visual svg").isVisible());
    await page.locator("#mackReading0").fill("Synthetic reading");
    if(code==="P24A400"){
     await page.locator('[data-mack-reading="Pressure feedback / sensing passage finding"]').fill("Synthetic inconsistent pressure signal");
     await page.locator("#mackTestCondition").fill("Synthetic approved DPF test conditions");
     await page.locator("#mackTestSpec").fill("Synthetic applicable procedure");
     assert.equal(await page.locator(".ik-def-decision-flow").evaluate(el=>el.open),false);
    }
    await screen("dcc-"+code,".ik-mack-readings");
    await dcc(choice,next);
    const readings=await page.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).flatMap(s=>Object.values(s.entries||{})).map(e=>e.measurements?.mackTestEvidence).filter(Boolean));
    assert.ok(readings.some(r=>Object.values(r.values).includes("Synthetic reading")));
   }
   for(const [code,heading,choice,next] of [
    ["P103100",/Review software status and PM sensor evidence/i,"Applicable software correction required",/Complete the authorized software direction/i],
    ["P24D100",/Review PM sensor status and applicable contamination history/i,"Current applicable sensor repair direction and active or Confirmed status documented",/Confirm authorized PM sensor repair/i],
    ["P102600",/Compare cylinder 5 contribution and learning data/i,"Conditions valid; cylinder 5 contribution remains abnormal",/Isolate cylinder 5 contribution fault/i],
    ["P010800",/Compare engine-off pressure and sensor circuit readings/i,"Supply, return or shared reference abnormal",/Isolate sensor supply or return/i],
    ["P011700",/Compare cold-soak temperature and electrical evidence/i,"Circuit supply/return conditions valid; temperature or sensor response implausible",/Compare sensor response against known temperature/i],
    ["P20EE00",/Compare SCR conversion and DEF delivery evidence/i,"DEF quality, delivery or deposit evidence abnormal",/Isolate DEF delivery or crystallization/i],
    ["P103C00",/Review SCR monitor and inducement evidence/i,"SCR monitor failed or related efficiency fault remains",/Investigate SCR efficiency concern/i],
    ["P113712",/Measure isolated Y110 solenoid resistance/i,"Isolated resistance within confirmed range",/Isolate unintended supply on the control circuit/i],
    ["P20DC00",/Check fuel supply before the AHI module/i,"Fuel supply acceptable; AHI command or response abnormal",/Isolate AHI fuel control/i],
    ["P24F700",/Compare purge command and actual response/i,"Air supply acceptable but purge response abnormal",/Isolate purge valve and control boundary/i],
    ["P24F600",/Inspect air supply and check purge shutoff/i,"Air supply acceptable but purge response abnormal",/Localize unintended purge or nozzle fault/i],
    ["P20CF7A",/Inspect fuel supply and check injector shutoff/i,"Fuel supply acceptable; AHI command or response abnormal",/Localize unintended exhaust fuel delivery/i],
    ["P20D000",/Inspect fuel supply and check commanded delivery/i,"Fuel supply acceptable; AHI command or response abnormal",/Localize missing exhaust fuel delivery/i],
    ["P20DE00",/Compare actual AHI pressure and reported feedback/i,"Reported pressure disagrees with approved reference",/Isolate pressure-sensor feedback/i],
    ["P05E400",/Compare park brake state and scan input/i,"Source input remains low or disagrees with brake state",/Isolate source switch or signal circuit/i]
   ]){
    await page.goto(origin+"/diagnostics.html");
    await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
    await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
    for(const [id,value] of Object.entries({year:"2019",make:"Mack",model:"Anthem",engine:"MP8",complaint:"Check engine light"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();if(id==="vin"&&!await page.locator("#dccVinAlternatives").evaluate(el=>el.open))await page.locator("#dccVinAlternatives > summary").click();await page.locator("#"+id).fill(value);}
    await page.locator("#intakeFaultCodes").fill(code);
    await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();
    await openFault(code);
    await dcc("Applicable definition and test procedure confirmed",heading);
    assert.ok(await page.locator(".ik-test-visual svg").isVisible());
    await page.locator("#mackReading0").fill("Synthetic "+code);
    if(["P20DC00","P24F700","P24F600","P20CF7A","P20D000"].includes(code)){
     const purge=["P24F600","P24F700"].includes(code),prefix=purge?"ahiPurge":"ahiFuel";
     const vals=purge?{"Purge response / feedback":"Synthetic abnormal response","Documented air supply pressure / applicable limit":"Synthetic actual air supply pass","Air line / coalescing filter finding":"Synthetic inspected air supply"}:{"Fuel contamination / filter condition":"Synthetic inspected fuel supply","AHI command and actual response":"Synthetic issued command / abnormal response"};
     for(const [label,value] of Object.entries({...vals,"Test prerequisites / command issued":"Synthetic actual prerequisites met and command issued","Active / OEM Confirmed status":"Synthetic confirmed fault"}))await page.locator('[data-mack-reading="'+label+'"]').fill(value);
     if(["P24F600","P20CF7A","P20D000"].includes(code))await page.locator('[data-mack-reading="Expected valve state / actual delivery or shutoff"]').fill("Synthetic expected state and actual response");
     await page.locator("#mackTestCondition").fill("Synthetic approved stationary test");
     await page.locator("#mackTestSpec").fill("Synthetic applicable OEM procedure");
     const chart=page.locator(".ik-def-decision-flow");
     assert.equal(await chart.evaluate(el=>el.open),false);
     await chart.locator("summary").click();
     assert.equal(await chart.locator('[data-next-step="functional_'+prefix+'_first"]').count(),1);
     assert.equal(await chart.locator('[data-next-step="functional_'+prefix+'_second"]').count(),1);
     await chart.locator("summary").click();
    }
    if(code==="P20DE00"){
     for(const label of ["Approved actual pressure reference / units","Reported pressure / units","Command / operating state"])await page.locator('[data-mack-reading="'+label+'"]').fill("Synthetic equivalent pressure check");
     await page.locator("#mackTestCondition").fill("Synthetic approved reference condition");
     await page.locator("#mackTestSpec").fill("Synthetic applicable OEM reference");
     const chart=page.locator(".ik-def-decision-flow");
     assert.equal(await chart.evaluate(el=>el.open),false);
     await chart.locator("summary").click();
     assert.equal(await chart.locator('[data-next-step="functional_ahiPressure_first"]').count(),1);
     assert.equal(await chart.locator('[data-next-step="functional_ahiPressure_second"]').count(),1);
     await chart.locator("summary").click();
    }
    if(code==="P103100"){
     await page.locator('[data-mack-reading="Applicable campaign / bulletin status"]').fill("Synthetic applicable software direction");
     await page.locator('[data-mack-reading="Active / Confirmed PM DTC"]').fill("Synthetic confirmed code");
     const chart=page.locator(".ik-def-decision-flow");
     assert.equal(await chart.evaluate(el=>el.open),false);
     await chart.locator("summary").click();
     assert.equal(await chart.locator('[data-next-step="functional_pmTip_first"]').count(),1);
     assert.equal(await chart.locator('[data-next-step="functional_pmTip_second"]').count(),1);
     await chart.locator("summary").click();
    }
    if(code==="P24D100"){
     await page.locator('[data-mack-reading="Current applicable service direction"]').fill("Synthetic current sensor repair direction");
     const chart=page.locator(".ik-def-decision-flow");
     assert.equal(await chart.evaluate(el=>el.open),false);
     await chart.locator("summary").click();
     assert.equal(await chart.locator('[data-next-step="functional_pmRegen_first"]').count(),1);
     assert.equal(await chart.locator('[data-next-step="functional_pmRegen_second"]').count(),1);
     assert.equal(await chart.locator('[data-next-step="functional_pmRegen_contamination"]').count(),1);
     await chart.locator("summary").click();
    }
    if(code==="P103C00"){
     await page.locator('[data-mack-reading="Related SCR fault / monitor finding"]').fill("Synthetic current SCR efficiency fault");
     assert.equal(await page.locator(".ik-def-decision-flow").evaluate(el=>el.open),false);
    }
    if(code==="P20EE00"){
     const chart=page.locator(".ik-def-decision-flow");
     assert.equal(await chart.evaluate(el=>el.open),false);
     await chart.locator("summary").click();
     assert.equal(await chart.locator('[data-next-step="functional_scrEfficiency_first"]').count(),1);
     assert.equal(await chart.locator('[data-next-step="functional_scrEfficiency_second"]').count(),1);
     await chart.locator("summary").click();
     await page.locator('[data-mack-reading="DEF quality / concentration"]').fill("Synthetic "+code);
     await page.locator("#mackTestCondition").fill("Synthetic approved test condition");
     await page.locator("#mackTestSpec").fill("Synthetic applicable reference");
    }
    await screen("dcc-"+code,".ik-mack-readings");
    await dcc(choice,next);
    const readings=await page.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).flatMap(s=>Object.values(s.entries||{})).map(e=>e.measurements?.mackTestEvidence).filter(Boolean));
    assert.ok(readings.some(r=>Object.values(r.values).includes("Synthetic "+code)));
   }
   // Volvo functional routes must show their own bulletin and evidence controls.
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
   for(const [id,value] of Object.entries({year:"2019",make:"Volvo",model:"VNL",engine:"D13",complaint:"Check engine light"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
   await page.locator("#intakeFaultCodes").fill("P20DC00,P24F700,P24F600,P20CF7A,P20D000,P20DE00");
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();
   for(const [code,heading,field] of [
    ["P20DC00",/Check fuel supply before the AHI module/i,"Actual fuel supply pressure / applicable limit"],
    ["P24F700",/Compare purge command and actual response/i,"Documented air supply pressure / applicable limit"],
    ["P24F600",/Inspect air supply and check purge shutoff/i,"Expected valve state / actual delivery or shutoff"],
    ["P20CF7A",/Inspect fuel supply and check injector shutoff/i,"Expected valve state / actual delivery or shutoff"],
    ["P20D000",/Inspect fuel supply and check commanded delivery/i,"Expected valve state / actual delivery or shutoff"],
    ["P20DE00",/Compare actual AHI pressure and reported feedback/i,"Approved actual pressure reference / units"]
   ]){
    await openFault(code);await dcc("Applicable definition and test procedure confirmed",heading);
    assert.ok(await page.locator(".ik-test-visual svg").isVisible());
    assert.ok(await page.locator('[data-mack-reading="'+field+'"]').isVisible());
    const source=page.locator(".ik-step-bulletins a");
    assert.equal(await source.count(),1);
    assert.equal(await source.getAttribute("href"),"https://static.nhtsa.gov/odi/tsbs/2022/MC-10217029-0001.pdf");
    const chart=page.locator(".ik-def-decision-flow");await chart.locator("summary").click();
    const prefix=code==="P20DE00"?"ahiPressure":["P24F600","P24F700"].includes(code)?"ahiPurge":"ahiFuel";
    assert.equal(await chart.locator('[data-next-step="functional_'+prefix+'_first"]').count(),1);
    assert.equal(await chart.locator('[data-next-step="functional_'+prefix+'_second"]').count(),1);
    await chart.locator("summary").click();
   }
   // Exact DPF pressure/soot definitions use the same evidence engine but
   // keep actual pressure restriction and fitting/feedback findings separate.
   for(const make of ["Mack","Volvo"]){
    await page.goto(origin+"/diagnostics.html");
    await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
    await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
    for(const [id,value] of Object.entries({year:"2019",make,model:make==="Mack"?"Anthem":"VNL",engine:make==="Mack"?"MP8":"D13",complaint:"DPF restriction and pressure feedback faults"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
    await page.locator("#intakeFaultCodes").fill("P246300,P245364");
    await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();
    for(const code of ["P246300","P245364"]){
     await openFault(code);
     const heading=code==="P245364"?/Confirm DPF pressure feedback plausibility/i:/Confirm exact DPF fault and pressure-sensing configuration/i;
     await title(".step-focus:not(#fault-research) h2",heading);
     assert.equal(await page.locator('#work [data-mack-reading="Exact reporting ECU / DTC and status"]').inputValue(),"");
     assert.equal(await page.locator('.ik-step-bulletins a[href*="MC-10174627"]').count(),1);
     const fillDpf=async(ignore="")=>{
      for(const field of await page.locator("#work [data-mack-reading]").all()){
       if(await field.getAttribute("data-mack-reading")!==ignore)await field.fill("Synthetic actual applicable observation");
      }
      await page.locator("#mackTestCondition").fill("Synthetic approved condition");
      await page.locator("#mackTestSpec").fill("Synthetic applicable OEM procedure");
     };
     await dcc("Applicable definition and test procedure confirmed",heading);
     await fillDpf();
     const compare=code==="P245364"?/Compare DPF pressure feedback with actual restriction/i:/Compare validated DPF pressure and soot evidence/i;
     await dcc("Applicable definition and test procedure confirmed",compare);
     await fillDpf("Applicable fitting / tube findings");
     await dcc("Validated pressure and soot evidence indicates restriction",compare);
     await dcc("PTT no fault found; pressure path still needs evaluation",/Isolate DPF pressure feedback and sensing fittings/i);
     assert.equal(await page.locator('.ik-step-bulletins a[href*="MC-10174627"]').count(),1);
     await fillDpf("Applicable fitting / tube findings");
     await dcc("Defect identified by applicable tests",/Isolate DPF pressure feedback and sensing fittings/i);
     await page.locator('[data-mack-reading="Applicable fitting / tube findings"]').fill("Synthetic localized fitting leak");
     await dcc("Defect identified by applicable tests",/Correct the proven DPF pressure or soot defect/i);
     await fillDpf();
     await dcc("Defect confirmed and corrected",/Repeat the applicable DPF pressure and monitor assessment/i);
     await fillDpf("Repeat original pressure / sensing-path result");
     await dcc("Original condition meets applicable criteria",/Repeat the applicable DPF pressure and monitor assessment/i);
     await page.locator('[data-mack-reading="Repeat original pressure / sensing-path result"]').fill("Synthetic repeat pressure-path assessment");
     await dcc("Original condition meets applicable criteria",code==="P245364"?/Verify DPF pressure-feedback monitor/i:/Verify DPF soot monitor/i);
    }
   }
   // Actual symptom path, without fake DTCs: both OEM sources, measured
   // adaptive-factor comparison, ambiguity hold and independent verification.
   for(const make of ["Mack","Volvo"]){
    await page.goto(origin+"/diagnostics.html");
    await page.locator('#workflow option[value="aftertreatment_fault"]').waitFor({state:"attached"});
    await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
    for(const [id,value] of Object.entries({year:"2019",make,model:make==="Mack"?"Anthem":"VNL",engine:make==="Mack"?"MP8":"D13",complaint:"Regeneration will not complete"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
    await page.locator("#intakeFaultCodes").fill("");
    await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflow").selectOption("aftertreatment_fault");await page.locator("#start").click();
    await dcc("Regeneration will not complete",/Capture controller faults/i);
    await dcc("No relevant faults found after complete scan",/Confirm the AHI regeneration test applies/i);
    assert.match(await page.locator(".ik-step-bulletins a").getAttribute("href"),make==="Mack"?/MC-11013431/:/MC-10217029/);
    const fillAhiEvidence=async(actual=null)=>{
      for(const field of await page.locator("[data-mack-reading]").all())await field.fill(actual??"Synthetic documented test evidence");
      await page.locator("#mackTestCondition").fill("Synthetic approved condition");
      await page.locator("#mackTestSpec").fill("Synthetic current VIN-specific OEM procedure");
    };
    await dcc("Failed regeneration; no active / confirmed AHI faults; current procedure confirms comparison",/Confirm the AHI regeneration test applies/i);
    await fillAhiEvidence();
    await dcc("Failed regeneration; no active / confirmed AHI faults; current procedure confirms comparison",/Read the AHI adaptive factor/i);
    await fillAhiEvidence("1.2");
    await dcc("Exactly 1.2 / boundary not defined",/Read the AHI adaptive factor/i);
    assert.match(await page.locator('section.guard[role="status"]').innerText(),/undefined boundary/i);
    await fillAhiEvidence("1.1");
    await dcc("Above 1.2",/Read the AHI adaptive factor/i);
    if(make==="Volvo"){
     await dcc("Below 1.2",/Review temperatures, pressures and dosing data/i);
     await dcc("Regeneration permission or heat response concern",/Isolate the regeneration permission or heat-response concern/i);
     await dcc("Cause remains unresolved",/Isolate the regeneration permission or heat-response concern/i);
    }else{
     await fillAhiEvidence("1.35");
     await dcc("Above 1.2",/Review nozzle service direction/i);
     await fillAhiEvidence();
     await dcc("Current OEM nozzle direction followed; correction and required reset completed",/Verify regeneration temperature response/i);
     await dcc("Retest inhibited, unsafe or incomplete",/Verify regeneration temperature response/i);
     await fillAhiEvidence();
     await dcc("Authorized regeneration completed; temperature response and fresh scan meet criteria",/Review temperatures, pressures and dosing data/i);
     await dcc("Original symptom resolved after confirmed correction",/Repair, run authorized procedure and verify/i);
    }
   }
   // PTT tool result branch is independent of the actual controller-code paths.
   for(const make of ["Mack","Volvo"]){
    await page.goto(origin+"/diagnostics.html");
    await page.locator('#workflow option[value="aftertreatment_fault"]').waitFor({state:"attached"});
    await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
    for(const [id,value] of Object.entries({year:"2019",make,model:make==="Mack"?"Anthem":"VNL",engine:make==="Mack"?"MP8":"D13",complaint:"PTT Error 43"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
    await page.locator("#intakeFaultCodes").fill("");
    await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflow").selectOption("aftertreatment_fault");await page.locator("#start").click();
    await dcc("PTT Error 43 confirmed during service regeneration",/Capture controller faults/i);
    await dcc("No relevant faults found after complete scan",/Check the Error 43 regeneration prerequisites/i);
    assert.match(await page.locator(".ik-step-bulletins a").getAttribute("href"),/MC-10203960/);
    assert.equal(await page.locator("[data-mack-reading]").count(),8);
    const fillErrorEvidence=async()=>{
     for(const field of await page.locator("[data-mack-reading]").all())await field.fill("Synthetic documented observation");
     await page.locator("#mackTestCondition").fill("Synthetic approved condition");
     await page.locator("#mackTestSpec").fill("Synthetic current VIN-specific procedure");
    };
    await dcc("All six reviewed; no unresolved prerequisite remains",/Check the Error 43 regeneration prerequisites/i);
    await fillErrorEvidence();
    await dcc("Prerequisite concern found; diagnosis or correction pending",/Check the Error 43 regeneration prerequisites/i);
    await dcc("All six reviewed; no unresolved prerequisite remains",/Review temperatures, pressures and dosing data/i);
    await dcc("Original symptom resolved after confirmed correction",/Verify the original Error 43 operation/i);
    await dcc("Routine inhibited, unsafe or incomplete",/Verify the original Error 43 operation/i);
    await fillErrorEvidence();
    await dcc("Authorized routine completed; temperatures and fresh scan meet criteria",/Repair, run authorized procedure and verify/i);
   }
   // Exact AHI electrical faults share a circuit inspection but retain fault-specific evidence.
   for(const make of ["Mack","Volvo"]){
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
   for(const [id,value] of Object.entries({year:"2019",make,model:make==="Mack"?"Anthem":"VNL",engine:make==="Mack"?"MP8":"D13",complaint:"Check engine light"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();if(id==="vin"&&!await page.locator("#dccVinAlternatives").evaluate(el=>el.open))await page.locator("#dccVinAlternatives > summary").click();await page.locator("#"+id).fill(value);}
   const circuitRows=[
    ["P20E000",/Confirm AHI fuel pressure sensor circuit high/i,true],
    ["P20DA00",/Confirm AHI fuel supply control circuit high/i],
    ["P20D900",/Confirm AHI fuel supply control circuit low/i],
    ["P269A00",/Confirm AHI exhaust fuel injector A circuit high/i],
    ["P269900",/Confirm AHI exhaust fuel injector A circuit low/i],
    ["P24FB00",/Confirm AHI fuel air purge valve control circuit high/i],
    ["P24FA00",/Confirm AHI fuel air purge valve control circuit low/i],
    ["P269713",/Confirm AHI exhaust fuel injector A circuit open/i],
    ["P20D713",/Confirm AHI fuel supply control circuit open/i],
    ["P24F813",/Confirm AHI fuel air purge valve control circuit open/i],
    ["P20DD00",/Confirm AHI fuel pressure sensor circuit fault/i,true],
    ...(make==="Mack"?[["P20DD13",/Confirm AHI fuel pressure sensor circuit open/i,true],["P20E013",/Confirm AHI fuel pressure sensor circuit fault/i,true]]:[])
   ];
   await page.locator("#intakeFaultCodes").fill(circuitRows.map(r=>r[0]).join(","));
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();
   for(const [code,heading,sensor] of circuitRows){
    await openFault(code);await title(".step-focus:not(#fault-research) h2",heading);
    await page.locator('[data-mack-reading="Active / OEM Confirmed status"]').fill("Synthetic confirmed fault");
    await page.locator('[data-mack-reading="Applicable circuit / procedure reference"]').fill("Synthetic current diagram and procedure");
    if(code==="P20E013"){
     await dcc("Applicable circuit and procedure confirmed",heading);
     await page.locator('[data-mack-reading="Exact current OEM definition / suffix"]').fill("Synthetic exact current OEM definition");
    }
    await dcc("Applicable circuit and procedure confirmed",/Inspect AHI .* wiring/i);
    await dcc("No visible defect; continue circuit test",/Test AHI .* circuit/i);
    assert.equal(await page.getByLabel("Current OEM sensor replacement direction confirmed after external checks",{exact:true}).count(),make==="Mack"&&["P20DD13","P20E013"].includes(code)?1:0);
    assert.ok(await page.locator(".ik-test-visual svg").isVisible());
    assert.equal(await page.locator("[data-ik-focused-handoff]").count(),1);
    const chart=page.locator(".ik-def-decision-flow");
    assert.equal(await chart.evaluate(el=>el.open),false);
    await chart.locator("summary").click();
    assert.ok(await chart.locator('[data-next-step="circuit_isolate"]').count()>0);
    await chart.locator("summary").click();
    await dcc("Harness or connector fails applicable test",/Test AHI .* circuit/i);
    for(const label of ["Authorized circuit measurement / result","Documented test points / applicable limit","Confirmed defect / location",...(sensor?[]:["Command / enable and actual circuit response"])])await page.locator('[data-mack-reading="'+label+'"]').fill("Synthetic actual circuit finding");
    await page.locator("#mackTestCondition").fill("Synthetic applicable circuit conditions");
    await page.locator("#mackTestSpec").fill("Synthetic current OEM procedure");
    await dcc("Harness or connector fails applicable test",/Correct supported AHI circuit defect/i);
   }
   }
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
   for(const [id,value] of Object.entries({year:"2019",make:"Mack",model:"Anthem",engine:"MP8",vin:"314159",complaint:"Check engine light"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();if(id==="vin"&&!await page.locator("#dccVinAlternatives").evaluate(el=>el.open))await page.locator("#dccVinAlternatives > summary").click();await page.locator("#"+id).fill(value);}
   await page.locator("#intakeFaultCodes").fill("P010800,P040100");
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflow").selectOption("check_engine_light");await page.locator("#start").click();
   await openFault("P010800");
   assert.equal(await page.locator("[data-ik-focused-handoff]").count(),0);
   await dcc("Applicable definition and test procedure confirmed",/Compare engine-off pressure and sensor circuit readings/i);
   await page.locator("#mackReading0").fill("110 kPa");
   await page.locator("#mackReading1").fill("100 kPa");
   assert.match(await page.locator("#mackComparisonResult").innerText(),/confirm comparable conditions/i);
   await page.locator("#mackComparable").check();
   assert.match(await page.locator("#mackComparisonResult").innerText(),/Difference: 10 kPa/);
   await page.locator("#mackReading1").fill("1 bar");
   assert.match(await page.locator("#mackComparisonResult").innerText(),/matching units/i);
   await page.locator("#mackReading1").fill("100 kPa");
   await page.locator("#mackTestCondition").fill("Synthetic engine-off reference");
   await page.getByText("Evaluate a reading against my specification (optional)",{exact:true}).click();
   await page.locator("#ikLimitReading").selectOption({index:1});
   await page.locator("#ikLimitUnit").selectOption("kpa");
   await page.locator("#ikLimitLower").fill("105");
   await page.locator("#ikLimitUpper").fill("115");
   await page.locator("#mackTestSpec").fill("Synthetic procedure only");
   await page.locator("#ikLimitConfirmed").check();
   assert.match(await page.locator("#ikLimitResult").innerText(),/within entered reference range/);
   await page.getByText("Compare difference with my OEM tolerance (optional)",{exact:true}).click();
   await page.locator("#mackDiffMax").fill("5");
   await page.locator("#mackDiffUnit").selectOption("kpa");
   await page.locator("#mackDiffSource").fill("Synthetic procedure only");
   await page.locator("#mackDiffConfirmed").check();
   assert.match(await page.locator("#mackDiffAssessment").innerText(),/Above your entered tolerance/);
   await page.locator("#mackDiffUnit").selectOption("psi");
   assert.equal(await page.locator("#mackDiffConfirmed").isChecked(),false);
   await page.locator("#mackDiffUnit").selectOption("kpa");
   await page.locator("#mackDiffConfirmed").check();
   await screen("dcc-comparison",".ik-reading-comparison");
   await dcc("Supply, return or shared reference abnormal",/Isolate sensor supply or return/i);
   const comparisons=await page.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).flatMap(s=>Object.values(s.entries||{})).map(e=>e.measurements?.mackTestEvidence?.comparison).filter(Boolean));
   assert.ok(comparisons.some(x=>x.sameCondition&&x.difference===10&&x.unit==="kpa"&&x.assessment?.relation==="above"&&x.limit?.origin==="technician-entered"));
   await screen("dcc-focused-handoff",".ik-focused-handoff");
   const dccCheckpoint=await page.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).find(s=>s.id===document.body.dataset.ikCaseId));
   const dccCount=await page.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).length);
   await page.locator("[data-ik-focused-handoff]").click();
   await page.getByRole("button",{name:"Use transferred case details"}).click();
   assert.equal(await page.locator("#workflowSelect").inputValue(),"sensor_circuit");
   assert.equal(await page.locator("#vin").inputValue(),"314159");
   await page.locator("#startCase").click();
   await title(".step-title",/Identify the sensor and circuit type/i);
   assert.equal(await page.locator("#observation").inputValue(),"");
   assert.match(await page.locator(".ik-focused-handoff").innerText(),/P010800/);
   const bulletinPanel=page.locator("#whBulletinResearch");
   await bulletinPanel.locator("summary").click();
   assert.equal(await bulletinPanel.locator("[data-bulletin-code]").inputValue(),"P010800");
   await page.route("**/public-oem-search",async route=>{
    const headers={"access-control-allow-origin":"*","access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"content-type"};
    if(route.request().method()==="OPTIONS")return route.fulfill({status:204,headers});
    const body=route.request().postDataJSON();assert.equal(body.code,"P010800");
    return route.fulfill({status:200,headers,contentType:"application/json",body:JSON.stringify({results:[{title:"Synthetic P010800 source",url:"https://static.nhtsa.gov/odi/tsbs/example.pdf"}],searchStatus:"complete"})});
   });
   await bulletinPanel.getByRole("button",{name:"Search public sources"}).click();
   const saveLead=bulletinPanel.getByRole("link",{name:/Save to Technical Library/});await saveLead.waitFor({state:"visible"});
   const leadUrl=new URL(await saveLead.getAttribute("href"),page.url());
   assert.equal(leadUrl.pathname,"/technical-library.html");assert.equal(leadUrl.searchParams.get("code"),"P010800");
   assert.equal(await page.locator("#observation").inputValue(),"");
   await page.unroute("**/public-oem-search");await bulletinPanel.locator("summary").click();
   await screen("wh-focused-handoff",".ik-focused-handoff");
   await page.getByText("Transferred findings — Diagnostic Command Center",{exact:true}).click();
   assert.ok(await page.getByText(/Synthetic engine-off reference/).first().isVisible());
   await page.getByText("Add readings, notes, fault codes or files (optional)",{exact:true}).click();
   await page.locator("#actualReadings").fill("Synthetic WiringHound return reading");
   await page.locator("#saveStep").click();
   await page.getByRole("button",{name:"Return saved findings to original DCC investigation"}).click();
   await page.getByRole("button",{name:"Resume original DCC investigation"}).click();
   await title("#ikCurrentTestTitle",/Isolate sensor supply or return/i);
   const returned=await page.evaluate(id=>({record:JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).find(s=>s.id===id),count:JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).length}),dccCheckpoint.id);
   assert.equal(returned.count,dccCount);
   assert.equal(returned.record.workflowId,dccCheckpoint.workflowId);
   assert.equal(returned.record.currentStep,dccCheckpoint.currentStep);
   assert.equal(returned.record.activeFaultId,dccCheckpoint.activeFaultId);
   assert.deepEqual(returned.record.entries,dccCheckpoint.entries);
   assert.equal(returned.record.returnedHoundFindings.length,1);
   await page.getByText("Transferred findings — WiringHound",{exact:true}).click();
   assert.ok(await page.getByText(/Synthetic WiringHound return reading/).first().isVisible());
   // Confirm a reported open circuit and route to the component-specific Hound context.
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.locator("#make").fill("Mack");
   await page.locator("#dccVehicle .dcc-continue").click();
   await page.locator("#complaint").fill("Synthetic aftertreatment circuit fault");
   const openCode=name==="mobile"?"P24AE13":name==="shop-laptop"?"SPN3363FMI5":"P20B113";
   const openReporter=name==="mobile"?"EMS":name==="shop-laptop"?"SA 61":"ACM";
   await page.locator("#intakeFaultCodes").fill(openCode);
   await page.locator('[data-intake-controller="'+openCode+'"]').fill(openReporter);
   await page.locator('[data-intake-controller="'+openCode+'"]').blur();
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflow").selectOption("check_engine_light");
   await page.locator("#start").click();
   await openFault(openCode);
   await title("#ikCurrentTestTitle",/Inspect.*connector and harness/i);
   assert.equal(await page.locator("[data-ik-focused-handoff]").count(),0);
   if(openCode==="P20B113"){
    assert.equal(await page.locator('[data-circuit-id="def-coolant-valve"],.ik-valve-trace,.ik-mack-readings').count(),0);
    assert.deepEqual(await page.locator('.ik-test-result input[name="choice"]').evaluateAll(xs=>xs.map(x=>x.value)),["Connector or harness defect found","No visible damage","Inspection incomplete"]);
    assert.equal(await page.locator("#measurements").isVisible(),false);
    assert.ok(await page.locator("#next").isVisible());
    assert.equal(await page.locator(".ik-inspection-context").evaluate(el=>el.open),false);
    for(const width of [1366,390]){
     await page.setViewportSize({width,height:768});
     const geometry=await page.evaluate(()=>{const test=document.querySelector(".ik-current-test").getBoundingClientRect(),next=document.querySelector("#next").getBoundingClientRect();return {height:next.bottom-test.top,next:next.toJSON(),overflow:document.documentElement.scrollWidth-innerWidth};});
     assert.ok(geometry.overflow<=2&&geometry.next.right<=width+1&&geometry.next.height>=44,JSON.stringify(geometry));
     assert.ok(geometry.height<650,"Inspection should not require scrolling past unrelated forms: "+JSON.stringify(geometry));
    }
    await page.setViewportSize(viewport);
    await screen("dcc-visual-inspection","#ikTestResultTitle");
    await page.locator(".ik-inspection-context > summary").click();
   }else assert.ok(await page.locator('[data-illustration="open-circuit-boundary"]').isVisible());
   await page.locator("#ikLiveScanStatus").selectOption("active");
   await page.locator("[data-ik-focused-handoff]").click();
   await page.getByRole("button",{name:"Use transferred case details"}).click();
   assert.equal(await page.locator("#workflowSelect").inputValue(),name==="mobile"?"smart_sensor":"general_electrical");
   await page.locator("#startCase").click();
   await page.getByText(/Targeted check ·/).waitFor({state:"visible"});
   await title("#ikCurrentTestTitle",/Inspect.*connector and harness/i);
   assert.equal(await page.locator("#observation").inputValue(),"");
   // A single fault-specific current test, not the previous generic protection
   // diagram plus a second targeted overlay. Other Hound workflows remain intact.
   assert.equal(await page.locator(".ik-current-test").count(),1);
   assert.equal(await page.locator('[data-circuit-id="protection"],#ikCircuitTrace').count(),0);
   assert.equal(await page.getByRole("button",{name:openCode==="P20B113"?"No visible damage":"Documented circuit identified; no visible damage",exact:true}).count(),1);
   await screen("hound-focused-open-circuit",".ik-current-test");
   if(openCode==="P20B113"){
    assert.equal(await page.locator('[data-circuit-id="def-coolant-valve"],.ik-valve-trace,.ik-mack-readings').count(),0);
    const houndChoice=async(choice,expected)=>{await page.getByRole("button",{name:choice,exact:true}).click();await page.locator("#nextStep").click();await title("#ikCurrentTestTitle",expected);};
    await houndChoice("Inspection incomplete",/Inspect.*connector and harness/i);
    await houndChoice("No visible damage",/Measure DEF heater solenoid resistance/i);
    const fillPin=async (reading,extra={})=>{
     await page.locator('[data-mack-reading="Installed layout and test reference confirmed"]').check();
     for(const [label,value] of Object.entries({"Measured resistance (Ω)":reading,...extra}))await page.locator('[data-mack-reading="'+label+'"]').fill(value);
    };
    assert.ok(await page.locator('[data-illustration="valve-pinpoint"]').isVisible());
    await houndChoice("Within applicable limits",/Measure DEF heater solenoid resistance/i);
    assert.match(await page.locator("#stepFeedback").innerText(),/Measured result or applicable limit/);
    await fillPin("11.3",{"Actuator temperature (°C)":"20"});
    await houndChoice("Within applicable limits",/ACM pin 4 to DEF heater pin 1/i);
    await fillPin("2 MΩ",{"Applicable maximum (Ω)":"1"});
    await houndChoice("Outside applicable limits / open",/ACM pin 62 to DEF heater pin 4/i);
    await fillPin("0.2",{"Applicable maximum (Ω)":"1"});
    await houndChoice("Within applicable limits",/Split and localize the failed conductor/i);
    assert.equal(await page.locator(".ik-focused-circuit-visual").evaluate(el=>el.open),false);
    const valveDiagram=page.locator('[data-circuit-id="def-coolant-valve"]');
    assert.ok(await valveDiagram.isVisible());
    assert.equal(await page.locator(".ik-current-test svg").count(),1);
    assert.ok(await valveDiagram.getByText("Control path",{exact:true}).isVisible());
    assert.ok(await valveDiagram.getByText("Feed / supply path",{exact:true}).isVisible());
    // Horizontal SVG paths have zero-height layout bounds despite painted strokes.
    for(const id of ["control-upstream","feed-upstream"])assert.ok(await valveDiagram.locator('[data-wire="'+id+'"]').evaluate(path=>path.getTotalLength()>0&&getComputedStyle(path).stroke!=="none"&&Number.parseFloat(getComputedStyle(path).strokeWidth)>0));
    assert.equal(await page.locator("#ikValveTrace").inputValue(),"");
    // The diagram must remain visible on small displays even while the pin form is collapsed.
    await page.setViewportSize({width:390,height:844});
    assert.ok(await valveDiagram.isVisible());
    const mobileDiagram=await valveDiagram.boundingBox();
    assert.ok(mobileDiagram&&mobileDiagram.x>=0&&mobileDiagram.x+mobileDiagram.width<=391);
    await page.setViewportSize(viewport);
    await page.locator('[data-circuit-id="def-coolant-valve"] [data-test-point="a"] circle').click();
    assert.equal(await page.locator("#ikValveTrace").inputValue(),"control-upstream");
    assert.equal(await page.locator(".ik-focused-circuit-visual").evaluate(el=>el.open),true);
    assert.ok(await page.locator("#ikValve_control-upstream_actual").isVisible());
    assert.equal(await page.locator("#ikValve_control-upstream_actual").inputValue(),"");
    await page.locator("#ikValve_control-upstream_actual").fill("Synthetic Hound trace reading");
    await page.locator("#saveStep").click();
    assert.equal(await page.locator("#observation").inputValue(),"");
    assert.equal(await valveDiagram.count(),1);
    assert.ok(await valveDiagram.isVisible());
    await page.locator("#ikValveTrace").selectOption("feed-upstream");
    assert.equal(await page.locator(".ik-focused-circuit-visual").evaluate(el=>el.open),true);
    assert.ok(await page.locator("#ikValve_feed-upstream_actual").isVisible());
    await page.locator(".ik-focused-circuit-visual > summary").click();
    assert.ok(await valveDiagram.isVisible());
    const fillHound=async fields=>{for(const [label,value] of Object.entries(fields))await page.locator('[data-mack-reading="'+label+'"]').fill(value);};
    await fillHound({"Controller / chassis-side conductor result":"High resistance","Valve / SCR-side conductor result":"Within applicable criterion","Intermediate connector / test points":"Synthetic connector"});
    await houndChoice("Controller / chassis side fails; valve / SCR side passes",/Split and localize the failed conductor/i);
    assert.match(await page.locator("#stepFeedback").innerText(),/Trace only the failed conductor on the controller\/chassis side/i);
    await houndChoice("Defect confirmed; repair pending",/Split and localize the failed conductor/i);
    assert.match(await page.locator("#stepFeedback").innerText(),/repair not yet verified/i);
    await page.getByRole("button",{name:"Return saved findings to original DCC investigation"}).click();
    await page.getByRole("button",{name:"Resume original DCC investigation"}).click();
    await title("#ikCurrentTestTitle",/Inspect.*connector and harness/i);
    await page.getByText("Transferred findings — WiringHound",{exact:true}).click();
    assert.ok(await page.getByText(/Synthetic Hound trace reading/).first().isVisible());
    assert.ok(await page.getByText(/2 MΩ/).first().isVisible());
    // Use the actual DCC split path. Returning Hound evidence must not
    // substitute for a recorded DCC measurement or a completed repair.
    await dcc("Inspection incomplete",/Inspect.*connector and harness/i);
    await dcc("No visible damage",/Measure DEF heater solenoid resistance/i);
    await dcc("Within applicable limits",/Measure DEF heater solenoid resistance/i);
    assert.match(await page.locator('section.guard[role="status"]').innerText(),/Measured result or applicable limit/);
    await fillPin("11.3",{"Actuator temperature (°C)":"20"});
    await dcc("Within applicable limits",/ACM pin 4 to DEF heater pin 1/i);
    await fillPin("2 MΩ",{"Applicable maximum (Ω)":"1"});
    await dcc("Outside applicable limits / open",/ACM pin 62 to DEF heater pin 4/i);
    await fillPin("0.2",{"Applicable maximum (Ω)":"1"});
    await dcc("Within applicable limits",/Localize and correct/i);
    const trace=page.locator('[data-circuit-id="def-coolant-valve"]');
    assert.ok(await trace.isVisible());
    assert.equal(await page.locator(".ik-focused-circuit-visual").evaluate(el=>el.open),false);
    await page.locator("#ikValveTrace").selectOption("feed-downstream");
    assert.equal(await trace.locator('[data-wire="feed-downstream"]').getAttribute("data-trace-selected"),"true");
    await page.locator("#ikValveSource").fill("Synthetic case reference");
    await page.locator("#ikValve_feed-downstream_from").fill("Synthetic source point");
    await page.locator("#ikValve_feed-downstream_to").fill("Synthetic valve point");
    await page.locator("#ikValve_feed-downstream_condition").fill("Synthetic approved test condition");
    await page.locator("#ikValve_feed-downstream_actual").fill("Synthetic DCC reading");
    await page.locator("#saveProgress").click();
    assert.equal(await page.locator('input[name="choice"]:checked').count(),0);
    const dccTrace=await page.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).find(s=>s.id===document.body.dataset.ikCaseId));
    assert.ok(Object.values(dccTrace.entries).some(e=>e.measurements?.valveCircuitTrace?.segments["feed-downstream"]?.actual==="Synthetic DCC reading"));
    const writeFields=async fields=>{for(const [label,value] of Object.entries(fields))await page.locator('[data-mack-reading="'+label+'"]').fill(value);};
    await writeFields({"Controller / chassis-side conductor result":"High resistance","Valve / SCR-side conductor result":"Within applicable criterion","Intermediate connector / test points":"Synthetic connector"});
    await dcc("Controller / chassis side fails; valve / SCR side passes",/Localize and correct/i);
    assert.match(await page.locator('section.guard[role="status"]').innerText(),/Trace only the failed conductor on the controller\/chassis side/);
    await dcc("Defect confirmed; repair pending",/Localize and correct/i);
    await dcc("Defect confirmed and corrected",/Localize and correct/i);
    await writeFields({"Failed measurement / localized defect":"Synthetic broken conductor","Actual correction":"Synthetic approved repair"});
    await dcc("Defect confirmed and corrected",/Repeat failed circuit test/i);
    await dcc("Original failed test now meets OEM criteria",/Repeat failed circuit test/i);
    await writeFields({"Original failed check":"Synthetic open","Repeat result":"Meets applicable criterion","Repeat feed conductor result":"Meets applicable criterion","Repeat control conductor result":"Meets applicable criterion"});
    await dcc("Original failed test now meets OEM criteria",/Verify circuit operation and rescan/i);
    await dcc("Cause and repair verified",/Verify circuit operation and rescan/i);
    assert.match(await page.locator('section.guard[role="status"]').innerText(),/Functional verification and fresh scan/);
   }
   // A saved multi-reporter DCC group routes to the existing protocol-neutral
   // data-link baseline. No scan observation or completed test transfers.
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
   for(const [id,value] of Object.entries({year:"2024",make:"Mack",model:"Anthem",engine:"MP8",vin:"424242",complaint:"Synthetic controller loss with independent engine fault"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();if(id==="vin"&&!await page.locator("#dccVinAlternatives").evaluate(el=>el.open))await page.locator("#dccVinAlternatives > summary").click();await page.locator("#"+id).fill(value);}
   await page.locator("#intakeFaultCodes").fill("U010087,U010000,P040100");
   for(const [code,controller] of [["U010087","VECU"],["U010000","ACM"]]){
    await page.locator('[data-intake-controller="'+code+'"]').fill(controller);
    await page.locator('[data-intake-controller="'+code+'"]').blur();
    await page.locator('[data-intake-status="'+code+'"]').selectOption("active");
   }
   assert.equal(await page.locator("[data-ik-availability-handoff]").count(),0);
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflow").selectOption("check_engine_light");
   await page.locator("#start").click();
   // Complaint-led DCC retains all case codes even before a guided fault is open.
   const caseBulletins=page.locator("#dccCaseBulletinResearch");
   const caseCode=caseBulletins.locator("[data-bulletin-code]");
   const testStatus=await page.locator("#work .step-status").innerText();
   assert.match(await caseBulletins.locator("summary").innerText(),/1 published lead · 1 of 3 codes/);
   await caseBulletins.locator("summary").click();
   assert.deepEqual((await caseCode.locator("option").allTextContents()).sort(),["U010000 · 1 published lead","U010087","P040100"].sort());
   await caseCode.selectOption("U010000");
   const caseLead=caseBulletins.locator(".case-card").filter({hasText:"CBR-2596-1"});
   assert.equal(await caseLead.count(),1);
   assert.ok(await caseLead.isVisible());
   assert.match(await caseBulletins.innerText(),/fault-level reading aids, not linked test instructions/);
   await caseCode.selectOption("P040100");
   assert.equal(await caseLead.count(),0);
   assert.equal(await page.locator("#work .step-status").innerText(),testStatus);
   assert.equal(await page.locator("#dccReviewedBulletins").count(),0);
   await caseBulletins.locator("summary").click();
   await page.locator("#showFaultQueue").click();
   await page.locator(".case-faults .ik-fault-correlation > summary").click();
   const availabilityButton=page.getByRole("button",{name:"Investigate EMS availability in WiringHound"});
   await availabilityButton.waitFor({state:"visible"});
   assert.equal(await availabilityButton.count(),1);
   await availabilityButton.click();
   await page.getByRole("button",{name:"Use transferred case details"}).click();
   assert.equal(await page.locator("#workflowSelect").inputValue(),"j1939_network");
   assert.equal(await page.locator("#vin").inputValue(),"424242");
   await page.locator("#startCase").click();
   await title(".step-title",/Establish the symptom/i);
   assert.equal(await page.locator("#observation").inputValue(),"");
   assert.match(await page.locator(".ik-focused-handoff").innerText(),/EMS/);
   assert.match(await page.locator(".ik-focused-handoff").innerText(),/U010087 · VECU/);
   assert.match(await page.locator(".ik-focused-handoff").innerText(),/U010000 · ACM/);
   assert.doesNotMatch(await page.locator(".ik-focused-handoff").innerText(),/P040100/);
   // A published lead for the non-selected handed-off code remains discoverable.
   // The research selector never adds the independent fault or changes the test.
   const networkBulletins=page.locator("#whBulletinResearch");
   const networkCode=networkBulletins.locator("[data-bulletin-code]");
   assert.match(await networkBulletins.locator("summary").innerText(),/1 published lead · 1 of 2 codes/);
   await networkBulletins.locator("summary").click();
   assert.deepEqual((await networkCode.locator("option").allTextContents()).sort(),["U010000 · 1 published lead","U010087"].sort());
   await networkCode.selectOption("U010087");
   assert.equal(await networkBulletins.getByText("CBR-2596-1",{exact:false}).count(),0);
   await networkCode.selectOption("U010000");
   const networkLead=networkBulletins.locator(".case-card").filter({hasText:"CBR-2596-1"});
   assert.equal(await networkLead.count(),1);
   assert.ok(await networkLead.isVisible());
   assert.match(await networkLead.innerText(),/No automatic ECM replacement/);
   assert.match(await networkBulletins.innerText(),/fault-level reading aids, not linked test instructions/);
   await networkCode.selectOption("U010087");
   assert.equal(await networkLead.count(),0);
   assert.match(await networkBulletins.locator("summary").innerText(),/1 published lead · 1 of 2 codes/);
   // Hold two synthetic searches for the same code across an A→B→A
   // switch. A stale completion must neither replace results nor unlock
   // the newer in-flight search. No request leaves the test browser.
   await page.evaluate(()=>{
    const original=window.fetch,pending=[];
    window.fetch=(url,opts)=>String(url).endsWith("/public-oem-search")?new Promise(resolve=>pending.push({code:JSON.parse(opts.body).code,resolve})):original(url,opts);
    window.__ikBulletinFixture={pending,original};
   });
   try{
    const search=networkBulletins.getByRole("button",{name:"Search public sources"});
    const results=networkBulletins.locator("[data-bulletin-results]");
    await search.click();
    await page.waitForFunction(()=>window.__ikBulletinFixture.pending.length===1);
    assert.equal(await search.isDisabled(),true);
    await networkCode.selectOption("U010000");
    assert.equal(await search.isEnabled(),true);
    await networkCode.selectOption("U010087");
    await search.click();
    await page.waitForFunction(()=>window.__ikBulletinFixture.pending.length===2);
    assert.deepEqual(await page.evaluate(()=>window.__ikBulletinFixture.pending.map(p=>p.code)),["U010087","U010087"]);
    const deliver=async(index,title)=>page.evaluate(async({index,title})=>{
     window.__ikBulletinFixture.pending[index].resolve({ok:true,json:async()=>({results:[{title,url:"https://static.nhtsa.gov/odi/tsbs/synthetic-network-fixture.pdf"}],searchStatus:"complete"})});
     await new Promise(resolve=>setTimeout(resolve,0));
    },{index,title});
    await deliver(0,"Stale synthetic source");
    assert.match(await results.innerText(),/Searching public OEM sources/);
    assert.equal(await search.isDisabled(),true);
    await deliver(1,"Current synthetic source");
    await results.getByText("Current synthetic source",{exact:true}).waitFor({state:"visible"});
    assert.doesNotMatch(await results.innerText(),/Stale synthetic source/);
    assert.equal(await search.isEnabled(),true);
   }finally{
    await page.evaluate(()=>{window.fetch=window.__ikBulletinFixture.original;delete window.__ikBulletinFixture;});
   }
   assert.equal(await page.locator("#observation").inputValue(),"");
   await networkBulletins.locator("summary").click();
   await page.getByText("Transferred findings — Diagnostic Command Center",{exact:true}).click();
   assert.equal(await page.getByText("Previous scan: U010087 · VECU · active",{exact:true}).count(),1);
   await wh(6,/Check affected controller supplies and grounds/i);
   assert.equal(await page.locator("#observation").inputValue(),"");
   // Complaint-led DCC can send an actual saved slow-crank or offline
   // controller observation directly to the existing electrical workflow.
   for(const [workflow,complaint,observation,destination,firstTitle] of [
    ["hard_start","Synthetic extended cranking","Slow crank or no starter engagement","starting_system",/What happens when you request a start/i],
    ["crank_no_start","Synthetic no start","One or more controllers not communicating","j1939_network",/Establish the symptom/i]
   ]){
    await page.goto(origin+"/diagnostics.html");
    await page.locator('#workflow option[value="'+workflow+'"]').waitFor({state:"attached"});
    await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
    for(const [id,value] of Object.entries({year:"2026",make:"Mack",model:"Anthem",engine:"MP8",complaint})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
    await page.locator("#intakeFaultCodes").fill("U010000,U100687");
    await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflow").selectOption(workflow);
    await page.locator("#start").click();
    const first=workflow==="hard_start"?/What happens when starting/i:/Scan all relevant/i;
    await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",first);
    assert.equal(await page.locator("[data-ik-symptom-handoff]").count(),0);
    if(workflow==="crank_no_start"){
     await dcc("Scan incomplete",first);
     assert.equal(await page.locator("[data-ik-symptom-handoff]").count(),0,"an incomplete scan alone does not establish an offline controller");
    }
    await dcc(observation,first);
    const symptomAction=page.locator("[data-ik-symptom-handoff]");
    assert.equal(await symptomAction.count(),1);
    await symptomAction.click();
    await page.getByRole("button",{name:"Use transferred case details"}).click();
    assert.equal(await page.locator("#workflowSelect").inputValue(),destination);
    assert.equal(await page.locator("#complaint").inputValue(),complaint);
    await page.locator("#startCase").click();
    await title(".step-title",firstTitle);
    assert.equal(await page.locator("#observation").inputValue(),"");
    assert.match(await page.locator(".ik-focused-handoff").innerText(),new RegExp(observation,"i"));
    assert.match(await page.locator("#whBulletinResearch summary").innerText(),/2 published leads · 2 of 2 codes/);
    await page.locator("#whBulletinResearch summary").click();
    assert.deepEqual((await page.locator("#whBulletinResearch [data-bulletin-code] option").allTextContents()).sort(),["U010000 · 1 published lead","U100687 · 1 published lead"].sort());
    if(destination==="starting_system"){
     const programming=page.locator("#whBulletinResearch [data-bulletin-symptom]");
     assert.equal(await programming.inputValue(),"");
     await programming.selectOption("CBR-2603-2");
     assert.match(await page.locator("#whBulletinResearch [data-symptom-bulletin-results]").getByRole("link",{name:"Source ↗"}).getAttribute("href"),/11038995/);
     assert.equal(await page.locator("#observation").inputValue(),"");
    }
    await page.locator("#whBulletinResearch summary").click();
    await page.getByText("Transferred findings — Diagnostic Command Center",{exact:true}).click();
    assert.equal(await page.getByText("Recorded observation: "+observation,{exact:true}).count(),1);
    assert.equal(await page.locator("#observation").inputValue(),"");
   }
   // No-code Volvo complaint research uses the same panel and does not
   // count the technician's source selection as a diagnostic observation.
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="crank_no_start"]').waitFor({state:"attached"});
   await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
   for(const [id,value] of Object.entries({year:"2026",make:"Volvo",model:"VNL (4)",engine:"D13",complaint:"Synthetic no-start without fault codes"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflow").selectOption("crank_no_start");
   await page.locator("#start").click();
   await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/Scan all relevant/i);
   const symptomPanel=page.locator("#dccCaseBulletinResearch");
   assert.match(await symptomPanel.locator("summary").innerText(),/2 symptom leads/);
   await symptomPanel.locator("summary").click();
   const symptomPicker=symptomPanel.locator("[data-bulletin-symptom]"),symptomResults=symptomPanel.locator("[data-symptom-bulletin-results]");
   assert.equal(await symptomPicker.inputValue(),"");
   // A long native select option must not enlarge the mobile layout viewport.
   async function symptomPickerFits(picker){
    const box=await picker.boundingBox();
    assert.ok(box&&box.height>=44&&box.x>=-1&&box.x+box.width<=viewport.width+1,"Symptom selector outside viewport: "+JSON.stringify(box));
    const width=await page.evaluate(()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth));
    assert.ok(width<=viewport.width+2,"Symptom research caused horizontal overflow: "+width+" > "+viewport.width);
   }
   await symptomPickerFits(symptomPicker);
   assert.equal(await symptomPanel.locator("[data-bulletin-code]").count(),0);
   assert.equal(await symptomResults.locator("article").count(),0);
   await symptomPicker.selectOption("CBR-2603-2");
   await symptomPickerFits(symptomPicker);
   assert.equal(await symptomResults.locator("article").count(),1);
   assert.match(await symptomResults.getByRole("link",{name:"Source ↗"}).getAttribute("href"),/11038981/);
   await symptomPicker.selectOption("CBR-2472-2");
   await symptomPickerFits(symptomPicker);
   assert.equal(await symptomResults.locator("article").count(),1);
   assert.match(await symptomResults.getByRole("link",{name:"Source ↗"}).getAttribute("href"),/11018846/);
   assert.equal(await page.locator(".choice-list input:checked").count(),0);
   assert.equal(await page.locator("[data-ik-symptom-handoff]").count(),0);
   await symptomPicker.selectOption("");
   assert.equal(await symptomResults.locator("article").count(),0);
   await symptomPickerFits(symptomPicker);
   await dcc("Scan incomplete",/Scan all relevant/i);
   assert.equal(await page.locator("[data-ik-symptom-handoff]").count(),0);
   await dcc("One or more controllers not communicating",/Scan all relevant/i);
   await page.locator("[data-ik-symptom-handoff]").click();
   await page.getByRole("button",{name:"Use transferred case details"}).click();
   assert.equal(await page.locator("#workflowSelect").inputValue(),"j1939_network");
   await page.locator("#startCase").click();
   await title(".step-title",/Establish the symptom/i);
   const whSymptomPanel=page.locator("#whBulletinResearch");
   assert.match(await whSymptomPanel.locator("summary").innerText(),/1 symptom lead/);
   await whSymptomPanel.locator("summary").click();
   assert.equal(await whSymptomPanel.locator("[data-bulletin-code]").count(),0);
   await symptomPickerFits(whSymptomPanel.locator("[data-bulletin-symptom]"));
   await whSymptomPanel.locator("[data-bulletin-symptom]").selectOption("CBR-2472-2");
   await symptomPickerFits(whSymptomPanel.locator("[data-bulletin-symptom]"));
   assert.match(await whSymptomPanel.locator("[data-symptom-bulletin-results]").innerText(),/CBR-2472-2/);
   assert.equal(await page.locator("#observation").inputValue(),"");
   // A PDI residue finding is not a confirmed leak or a repair outcome.
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="aftertreatment_fault"]').waitFor({state:"attached"});
   await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
   for(const [id,value] of Object.entries({year:"2025",make:"Volvo",model:"VHD",engine:"D13",complaint:"Synthetic white residue during one-box PDI"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflow").selectOption("aftertreatment_fault");
   await page.locator("#start").click();
   await title(".step-focus:has(.eyebrow:text-is(\"CURRENT DIAGNOSTIC TEST\")) h2",/Define the after-treatment complaint/i);
   const pdiPanel=page.locator("#dccCaseBulletinResearch");
   assert.match(await pdiPanel.locator("summary").innerText(),/1 symptom lead/);
   await pdiPanel.locator("summary").click();
   const pdiPicker=pdiPanel.locator("[data-bulletin-symptom]"),pdiResults=pdiPanel.locator("[data-symptom-bulletin-results]");
   assert.equal(await pdiPicker.inputValue(),"");
   assert.equal(await pdiResults.locator("article").count(),0);
   assert.equal(await pdiPanel.locator("[data-bulletin-code]").count(),0);
   await pdiPicker.selectOption("CBR-2411-1");
   await symptomPickerFits(pdiPicker);
   assert.match(await pdiResults.getByRole("link",{name:"Source ↗"}).getAttribute("href"),/11009746/);
   assert.equal(await page.locator(".choice-list input:checked").count(),0);
   // Cluster blackout sources are optional in the existing electrical path.
   await page.goto(origin+"/wiringhound.html");
   await page.locator('#workflowSelect option[value="intermittent"]').waitFor({state:"attached"});
   await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
   for(const [id,value] of Object.entries({year:"2025",make:"Mack",model:"Anthem AN (4)",engine:"MP8",complaint:"Synthetic intermittent cluster blackout"})){if(id==="complaint")await page.locator("#whVehicle .wh-continue").click();await page.locator("#"+id).fill(value);}
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflowSelect").selectOption("intermittent");
   await page.locator("#startCase").click();
   await title(".step-title",/Capture the failure pattern/i);
   const clusterPanel=page.locator("#whBulletinResearch");
   assert.match(await clusterPanel.locator("summary").innerText(),/1 symptom lead/);
   await clusterPanel.locator("summary").click();
   const clusterPicker=clusterPanel.locator("[data-bulletin-symptom]"),clusterResults=clusterPanel.locator("[data-symptom-bulletin-results]");
   assert.equal(await clusterPicker.inputValue(),"");
   assert.equal(await clusterResults.locator("article").count(),0);
   await clusterPicker.selectOption("CBR-2590-3");
   await symptomPickerFits(clusterPicker);
   assert.match(await clusterResults.getByRole("link",{name:"Source ↗"}).getAttribute("href"),/11037666/);
   assert.equal(await page.locator("#observation").inputValue(),"");
   // Outlet NOx electrical findings travel only to the existing smart-sensor path.
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
   for(const [id,value] of Object.entries({year:"2019",make:"Mack",model:"Anthem",engine:"MP8",complaint:"Outlet NOx electrical concern"})){if(id==="complaint")await page.locator("#dccVehicle .dcc-continue").click();await page.locator("#"+id).fill(value);}
   await page.locator("#intakeFaultCodes").fill("P225E00");
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflow").selectOption("check_engine_light");
   await page.locator("#start").click();
   await openFault("P225E00");
   assert.equal(await page.locator("[data-ik-focused-handoff]").count(),0);
   await dcc("Applicable definition and test procedure confirmed",/Run the applicable OEM outlet NOx evaluation/i);
   assert.equal(await page.locator("[data-ik-focused-handoff]").count(),0);
   const noxChart=page.locator(".ik-def-decision-flow");
   assert.equal(await noxChart.evaluate(el=>el.open),false);
   await noxChart.locator("summary").click();
   assert.equal(await noxChart.locator('[data-next-step="functional_outletNox_isolate"]').count(),1);
   assert.equal(await noxChart.locator('[data-next-step="functional_outletNox_second"]').count(),1);
   await noxChart.locator("summary").click();
   await page.locator("#mackTestCondition").fill("Synthetic outlet NOx external circuit fixture");
   await page.locator('[data-mack-reading="Related supply / communication evidence"]').fill("Synthetic related NOx network concern");
   await dcc("External supply or communication defect indicated",/Isolate the documented external circuit/i);
   await page.locator("[data-ik-focused-handoff]").click();
   await page.getByRole("button",{name:"Use transferred case details"}).click();
   assert.equal(await page.locator("#workflowSelect").inputValue(),"smart_sensor");
   await page.locator("#startCase").click();
   await title(".step-title",/Identify smart sensor/i);
   assert.equal(await page.locator("#observation").inputValue(),"");
   assert.match(await page.locator(".ik-focused-handoff").innerText(),/P225E00/);
   await page.getByText("Transferred findings — Diagnostic Command Center",{exact:true}).click();
   assert.ok(await page.getByText(/Synthetic outlet NOx external circuit fixture/).first().isVisible());
   await page.goto(origin+"/wiringhound.html");
   await page.locator('#workflowSelect option[value="smart_sensor"]').waitFor({state:"attached"});
   await page.locator("#make").fill("Mack");
   await page.locator("#whVehicle .wh-continue").click();
   assert.ok(await page.locator("#whFaults").isVisible());
   assert.equal(await page.locator("#whVehicle").isVisible(),false);
   assert.equal(await page.locator(".wh-stages [aria-current=step]").count(),1);
   await page.locator("#complaint").fill("Intermittent harness connection");
   await page.locator(".wh-back").click();
   assert.equal(await page.locator("#make").inputValue(),"Mack");
   assert.equal(await page.locator("#whFaults").isVisible(),false);
   assert.equal(await page.locator("#whVinGroup #ikVinLookup").count(),1);
   assert.equal(await page.locator("#whVinAlternatives").evaluate(el=>el.open),false);
   assert.equal(await page.locator(".wh-architecture").evaluate(el=>el.open),false);
   await screen("wh-staged-vehicle","#whVehicle");
   await page.locator("#whVehicle .wh-continue").click();
   assert.equal(await page.locator("#complaint").inputValue(),"Intermittent harness connection");
   await screen("wh-staged-complaint","#whFaults");
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflowSelect").selectOption("auto");
   await page.locator("#startCase").click();
   await title(".step-title",/Capture the failure pattern/i);
   await wh(1,/Capture baseline measurements/i);
   await wh(1,/Controlled harness and connector inspection/i);
   assert.equal(await page.locator('[data-circuit-id="event-boundary"]').count(),1);
   await page.locator("#ikCircuitTrace").selectOption("output");
   assert.equal(await page.locator('[data-circuit-id="event-boundary"] [data-test-point="b"][data-trace-selected="true"]').count(),1);
   assert.equal(await page.locator("#observation").inputValue(),"");
   await page.locator(".ik-limit-details > summary").click();
   assert.equal(await page.locator("#ikPairConfirmed").isEnabled(),false);
   await page.locator("#ikElectrical_input").fill("12");
   await page.locator("#ikElectrical_output").fill("2");
   await page.locator("#ikLimitMetric").selectOption("input");
   await page.locator("#ikLimitMin").fill("10");
   await page.locator("#ikLimitMax").fill("14");
   await page.locator("#ikLimitSource").fill("Synthetic example only");
   await page.locator("#ikLimitCondition").fill("Synthetic same feed, reference and load during event");
   await page.locator("#ikLimitConfirmed").check();
   assert.equal(await page.locator("#ikPairConfirmed").isEnabled(),true);
   assert.equal(await page.locator("[data-measured-reading]").count(),0);
   await page.locator("#ikPairConfirmed").check();
   assert.equal(await page.locator('[data-pair-status="downstream"]').count(),1);
   assert.equal(await page.locator('[data-circuit-id="event-boundary"] [data-test-point="b"][data-measured-reading="true"]').count(),1);
   assert.equal(await page.locator('[data-circuit-id="event-boundary"] [data-test-point="a"][data-measured-reading="true"]').count(),0);
   assert.equal(await page.locator("#observation").inputValue(),"");
   await page.locator("#ikElectrical_output").fill("3");
   assert.equal(await page.locator("#ikPairConfirmed").isChecked(),false);
   assert.equal(await page.locator("#ikLimitConfirmed").isChecked(),false);
   assert.equal(await page.locator("[data-pair-status]").count(),0);
   assert.equal(await page.locator("[data-measured-reading]").count(),0);
   await page.locator("#ikLimitConfirmed").check();
   await page.locator("#ikPairConfirmed").check();
   await page.locator("details:has(#testPoints) > summary").click();
   await page.locator("#testPoints").fill("Synthetic changed location");
   assert.equal(await page.locator("#ikPairConfirmed").isChecked(),false);
   await page.locator("#testPoints").blur();
   await page.locator("#ikPairConfirmed").check();
   await screen("wh-paired-feed-review","[data-pair-status]");
   await wh(5,/Narrow the affected segment/i);
   assert.equal(await page.locator('[data-circuit-id="loaded-drop"]').count(),1);
   assert.equal(await page.locator("#ikCircuitTrace").inputValue(),"");
   await page.locator("#ikCircuitTrace").selectOption("segment");
   assert.equal(await page.locator('[data-circuit-id="loaded-drop"] [data-trace-selected="true"]').count(),2);
   await wh(4,/Confirm repair across failure conditions/i);
   await page.goto(origin+"/wiringhound.html");
   await page.locator('#workflowSelect option[value="smart_sensor"]').waitFor({state:"attached"});
   await page.locator("#make").fill("Mack");
   await page.locator("#whVehicle .wh-continue").click();
   await page.locator("#complaint").fill("EMS and ACM offline");
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflowSelect").selectOption("auto");
   await page.locator("#startCase").click();
   await title(".step-title",/Establish the symptom/i);
   assert.equal(await page.locator('[data-circuit-id="can-voltage"] [data-wire="com-probe"]').getAttribute("data-to"),"reference.point");
   await wh(5,/Check affected controller supplies and grounds/i);
   assert.equal(await page.locator('[data-circuit-id="controller-supply"] [data-test-point="r"]').count(),1);
   await wh(1,/Isolate the missing supply or return/i);
   const originalHoundCircuit=page.locator('[data-circuit-id="controller"]');
   assert.equal(await originalHoundCircuit.getAttribute("data-provenance"),"original-conceptual");
   assert.equal(await originalHoundCircuit.locator('[data-test-point="a"]').count(),1);
   assert.equal(await originalHoundCircuit.locator('[data-symbol="fuse"]').count(),1);

   await wh(0,/Retest supplies and controller communication/i);
   await wh(1,/Identify the affected data link/i);
   await wh(0,/Key-off resistance/i);
   const originalCanCircuit=page.locator('[data-circuit-id="can-resistance"]');
   assert.equal(await originalCanCircuit.locator('[data-wire="ohm-positive"]').getAttribute("data-to"),"high-tap.point");
   assert.equal(await originalCanCircuit.locator('[data-wire="ohm-return"]').getAttribute("data-to"),"low-tap.point");
   assert.match(await originalCanCircuit.innerText(),/verify absence of voltage/i);
   await page.locator("#ikCircuitTrace").selectOption("resistance");
   assert.equal(await originalCanCircuit.locator('[data-wire="ohm-positive"][data-trace-selected="true"]').count(),1);
   assert.equal(await originalCanCircuit.locator('[data-wire="ohm-return"][data-trace-selected="true"]').count(),1);
   assert.equal(await originalCanCircuit.locator('[data-measured-reading]').count(),0);
   assert.equal(await page.locator("#ikElectrical_resistance").inputValue(),"");

   await wh(0,/Check CAN signal integrity/i);
   await page.locator("#ikElectrical_scopeDominant").waitFor({state:"visible"});
   await title(".ik-test-visual",/Illustration only/i);
   await page.locator(".ik-scope-capture > summary").click();
   await page.locator("#ikScopeFile").setInputFiles({name:"synthetic-scope.csv",mimeType:"text/csv",buffer:Buffer.from("Time, Channel A, Channel B\n(ms),(V),(V)\n0,2.5,2.5\n1,3.4,1.6\n2,2.5,2.5")});
   await page.locator("#ikScopeHigh option[value='1']").waitFor({state:"attached"});
   await page.locator("#ikScopeHigh").selectOption("1");
   await page.locator("#ikScopeLow").selectOption("2");
   await title("#ikScopePreview",/3 paired samples/);
   assert.equal(await page.locator("#ikScopeSave").isDisabled(),true);
   await page.locator("#ikScopeConfirm").check();
   await page.locator("#ikScopeSave").click();
   await title("#ikScopeSaved",/3 paired samples/);
   assert.equal(await page.locator("#observation").inputValue(),"");
   await page.locator("#nextStep").click();
   await title(".step-title",/Check CAN signal integrity/i);
   await wh(0,/Remove add-on devices/i);
   await page.goto(origin+"/wiringhound.html");
   await page.locator('#workflowSelect option[value="smart_sensor"]').waitFor({state:"attached"});
   await page.locator("#make").fill("Mack");
   await page.locator("#whVehicle .wh-continue").click();
   await page.locator("#complaint").fill("NOx sensor circuit fault");
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflowSelect").selectOption("auto");
   await page.locator("#startCase").click();
   await title(".step-title",/Identify smart sensor/i);
   await wh(0,/Check documented smart-sensor power/i);
   await page.locator("#ikElectrical_supply").fill("10");
   await page.locator("#ikElectrical_return").fill("0");
   await wh(0,/Check sensor communication and readiness/i);
   await wh(2,/Repeat original smart-sensor checks/i);
   await page.locator(".ik-retest-panel > summary").click();
   await page.locator("#ikRetestBaseline").selectOption("smart_supply:supply");
   await page.locator("#ikRetestRepeat").fill("12");
   await page.locator("#ikRetestCondition").fill("Synthetic repeat conditions");
   await page.locator("#ikRetestConfirmed").check();
   assert.match(await page.locator("#ikRetestDifference").innerText(),/change \+2 V/);
   assert.equal(await page.locator("#observation").inputValue(),"");
   await screen("wh-smart-retest",".ik-retest-panel");
   await page.locator("#saveStep").click();
   const retest=await page.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.wiringhound.cases.v2")).flatMap(s=>Object.values(s.entries||{})).map(e=>e.measurements?.retestEvidence).filter(Boolean));
   assert.ok(retest.some(x=>x.baseline.value===10&&x.comparison?.after===12&&x.comparison?.change===2));
   for(const [complaint,architecture,heading] of [["VGT actuator command response abnormal",0,/Check integrated actuator power/i],["DEF dosing valve circuit open",1,/Check documented direct-control circuit/i]]){
    await page.goto(origin+"/wiringhound.html");
    await page.locator('#workflowSelect option[value="electronic_actuator"]').waitFor({state:"attached"});
    await page.locator("#make").fill("Mack");
    await page.locator("#whVehicle .wh-continue").click();
    await page.locator("#complaint").fill(complaint);
    await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
    await page.locator("#workflowSelect").selectOption("auto");
    await page.locator("#startCase").click();
    await title(".step-title",/Identify actuator and actual control architecture/i);
    await wh(architecture,heading);
    assert.equal(await page.locator("#ikElectrical_coilResistance").count(),architecture===1?1:0);
    assert.equal(await page.locator('[data-circuit-id="'+(architecture===1?"direct-actuator-test":"integrated-actuator")+'"]').count(),1);
    if(architecture===1){
     assert.deepEqual(await page.locator("#ikCircuitTrace option").evaluateAll(els=>els.map(e=>e.value)),["","coilResistance"]);
     await page.locator("#ikCircuitTrace").selectOption("coilResistance");
     assert.equal(await page.locator('[data-component="meter"][data-trace-selected="true"]').count(),1);
    }else{
     await page.locator("#ikCircuitTrace").selectOption("return");
     assert.equal(await page.locator('[data-test-point="r"][data-trace-selected="true"]').count(),1);
    }
    await page.locator("#ikElectrical_supply").fill("12");
    if(architecture===1){
     assert.equal(await page.locator("#ikCircuitTrace").inputValue(),"");
     assert.equal(await page.locator("[data-trace-selected]").count(),0);
     assert.match(await page.locator(".ik-circuit-trace-status").innerText(),/No example mapped/);
    }
    await screen("wh-actuator-"+architecture,".ik-electrical-readings");
    await wh(1,/Isolate the external electrical fault/i);
    assert.equal(await page.locator('[data-circuit-id="actuator-external-boundary"]').count(),1);
    await wh(0,heading);
    await wh(0,/Compare authorized command with actual response/i);
    await wh(1,/Separate actuator failure from mechanical or fluid-path fault/i);
    await wh(0,heading);
    await wh(0,/Compare authorized command with actual response/i);
    await wh(0,/Repeat original actuator checks and verify/i);
    assert.equal(await page.locator("#observation").inputValue(),"");
    assert.ok(await page.locator(".ik-retest-panel").isVisible());
   }
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.locator("#make").fill("Mack");
   await page.locator("#dccVehicle .dcc-continue").click();
   await page.locator("#intakeFaultCodes").fill("P20EE-00, P204713\nP056200 P20EE00");
   assert.equal(await page.locator(".ik-plan-row").count(),3);
   assert.match(await page.locator("#startRecommendedFault").innerText(),/P056200/);
   await page.locator('[data-intake-status="P056200"]').selectOption("inactive");
   assert.match(await page.locator("#startRecommendedFault").innerText(),/P20EE-?00/);
   await page.locator('[data-intake-status="P20EE00"]').selectOption("active");
   await page.locator('[data-intake-controller="P20EE00"]').fill("ACM");
   await page.locator('[data-intake-controller="P20EE00"]').blur();
   await page.locator('[data-intake-controller="P204713"]').fill("ACM");
   await page.locator('[data-intake-status="P204713"]').evaluate(el=>el.dataset.editIdentity="preserved");
   await page.locator('[data-intake-status="P204713"]').click();
   assert.equal(await page.locator('[data-intake-status="P204713"]').getAttribute("data-edit-identity"),"preserved");
   await page.locator('[data-intake-status="P204713"]').selectOption("active");
   assert.match(await page.locator("#startRecommendedFault").innerText(),/P204713/);
   await page.locator('[data-intake-controller="P204713"]').fill("EMS");
   await page.locator('[data-intake-controller="P204713"]').blur();
   assert.match(await page.locator("#startRecommendedFault").innerText(),/P20EE-?00/);
   await page.locator('[data-intake-controller="P204713"]').fill("ACM");
   await page.locator('[data-intake-controller="P204713"]').blur();
   assert.match(await page.locator("#startRecommendedFault").innerText(),/P204713/);
   await page.locator("#intakeFaultPlan .ik-fault-correlation summary").click();
   assert.match(await page.locator("#intakeFaultPlan .ik-fault-correlation").innerText(),/DEF dosing circuit before SCR assessment/);
   assert.match(await page.locator("#intakeFaultPlan .ik-fault-correlation").innerText(),/independent SCR failure/);
   await screen("dcc-fault-queue","#intakeFaultPlan");
   await page.locator('[data-intake-launch="P20EE00"]').click();
   await title(".step-focus:not(#fault-research) h2",/Check SCR monitor status/i);
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/M-258-041A/);
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/K65527708/);
   await dcc("Applicable definition and test procedure confirmed",/Compare SCR conversion and DEF delivery evidence/i);
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/2589-08-03-05/);
   await screen("dcc-step-bulletins",".ik-step-bulletins");
   await page.locator("#showFaultQueue").click();
   assert.equal(await page.locator(".case-fault-row").count(),3);
   await openFault("P204713");
   await title(".step-focus:not(#fault-research) h2",/Identify DEF dosing valve circuit/i);
   // Volvo exact DEF bulletin: reported ACM, scoped step reference, branch
   // controls and actual readings must all survive the intake-to-DCC handoff.
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
   for(const [id,value] of Object.entries({year:"2019",make:"Volvo",model:"VNL",engine:"D13",emissions:"US17+OBD2018"}))await page.locator("#"+id).fill(value);
   await page.locator("#dccVehicle .dcc-continue").click();
   await page.locator(".ik-intake-report > summary").click();
   await page.locator("#intakeReportFile").setInputFiles({name:"synthetic-volvo-pressure.txt",mimeType:"text/plain",buffer:Buffer.from("DTCs - Active Control unit DTC First occurrence Last occurrence Count\nACM P20E892, Reductant pressure too low, Performance or incorrect operation 22/02/2023 13:44 22/02/2023 13:44 1")});
   await page.locator("#readIntakeReport").click();
   await page.locator("#applyIntakeReport").waitFor();
   await page.locator("#applyIntakeReport").click();
   await page.locator("#startRecommendedFault").click();
   await title(".step-focus:not(#fault-research) h2",/Confirm DEF pressure fault/i);
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/RD21-038/);
   assert.doesNotMatch(await page.locator(".ik-step-bulletins").innerText(),/GDC21-010/);
   assert.equal(await page.locator("#dccReviewedBulletins .case-card").filter({hasText:"RD21-038"}).count(),0);
   await dcc("Definition and applicable test confirmed",/Compare requested and actual DEF pressure/i);
   assert.ok(await page.locator('[data-mack-reading="Requested DEF pressure"]').isVisible());
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/RD21-038/);
   await dcc("Pressure builds slowly or fails to build",/Check DEF supply and prime/i);
   assert.ok(await page.locator('[data-mack-reading="Supply / prime test result"]').isVisible());
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/RD21-038/);
   // A report-active code is not a live finding. Confirm current status before
   // offering its branch-scoped external electrical investigation.
   await dcc("Supply and prime meet criteria; pressure still fails to build",/Compare pump command, speed and delivery/i);
   assert.equal(await page.locator("[data-ik-focused-handoff]").count(),0);
   await page.locator("#ikLiveScanStatus").selectOption("active");
   assert.match(await page.locator("#fault-research h2").innerText(),/SCAN STATUS: ACTIVE/);
   await page.locator("[data-ik-focused-handoff]").click();
   await page.getByRole("button",{name:"Use transferred case details"}).click();
   assert.equal(await page.locator("#workflowSelect").inputValue(),"general_electrical");
   await page.locator("#startCase").click();
   await title(".step-title",/Define the circuit and symptom/i);
   assert.equal(await page.locator("#observation").inputValue(),"");
   assert.match(await page.locator(".ik-focused-handoff").innerText(),/P20E892/);
   await page.getByText("Transferred findings — Diagnostic Command Center",{exact:true}).click();
   assert.ok(await page.getByText(/Suggested path: DEF pump supply \/ control circuit/).isVisible());
   assert.equal(await page.locator(".choice-list input:checked").count(),0);
   // Report intake: real table shape without identifying information; all codes remain case-wide.
   const reportFixture={name:"synthetic-scan.txt",mimeType:"text/plain",buffer:Buffer.from("Vehicle information VIN TEST-PRIVATE-IDENTIFIER User EXAMPLE PERSON Dealer EXAMPLE SHOP\nDTCs - Active Control unit DTC First occurrence Last occurrence Count\nACM P202D00, Aftertreatment reagent pressure leakage, No sub type information 19/02/2023 17:17 02/03/2023 18:06 2\nACM P20E892, Reductant pressure too low, Performance or incorrect operation 22/02/2023 13:44 22/02/2023 13:44 1\nSA 61 SPN 4374 FMI 0, SCR reagent pump motor speed above normal range - - 2\nSA 61 SPN 5392 FMI 31, DEF dosing unit loss of prime - - 1\nDTCs - Inactive Control unit DTC First occurrence Last occurrence Count\nMID 144 PSID 230 FMI 5, Critical MSW error or improper shutdown 27/02/2023 01:09 27/02/2023 01:09 1\nACM P24FF00, Reductant temperature too high 21/02/2023 15:51 22/02/2023 16:08 3\nSA 11 SPN 791 FMI 9, Wheel sensor axle 2 left - - 1\nSA 11 SPN 792 FMI 9, Wheel sensor axle 2 right - - 1\nSA 11 SPN 790 FMI 9, Wheel sensor axle 1 right - - 1\nUser EXAMPLE PERSON Dealer EXAMPLE SHOP\nDTCs - Inactive healed Control unit DTC First occurrence Last occurrence Count\nEMS U041500, Invalid ABS data 19/02/2023 16:38 19/02/2023 17:10 1\nACM P20BA00, Reductant heater A control performance 21/02/2023 16:55 22/02/2023 12:55 1\nUser EXAMPLE PERSON Dealer EXAMPLE SHOP")};
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.getByText("Additional vehicle details (optional)",{exact:true}).click();
   for(const [id,value] of Object.entries({year:"2019",make:"Mack",model:"LR",engine:"MP7",emissions:"US17+OBD2018"}))await page.locator("#"+id).fill(value);
   await page.locator("#dccVehicle .dcc-continue").click();
   await page.locator(".ik-intake-report > summary").click();
   await page.locator("#intakeReportFile").setInputFiles(reportFixture);
   await page.locator("#readIntakeReport").click();
   await page.locator("#applyIntakeReport").waitFor();
   assert.equal(await page.locator("[data-intake-report-index]").count(),11);
   assert.match(await page.locator("#intakeReportReview fieldset").first().innerText(),/P202D00/);
   await page.locator("#applyIntakeReport").click();
   assert.equal(await page.locator(".ik-plan-row").count(),11);
   assert.match(await page.locator("#startRecommendedFault").innerText(),/P202D00/);
   await page.locator("#startRecommendedFault").click();
   await title(".step-focus:not(#fault-research) h2",/Confirm DEF pressure fault/i);
   await page.locator("#showFaultQueue").click();
   assert.equal(await page.locator(".case-fault-row").count(),11);
   assert.match(await page.locator(".case-fault-row").first().innerText(),/P202D00[\s\S]*unknown · report active/i);
   const liveStatus=page.locator("#ikLiveScanStatus");
   assert.equal(await liveStatus.inputValue(),"unknown");
   assert.match(await page.locator(".ik-scan-evidence").innerText(),/Reported status[\s\S]*active[\s\S]*Occurrences[\s\S]*2/i);
   assert.match(await page.locator(".ik-related-def-review summary").innerText(),/Possible related DEF faults · 3/);
   assert.equal(await page.locator("[data-illustration=def-delivery]").count(),1);
   assert.equal(await page.locator(".ik-queue-shortcut [data-case-recommended]").count(),0);
   await page.locator('input[name="choice"]').first().check();
   await liveStatus.selectOption("active");
   assert.match(await page.locator("#fault-research h2").innerText(),/SCAN STATUS: ACTIVE/);
   assert.equal(await page.locator('input[name="choice"]').first().isChecked(),true);
   assert.match(await page.locator(".ik-related-def-review summary").innerText(),/Possible related DEF faults · 3/);
   await liveStatus.selectOption("unknown");
   assert.equal(await liveStatus.inputValue(),"unknown");
   assert.ok(!(await page.locator(".case-faults").innerText()).includes("EXAMPLE"));
   await liveStatus.selectOption("active");
   const basicDefInspection=page.locator(".step-focus:not(#fault-research)");
   assert.equal(await page.locator(".ik-step-bulletins").count(),0,"dosing-valve publication remains a reading aid before the dosing stage");
   assert.equal(await page.locator("#dccReviewedBulletins .case-card").filter({hasText:"CBR-2303"}).count(),1);
   for(const text of [/actual DEF level/i,/freezing, contamination/i,/filler-neck screen/i,/pump filter element/i,/inlet-line screen/i,/visible leakage/i])assert.match(await basicDefInspection.innerText(),text);
   await dcc("Definition and applicable test confirmed",/Compare requested and actual DEF pressure/i);
   assert.match(await basicDefInspection.innerText(),/startup \/ pressure build and hold test/i);
   assert.match(await basicDefInspection.innerText(),/dosing quantity test/i);
   const defChart=page.locator(".ik-def-decision-flow");
   assert.equal(await defChart.count(),1);
   assert.match(await defChart.innerText(),/Pressure builds but cannot be maintained[\s\S]*Locate pressure loss/i);
   assert.match(await defChart.innerText(),/Pressure meets OEM criteria · before correction[\s\S]*Keep investigation open/i);
   assert.equal(await defChart.locator("[data-next-step=def_pressure_feedback]").count(),1);
   assert.match(await defChart.innerText(),/Supply or fluid concern found during inspection[\s\S]*Check supply & prime/i);
   assert.match(await defChart.innerText(),/Visible DEF leak found during inspection[\s\S]*Locate pressure loss/i);
   await dcc("Pressure builds but cannot be maintained",/Locate pressure loss/i);
   assert.match(await defChart.innerText(),/External leak located and demonstrated[\s\S]*Test evidence and defect location required/i);
   assert.match(await defChart.innerText(),/No external leak located; pressure loss persists[\s\S]*Check dosing & internal leakage/i);
   await dcc("External leak located and demonstrated",/Locate pressure loss/i);
   assert.match(await page.locator(".guard").filter({hasText:"supporting test evidence"}).innerText(),/supporting test evidence/i);
   await dcc("No external leak located; pressure loss persists",/Evaluate dosing valve and internal leakage/i);
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/CBR-2303/);
   assert.equal(await page.locator("#dccReviewedBulletins .case-card").filter({hasText:"CBR-2303"}).count(),0,"the same publication is not duplicated on the dosing test");
   await page.locator("#returnToCase").click();
   await page.locator("#showFaultQueue").click();
   assert.equal(await page.locator(".case-fault-row").count(),11);
   await openFault("P20E892");
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/GDC21-010/);
   assert.equal(await page.locator("#dccReviewedBulletins .case-card").filter({hasText:"GDC21-010"}).count(),0);
   await dcc("Definition and applicable test confirmed",/Compare requested and actual DEF pressure/i);
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/GDC21-010/);
   await dcc("Pressure builds slowly or fails to build",/Check DEF supply and prime/i);
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/GDC21-010/);
   await page.locator("#returnToCase").click();
   // Previously definition-only thermal codes now open independent, guarded paths.
   await openFault("P24FF00");
   await title(".step-focus:not(#fault-research) h2",/Confirm the DEF overtemperature fault/i);
   assert.equal(await page.locator("#ikLiveScanStatus").inputValue(),"unknown");
   assert.match(await page.locator(".ik-scan-evidence").innerText(),/Reported status[\s\S]*inactive/i);
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/K21901510/);
   assert.equal(await page.locator("[data-illustration=def-thermal]").count(),1);
   await dcc("Applicable definition and test procedure confirmed",/Is the DEF actually too hot/i);
   await dcc("Reported temperature high; independent reference disagrees",/Is the DEF actually too hot/i);
   assert.match(await page.locator('section.guard[role="status"]').innerText(),/actual baseline readings/i);
   for(const field of await page.locator("[data-mack-reading]").all())await field.fill("Synthetic observed reading");
   await page.locator("#mackTestCondition").fill("Synthetic comparable conditions");
   await page.locator("#mackTestSpec").fill("Synthetic applicable procedure");
   await dcc("Reported temperature high; independent reference disagrees",/Check misleading temperature feedback/i);
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/UQLS diagnostic reference/);
   await page.locator("#returnToCase").click();
   await openFault("P20BA00");
   await title(".step-focus:not(#fault-research) h2",/Confirm the DEF heater-performance fault/i);
   assert.equal(await page.locator("#ikLiveScanStatus").inputValue(),"unknown");
   assert.match(await page.locator(".ik-scan-evidence").innerText(),/inactive healed/i);
   assert.match(await page.locator(".ik-step-bulletins").innerText(),/K44837354/);
   await dcc("Applicable definition and test procedure confirmed",/Compare pressure build and heating response/i);
   for(const field of await page.locator("[data-mack-reading]").all())await field.fill("Synthetic observed reading");
   await page.locator("#mackTestCondition").fill("Synthetic comparable conditions");
   await page.locator("#mackTestSpec").fill("Synthetic applicable procedure");
   await dcc("DEF pressure build abnormal; heating evidence plausible",/Review the proven DEF delivery fault boundary/i);
   await dcc("Defect identified by applicable tests",/Review the proven DEF delivery fault boundary/i);
   assert.match(await page.locator('section.guard[role="status"]').innerText(),/localized defect before correction/i);
   await page.locator("#returnToCase").click();
   await page.locator("#showFaultQueue").click();
   assert.equal(await page.locator(".case-fault-row").count(),11);
   await openFault("U041500");
   await title(".step-focus:not(#fault-research) h2",/Identify the reporting controller and missing or invalid message/i);
   assert.equal(await page.locator("#ikLiveScanStatus").inputValue(),"unknown");
   const absReview=page.locator(".ik-related-abs-review");
   assert.match(await absReview.locator("summary").innerText(),/Related ABS source-data review · 3/);
   await absReview.locator("summary").click();
   assert.match(await absReview.innerText(),/historical context only/i);
   await absReview.locator(".ik-related-def-row").filter({hasText:/SPN 790 FMI 9/}).getByRole("button",{name:"Open fault",exact:true}).click();
   await title(".step-focus:not(#fault-research) h2",/Identify the affected ABS wheel-speed channel/i);
   assert.equal(await page.locator("#ikLiveScanStatus").inputValue(),"unknown");
   await page.locator("#returnToCase").click();
   await page.locator("#showFaultQueue").click();
   assert.equal(await page.locator(".case-fault-row").count(),11);
   // A repeated import is excluded across the entire case, not only its current step.
   const importFile=page.locator("#faultReportFile");
   await importFile.locator("xpath=ancestor::details[1]/summary").click();
   await importFile.setInputFiles(reportFixture);
   await page.locator("#extractFaultReport").click();
   await page.locator("#faultImportReview .fault-import-row").first().waitFor();
   assert.equal(await page.locator("#faultImportReview .fault-import-row.duplicate").count(),11);
   // Shop reproduction: checked report candidates followed by ordinary Start,
   // without another upload or the separate Add reviewed faults button.
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.locator("#make").fill("Mack");
   await page.locator("#dccVehicle .dcc-continue").click();
   await page.locator("#complaint").fill("Engine fault code");
   await page.getByText("Manual diagnostic path (optional)",{exact:true}).click();
   await page.locator("#workflow").selectOption("check_engine_light");
   await page.locator(".ik-intake-report > summary").click();
   await page.locator("#intakeReportFile").setInputFiles(reportFixture);
   await page.locator("#readIntakeReport").click();
   await page.locator("#applyIntakeReport").waitFor();
   assert.match(await page.locator("#intakeCarryNotice").innerText(),/11 of 11 report faults selected/);
   assert.equal(await page.locator("#intakeFaultCodes").inputValue(),"");
   await page.locator("#start").click();
   await title(".step-focus:not(#fault-research) h2",/Verify the Check Engine Light and attach fault codes/i);
   assert.match(await page.locator("#showFaultQueue").innerText(),/11/);
   const ordinaryCase=await page.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).find(c=>c.id===document.body.dataset.ikCaseId));
   const carried=ordinaryCase.entries.complaint.faultCodes;
   assert.equal(carried.length,11);
   assert.ok(carried.every(f=>f.status==="unknown"&&f.reportEvidence&&f.controller));
   assert.equal(carried.filter(f=>f.reportEvidence.status==="active").length,4);
   assert.equal(carried.find(f=>f.code==="P202D00").reportEvidence.occurrenceCount,"2");
   assert.equal(carried.find(f=>f.code==="P202D00").reportEvidence.firstOccurrence,"2023-02-19 17:17");
   assert.equal(carried.find(f=>f.code==="U041500").reportEvidence.reportedSection,"inactive healed");
   assert.equal(ordinaryCase.entries.complaint.choice,"");
   await dcc("Check Engine Light confirmed on; fault code(s) retrieved and attached",/Prioritize the fault evidence/i);
   assert.match(await page.locator("#showFaultQueue").innerText(),/11/);
   await page.locator("#showFaultQueue").click();
   assert.equal(await page.locator(".case-fault-row").count(),11);
   await page.goto(origin+"/diagnostics.html?localCaseId="+ordinaryCase.id);
   await title(".step-focus:not(#fault-research) h2",/Prioritize the fault evidence/i);
   await page.locator("#showFaultQueue").click();
   assert.equal(await page.locator(".case-fault-row").count(),11);
   // Automatic Start uses the newly committed priority list, honoring exclusions
   // and retaining already-entered manual codes.
   await page.goto(origin+"/diagnostics.html");
   await page.locator('#workflow option[value="check_engine_light"]').waitFor({state:"attached"});
   await page.locator("#make").fill("Mack");
   await page.locator("#dccVehicle .dcc-continue").click();
   await page.locator("#complaint").fill("Engine fault code");
   await page.locator("#intakeFaultCodes").fill("P0299");
   await page.locator(".ik-intake-report > summary").click();
   await page.locator("#intakeReportFile").setInputFiles(reportFixture);
   await page.locator("#readIntakeReport").click();
   await page.locator("#applyIntakeReport").waitFor();
   await page.locator("#intakeReportReview fieldset").filter({hasText:"P20BA00"}).locator("input[type=checkbox]").uncheck();
   assert.match(await page.locator("#intakeCarryNotice").innerText(),/10 of 11 report faults selected/);
   const firstReport=page.locator("#intakeReportReview fieldset").first();
   await firstReport.locator("summary").click();
   const countField=firstReport.locator('[data-report-field="occurrenceCount"]');
   await countField.fill("-1");
   await page.locator("#start").click();
   assert.match(await page.locator("#intakeCarryNotice").innerText(),/whole nonnegative occurrence count/);
   assert.equal(await page.locator("#intakeFaultCodes").inputValue(),"P0299");
   await countField.fill("2");
   await page.locator("#start").click();
   await title(".step-focus:not(#fault-research) h2",/Confirm DEF pressure fault/i);
   await page.locator("#showFaultQueue").click();
   assert.equal(await page.locator(".case-fault-row").count(),11);
   assert.equal(await page.locator(".case-fault-row").filter({hasText:"P20BA00"}).count(),0);
   assert.equal(await page.locator(".case-fault-row").filter({hasText:"P0299"}).count(),1);
   // Restore a genuine legacy shape (no identity, flattened page, no controller).
   // Only untouched, uniquely matched rows are repaired. Existing work is not rewritten.
   const legacyCaseId="fixture-legacy-report-"+name;
   await page.evaluate(id=>{
    const cases=JSON.parse(localStorage.getItem("ironknuckle.sessions.v1"))||[];
    const original=cases.find(c=>c?.entries?.complaint?.faultCodes?.some(f=>f.code==="P202D00"));
    if(!original)throw Error("Missing report intake fixture");
    const legacy=structuredClone(original);
    legacy.id=id;legacy.workflowId="check_engine_light";legacy.currentStep=0;legacy.status="in-progress";
    delete legacy.activeFaultId;delete legacy.returnWorkflowId;delete legacy.returnStepIndex;delete legacy.guidedFaultFlows;delete legacy.guidedFaultOutcomes;delete legacy.faultResearch;
    legacy.entries={complaint:{choice:"",measurements:{},notes:"",faultCodes:["P202D00","SPN 5392 FMI 31"].map(code=>({code,source:"Imported fault report",description:"Vehicle information VIN EXAMPLE PRIVATE DTCs - Active",status:"unknown"}))}};
    cases.push(legacy);localStorage.setItem("ironknuckle.sessions.v1",JSON.stringify(cases));
   },legacyCaseId);
   await page.goto(origin+"/diagnostics.html?localCaseId="+legacyCaseId);
   await page.locator("#showFaultQueue").click();
   assert.equal(await page.locator(".case-fault-row").count(),2);
   assert.equal(await page.locator(".case-fault-row span:text-is('DIAGNOSING')").count(),0);
   assert.equal(await page.locator(".case-fault-row button[data-diagnose-fault]").count(),2);
   assert.ok(!(await page.locator(".case-faults").innerText()).includes("EXAMPLE"));
   await page.locator("[data-open-case-report]").click();
   await page.locator("#faultReportFile").setInputFiles(reportFixture);
   await page.locator("#extractFaultReport").click();
   await page.locator("#faultImportReview .fault-import-row").first().waitFor();
   assert.equal(await page.locator("#faultImportReview .fault-import-row").filter({hasText:"UPDATE INCOMPLETE IMPORT"}).count(),2);
   await page.locator("#addImportedFaultsAndDiagnose").click();
   await title(".step-focus:not(#fault-research) h2",/Confirm DEF pressure fault/i);
   await page.locator("#showFaultQueue").click();
   assert.equal(await page.locator(".case-fault-row").count(),11);
   assert.equal(await page.locator(".case-fault-row span:text-is('DIAGNOSING')").count(),1);
   assert.equal(await page.locator(".case-fault-row button[data-diagnose-fault]").count(),10);
   const recovered=await page.evaluate(id=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")).find(c=>c.id===id),legacyCaseId);
   assert.equal(recovered.entries.complaint.faultCodes.find(f=>f.code==="P202D00").controller,"ACM");
   assert.equal(recovered.entries.complaint.faultCodes.find(f=>f.code==="SPN 5392 FMI 31").reportEvidence.status,"active");
   // Dense training schematics: direct mobile selection uses the original meter and nodes.
   if(name==="mobile"){
    await page.goto(origin+"/chassis-lab.html");
    const redPoint=()=>page.getByLabel("Red probe test point",{exact:true});
    const blackPoint=()=>page.getByLabel("Black probe test point",{exact:true});
    await redPoint().selectOption("negative");
    await blackPoint().selectOption("battery");
    await title("#reading",/^-12\.60 V$/);
    await page.locator("#schematicTab").click();
    assert.equal(await redPoint().inputValue(),"negative");
    await page.locator("#selectRed").click();
    await page.locator('#schematicPoints [data-point="battery"]').press("Enter");
    assert.equal(await redPoint().inputValue(),"battery");
    await page.locator("#resetBtn").click();
    assert.equal(await blackPoint().inputValue(),"negative");
    await screen("chassis-probe-selection","#touchProbePoints");
    await page.goto(origin+"/j1939-trainer.html");
    await redPoint().selectOption("h3");
    await blackPoint().selectOption("l3");
    await title("#reading",/^0\.20 V$/);
    await page.locator("#key").click();
    await page.locator("#ohms").click();
    await title("#reading",/^60\.1 Ω$/);
    await page.locator("#reset").click();
    assert.equal(await blackPoint().inputValue(),"gnd");
    await screen("j1939-probe-selection","#touchProbePoints");
   }
   // Deterministic training scenario: open tail feed, with correct reasoning first.
   await page.addInitScript(()=>{if(location.pathname.endsWith("/diagnostic-challenge.html"))Math.random=()=>0;});
   await page.goto(origin+"/diagnostic-challenge.html");
   await page.evaluate(()=>localStorage.removeItem("ironknuckle.challenge.practice.v1"));
   await page.reload();
   await page.locator("#start").click();
   await page.locator("#practiceMode").selectOption("independent");
   await page.locator("#requestHint").click();
   assert.match(await page.locator("#hintText").innerText(),/disabled/i);
   await page.locator("#practiceMode").selectOption("guided");
   await page.locator("#requestHint").click();
   assert.match(await page.locator("#hintText").innerText(),/source voltage/i);
   const answer=page.locator('#answers button[data-f="openTail"]');
   await answer.click();
   assert.equal(await page.locator("#interpretStage").isVisible(),false);
   const probe=async(label)=>{
    if(name==="mobile"){
     const lead=await page.locator("#red").evaluate(el=>el.classList.contains("active"))?"Red":"Black";
     await page.getByLabel(lead+" probe test point",{exact:true}).selectOption({label});
    }else await page.getByRole("button",{name:label,exact:true}).press("Enter");
   };
   await page.locator("#red").click();
   await probe("Tail switch output");
   await page.locator("#recordReading").click();
   await probe("Left tail lamp input");
   await page.locator("#recordReading").click();
   await answer.click();
   assert.ok(await page.locator("#interpretStage").isVisible());
   await page.locator("#interpretChoices button").filter({hasText:"Battery voltage alone"}).click();
   assert.equal(await page.locator("#repairStage").isVisible(),false);
   await page.locator("#interpretChoices button").filter({hasText:"Voltage present at switch output"}).click();
   await page.locator("#applyRepair").click();
   await page.locator("#verifyRepair").click();
   assert.match(await page.locator("#passportProgress").innerText(),/0 \/ 8/);
   await page.locator("#black").click();
   await probe("Left lamp ground output");
   await page.locator("#recordReading").click();
   await page.locator("#verifyRepair").click();
   assert.match(await page.locator("#passportProgress").innerText(),/1 \/ 8/);
   await page.reload();
   assert.match(await page.locator("#passportProgress").innerText(),/1 \/ 8/);
   // Academy should not request the 3D library during electrical lessons.
   const academy3dRequests=[];
   const record3d=req=>{if(req.url().includes("/three@0.161.0/"))academy3dRequests.push(req.url());};
   page.on("request",record3d);
   await page.goto(origin+"/learning.html?lesson=basic");
   assert.equal(await page.locator("#learningBench").isVisible(),false);
   await title("#lessonPanel h2",/basic circuit/i);
   assert.equal(academy3dRequests.length,0,"Electrical lesson eagerly loads 3D code");
   // Exercise the real model on desktop and explicit CDN failure handling on other profiles.
   if(name==="desktop"){
    await page.route("https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/controls/OrbitControls.js",route=>route.fulfill({contentType:"text/javascript",path:resolve(repositoryRoot,"node_modules/three/examples/jsm/controls/OrbitControls.js")}));
   }
   await page.goto(origin+"/learning.html?system=differential");
   await title("#moduleTitle",/Inside an open differential/);
   assert.equal(await page.locator("#drivelineInstruction").count(),0);
   assert.ok(await page.locator("#diff3dStage").isVisible());
   assert.equal(await page.locator("#componentList").isVisible(),false);
   await page.getByText("Explore axle components",{exact:true}).click();
   await page.locator('#componentList [data-part="spider"]').click();
   await title("#componentPanel h3",/Spider & side gears/);
   assert.ok(await page.getByRole("link",{name:/Open drivetrain lessons/}).isVisible());
   await page.waitForFunction(()=>["1","failed"].includes(document.getElementById("diff3dStage")?.dataset.ready));
   assert.ok(academy3dRequests.length>=2,"Differential did not request its dependencies");
   if(name==="desktop"){
    await page.locator("#diff3dStage canvas").waitFor({state:"visible"});
    await page.getByRole("button",{name:"View whole axle"}).click();
    await page.getByRole("button",{name:"Inspect gearset"}).click();
    await page.locator('[data-diff-mode="left"]').click();
    await title("#diffStatus",/LEFT TURN/);
    // Sample actual rendered frames in radians, not CSS serialization or unrelated RAF callbacks.
    const wheelTravel=async()=>{
     const start=await page.evaluate(()=>window.diffWheelSample);
     await page.waitForFunction(frame=>window.diffWheelSample?.frame>=frame+4,start.frame);
     const end=await page.evaluate(()=>window.diffWheelSample);
     for(let i=0;i<2;i++)assert.ok(Math.abs(end.readouts[i]-end.angles[i])<=Math.max(1e-5,Math.abs(end.angles[i])*1e-5),"Wheel indicator must follow its rendered wheel in radians");
     return end.angles.map((angle,i)=>Math.abs(angle-start.angles[i]));
    };
    // Sample the painted pinions from the rendered Three.js scene in their carrier frame.
    await page.evaluate(async()=>{
     const THREE=await import("https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js");
     const update=THREE.Scene.prototype.updateMatrixWorld;
     THREE.Scene.prototype.updateMatrixWorld=function(force){
      update.call(this,force);
      const front=this.getObjectByName("frontSpiderMark"),rear=this.getObjectByName("rearSpiderMark");
      if(front&&rear)window.spiderAngles=[front.parent.rotation.z,rear.parent.rotation.z];
      const left=this.getObjectByName("leftWheelSpin"),right=this.getObjectByName("rightWheelSpin");
      if(left&&right){
       const readouts=[...document.querySelectorAll(".diff-wheel-readouts i")].map(dial=>{const value=dial.style.transform;const match=/^rotate\(([-+\d.eE]+)(rad|deg|turn)\)$/.exec(value);return match?Number(match[1])*(match[2]==="deg"?Math.PI/180:match[2]==="turn"?2*Math.PI:1):NaN;});
       window.diffWheelSample={frame:(window.diffWheelSample?.frame||0)+1,angles:[left.rotation.x,right.rotation.x],readouts};
      }
     };
    });
    await page.waitForFunction(()=>window.spiderAngles&&window.diffWheelSample);
    const spiderTravel=()=>page.evaluate(async()=>{
     const start=window.spiderAngles;
     for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);
     return window.spiderAngles.map((angle,i)=>angle-start[i]);
    });
    assert.equal(await page.locator("#diff3dStage").getAttribute("data-view"),"spiders");
    const leftSpin=await spiderTravel();
    assert.ok(leftSpin[0]>0&&leftSpin[1]<0);
    let travel=await wheelTravel();
    assert.ok(travel[0]>0&&travel[1]>2*travel[0],"Left turn must advance the right wheel farther");
    await page.locator('[data-diff-mode="right"]').click();
    const rightSpin=await spiderTravel();assert.ok(rightSpin[0]<0&&rightSpin[1]>0);
    travel=await wheelTravel();
    assert.ok(travel[1]>0&&travel[0]>2*travel[1],"Right turn must reverse the speed difference");
    await page.locator('[data-diff-mode="straight"]').click();
    travel=await wheelTravel();
    assert.ok(travel[0]>0&&Math.abs(travel[0]-travel[1])<.0001);
    assert.deepEqual(await spiderTravel(),[0,0]);
    await page.locator('[data-diff-mode="pause"]').click();
    assert.deepEqual(await wheelTravel(),[0,0]);

    await page.goto(origin+"/learning.html?system=engine");
    assert.equal(await page.locator("#diff3dStage").count(),0);
    await page.goto(origin+"/learning.html?view=practice&system=differential");
    await page.locator("#diff3dStage canvas").waitFor({state:"visible"});
    assert.equal(await page.locator("#diff3dStage canvas").count(),1);
   }else{
    await title("#diff3dStage",/3D model unavailable/);
   }
   page.off("request",record3d);
   await page.goto(origin+"/learning.html?system=aftertreatment");
   await title("#learningHeroTitle",/Follow the exhaust/i);
   assert.equal(await page.locator('[data-system="aftertreatment"]').getAttribute("aria-pressed"),"true");
   await page.goto(origin+"/learning.html");
   assert.equal(await page.locator(".academy-course-tile").count(),6);
   for(const selector of [".system-nav",".ik-academy-progress","#lessonPanel","#learningBench","#moduleExplorer"])assert.equal(await page.locator(selector).isVisible(),false,selector+" leaked onto Academy home");
   await screen("academy-home",".academy-hub");
   assert.equal(await page.locator('.academy-course-nav a[href="./learning.html?view=paths"]').count(),0);
   await page.locator('.academy-course-tile[data-course-group="engine-lessons"]').click();
   await page.waitForURL("**/learning.html?view=paths&track=engine");
   assert.equal(await page.locator("#academyPathActivities .academy-path-lesson").count(),8);
   await page.locator("#academyPathTrack").selectOption("electrical");
   await page.waitForURL("**/learning.html?view=paths&track=electrical&level=foundation");
   await page.locator("#academyPathActivities a").first().waitFor({state:"visible"});assert.equal(await page.locator("#academyPathActivities a").count(),1);await title("#academyPathActivities a",/Electrical Fundamentals curriculum/);
   await page.getByRole("navigation",{name:"Skill level"}).getByRole("link",{name:"Advanced"}).click();await page.waitForURL("**/learning.html?view=paths&track=electrical&level=advanced");await page.locator("#academyPathActivities a").first().waitFor({state:"visible"});await title("#academyPathTitle",/Diagnose and verify/);assert.equal(await page.locator("#academyPathActivities a").count(),1);
   await page.locator("#academyPathTrack").selectOption("network");await page.waitForURL("**/learning.html?view=paths&track=network&level=foundation");await page.locator("#academyPathActivities a").first().waitFor({state:"visible"});await title("#academyPathTitle",/Understand the system/);assert.equal(await page.locator("#academyPathLevels a").count(),2);assert.equal(await page.locator("#academyPathActivities .academy-path-lesson").count(),3);await title(".academy-path-course-progress",/lesson checks recorded/);
   await page.locator('.academy-path-mode a[href="./learning.html"]').click();await title("#academyHubTitle",/IronKnuckle Academy/);
   await page.locator('.academy-course-tile[data-course-group="electrical"]').click();
   await page.waitForURL("**/learning.html?system=electrical");
   await page.locator("#lessonList .choice").first().waitFor({state:"visible"});
   assert.ok(await page.locator("#lessonList").isVisible());
   await title("#electricalCourseTitle",/^Electrical Fundamentals$/);
   assert.equal(await page.locator(".academy-course-module").count(),4);
   assert.deepEqual(await page.locator(".academy-outline-row").evaluateAll(rows=>rows.slice(4,7).map(row=>new URL(row.href).searchParams.get("lesson"))),["voltage","protection","relay"]);
   assert.equal(await page.locator("#lessonList .academy-outline-row").count(),19);
   assert.equal(await page.locator("#academyElectricalLessons").isVisible(),false);
   assert.equal(await page.locator("#electricalOutlineStart").isVisible(),true);
   assert.equal(await page.locator("#lessonPanel").isVisible(),false);
   await page.locator("#lessonList .choice").first().click();
   await title("#lessonPanel h2",/basic circuit/i);
   assert.equal(await page.locator("#lessonList").isVisible(),false);
   assert.equal(await page.locator("#basicCurrentArrows").getAttribute("visibility"),"hidden");
   assert.equal(await page.locator("#basicCircuitWires").getAttribute("stroke"),"#738994");
   await title("#basicLessonStage",/Step 1 of 3 · Learn/);assert.equal(await page.locator("#lessonKnowledgeCheck").isVisible(),false);assert.equal(await page.locator(".academy-stage-tabs button[aria-current=step]").textContent(),"1. Learn");assert.equal(await page.locator(".academy-stage-tabs button[aria-current=step]").evaluate(el=>getComputedStyle(el).color),"rgb(255, 209, 145)");assert.ok(await page.locator("#learningLessonDiagram").evaluate(el=>!!(el.compareDocumentPosition(document.getElementById("lessonObjective"))&Node.DOCUMENT_POSITION_FOLLOWING)));await page.locator("#basicLessonContinue").click();await title("#basicLessonStage",/Step 2 of 3 · Practice/);await title("#basicPracticeTask",/1 of 2/);
   await page.getByRole("button",{name:"Close switch"}).click();
   assert.equal(await page.locator("#basicCurrentArrows").getAttribute("visibility"),"visible");
   assert.equal(await page.locator("#basicCircuitWires").getAttribute("stroke"),"#70c69a");
   assert.match(await page.locator("#basicDiagramState").textContent(),/conventional current flows/);
   assert.match(await page.locator("#learningLessonDiagram svg").getAttribute("aria-label"),/Closed switch/);
   await title("#basicCurrent",/^2 A$/);await title("#basicLoad",/^ON$/);await title("#basicPracticeTask",/2 of 2/);
   await page.getByRole("button",{name:"Open switch"}).click();
   await title("#basicCurrent",/^0 A$/);await title("#basicLoad",/^OFF$/);await title("#basicPracticeTask",/Practice complete/);
   assert.equal(await page.locator("#basicCurrentArrows").getAttribute("visibility"),"hidden");
   assert.equal(await page.locator("#basicCircuitWires").getAttribute("stroke"),"#738994");
   await page.locator("#basicLessonContinue").click();await title("#basicLessonStage",/Step 3 of 3 · Test/);assert.equal(await page.locator("#learningLessonDiagram").isVisible(),false);
   await page.getByRole("link",{name:"Next lesson →"}).click();
   await title("#lessonPanel h2",/Ohm.s law/);await title(".academy-lesson-position",/^LESSON 02 \/ 19$/);await page.getByRole("button",{name:"3. Test",exact:true}).click();await page.getByRole("link",{name:"Next lesson →"}).click();await title("#lessonPanel h2",/Understanding electrical power/);await title(".academy-lesson-position",/^LESSON 03 \/ 19$/);await page.getByRole("button",{name:"3. Test",exact:true}).click();await page.getByRole("link",{name:"Next lesson →"}).click();await title("#lessonPanel h2",/Series vs. parallel/);
   await title(".academy-lesson-position",/^LESSON 04 \/ 19$/);
   await title("#basicLessonStage",/Step 1 of 3 · Learn/);await page.locator("#basicLessonContinue").click();await title("#lessonSourceCurrent",/^4\.00 A$/);await page.locator("#lessonBranch").click();await title("#lessonSourceCurrent",/^2\.00 A$/);assert.equal(await page.locator('#lessonTopologyPaths path[d="M110 24H230M110 102H230"]').getAttribute("stroke"),"#576672");await page.locator("#lessonTopology").selectOption("series");await title("#lessonSourceCurrent",/^0\.00 A$/);assert.equal(await page.locator("#lessonTopologyPaths > path").first().getAttribute("stroke"),"#576672");await page.locator("#lessonBranch").click();await title("#lessonSourceCurrent",/^1\.00 A$/);assert.equal(await page.locator("#lessonTopologyPaths > path").first().getAttribute("stroke"),"#70c69a");
   await page.goto(origin+"/learning.html?lesson=protection");
   await title("#basicLessonFlow + p", /A fuse protects the wiring/);
   await title("#lessonObjective", /overload draws too much current/);
   await title("#lessonObjective",/Why a fuse opens/);await page.locator("#basicLessonContinue").click();await title("#lessonEvidence", /continuity test, isolate power and remove the fuse/);await title("#lessonModelReading",/^2 A/);await page.locator("#fuseCondition").selectOption("opened");await title("#lessonModelReading",/Fuse open/);await svgTitle("#fuseDiagramState",/OPEN FUSE/);assert.equal(await page.locator("#lessonFuseElement").getAttribute("d"),"M134 36H146M154 36H166");await page.locator("#fuseCondition").selectOption("disconnected");await title("#lessonModelReading",/Fuse intact.*Load disconnected/);await svgTitle("#fuseDiagramState",/LOAD DISCONNECTED/);assert.equal(await page.locator("#lessonFuseElement").getAttribute("d"),"M134 36H166");
   await page.goto(origin+"/learning.html?lesson=relay");
   await title("#basicLessonFlow + p", /A relay is an electrically operated switch/);
   await title("#lessonObjective", /terminal 87a/);
   await title("#lessonObjective",/One command, two electrical paths/);await page.locator("#basicLessonContinue").click();assert.equal(await page.locator("#relayCommandSwitch").getAttribute("d"),"M130 92L145 106");await page.locator("#relayCommand").selectOption("on");await title("#lessonModelReading",/Load ON/);assert.equal(await page.locator("#relayCommandSwitch").getAttribute("d"),"M130 92V116");await page.locator("#relayCondition").selectOption("feed");await title("#lessonModelReading",/Contact closed.*Load OFF/);assert.equal(await page.locator("#relayLoadPath").getAttribute("stroke"),"#738994");await page.locator("#relayCondition").selectOption("contact");await title("#lessonModelReading",/Contact path open.*Load OFF/);
   await page.goto(origin+"/learning.html?lesson=voltage");await title("#lessonObjective",/What does a voltmeter measure/);await page.locator("#basicLessonContinue").click();await title("#lessonModelReading",/^12\.00 V$/);await page.locator("#voltageFeed").selectOption("3");await page.locator("#voltageRed").selectOption("load");await title("#lessonModelReading",/^8\.00 V$/);await page.locator("#voltageRed").selectOption("return");await page.locator("#voltageBlack").selectOption("load");await title("#lessonModelReading",/^-8\.00 V$/);assert.equal(await page.locator("#voltageRedTip").getAttribute("cy"),"154");assert.equal(await page.locator("#voltageBlackTip").getAttribute("cx"),"218");assert.match(await page.locator("#learningLessonDiagram svg").getAttribute("aria-label"),/Meter: -8\.00 V/);
   await page.goto(origin+"/learning.html?lesson=resistance");await title("#lessonObjective",/What is resistance testing/);await page.locator("#basicLessonContinue").click();await title("#lessonModelReading",/^6 Ω$/);await page.locator("#resistanceCondition").selectOption("parallel");await title("#lessonModelReading",/^3 Ω$/);await page.locator("#resistancePower").selectOption("powered");await title("#lessonModelReading",/^TEST BLOCKED$/);assert.equal(await page.locator("#resistanceMeterLeads").getAttribute("visibility"),"hidden");assert.equal(await page.locator("#resistanceSafetyState").getAttribute("visibility"),"visible");await page.locator("#resistancePower").selectOption("isolated");assert.equal(await page.locator("#resistanceMeterLeads").getAttribute("visibility"),"visible");await page.locator("#resistanceCondition").selectOption("open");assert.equal(await page.locator("#resistanceParallelLabel").getAttribute("visibility"),"hidden");await title("#lessonModelReading",/^OL$/);
   await page.goto(origin+"/learning.html?lesson=isolate");await title("#lessonObjective",/What is an electrical short/);await page.locator("#basicLessonContinue").click();await page.locator("#shortIsolation").selectOption("a");await title("#lessonModelReading",/^0 Ω/);await page.locator("#shortIsolation").selectOption("b");await title("#lessonModelReading",/^OL/);
   await page.goto(origin+"/learning.html?lesson=battery");await title("#lessonObjective",/What does a battery do/);await page.locator("#basicLessonContinue").click();await title("#lessonModelReading",/^12 V nominal · 200 Ah ideal$/);assert.match(await page.locator("#learningLessonDiagram svg").getAttribute("aria-label"),/crossing is not a junction/);await page.locator("#batteryConfiguration").selectOption("series");await title("#lessonModelReading",/^24 V nominal · 100 Ah ideal$/);assert.match(await page.locator("#learningLessonDiagram svg").getAttribute("aria-label"),/positive of battery A connects to negative of battery B/);
   await page.goto(origin+"/learning.html?lesson=starting");await title("#lessonObjective",/What is the starting system/);await page.locator("#basicLessonContinue").click();await title("#supplyLoad",/^11\.50 V$/);await page.locator("#startingCondition").selectOption("feed");await title("#supplyLoad",/^9\.00 V$/);await title("#supplyFeed",/^2\.80 V$/);await page.locator("#startingCondition").selectOption("command");await title("#supplyLoad",/^Not measured$/);assert.equal(await page.locator("#supplySourceProbes").getAttribute("visibility"),"hidden");assert.match(await page.locator("#learningLessonDiagram svg").getAttribute("aria-label"),/loaded measurements unavailable/);
   await page.goto(origin+"/learning.html?lesson=charging");await title("#lessonObjective",/What is the charging system/);await page.locator("#basicLessonContinue").click();await title("#supplyLoad",/^14\.00 V$/);await page.locator("#chargingCondition").selectOption("return");await title("#supplyReturn",/^1\.10 V$/);assert.equal(await page.locator("#lessonModelReason").isVisible(),false);await page.getByText("Explain these readings",{exact:true}).click();await title("#lessonModelReason",/return path/);await title("#supplyLoad",/^12\.90 V$/);await page.locator("#chargingCondition").selectOption("output");await title("#supplySource",/^12\.50 V$/);
   await page.goto(origin+"/learning.html?lesson=sensors");await page.locator("#basicLessonContinue").click();await page.locator("#sensorCondition").selectOption("reference");await title("#lessonModelReading",/1\.0 V · 0\.5 V signal/);await page.locator("#sensorCondition").selectOption("signal");await title("#lessonModelReading",/Unknown/);
   await page.goto(origin+"/learning.html?lesson=actuators");await page.locator("#basicLessonContinue").click();await page.locator("#actuatorCondition").selectOption("on");await title("#lessonModelReading",/2 A/);await page.locator("#actuatorCondition").selectOption("open");await title("#lessonModelReading",/0 A/);
   await page.goto(origin+"/learning.html?lesson=schematics");await page.locator("#basicLessonContinue").click();await page.locator("#schematicCondition").selectOption("shared");await title("#lessonModelReading",/A OFF \/ B OFF/);await page.locator("#schematicCondition").selectOption("branch");await title("#lessonModelReading",/A ON \/ B OFF/);
   await page.goto(origin+"/learning.html?lesson=current");await page.locator("#basicLessonContinue").click();await page.locator("#currentCondition").selectOption("both");await title("#lessonModelReading",/0\.00 A/);await page.locator("#currentCondition").selectOption("draw");await title("#lessonModelReading",/0\.40 A/);
   await page.goto(origin+"/learning.html?lesson=pwm");await page.locator("#basicLessonContinue").click();await page.locator("#lessonPwmHigh").evaluate(el=>{el.value="5";el.dispatchEvent(new Event("input",{bubbles:true}))});await title("#lessonPwmReading",/50% high-state duty cycle/);assert.match(await page.locator("#learningLessonDiagram svg path").first().getAttribute("d"),/H170V80/);
   await page.goto(origin+"/learning.html?lesson=electrical-case");await page.locator("#basicLessonContinue").click();await page.locator("#caseCondition").selectOption("measure");await title("#lessonModelReading",/4\.0 V drop/);await page.locator("#caseCondition").selectOption("verify");await title("#lessonModelReading",/0\.0 V drop/);assert.equal(await page.getByRole("link",{name:/Practice with the existing meter bench/}).count(),1);
   await page.goto(origin+"/learning.html?lesson=drop");await title("#lessonObjective",/What is voltage drop/);await page.locator("#basicLessonContinue").click();await title("#lessonPractice",/predict current and connection voltage drop for 1 Ω/);await page.locator("#lessonConnection").selectOption("1");await title("#lessonDropCurrent",/^1\.71 A$/);await title("#lessonDropVoltage",/^1\.71 V$/);await title("#lessonDropLoad",/^10\.29 V$/);await page.locator("#lessonConnection").selectOption("3");await title("#lessonDropVoltage",/^4\.00 V$/);assert.equal(await page.locator("#lessonDropPath").getAttribute("stroke"),"#70c69a");await page.locator("#lessonLoadToggle").click();await title("#lessonDropVoltage",/^0\.00 V$/);assert.equal(await page.locator("#lessonDropPath").getAttribute("stroke"),"#738994");await page.locator("#lessonLoadToggle").click();await title("#lessonDropVoltage",/^4\.00 V$/);assert.equal(await page.locator("#lessonDropPath").getAttribute("stroke"),"#70c69a");
   await page.goto(origin+"/learning.html?system=aftertreatment");await page.locator('#componentList [data-part="dpf"]').click();await title("#checkQuestion",/DPF primarily collect/);
   const cutaway=page.locator(".academy-component-cutaway");assert.ok(await cutaway.isVisible());await cutaway.getByRole("button",{name:"More restriction"}).click();assert.match(await cutaway.locator("svg").getAttribute("aria-label"),/More restriction/);await title(".academy-cutaway-result",/comparable flow/);await cutaway.getByRole("button",{name:"Clearer channels"}).click();await title(".academy-cutaway-result",/Particulate is retained/);
   await page.locator('#componentList [data-part="doc"]').click();assert.equal(await cutaway.isVisible(),false);await page.locator('#componentList [data-part="dpf"]').click();await title("#checkQuestion",/DPF primarily collect/);
   assert.equal(await page.locator("#academySystemGuide li").count(),3);
   const componentDetails=page.locator("#componentPanel .academy-component-details");assert.equal(await componentDetails.evaluate(el=>el.open),false);await componentDetails.locator("summary").click();assert.ok(await componentDetails.locator(".component-facts").isVisible());
   await page.goto(origin+"/learning.html");
   await page.locator(".ik-workshop-launch").click();
   await title("h1",/^Virtual Workshop$/);
   const bays=page.locator(".ik-workshop-bay");
   assert.equal(await bays.count(),9);
   assert.equal(await page.locator(".academy-bay-group").count(),7);
   assert.equal(await bays.first().isVisible(),false);
   await screen("virtual-workshop",".academy-bays");
   await page.getByText("Drivetrain bay",{exact:true}).click();
   await bays.filter({has:page.getByRole("heading",{name:"Differential",exact:true})}).click();
   await page.waitForURL("**/learning.html?view=practice&system=differential#moduleExplorer");
   await page.locator('body[data-academy-view="practice"][data-academy-ready="true"] #moduleTitle').waitFor({state:"visible"});
   await title("#moduleTitle",/Inside an open differential/i);
   assert.ok(await page.locator("#moduleExplorer").isVisible());
   assert.equal(await page.locator(".system-nav").isVisible(),false);
   await page.goto(origin+"/virtual-workshop.html");
   await page.getByText("Electrical bay",{exact:true}).click();
   await page.locator('.ik-workshop-bay[href="./learning.html?system=electrical#learningBench"]').click();
   await page.waitForURL("**/learning.html?system=electrical#learningBench");
   await page.locator('body[data-academy-view="meter"][data-academy-ready="true"] #benchReading').waitFor({state:"visible"});
   await title("#benchReading",/^12\.60 V$/);
   assert.equal(await page.locator("#lessonPanel").isVisible(),false);
   await page.goto(origin+"/live-data-lab.html");await title("h1",/^Live Data Lab$/);assert.equal(await page.locator("#liveTests button").first().isEnabled(),false);await page.locator("#liveNext").click();await title("#liveSample",/^1 \/ 6/);await page.locator("#liveCapture").click();await title("#liveActualValue",/^85 bar$/);await page.locator("#liveTests button").first().click();assert.equal(await page.locator("#liveAnswers button").first().isEnabled(),false);await page.locator("#liveTests button").nth(1).click();await page.locator("#liveAnswers button").nth(1).click();assert.equal(await page.locator("#liveVerify").isEnabled(),false);await page.locator("#liveAnswers button").first().click();await page.locator("#liveVerify").click();await title("#liveResult",/Exercise verified/);await page.locator("#liveNextCase").click();assert.equal(await page.locator("#liveVerify").isEnabled(),false);await page.locator("#liveCapture").click();await title("#liveActualValue",/^85 bar$/);await page.locator("#liveTests button").first().click();await page.locator("#liveTests button").nth(1).click();await page.locator("#liveAnswers button").first().click();assert.equal(await page.locator("#liveVerify").isEnabled(),false);await page.locator("#liveAnswers button").nth(1).click();await page.locator("#liveVerify").click();await title("#liveResult",/Exercise verified/);await page.locator("#liveFamily").selectOption("dpf");await title("#liveSample",/^0 \/ 6/);
   await page.goto(origin+"/academy-challenges.html");
   assert.equal(await page.locator(".ik-workshop-bay").count(),3);
   await page.locator('.ik-workshop-bay[href="./academy-multi-fault.html"]').click();await page.waitForURL("**/academy-multi-fault.html");await title("h1",/^Multi-fault challenge$/);await page.locator("#mfNext").click();await page.locator("#mfNext").click();await title("#mfCase",/^Case 3 of 3$/);assert.equal(await page.locator("#mfActions button").first().isEnabled(),false);for(const test of await page.locator("#mfTests button").all())await test.click();await page.locator("#mfActions button").nth(1).click();await title("#mfResult",/Restore the demonstrated shared supply/);await page.locator("#mfActions button").first().click();assert.equal(await page.locator("#mfActions button").first().isEnabled(),false);await page.locator("#mfRetest").click();await title("#mfTail",/^OFF$/);await title("#mfBrake",/^ON$/);assert.equal(await page.locator("#mfActions button").nth(1).isEnabled(),false);for(const test of await page.locator("#mfTests button").all())await test.click();await page.locator("#mfActions button").nth(1).click();await page.locator("#mfRetest").click();await title("#mfResult",/^Case verified/);await title("#mfTail",/^ON$/);await page.locator("#mfReset").click();await title("#mfTail",/^OFF$/);await page.goto(origin+"/academy-challenges.html");
   await page.locator('.ik-workshop-bay[href="./diesel-engine-arena.html"]').click();
   await title("h1",/Cranks but will not start/i);
   await page.getByRole("navigation",{name:"Workspace navigation"}).getByRole("link",{name:"CHALLENGES",exact:true}).click();
   await title("h1",/^Diagnostic Challenges$/);
   await page.goto(origin+"/academy-j1939.html");
   await title("#networkQuestion",/60 Ω/);
   await page.locator(".academy-wave-demo summary").click();await page.locator("#networkWaveShort").click();await title("#networkWaveExplanation",/differential signaling can collapse/);await page.locator("#networkWaveNormal").click();
   await title("#networkTermReading",/^60 Ω$/);await page.locator("#networkTermA").click();await title("#networkTermReading",/^120 Ω$/);await page.locator("#networkTermB").click();await title("#networkTermReading",/^OL$/);
   await page.locator("#networkAnswers button").nth(1).click();
   await title("#networkFeedback",/^Not quite/);
   await page.locator("#networkAnswers button").first().click();
   await title("#networkFeedback",/^Correct/);
   await title("#networkApplicationQuestion",/60 Ω.*intermittent communication loss/);await title("#networkCheckResult",/Both questions must be correct/);await page.locator("#networkApplicationAnswers button").first().click();await title("#networkApplicationFeedback",/^Reconsider/);await title("#networkCheckResult",/Both questions must be correct/);await page.locator("#networkApplicationAnswers button").nth(1).click();await title("#networkCheckResult",/Lesson check recorded/);
   await page.locator("#networkNext").click();
   await title("#networkPosition",/02 \/ 03/);
   await page.goto(origin+"/learning.html?view=paths&track=network");
   await page.locator('#academyPathActivities [data-lesson-id="j1939-termination"]').click();
   await page.waitForURL("**/academy-j1939.html?lesson=j1939-termination");
   await title("#networkLessonTitle",/^Topology and termination$/);
   assert.equal(await page.locator("#networkLessonSelect option").count(),3);await title("#networkLessonStage",/Step 1 of 3 · Learn/);assert.ok(await page.locator("#networkComponentIntro").isVisible());assert.equal(await page.locator("#networkVisualSection").isVisible(),false);assert.equal(await page.locator("#networkAnswers").isVisible(),false);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();assert.equal(await page.locator("#networkExplanation").isVisible(),false);await page.locator("#networkAnswers button").nth(0).click();assert.ok(await page.locator("#networkExplanation").isVisible());await page.getByRole("button",{name:"2. Practice",exact:true}).click();
   assert.equal(await page.locator("#networkWaveDemo").isVisible(),false);
   assert.equal(await page.locator("#networkTerminationDemo").isVisible(),true);
   await page.locator("#networkTermA").click();await title("#networkTermReading",/^120 Ω$/);await svgTitle("#networkEndALabel",/^Open$/);await page.locator("#networkTeachingCase").selectOption("one");await page.locator("#networkTeachingAnswers button").nth(1).click();await title("#networkTeachingFeedback",/cannot locate the missing path/);
   await page.locator("#networkTeachingCase").selectOption("extra");await title("#networkTeachingReadings",/40 Ω/);await page.locator("#networkTeachingAnswers button").first().click();await title("#networkTeachingFeedback",/not supported/i);await page.locator("#networkTeachingAnswers button").nth(1).click();await title("#networkTeachingFeedback",/Three ideal 120 Ω paths in parallel give 40 Ω/);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();await page.locator("#networkNext").click();
   await page.waitForURL("**/academy-j1939.html?lesson=j1939-isolation");
   await page.getByRole("button",{name:"2. Practice",exact:true}).click();await title("#networkPrediction",/transmission branch/);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();assert.equal(await page.locator("#networkExplanation").isVisible(),false);await page.locator("#networkAnswers button").nth(1).click();assert.ok(await page.locator("#networkExplanation").isVisible());await page.getByRole("button",{name:"2. Practice",exact:true}).click();
   await page.locator("#networkTeachingCase").selectOption("shared");assert.equal(await page.locator('[data-network-module="engine"]').getAttribute("stroke"),"#ffb34d");await page.locator("#networkTeachingAnswers button").nth(2).click();await title("#networkTeachingFeedback",/Multiple missing modules/);
   assert.equal(await page.locator("#networkTerminationDemo").isVisible(),false);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();await page.locator("#networkNext").click();
   await page.waitForURL("**/academy-j1939.html?lesson=j1939-interpretation");
   assert.equal(await page.locator("#networkWaveDemo").evaluate(el=>el.open),true);
   await page.getByRole("button",{name:"2. Practice",exact:true}).click();await title("#networkPredictionReason",/voltage difference/);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();assert.equal(await page.locator("#networkExplanation").isVisible(),false);await page.locator("#networkAnswers button").nth(0).click();assert.ok(await page.locator("#networkExplanation").isVisible());await page.getByRole("button",{name:"2. Practice",exact:true}).click();
   await page.locator("#networkWaveShort").click();await title("#networkWaveDifference",/^Collapsed$/);await page.locator("#networkTeachingCase").selectOption("dtc");await page.locator("#networkTeachingAnswers button").nth(2).click();await title("#networkTeachingFeedback",/SPN identifies a parameter/);
   assert.equal(await page.locator("#networkNext").isEnabled(),false);
   await page.goto(origin+"/aftertreatment-trainer.html");
   const trainingNav=page.getByRole("navigation",{name:"Workspace navigation"});assert.deepEqual(await trainingNav.locator("a").allTextContents(),["ACADEMY","WORKSHOP"]);
   await page.locator("#afterAnswers button").first().click();
   assert.equal(await page.locator("#afterVerify").isEnabled(),false);
   await page.locator("#afterBaseline").click();await page.locator("#afterLoad").click();
   assert.equal(await page.locator("#afterStageInterpret").getAttribute("aria-current"),"step");await title("#afterLoadState",/^OBSERVED$/);
   await page.locator("#afterAnswers button").nth(1).click();
   assert.equal(await page.locator("#afterVerify").isEnabled(),false);
   await page.locator("#afterAnswers button").first().click();assert.equal(await page.locator("#afterVerify").isEnabled(),false);await page.locator("#afterApplicationAnswers button").first().click();await title("#afterApplicationFeedback",/^Reconsider/);assert.equal(await page.locator("#afterVerify").isEnabled(),false);await page.locator("#afterApplicationAnswers button").nth(1).click();assert.equal(await page.locator("#afterVerify").isEnabled(),true);await page.locator("#afterVerify").click();
   await title("#afterVerified",/Exercise verified/);
   assert.equal(await page.locator(".academy-stage-done").count(),3);
   await screen("aftertreatment-evidence",".academy-evidence-grid");
   await page.locator("#afterScenario").selectOption("sensor");
   assert.equal(await page.locator("#afterVerify").isEnabled(),false);
   await page.goto(origin+"/learning.html?view=paths&track=aftertreatment");
   assert.equal(await page.locator("#academyPathActivities .academy-aftertreatment-path-heading").count(),2);
   await page.locator('#academyPathActivities [data-lesson-id="restriction"]').click();
   await title("#afterLessonPosition",/^LESSON 01 \/ 03$/);await title("#afterLessonStage",/Step 1 of 3 · Learn/);assert.ok(await page.locator("#afterComponentIntro").isVisible());assert.equal(await page.locator("#afterModelCondition").isVisible(),false);assert.equal(await page.locator("#afterAnswers").isVisible(),false);
   assert.equal(await page.locator("#afterOptionalReference").evaluate(el=>el.open),false);assert.equal(await page.locator("#afterConcept").isVisible(),false);assert.equal(await page.locator("#afterLessonObserve").isVisible(),false);
   async function checkAfterGuide(steps,figureId){
    const figure=page.locator(figureId);
    assert.equal(await page.locator("#afterGuidePrev").isEnabled(),false);
    assert.equal(await page.locator("#afterComponentIntro dl").count(),0);
    assert.equal(await page.locator("#afterComponentIntro .after-guide-card").count(),1);
    assert.ok(await figure.locator(".after-premium-cutaway").evaluate(el=>el.getBoundingClientRect().width<=el.parentElement.clientWidth+1));
    for(const [i,[heading,pattern,parts]] of steps.entries()){
     await title("#afterGuideStep",new RegExp("^STEP "+(i+1)+" OF "+steps.length+"$"));
     await title("#afterGuideTitle",heading);await title("#afterGuideText",pattern);
     const active=figure.locator('[data-after-part][data-active="true"]');
     assert.deepEqual((await active.evaluateAll(nodes=>nodes.map(n=>n.dataset.afterPart))).sort(),parts.slice().sort());
     assert.ok(await active.evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).opacity==="1"&&getComputedStyle(n).filter.includes("drop-shadow"))));
     assert.ok(await figure.locator('[data-after-part][data-active="false"]').evaluateAll(nodes=>nodes.every(n=>Number(getComputedStyle(n).opacity)<1&&getComputedStyle(n).filter==="none")));
     if(i<steps.length-1)await page.locator("#afterGuideNext").click();
    }
    await title("#afterGuideNext",/^Restart$/);
    await page.locator("#afterGuidePrev").click();await title("#afterGuideTitle",steps[steps.length-2][0]);
    await page.locator("#afterGuideNext").click();await page.locator("#afterGuideNext").click();await title("#afterGuideTitle",steps[0][0]);assert.equal(await page.locator("#afterGuidePrev").isEnabled(),false);
   }
   await checkAfterGuide([[/^DOC$/,/Oxidizes carbon monoxide/,["doc"]],[/^DPF$/,/porous walls/,["dpf"]],[/Regeneration: soot versus ash/,/Passive regeneration.*Mineral ash remains.*excessive engine-out soot/,["dpf"]],[/Exhaust temperature sensors/,/thermal conditions/,["egt"]],[/Differential pressure feedback/,/not soot mass/,["pressure-sensor","tubes"]]],"#afterDpfVisual");
   assert.equal(await page.locator("#afterDpfPath").getAttribute("aria-current"),"page");assert.ok(await page.locator("#afterDpfVisual").isVisible());assert.ok(await page.locator("#afterDpfVisual .after-premium-cutaway").isVisible());assert.equal(await page.locator("#afterScrVisual").isVisible(),false);await title("#afterGuideTitle",/^DOC$/);
   await page.getByRole("button",{name:"2. Practice",exact:true}).click();assert.equal(await page.locator("#afterGuideTitle").isVisible(),false);await page.locator("#afterModelCondition").selectOption("high");await title("#afterModelReadings",/8 kPa/);await page.locator("#afterModelChoices button").nth(1).click();await title("#afterModelFeedback",/same filter can have a larger difference/);assert.equal(await page.locator("#afterVerify").isEnabled(),false);
   // Temporary pressure improvement must not be mistaken for resolution of recurrent loading.
   await page.locator("#afterModelCondition").selectOption("recurring");await title("#afterModelReadings",/14 kPa.*3 kPa.*13 kPa/s);await page.locator("#afterModelChoices button").first().click();await title("#afterModelFeedback",/^Not supported/);await page.locator("#afterModelChoices button").nth(2).click();await title("#afterModelFeedback",/recurrence shows the concern is not resolved/);assert.equal(await page.locator("#afterVerify").isEnabled(),false);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();await page.getByRole("navigation",{name:"Aftertreatment lesson navigation"}).getByRole("link",{name:"Next lesson →"}).click();
   await title("#afterLessonPosition",/^LESSON 02 \/ 03$/);
   assert.equal(await page.locator("#afterOptionalReference").evaluate(el=>el.open),false);assert.equal(await page.locator("#afterConcept").isVisible(),false);assert.equal(await page.locator("#afterLessonObserve").isVisible(),false);
   await checkAfterGuide([[/Pressure taps and tubes/,/Blocked, leaking or reversed tubes/,["tubes"]],[/Differential-pressure sensor/,/12 kPa upstream − 10 kPa downstream = 2 kPa/,["pressure-sensor"]],[/Exhaust temperature sensors/,/regeneration conditions/,["egt"]],[/Actual restriction or bad reading/,/investigate the sensing path first/,["dpf","pressure-sensor","tubes"]]],"#afterDpfVisual");
   await page.getByRole("button",{name:"2. Practice",exact:true}).click();await page.locator("#afterModelCondition").selectOption("offset");await title("#afterModelReadings",/4 kPa/);await page.locator("#afterModelChoices button").first().click();await title("#afterModelFeedback",/independent reading and indicated reading disagree/);
   assert.equal(await page.locator("#afterVerify").isEnabled(),false);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();await page.getByRole("navigation",{name:"Aftertreatment lesson navigation"}).getByRole("link",{name:"Next lesson →"}).click();
   await title("#afterLessonPosition",/^LESSON 03 \/ 03$/);
   assert.equal(await page.locator("#afterOptionalReference").evaluate(el=>el.open),false);assert.equal(await page.locator("#afterConcept").isVisible(),false);assert.equal(await page.locator("#afterLessonObserve").isVisible(),false);
   assert.equal(await page.locator("#afterScrPath").getAttribute("aria-current"),"page");assert.ok(await page.locator("#afterScrVisual").isVisible());assert.ok(await page.locator("#afterScrVisual .after-premium-cutaway").isVisible());assert.equal(await page.locator("#afterDpfVisual").isVisible(),false);await title("#afterGuideText",/32.5%/);
   await title("#afterObjective",/NOx feedback/);
   await checkAfterGuide([[/^DEF tank$/,/32.5%/,["def-tank"]],[/DEF supply pump/,/not proof.*pressure and delivered quantity are different observations/,["def-pump","def-line"]],[/DEF doser/,/form ammonia.*approved quantity test/,["doser"]],[/^Mixer$/,/distribute/,["mixer"]],[/SCR catalyst/,/nitrogen and water/,["scr"]],[/NOx sensor feedback/,/time-aligned/,["nox"]],[/Apparent NOx reduction/,/400 − 100.*75%/,["nox","scr"]]],"#afterScrVisual");
   await page.getByRole("button",{name:"2. Practice",exact:true}).click();await page.locator("#afterModelCondition").selectOption("delivery");await title("#afterModelReadings",/30%/);await page.locator("#afterModelChoices button").first().click();await title("#afterModelFeedback",/command does not prove delivery/);await page.locator("#afterModelCondition").selectOption("invalid");await title("#afterModelReadings",/Unavailable/);assert.equal(await page.locator("#afterVerify").isEnabled(),false);
   assert.equal(await page.locator("#afterVerify").isEnabled(),false);
   // A normal supply-pressure check must not override a failed delivered-quantity check.
   await page.getByRole("button",{name:"3. Test",exact:true}).click();await title("#afterApplicationQuestion",/supply pressure meets the applicable requirement.*delivered-quantity test fails low/);await page.locator("#afterApplicationAnswers button").nth(1).click();await title("#afterApplicationFeedback",/pressure does not establish delivered quantity/);await page.locator("#afterApplicationAnswers button").nth(2).click();await title("#afterApplicationFeedback",/70%.*different evidence/);assert.equal(await page.locator("#afterVerify").isEnabled(),false);
   await page.locator("#afterDpfPath").click();await page.locator("#afterDpfVisual").waitFor({state:"visible"});await page.locator("#afterScrPath").click();await page.locator("#afterScrVisual").waitFor({state:"visible"});assert.equal(await page.locator("#afterVerify").isEnabled(),false);
   await page.goto(origin+"/learning.html?view=progress");
   await title("#academyNetworkProgress",/^1 \/ 3$/);await title("#academyAfterProgress",/^1 \/ 3$/);
   await title("#academyLightingProgress",/^1 \/ 8$/);
   await title('[data-skill="live-data"] strong',/^2 \/ 8$/);await title('[data-skill="multi-fault"] strong',/^1 \/ 3$/);
   await page.goto(origin+"/learning.html?system=engine");
   await title("#strokeGuide [data-guide-title]",/^Intake$/);
   await title("#strokeGuide [data-guide-text]",/drawing fresh air into the cylinder/);
   await title("#dieselValveReadout",/^Intake open$/);
   assert.equal(await page.locator("#dieselStrokeEvidence").isVisible(),false,"duplicate stroke explanation must stay hidden");
   for(const [stroke,expected,description] of [["Compression",/^Both closed$/,/raising its pressure and temperature/],["Power",/^Both closed$/,/expanding gas pushes the piston down/],["Exhaust",/^Exhaust open$/,/pushes spent gas out/],["Intake",/^Intake open$/,/drawing fresh air into the cylinder/]]){
    const button=page.locator("#dieselFoundation").getByRole("button",{name:stroke,exact:true});await button.click();await title("#dieselValveReadout",expected);await title("#strokeGuide [data-guide-title]",new RegExp("^"+stroke+"$"));await title("#strokeGuide [data-guide-text]",description);assert.equal(await button.getAttribute("aria-pressed"),"true");
   }
   await page.locator("#strokeGuide [data-guide-next]").click();await title("#strokeGuide [data-guide-title]",/^Compression$/);await title("#dieselCrankAngle",/^630°$/);await title("#dieselValveReadout",/^Both closed$/);
   await page.locator("#strokeGuide [data-guide-prev]").click();await title("#strokeGuide [data-guide-title]",/^Intake$/);await title("#dieselCrankAngle",/^450°$/);
   // The existing cutaway must follow crank geometry, not just phase colors.
   for(const [angle,top,gas,cam,intake,exhaust] of [[0,78,20,0,false,false],[180,156,98,90,false,true],[360,78,20,180,true,false],[540,156,98,270,false,false],[719,null,null,359.5,false,false]]){
    await page.locator("#dieselCycleAngle").evaluate((el,n)=>{el.value=String(n);el.dispatchEvent(new Event("input",{bubbles:true}))},angle);
    await title("#dieselCrankAngle",new RegExp("^"+angle+"°$"));await title("#dieselCamAngle",new RegExp("^"+cam+"°$"));
    await title("#strokeGuide [data-guide-title]",new RegExp("^"+(angle<180?"Power":angle<360?"Exhaust":angle<540?"Intake":"Compression")+"$"));
    assert.equal(await page.locator("#dieselIntakeFlow").getAttribute("visibility"),intake?"visible":"hidden");assert.equal(await page.locator("#dieselExhaustFlow").getAttribute("visibility"),exhaust?"visible":"hidden");
    if(top!==null){assert.equal(await page.locator("#dieselPistonAssembly").getAttribute("transform"),"translate(0 "+top.toFixed(2)+")");assert.equal(await page.locator("#dieselCylinderGas").getAttribute("height"),gas.toFixed(2));assert.equal(await page.locator("#dieselPistonArrow").getAttribute("visibility"),"hidden");}
    const rod=await page.locator("#dieselConnectingRod").getAttribute("d"),points=rod.match(/-?\d+(?:\.\d+)?/g).map(Number);
    assert.ok(Math.abs(Math.hypot(points[2]-points[0],points[3]-points[1])-100)<0.02,"illustrative connecting rod length must remain constant");
    assert.equal(await page.locator("#dieselCamPointer").getAttribute("transform"),"rotate("+cam+" 54 230)");
   }
   await page.locator("#dieselFoundation").getByRole("button",{name:"Intake",exact:true}).click();assert.equal(await page.locator("#dieselCycleAngle").inputValue(),"450");
   await title("#dieselInstruction h3",/Diesel foundation/);
   assert.equal(await page.locator("#dieselInstruction select option").count(),8);
   await page.locator("#dieselInstruction select").selectOption("1");
   if(await page.locator("#dieselInstruction .academy-unit-resources").count()){assert.equal(await page.locator("#dieselInstruction .academy-unit-resources").evaluate(el=>el.open),false);await page.locator("#dieselInstruction .academy-unit-resources summary").click();}
   await page.locator("#dieselInstruction").getByRole("button",{name:"Explore Camshaft & lobes",exact:true}).click();
   await title("#componentPanel h3",/Camshaft/);
   await page.locator("#dieselInstruction select").selectOption("3");
   await page.locator("#dieselInstruction").getByRole("button",{name:"Explore Turbocharger",exact:true}).click();
   await title("#componentPanel h3",/Turbocharger/);
   await page.locator("#dieselInstruction select").selectOption("4");
   await title("#dieselInstruction",/Unit-injector designs/);
   assert.equal(await page.locator('#dieselInstruction a[href="./diesel-engine-arena.html"]').count(),1);
   await page.locator("#dieselInstruction select").selectOption("5");
   await title("#dieselInstruction",/confirmed charge-air leakage/);
   assert.equal(await page.locator('#dieselInstruction a[href="./live-data-lab.html"]').count(),1);
   await page.locator("#dieselInstruction select").selectOption("6");
   await title("#dieselInstruction",/Never open a hot pressurized cooling system/);
   await page.locator("#dieselInstruction select").selectOption("7");
   await title("#dieselInstruction",/Distinguish no-crank from crank\/no-start/);
   await page.locator('#componentList [data-part="turbo"]').click();const correctIndex=await page.evaluate(()=>window.IronKnuckleAcademyActivities.componentCheck("engine","turbo").correct);await page.locator("#componentPanel [data-answer]").nth(1-correctIndex).click();assert.match(await page.locator("#moduleFeedback").innerText(),/^Not quite/);await page.locator("#componentPanel [data-answer]").nth(correctIndex).click();await title("#moduleFeedback",/Passport recorded/);await page.locator("#componentPanel [data-answer]").nth(correctIndex).click();await page.goto(origin+"/learning.html?view=progress");await title('[data-skill="engine-components"] strong',/^1 \/ 14$/);await page.reload();await title('[data-skill="engine-components"] strong',/^1 \/ 14$/);await title("#passport-reference-count",/^1 \/ 42$/);assert.equal(await page.locator('#passport-reference [data-skill="engine-components"]').count(),1);assert.equal(await page.locator('#passport-lessons [data-skill="engine-components"]').count(),0);assert.equal(await page.locator('#passport-lessons [data-skill="aftertreatment"]').count(),1);assert.equal(await page.locator('#passport-simulations [data-skill="aftertreatment"]').count(),0);await title("#passport-lessons-count",/\/ 44$/);await title("#passport-simulations-count",/\/ 20$/);
   // Lesson-first diesel route: one sequence, optional component reference, no new credit.
   await page.goto(origin+"/learning.html?view=paths&track=engine");
   assert.equal(await page.locator("#academyPathActivities .academy-path-lesson").count(),8);
   await page.locator('#academyPathActivities [data-lesson-id="four-strokes"]').click();
   await page.waitForURL("**/learning.html?system=engine&unit=four-strokes");
   await title("#dieselInstruction > div > h2",/^Four-stroke operation$/);await page.getByRole("button",{name:"3. Test",exact:true}).click();
   assert.equal(await page.locator("#dieselLessonCheckSubmit").isEnabled(),false);await page.locator("#dieselLessonCheck fieldset").nth(0).locator("button").first().click();assert.equal(await page.locator("#dieselLessonCheckSubmit").isEnabled(),false);await page.locator("#dieselLessonCheck fieldset").nth(1).locator("button").first().click();await page.locator("#dieselLessonCheckSubmit").click();await title("#dieselLessonCheckResult",/^1 of 2 correct/);assert.equal(await page.evaluate(()=>window.IronKnuckleAcademyProgress.assessed(localStorage,"lesson:engine:four-strokes")),false);await page.locator("#dieselLessonCheck fieldset").nth(0).locator("button").nth(1).click();await page.locator("#dieselLessonCheckSubmit").click();await title("#dieselLessonCheckResult",/2 of 2 correct · Lesson check recorded/);await page.locator("#dieselLessonCheckSubmit").click();await page.reload();await page.getByRole("button",{name:"3. Test",exact:true}).click();await title("#dieselLessonCheckResult",/previously recorded/);await page.goto(origin+"/learning.html?view=progress");await title('[data-skill="engine-lessons"] strong',/^1 \/ 8$/);await page.goto(origin+"/learning.html?system=engine&unit=four-strokes");await page.getByRole("button",{name:"2. Practice",exact:true}).click();
   await page.getByRole("button",{name:"Compression",exact:true}).click();await title("#dieselCrankAngle",/^630°$/);await title("#dieselCamAngle",/^315°$/);await title("#dieselValveReadout",/^Both closed$/);
   await page.getByRole("button",{name:"Intake",exact:true}).click();await title("#dieselValveReadout",/^Intake open$/);
   assert.equal(await page.locator("#dieselLessonReference").evaluate(el=>el.open),false);
   assert.equal(await page.locator("#dieselInstruction .academy-unit-resources").evaluate(el=>el.open),false);
   assert.deepEqual(await page.locator("#dieselInstruction .academy-instruction-kicker").allTextContents(),["02 · EXPLORE"]);
   await page.locator("#dieselInstruction .academy-unit-exercise summary").click();
   await title("#dieselInstruction .academy-unit-exercise",/Both valves are closed/);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();await page.getByRole("navigation",{name:"Diesel lesson navigation"}).getByRole("link",{name:"Next lesson →"}).click();
   await page.waitForURL("**/learning.html?system=engine&unit=valve-timing");
   await title("#dieselInstruction > div > h2",/^Mechanical timing$/);assert.equal(await page.locator("#dieselTimingGears [data-plane-view]").count(),0);for(const id of ["timingCrankGear","timingCamGear","timingAdjustGear","timingIdlerGear","timingCompoundGear","timingFuelGear","timingAirGear"])assert.equal(await page.locator("#"+id).isVisible(),true,id+" must be visible in complete train");await page.locator("#dieselTimingGears").getByRole("button",{name:"Exhaust TDC",exact:true}).click();await title("#timingGearCrankReadout",/^360°$/);await title("#timingGearCamReadout",/^180°$/);assert.equal(await page.locator("#timingCamGear").getAttribute("transform"),"rotate(-180 170 80)");assert.equal(await page.locator("#timingIdlerGear").getAttribute("transform"),"rotate(-180 170 200)");assert.equal(await page.locator("#timingCompoundGear").getAttribute("transform"),"rotate(-180 170 200)");assert.equal(await page.locator("#timingTopic").count(),0);await page.locator("#timingGuide [data-guide-next]").click();await page.locator("#timingGuide [data-guide-next]").click();await title("#timingGuide [data-guide-title]",/^Camshaft timing$/);assert.match(await page.locator("#timingCamGear").getAttribute("style"),/drop-shadow/);for(const id of ["timingCamGear","timingAdjustGear","timingCrankGear","timingIdlerGear"])assert.equal(await page.locator("#"+id).isVisible(),true);await page.locator("#dieselTimingGears").getByRole("button",{name:"Full cycle",exact:true}).click();await title("#timingGearCamReadout",/^360°$/);await page.getByRole("button",{name:"2. Practice",exact:true}).click();
   await page.getByRole("button",{name:"Exhaust",exact:true}).click();await title("#dieselCrankAngle",/^270°$/);await title("#dieselCamAngle",/^135°$/);await title("#dieselValveReadout",/^Exhaust open$/);
   if(await page.locator("#dieselInstruction .academy-unit-resources").count()){assert.equal(await page.locator("#dieselInstruction .academy-unit-resources").evaluate(el=>el.open),false);await page.locator("#dieselInstruction .academy-unit-resources summary").click();}
   await page.locator("#dieselInstruction").getByRole("button",{name:"Explore Camshaft & lobes",exact:true}).click();
   assert.equal(await page.locator("#dieselLessonReference").evaluate(el=>el.open),true);
   await title("#componentPanel h3",/Camshaft/);
   await page.goto(origin+"/learning.html?system=engine&unit=valve-train");
   await title("#valveGuide [data-guide-title]",/^Cam lobe$/);await title("#valveGuide [data-guide-text]",/controlled lift/);
   assert.equal(await page.locator("#vtCam").getAttribute("data-active"),"true");
   assert.equal(await page.locator("#vtEvidence").isVisible(),false,"duplicate valve train explanation must stay hidden");
   await page.locator("#vtAngle").fill("0");await title("#vtLiveState",/^Valve state: open$/);assert.ok(Number((await page.locator("#vtValves").getAttribute("transform")).match(/translate\(0 ([^)]+)\)/)[1])>0);
   await page.locator("#vtAngle").fill("180");await title("#vtLiveState",/^Valve state: closed$/);assert.equal(await page.locator("#vtValves").getAttribute("transform"),"translate(0 0)");
   for(const [part,ids] of [["Roller and rocker",["vtRoller","vtRocker","vtShaft"]],["Valve bridge",["vtBridge","vtPlunger"]],["Valve springs",["vtSprings"]],["Valve seating and lash",["vtValves","vtSeats"]]]){
    await page.locator("#valveGuide [data-guide-next]").click();await title("#valveGuide [data-guide-title]",new RegExp("^"+part+"$"));for(const id of ids)assert.equal(await page.locator("#"+id).getAttribute("data-active"),"true");
   }
   await title("#vtLiveState",/^Valve state: closed$/);
   await page.locator("#valveGuide [data-guide-prev]").click();await title("#valveGuide [data-guide-title]",/^Valve springs$/);await title("#vtLiveState",/^Valve state: open$/);
   // Valve-train mastery must connect insufficient clearance to lost sealing.
   await page.getByRole("button",{name:"3. Test",exact:true}).click();
   const valveQuestions=page.locator("#dieselLessonCheck fieldset");await title("#dieselLessonCheck",/insufficient lash and does not fully seat/);
   await valveQuestions.nth(0).locator("button").nth(0).click();await valveQuestions.nth(1).locator("button").nth(2).click();await page.locator("#dieselLessonCheckSubmit").click();await title("#dieselLessonCheckResult",/^1 of 2 correct/);
   await valveQuestions.nth(1).locator("button").nth(1).click();await page.locator("#dieselLessonCheckSubmit").click();await title("#dieselLessonCheckResult",/^2 of 2 correct/);
   await page.goto(origin+"/learning.html?system=engine&unit=airflow");await page.getByRole("button",{name:"2. Practice",exact:true}).click();await page.locator("#dieselAirStage").selectOption("cooler");await title("#dieselAirEvidence",/Cooler air is denser/);assert.equal(await page.locator('[data-air-stage="cooler"]').getAttribute("stroke"),"#ffb34d");await page.locator("#dieselAirStage").selectOption("turbine");await title("#dieselAirEvidence",/Exhaust gas transfers energy/);
   await page.goto(origin+"/learning.html?system=engine&unit=fuel-delivery");
   const fuelVisual=page.locator("#dieselFuelVisual");
   const fuelModes=[["rail",[["tank","Tank and pickup"],["filter","Filter / water separator"],["supply-pump","Supply pump"],["high-pressure-pump","High-pressure pump"],["rail","Common rail"],["injectors","Injectors"],["return","Return circuit"]]],["unit",[["tank","Tank and pickup"],["filter","Filter / water separator"],["supply-pump","Supply pump"],["gallery","Head fuel gallery"],["cam-plunger","Cam and plunger"],["injectors","Unit injectors"],["return","Return circuit"]]]];
   for(const [architecture,steps] of fuelModes){
    await page.locator("#fuelArchitecture").selectOption(architecture);
    const fuelMap=page.locator("#fuelCutaway");
    assert.equal(await fuelMap.locator("[data-fuel-pressure-legend]").textContent(),architecture==="rail"?"High pressure":"Local injection pressure");
    const feed=fuelMap.locator('[data-fuel-route="'+(architecture==="rail"?"rail":"gallery")+' injectors"]');
    assert.equal(await feed.count(),3);
    assert.ok(await feed.evaluateAll((nodes,color)=>nodes.every(n=>n.getAttribute("stroke")===color),architecture==="rail"?"#ff9955":"#62caff"));
    assert.equal(await fuelMap.locator("[data-fuel-injection-pressure]").count(),3);
    assert.ok(await fuelMap.locator("[data-fuel-injection-pressure]").evaluateAll(nodes=>nodes.every(n=>n.getAttribute("stroke")==="#ff9955")));
    assert.equal(await page.locator("#fuelPrev").isEnabled(),false);
    assert.equal(await fuelVisual.locator('[data-fuel-part="'+(architecture==="rail"?"gallery":"high-pressure-pump")+'"]').count(),0);
    for(const [index,[part,label]] of steps.entries()){
     await title("#fuelStage [data-fuel-step]",new RegExp("^STEP "+(index+1)+" OF 7$"));
     await title("#fuelStage [data-fuel-title]",new RegExp("^"+label+"$"));
     const active=fuelVisual.locator('[data-fuel-part][data-active="true"]');
     assert.ok(await active.count()>0,"Selected component must exist in the diagram");
     assert.deepEqual([...new Set(await active.evaluateAll(nodes=>nodes.map(n=>n.getAttribute("data-fuel-part"))))],[part]);
     assert.ok(await active.evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).filter.includes("drop-shadow")&&getComputedStyle(n).opacity==="1"&&getComputedStyle(n.firstElementChild).stroke==="rgb(255, 179, 77)")),"Active component must visibly glow and have an amber outline");
     assert.ok(await fuelVisual.locator('[data-fuel-part][data-active="false"]').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).filter==="none"&&Number(getComputedStyle(n).opacity)<1)));
     assert.ok(await fuelVisual.locator(".fuel-flow-active").evaluateAll((nodes,expectedPart)=>nodes.every(n=>n.getAttribute("data-fuel-route").split(" ").includes(expectedPart)),part));
     if(index<steps.length-1)await page.locator("#fuelNext").click();
    }
    await title("#fuelStage [data-fuel-description]",architecture==="rail"?/excessive internal leakage can divert fuel and prevent rail pressure buildup.*normal return flow is not a fault/:/common-rail leakage limits and pressure tests do not apply/);
    await title("#fuelNext",/^Restart$/);
    await page.locator("#fuelPrev").click();await title("#fuelStage [data-fuel-title]",new RegExp("^"+steps[5][1]+"$"));
    assert.ok(await fuelVisual.locator('[data-fuel-part="injectors"][data-active="true"]').count()>0);
    await page.locator("#fuelNext").click();await page.locator("#fuelNext").click();await title("#fuelStage [data-fuel-title]",/^Tank and pickup$/);
    assert.equal(await page.locator("#fuelPrev").isEnabled(),false);
   }
   assert.ok(await fuelVisual.locator("svg").evaluate(el=>el.getBoundingClientRect().width<=el.parentElement.clientWidth+1));
   await page.getByRole("button",{name:"2. Practice",exact:true}).click();await page.locator("#dieselEvidenceCase").selectOption("supply");await page.locator("#dieselEvidenceAnswers button").first().click();await title("#dieselEvidenceResult",/Supported.*failed supply test/);await page.locator("#dieselEvidenceCase").selectOption("unit");await page.locator("#dieselEvidenceAnswers button").nth(1).click();await title("#dieselEvidenceResult",/generate injection pressure locally/);
   await page.locator("#dieselEvidenceCase").selectOption("return-leakage");assert.match(await page.locator("#dieselEvidenceGraphic svg").getAttribute("aria-label"),/Injector return test: Exceeds specified limit/);await page.locator("#dieselEvidenceAnswers button").first().click();await title("#dieselEvidenceResult",/not supported|Review the evidence/i);await page.locator("#dieselEvidenceAnswers button").nth(1).click();await title("#dieselEvidenceResult",/Excessive return can divert fuel.*Other faults may remain/);
   // A passing supply test and measured excessive return require evidence-based prioritization.
   await page.getByRole("button",{name:"3. Test",exact:true}).click();const fuelQuestions=page.locator("#dieselLessonCheck fieldset");await title("#dieselLessonCheck",/excessive return from one injector/);
   await fuelQuestions.nth(0).locator("button").nth(1).click();await fuelQuestions.nth(1).locator("button").nth(1).click();await page.locator("#dieselLessonCheckSubmit").click();await title("#dieselLessonCheckResult",/^1 of 2 correct/);
   await fuelQuestions.nth(1).locator("button").nth(0).click();await page.locator("#dieselLessonCheckSubmit").click();await title("#dieselLessonCheckResult",/^2 of 2 correct/);await title("#dieselLessonCheck",/does not establish that no other faults remain/);
   await page.goto(origin+"/learning.html?system=engine&unit=boost");
   const boostIntro = page.locator('[data-intro-unit="boost"]');
   await title('[data-intro-unit="boost"] h3', /Where does boost come from/);
   const turboCutaway = boostIntro.getByRole("img", {name:/Turbocharger cutaway/});
   assert.ok(await turboCutaway.isVisible());
   assert.ok(await turboCutaway.evaluate(img => img.getBoundingClientRect().width <= img.parentElement.getBoundingClientRect().width+1));
   assert.ok(await turboCutaway.evaluate(svg => {const shaft=svg.querySelector("#boostSharedShaft"), a=svg.querySelector("#boostCompressorRotor"), b=svg.querySelector("#boostTurbineRotor");const y=shaft.getBBox().y+shaft.getBBox().height/2;const sy=new DOMPoint(0,y).matrixTransform(shaft.getScreenCTM()).y;return [a,b].every(r=>Math.abs(new DOMPoint(0,0).matrixTransform(r.getScreenCTM()).y-sy)<0.5);}), "Both rotor origins must align with shaft in rendered coordinates");
   assert.equal(await boostIntro.locator("dl").count(), 0);await title("#boostTitle",/Exhaust energy/);await page.locator("#boostNext").click();await title("#boostTitle",/Turbine wheel/);assert.equal(await page.locator("#boostHighlight").getAttribute("x"),"275");await page.locator("#boostLoad").fill("90");await title("#boostResponse",/high/);await page.locator("#boostPlay").click();assert.equal(await page.locator("#boostPlay").getAttribute("aria-pressed"),"true");const rotor=page.locator("#boostCompressorRotor");const initialRotor=await rotor.getAttribute("data-angle");await page.waitForFunction(initial=>document.querySelector("#boostCompressorRotor").dataset.angle!==initial,initialRotor);assert.ok(await page.evaluate(()=>document.querySelector("#boostCompressorRotor").dataset.angle===document.querySelector("#boostTurbineRotor").dataset.angle));await page.locator("#boostPlay").click();assert.equal(await page.locator("#boostPlay").getAttribute("aria-pressed"),"false");
   await page.getByRole("button",{name:"2. Practice",exact:true}).click();
   assert.deepEqual(await page.locator("#dieselEvidenceCase option").allTextContents(), ["Truck A", "Truck B", "Truck C"]);
   await page.locator("#dieselEvidenceAnswers button").nth(1).click();
   await title("#dieselEvidenceResult", /Review the evidence.*independent gauge/);
   await page.locator("#dieselEvidenceCase").selectOption("signal");await page.locator("#dieselEvidenceAnswers button").nth(2).click();await title("#dieselEvidenceResult",/measurement|pressure signal disagreement/i);
   await page.goto(origin+"/learning.html?system=engine&unit=cooling-lubrication");await page.getByRole("button",{name:"2. Practice",exact:true}).click();await page.locator("#dieselEvidenceCase").selectOption("oil");await page.locator("#dieselEvidenceAnswers button").nth(1).click();await title("#dieselEvidenceResult",/Loss of oil pressure/);
   await page.goto(origin+"/learning.html?system=engine&unit=no-start");
   await title("#startingCardTitle",/^Find the missing starting requirement$/);await title("#startingCardText",/adequate cranking speed or injection enable/);
   assert.equal(await page.locator('[data-intro-unit="no-start"] dl').count(),0,"Do not repeat the component glossary");
   assert.equal(await page.locator("#dieselInstruction > div > ol").count(),0,"Do not repeat the evidence guide as a separate list");
   const startGuide=page.locator("#startingReasoning");
   for(const [id,heading,reason,map,focus] of [["no-crank","Start with the cranking system",/several controllers are offline.*upstream of a connection.*downstream under the specified load.*Never bypass interlocks/,/Battery \/ starter circuit/,1],["rough-running","Separate the symptom from its cause",/not a defective injector/,/Cylinder contribution/,2],["crank-no-start","Find the missing starting requirement",/Low fuel pressure alone/,/Combustion requirements/,1]]){
    const button=startGuide.locator('[data-starting-symptom="'+id+'"]');await button.click();assert.equal(await button.getAttribute("aria-pressed"),"true");assert.equal(await startGuide.locator('button[aria-pressed="true"]').count(),1);
    await title("#startingCardTitle",new RegExp("^"+heading+"$"));await title("#startingCardText",reason);assert.match(await page.locator("#startingMap").getAttribute("aria-label"),map);
    assert.equal(await startGuide.locator('[data-starting-node][data-active="true"]').count(),1);assert.equal(await startGuide.locator('[data-starting-node="'+focus+'"]').getAttribute("data-active"),"true");
   }
   assert.ok(await page.locator("#startingMap").evaluate(el=>el.getBoundingClientRect().width<=el.parentElement.clientWidth));
   await page.getByRole("button",{name:"2. Practice",exact:true}).click();assert.equal(await startGuide.isVisible(),false);assert.equal(await page.locator("#dieselEvidenceModel").isVisible(),true);
   await page.locator("#dieselEvidenceCase").selectOption("no-crank");await page.locator("#dieselEvidenceAnswers button").first().click();await title("#dieselEvidenceResult",/not supported/);await page.locator("#dieselEvidenceAnswers button").nth(1).click();await title("#dieselEvidenceResult",/No-crank and crank\/no-start/);
   await page.locator("#dieselEvidenceCase").selectOption("shared-feed");assert.match(await page.locator("#dieselEvidenceGraphic svg").getAttribute("aria-label"),/Shared supply upstream: Meets requirement; Shared supply downstream: Fails loaded test/);await page.locator("#dieselEvidenceAnswers button").nth(2).click();await title("#dieselEvidenceResult",/^That conclusion is not supported|^Review the evidence/);await page.locator("#dieselEvidenceAnswers button").nth(1).click();await title("#dieselEvidenceResult",/intervening path or its connections.*controller communication, crank authorization and the original complaint/);
   await title("#dieselInstruction > div > h2",/Crank\/no-start/);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();assert.ok(await page.getByRole("link",{name:"Continue to practice →"}).isVisible());
   // Multiple offline controllers require shared-dependency evidence, not component guessing.
   const noStartQuestions=page.locator("#dieselLessonCheck fieldset");await title("#dieselLessonCheck",/Several controllers, including the engine controller, do not communicate/);
   await noStartQuestions.nth(0).locator("button").nth(2).click();await noStartQuestions.nth(1).locator("button").nth(1).click();await page.locator("#dieselLessonCheckSubmit").click();await title("#dieselLessonCheckResult",/^1 of 2 correct/);await title("#dieselLessonCheck",/Noncommunication alone does not establish internal failure/);
   await noStartQuestions.nth(0).locator("button").nth(0).click();await page.locator("#dieselLessonCheckSubmit").click();await title("#dieselLessonCheckResult",/^2 of 2 correct/);
      // Transmission units use the same lesson renderer and optional component reference.
   await page.goto(origin+"/learning.html?view=paths&track=transmission");
   if (name === "mobile") {
    const rows = page.locator("#academyPathActivities .academy-path-lesson");
    await rows.first().waitFor();
    for (const row of await rows.all()) {
     const status = row.locator(".academy-path-lesson-state");
     const box = await status.boundingBox();
     assert.ok(box && box.height < 24, "Lesson status should fit on one line");
     assert.ok((await row.boundingBox()).height < 140, "Curriculum row should remain compact");
    }
   }
   await page.locator('#academyPathActivities [data-lesson-id="torque-flow"]').click();
   await title("#transmissionInstruction > div > h2",/^Clutch and torque flow$/);
   await title("#transmissionLearnGuide [data-guide-title]",/^Clutch$/);
   assert.equal(await page.locator("#transmissionLearnMap").getAttribute("data-state"),"engaged");
   const clutchOnly=page.locator("#transmissionLearnMap"),clutchButtons=page.locator("#transmissionClutchControls");
   assert.deepEqual(await clutchOnly.locator("[data-transmission-part]").evaluateAll(nodes=>nodes.map(n=>n.dataset.transmissionPart)),["clutch"]);
   assert.equal(await clutchButtons.getByRole("button",{name:"Engaged",exact:true}).getAttribute("aria-pressed"),"true");
   assert.equal(await page.locator("#transmissionClutchPressurePlate").getAttribute("x"),"140");
   assert.equal(await page.locator("#transmissionClutchReleaseBearing").getAttribute("x"),"238");
   assert.equal(await page.locator("#transmissionClutchTorquePath").getAttribute("d"),"M19 208H317");
   // Check the illustrated torque path at every rendered mechanical position, not only endpoints.
   await page.evaluate(()=>{
    const map=document.querySelector("#transmissionLearnMap");window.__clutchSamples=[];
    const observer=new MutationObserver(()=>{const travel=Number(map.dataset.clutchTravel),path=map.querySelector("#transmissionClutchTorquePath");if(path)window.__clutchSamples.push({travel,state:map.dataset.state,path:path.getAttribute("d")});});
    observer.observe(map,{childList:true,attributes:true});window.__clutchObserver=observer;
   });
   await clutchButtons.getByRole("button",{name:"Disengaged",exact:true}).click();await page.waitForFunction(()=>Number(document.querySelector("#transmissionLearnMap")?.dataset.clutchTravel)===1);
   const clutchSamples=await page.evaluate(()=>{window.__clutchObserver.disconnect();return window.__clutchSamples;});
   assert.ok(clutchSamples.length>0);
   for(const sample of clutchSamples){assert.equal(sample.state,sample.travel===0?"engaged":sample.travel<=.35?"slip":"released");assert.equal(sample.path,sample.travel<=.35?"M19 208H317":"M19 208H110");}
   // Leaving during a transition must settle the selected state before returning.
   await page.evaluate(()=>{document.querySelector('[data-clutch-state="engaged"]').click();document.querySelector("#transmissionLearnGuide [data-guide-next]").click();document.querySelector("#transmissionLearnGuide [data-guide-prev]").click();});
   assert.equal(await clutchOnly.getAttribute("data-clutch-travel"),"0");
   await clutchButtons.getByRole("button",{name:"Disengaged",exact:true}).click();await page.waitForFunction(()=>Number(document.querySelector("#transmissionLearnMap")?.dataset.clutchTravel)===1);
   assert.equal(await clutchOnly.getAttribute("data-state"),"released");
   assert.match(await clutchOnly.getAttribute("aria-label"),/Engine drive is interrupted/);
   assert.equal(await clutchButtons.getByRole("button",{name:"Disengaged",exact:true}).getAttribute("aria-pressed"),"true");
   assert.equal(await page.locator("#transmissionClutchPressurePlate").getAttribute("x"),"155");
   assert.equal(await page.locator("#transmissionClutchReleaseBearing").getAttribute("x"),"222");
   assert.equal(await page.locator("#transmissionClutchDiscHub").getAttribute("x"),"122");
   assert.equal(await page.locator("#transmissionClutchTorquePath").getAttribute("d"),"M19 208H110");
   await clutchButtons.getByRole("button",{name:"Engaged",exact:true}).click();await page.waitForFunction(()=>Number(document.querySelector("#transmissionLearnMap")?.dataset.clutchTravel)===0);
   assert.equal(await clutchOnly.getAttribute("data-state"),"engaged");
   assert.equal(await page.locator("#transmissionClutchPressurePlate").getAttribute("x"),"140");
   assert.equal(await page.locator("#transmissionClutchReleaseBearing").getAttribute("x"),"238");
   assert.equal(await page.locator("#transmissionClutchTorquePath").getAttribute("d"),"M19 208H317");
   await clutchButtons.getByRole("button",{name:"Slipping",exact:true}).click();await page.waitForFunction(()=>Number(document.querySelector("#transmissionLearnMap")?.dataset.clutchTravel)===.35);assert.equal(await clutchOnly.getAttribute("data-state"),"slip");assert.match(await clutchOnly.getAttribute("aria-label"),/generates heat/);assert.equal(await page.locator("#transmissionClutchPressurePlate").getAttribute("x"),"140");await clutchButtons.getByRole("button",{name:"Engaged",exact:true}).click();await page.waitForFunction(()=>Number(document.querySelector("#transmissionLearnMap")?.dataset.clutchTravel)===0);
   for(const [label,part,state] of [["Input shaft","input","neutral"],["Countershaft","counter","neutral"],["Neutral","collar","neutral"],["Engagement collar","collar","selected"],["Mainshaft and output","output","selected"],["Clutch released","clutch","released"]]){
    await page.locator("#transmissionLearnGuide [data-guide-next]").click();await title("#transmissionLearnGuide [data-guide-title]",new RegExp("^"+label+"$"));assert.equal(await page.locator("#transmissionLearnMap").getAttribute("data-state"),state);assert.equal(await page.locator('#transmissionLearnMap [data-active="true"]').getAttribute("data-transmission-part"),part);assert.equal(await clutchButtons.isVisible(),false);assert.equal(await clutchOnly.locator("#transmissionClutchPressurePlate").count(),0);
   }
   await title("#transmissionLearnGuide [data-guide-text]",/back-drive/);
   await page.locator("#transmissionLearnGuide [data-guide-next]").click();await title("#transmissionLearnGuide [data-guide-title]",/^Clutch$/);assert.ok(await clutchButtons.isVisible());assert.deepEqual(await clutchOnly.locator("[data-transmission-part]").evaluateAll(nodes=>nodes.map(n=>n.dataset.transmissionPart)),["clutch"]);
   await page.getByRole("button",{name:"2. Practice",exact:true}).click();assert.equal(await page.locator("#transmissionLearnVisual").isVisible(),false);
   assert.equal(await page.locator("#transmissionLessonReference").evaluate(el=>el.open),false);
   assert.equal(await page.locator("#transmissionInstruction .academy-unit-resources").evaluate(el=>el.open),false);
   assert.deepEqual(await page.locator("#transmissionInstruction .academy-instruction-kicker").allTextContents(),["02 · EXPLORE"]);
   assert.equal(await page.locator("#transmissionInstruction > label > select option").count(),6);
   await title("#transmissionFlowReading",/^Neutral:/);await page.locator("#transmissionGear").selectOption("selected");await title("#transmissionFlowReading",/path complete/);await page.locator("#transmissionClutch").selectOption("released");await title("#transmissionFlowReading",/engine drive is interrupted/);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();await page.getByRole("navigation",{name:"Transmission lesson navigation"}).getByRole("link",{name:"Next lesson →"}).click();
   await page.waitForURL("**/learning.html?system=transmission&unit=gear-ratios");
   await title("#transmissionInstruction > div > h2",/^Gear ratios and torque multiplication$/);
   const ratioMap=page.locator("#transmissionLearnMap"),ratioNext=page.locator("#transmissionLearnGuide [data-guide-next]"),ratioTurn=page.locator("#transmissionTurnOnce"),ratioReset=page.locator("#transmissionTurnReset");
   await title("#transmissionLearnGuide [data-guide-title]",/^What is a gear ratio/);await title("#transmissionLearnGuide [data-guide-text]",/80 ÷ 20 = 4:1/);
   async function ratioMotion(inputTurns,outputTurns,direction,counts){
    assert.equal(Number(await ratioMap.getAttribute("data-input-turns")),inputTurns);assert.equal(Number(await ratioMap.getAttribute("data-output-turns")),outputTurns);
    const data=await ratioMap.locator("[data-ratio-angle]").evaluateAll(nodes=>nodes.map(n=>({angle:Number(n.dataset.ratioAngle),teeth:n.dataset.ratioTeeth?Number(n.dataset.ratioTeeth):null,points:n.querySelector("polygon")?.getAttribute("points").split(" ").length||0})));
    assert.deepEqual(data.map(n=>n.angle),[inputTurns*360,outputTurns===0?0:outputTurns*360*direction]);assert.deepEqual(data.map(n=>n.teeth),counts);assert.deepEqual(data.map(n=>n.points),counts.map(n=>n?n*4:0));
   }
   const ratioPlay=page.locator("#transmissionRatioPlay");
   async function turnOnce(){await ratioTurn.click();await page.waitForFunction(()=>document.querySelector("#transmissionRatioPlay")?.getAttribute("aria-pressed")==="false");}
   await ratioMap.locator("[data-ratio-teeth]").first().evaluate(node=>{node.dataset.playbackIdentity="retained";});
   await ratioTurn.click();
   await page.waitForFunction(()=>{const n=Number(document.querySelector("#transmissionLearnMap")?.dataset.inputTurns);return n>0&&n<1;});
   assert.equal(await ratioMap.locator("[data-ratio-teeth]").first().getAttribute("data-playback-identity"),"retained");
   assert.equal(await page.locator("#transmissionTurnReading").getAttribute("aria-live"),"off");
   const moving=await ratioMap.evaluate(el=>({input:Number(el.dataset.inputTurns),output:Number(el.dataset.outputTurns),angles:[...el.querySelectorAll("[data-ratio-angle]")].map(n=>Number(n.dataset.ratioAngle))}));
   assert.equal(moving.output,moving.input/4);assert.deepEqual(moving.angles,[moving.input*360,-moving.output*360]);
   await page.waitForFunction(()=>document.querySelector("#transmissionRatioPlay")?.getAttribute("aria-pressed")==="false");await ratioMotion(1,.25,-1,[20,80]);await title("#transmissionTurnReading",/1 input turns → 0.25 output turns/);assert.equal(await page.locator("#transmissionTurnReading").getAttribute("aria-live"),"polite");
   for(let n=0;n<3;n++)await turnOnce();await ratioMotion(4,1,-1,[20,80]);await ratioPlay.click();await page.waitForFunction(()=>Number(document.querySelector("#transmissionLearnMap")?.dataset.inputTurns)>4.1);await ratioPlay.click();const paused=await ratioMap.getAttribute("data-input-turns");await page.waitForTimeout(150);assert.equal(await ratioMap.getAttribute("data-input-turns"),paused);await ratioReset.click();await ratioMotion(0,0,-1,[20,80]);
   await ratioNext.click();await title("#transmissionLearnGuide [data-guide-title]",/Reduction/);await turnOnce();await ratioMotion(1,.25,-1,[20,80]);
   await ratioNext.click();await title("#transmissionLearnGuide [data-guide-title]",/Direct drive/);await ratioMotion(0,0,1,[null,null]);assert.equal(await ratioMap.locator("[data-direct-shaft]").count(),3);const directBefore=await ratioMap.locator('[data-direct-shaft="collar"]').innerHTML();await page.locator("#transmissionTurnInput").fill("0.25");await ratioMotion(.25,.25,1,[null,null]);assert.notEqual(await ratioMap.locator('[data-direct-shaft="collar"]').innerHTML(),directBefore);await ratioReset.click();await turnOnce();await ratioMotion(1,1,1,[null,null]);
   await ratioNext.click();await title("#transmissionLearnGuide [data-guide-title]",/Overdrive/);await turnOnce();await ratioMotion(1,1.25,-1,[50,40]);
   await ratioNext.click();await title("#transmissionLearnGuide [data-guide-text]",/400 rpm and 2,000 N·m/);await title("#transmissionRatioMath",/1,600 ÷ 4 = 400 rpm.*500 × 4 = 2,000 N·m/);
   await ratioNext.click();await title("#transmissionLearnGuide [data-guide-text]",/800 rpm and 1,000 N·m/);await turnOnce();await turnOnce();await ratioMotion(2,1,-1,[24,48]);
   await ratioReset.click();await page.locator("#transmissionTurnInput").focus();await page.keyboard.press("ArrowRight");await ratioMotion(.25,.125,-1,[24,48]);
   assert.ok(await ratioMap.evaluate(el=>el.getBoundingClientRect().width<=el.parentElement.clientWidth+1));
   // Reduced motion keeps the same calculation without an animated single-turn transition.
   await page.emulateMedia({reducedMotion:"reduce"});
   await ratioReset.click();await ratioTurn.click();await ratioMotion(1,.5,-1,[24,48]);
   assert.equal(await ratioPlay.getAttribute("aria-pressed"),"false");
   assert.equal(await page.locator("#transmissionTurnReading").getAttribute("aria-live"),"polite");
   await page.emulateMedia({reducedMotion:"no-preference"});
   await page.getByRole("button",{name:"3. Test",exact:true}).click();assert.equal(await page.locator("#transmissionRatioControls").isVisible(),false);
   assert.equal(await page.locator("#transmissionLessonCheckSubmit").isEnabled(),false);await page.locator("#transmissionLessonCheck fieldset").nth(0).locator("button").first().click();await page.locator("#transmissionLessonCheck fieldset").nth(1).locator("button").first().click();await page.locator("#transmissionLessonCheckSubmit").click();await title("#transmissionLessonCheckResult",/^1 of 2 correct/);assert.equal(await page.evaluate(()=>window.IronKnuckleAcademyProgress.assessed(localStorage,"lesson:transmission:gear-ratios")),false);await page.locator("#transmissionLessonCheck fieldset").nth(0).locator("button").nth(2).click();await page.locator("#transmissionLessonCheckSubmit").click();await title("#transmissionLessonCheckResult",/Lesson check recorded/);
   await page.getByRole("button",{name:"2. Practice",exact:true}).click();await svgTitle("#transmissionSpeed",/^400 rpm$/);await svgTitle("#transmissionTorque",/^2,000 N·m$/);await page.locator("#transmissionRatio").selectOption("0.8");await svgTitle("#transmissionSpeed",/^2,000 rpm$/);await svgTitle("#transmissionTorque",/^400 N·m$/);
   await page.locator("#transmissionInstruction .academy-unit-exercise summary").click();
   await title("#transmissionInstruction .academy-unit-exercise",/400 rpm and 2,000 N·m/);
   if(await page.locator("#transmissionInstruction .academy-unit-resources").count()){assert.equal(await page.locator("#transmissionInstruction .academy-unit-resources").evaluate(el=>el.open),false);await page.locator("#transmissionInstruction .academy-unit-resources summary").click();}
   await page.locator("#transmissionInstruction").getByRole("button",{name:"Explore Countershaft / layshaft",exact:true}).click();
   assert.equal(await page.locator("#transmissionLessonReference").evaluate(el=>el.open),true);
   await title("#componentPanel h3",/Countershaft/);
   await page.goto(origin+"/learning.html?system=transmission&unit=gear-engagement");const mesh=page.locator("#transmissionLearnMap"),meshPlay=page.locator("#transmissionMeshPlay"),meshNext=page.locator("#transmissionLearnGuide [data-guide-next]");await meshPlay.click();await page.waitForFunction(()=>Number(document.querySelector('[data-mesh-rotor="input"]')?.dataset.meshAngle)>10);const neutral=await mesh.locator("[data-mesh-rotor]").evaluateAll(ns=>Object.fromEntries(ns.map(n=>[n.dataset.meshRotor,Number(n.dataset.meshAngle)])));assert.equal(neutral.output,0);assert.ok(neutral.input>0&&neutral["counter-input"]<0);assert.equal(neutral["counter-input"],neutral["counter-output"]);assert.ok(Math.abs(neutral.free-neutral.input)<1e-8);await meshNext.click();await meshNext.click();await page.waitForFunction(()=>document.querySelector("#transmissionLearnMap")?.dataset.meshSelected==="true");const engaged=await mesh.locator("[data-mesh-rotor]").evaluateAll(ns=>Object.fromEntries(ns.map(n=>[n.dataset.meshRotor,Number(n.dataset.meshAngle)])));assert.equal(engaged.output,engaged.free);await meshPlay.click();await page.locator("#transmissionMeshReset").click();assert.equal(Number(await mesh.locator('[data-mesh-rotor="input"]').getAttribute("data-mesh-angle")),0);await page.getByRole("button",{name:"2. Practice",exact:true}).click();await page.locator("#transmissionEvidenceCase").selectOption("mismatch");await page.locator("#transmissionEvidenceAnswers button").nth(1).click();await title("#transmissionEvidenceResult",/speed mismatch/);
   await page.goto(origin+"/learning.html?system=transmission&unit=range-splitter");await page.getByRole("button",{name:"2. Practice",exact:true}).click();await page.locator("#transmissionEvidenceCase").selectOption("failed");await page.locator("#transmissionEvidenceAnswers button").nth(2).click();await title("#transmissionEvidenceResult",/range-specific symptom/);
   await page.goto(origin+"/learning.html?system=transmission&unit=amt-control");await page.getByRole("button",{name:"2. Practice",exact:true}).click();await page.locator("#transmissionEvidenceCase").selectOption("feedback");await page.locator("#transmissionEvidenceAnswers button").nth(1).click();await title("#transmissionEvidenceResult",/feedback and mechanical resistance/);
   await page.goto(origin+"/learning.html?system=transmission&unit=diagnostic-reasoning");
   const diagnosticGuideNext=page.locator("#transmissionLearnGuide [data-guide-next]");await diagnosticGuideNext.click();await diagnosticGuideNext.click();await title("#transmissionLearnGuide [data-guide-title]",/^Command versus actual gear$/);await title("#transmissionLearnGuide [data-guide-text]",/Input ÷ output = 3:1.*400 rpm engine-to-input difference/);await diagnosticGuideNext.click();await title("#transmissionLearnGuide [data-guide-text]",/engine and input speeds agree.*differs from the confirmed ratio/);
   await page.getByRole("button",{name:"2. Practice",exact:true}).click();const speedExercise=page.locator("#transmissionInstruction .academy-unit-exercise");await title("#transmissionInstruction .academy-unit-exercise",/output measures 600 rpm/);assert.equal(await speedExercise.locator("details").evaluate(el=>el.open),false);await speedExercise.locator("summary").click();await title("#transmissionInstruction .academy-unit-exercise details p",/1,500 ÷ 600 = 2.5:1/);
   await page.locator("#transmissionEvidenceCase").selectOption("verify");await page.locator("#transmissionEvidenceAnswers button").first().click();await title("#transmissionEvidenceResult",/Repeat the failed test/);
   await title("#transmissionInstruction > div > h2",/fault isolation and verification/);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();assert.ok(await page.getByRole("link",{name:"Continue to practice →"}).isVisible());
   // Localize the speed discrepancy without condemning an unverified component.
   const torquePathQuestions=page.locator("#transmissionLessonCheck fieldset");await title("#transmissionLessonCheck",/engine 1,800 rpm, transmission input 1,500 rpm and output 500 rpm/);
   await torquePathQuestions.nth(0).locator("button").nth(2).click();await torquePathQuestions.nth(1).locator("button").nth(2).click();await page.locator("#transmissionLessonCheckSubmit").click();await title("#transmissionLessonCheckResult",/^1 of 2 correct/);await title("#transmissionLessonCheck",/not the exact cause/);
   await torquePathQuestions.nth(0).locator("button").nth(1).click();await page.locator("#transmissionLessonCheckSubmit").click();await title("#transmissionLessonCheckResult",/^2 of 2 correct/);await title("#transmissionLessonCheck",/differ by 300 rpm/);
   await page.goto(origin+"/learning.html?system=transmission");
   assert.equal(await page.locator("#transmissionInstruction").count(),0);
      // Drivetrain lesson sequence preserves the existing practice and assessment surfaces.
   await page.goto(origin+"/learning.html?view=paths&track=differential");
   await page.locator('#academyPathActivities [data-lesson-id="final-drive"]').click();
   await title("#drivelineInstruction > div > h2",/^Final drive and torque path$/);await page.getByRole("button",{name:"2. Practice",exact:true}).click();
   await svgTitle("#drivelineCarrierSpeed",/^300 rpm$/);await svgTitle("#drivelineCarrierTorque",/^2,400 N·m$/);await page.locator("#drivelineRatio").selectOption("5");await svgTitle("#drivelineCarrierSpeed",/^240 rpm$/);await svgTitle("#drivelineCarrierTorque",/^3,000 N·m$/);
   assert.equal(await page.locator("#drivelineInstruction > label > select option").count(),5);
   assert.equal(await page.locator("#drivelineLessonReference").evaluate(el=>el.open),false);
   assert.equal(await page.locator("#drivelineInstruction .academy-unit-resources").evaluate(el=>el.open),false);
   assert.deepEqual(await page.locator("#drivelineInstruction .academy-instruction-kicker").allTextContents(),["01 · LEARN","02 · EXPLORE"]);
   await page.locator("#drivelineInstruction .academy-unit-exercise summary").click();
   await title("#drivelineInstruction .academy-unit-exercise",/300 rpm and 2,400 N·m/);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();await page.getByRole("navigation",{name:"Drivetrain lesson navigation"}).getByRole("link",{name:"Next lesson →"}).click();
   await page.waitForURL("**/learning.html?system=differential&unit=differential-action");
   await title("#drivelineInstruction > div > h2",/^Open differential during a turn$/);await page.getByRole("button",{name:"3. Test",exact:true}).click();
   await page.locator("#drivelineLessonCheck fieldset").nth(0).locator("button").nth(2).click();await page.locator("#drivelineLessonCheck fieldset").nth(1).locator("button").first().click();await page.locator("#drivelineLessonCheckSubmit").click();await title("#drivelineLessonCheckResult",/Lesson check recorded/);await page.goto(origin+"/learning.html?view=progress");await title('[data-skill="transmission-lessons"] strong',/^2 \/ 6$/);await title('[data-skill="differential-lessons"] strong',/^1 \/ 5$/);await page.goto(origin+"/learning.html?system=differential&unit=differential-action");await page.getByRole("button",{name:"2. Practice",exact:true}).click();
   await page.locator("#drivelineTurn").selectOption("left");await svgTitle("#drivelineLeftSpeed",/^80 rpm$/);await svgTitle("#drivelineRightSpeed",/^120 rpm$/);await page.locator("#drivelineTurn").selectOption("right");await svgTitle("#drivelineLeftSpeed",/^120 rpm$/);await svgTitle("#drivelineRightSpeed",/^80 rpm$/);
   if(await page.locator("#drivelineInstruction .academy-unit-resources").count()){assert.equal(await page.locator("#drivelineInstruction .academy-unit-resources").evaluate(el=>el.open),false);await page.locator("#drivelineInstruction .academy-unit-resources summary").click();}
   await page.locator("#drivelineInstruction").getByRole("button",{name:"Explore Spider & side gears",exact:true}).click();
   assert.equal(await page.locator("#drivelineLessonReference").evaluate(el=>el.open),true);
   await title("#componentPanel h3",/Spider & side gears/);
   await page.goto(origin+"/learning.html?system=differential&unit=vibration");await title("#drivelineInstruction > div > ol",/Divide shaft rpm by 60/);await title("#drivelineInstruction > div > ol",/300 rpm produces a 5 Hz first-order frequency/);await page.getByRole("button",{name:"2. Practice",exact:true}).click();await page.locator("#drivelineEvidenceCase").selectOption("road");await page.locator("#drivelineEvidenceAnswers button").nth(1).click();await title("#drivelineEvidenceResult",/road-speed-related pattern/);
   const vibrationExercise=page.locator("#drivelineInstruction .academy-unit-exercise");await title("#drivelineInstruction .academy-unit-exercise",/wheel speed is 240 rpm, driveshaft speed is 960 rpm/);assert.equal(await vibrationExercise.locator("details").evaluate(el=>el.open),false);await vibrationExercise.locator("summary").click();await title("#drivelineInstruction .academy-unit-exercise details p",/960 ÷ 60 = 16 Hz/);await title("#drivelineInstruction .academy-unit-exercise details p",/wheel fourth order/);
   await page.goto(origin+"/learning.html?system=differential&unit=gear-noise");await title("#drivelineInstruction > div > ol",/A dial indicator measures this movement/);await title("#drivelineInstruction > div > ol",/does not establish clearance everywhere/);const rock=page.getByRole("slider",{name:"Rock the ring gear"});
   await rock.focus();await rock.press("End");
   assert.equal(await rock.getAttribute("aria-valuetext"),"Opposite flank touching");
   await rock.press("Home");assert.equal(await rock.getAttribute("aria-valuetext"),"First flank touching");
   await page.getByRole("button",{name:"2. Practice",exact:true}).click();await page.locator("#drivelineEvidenceCase").selectOption("bearing");await page.locator("#drivelineEvidenceAnswers button").nth(2).click();await title("#drivelineEvidenceResult",/different properties/);
   const backlashExercise=page.locator("#drivelineInstruction .academy-unit-exercise");await title("#drivelineInstruction .academy-unit-exercise",/0.20 mm backlash at one ring gear position and 0.35 mm at another/);assert.equal(await backlashExercise.locator("details").evaluate(el=>el.open),false);await backlashExercise.locator("summary").click();await title("#drivelineInstruction .academy-unit-exercise details p",/0.35 − 0.20 = 0.15 mm/);await title("#drivelineInstruction .academy-unit-exercise details p",/not acceptance limits/);
   await page.goto(origin+"/learning.html?system=differential&unit=lubrication");await page.getByRole("button",{name:"2. Practice",exact:true}).click();
   await page.locator("#drivelineEvidenceCase").selectOption("leak");await page.locator("#drivelineEvidenceAnswers button").first().click();await title("#drivelineEvidenceResult",/Locate the leak/);
   await title("#drivelineInstruction > div > h2",/Lubrication/);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();assert.ok(await page.getByRole("link",{name:"Continue to practice →"}).isVisible());
   // All mechanical lesson definitions must be present before the operating steps.
   for(const [system,units] of [["engine",["four-strokes","valve-timing","airflow","fuel-delivery","boost","cooling-lubrication","no-start"]],["transmission",["torque-flow","gear-ratios","gear-engagement","range-splitter","amt-control","diagnostic-reasoning"]],["differential",["final-drive","differential-action","vibration","gear-noise","lubrication"]]]){
    for(const unit of units){await page.goto(origin+"/learning.html?system="+system+"&unit="+unit);const intro=page.locator('[data-intro-unit="'+unit+'"]');await intro.waitFor({state:"visible"});if(unit==="boost"){assert.ok(await intro.getByRole("img").isVisible());}else if(unit==="cooling-lubrication"){await title("#thermalTitle",/Water pump/);await page.locator("#thermalNext").click();await title("#thermalTitle",/Coolant jackets/);await page.locator("#thermalCondition").click();assert.equal(await page.locator("#thermalCondition").textContent(),"Warm engine");await page.locator("#thermalOil").click();await title("#thermalTitle",/Sump and pickup/);assert.ok(await page.locator("#thermalOilLayer").isVisible());await page.locator("#thermalNext").click();await title("#thermalTitle",/Oil pump and filter/);}else if(unit==="four-strokes"){assert.ok(await page.locator("#dieselFoundation").isVisible());assert.equal(await intro.locator("dt").first().isVisible(),false);}else if(system==="transmission"){
     const expected={"torque-flow":[7,"Clutch","clutch"],"gear-ratios":[6,"What is a gear ratio","driver"],"gear-engagement":[4,"Constant mesh","free"],"range-splitter":[5,"Main section","main"],"amt-control":[5,"Transmission controller","controller"],"diagnostic-reasoning":[5,"Classify the complaint","complaint"]}[unit],guide=intro.locator("#transmissionLearnGuide"),map=intro.locator("#transmissionLearnMap");
     assert.equal(await intro.locator("dl,dt,dd").count(),0);assert.equal(await page.locator("#transmissionInstruction > div > ol").count(),0);assert.ok(await map.isVisible());assert.equal(await guide.locator("[data-guide-prev]").isEnabled(),false);await title("#transmissionLearnGuide [data-guide-title]",new RegExp("^"+expected[1]));assert.equal(await map.locator('[data-active="true"]').first().getAttribute("data-transmission-part"),expected[2]);
     for(let i=0;i<expected[0];i++){
      await title("#transmissionLearnGuide [data-guide-step]",new RegExp("^STEP "+(i+1)+" OF "+expected[0]+"$"));assert.ok((await guide.locator("[data-guide-text]").innerText()).length>25);
      const active=map.locator('[data-active="true"]');assert.ok(await active.count()>0);assert.ok(await active.evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).opacity==="1"&&getComputedStyle(n).filter.includes("drop-shadow"))));assert.ok(await map.locator('[data-active="false"]').evaluateAll(nodes=>nodes.every(n=>Number(getComputedStyle(n).opacity)<1&&getComputedStyle(n).filter==="none")));
      if(i<expected[0]-1)await guide.locator("[data-guide-next]").click();
     }
     await title("#transmissionLearnGuide [data-guide-next]",/^Restart$/);await guide.locator("[data-guide-prev]").click();await title("#transmissionLearnGuide [data-guide-step]",new RegExp("^STEP "+(expected[0]-1)+" OF "+expected[0]+"$"));await guide.locator("[data-guide-next]").click();await guide.locator("[data-guide-next]").click();await title("#transmissionLearnGuide [data-guide-title]",new RegExp("^"+expected[1]));
    }else if(unit==="no-start"){await title("#startingCardTitle",/^Find the missing starting requirement$/);await title("#startingCardText",/adequate cranking speed or injection enable/);assert.ok(await intro.getByRole("img",{name:/Cranks but will not start/}).isVisible());assert.equal(await intro.locator("[data-starting-symptom]").count(),3);assert.equal(await intro.locator("[data-starting-node]").count(),3);assert.equal(await intro.locator("dl,dt,dd").count(),0,"No-start Learn stage uses the visual guide rather than a repeated glossary");assert.equal(await page.locator("#dieselInstruction > div > ol").count(),0,"No-start Learn stage must not repeat the visual guide as a list");}else{assert.ok(await intro.locator("dt").count()>=3);assert.equal(await intro.locator("dt").count(),await intro.locator("dd").count());assert.ok(await intro.evaluate(el=>el.nextElementSibling.textContent==="How it works"&&el.nextElementSibling.nextElementSibling.tagName==="OL"));}if(name==="mobile")assert.ok(await intro.evaluate(el=>el.scrollWidth<=el.clientWidth+1));await title("#mechanicalLessonStage",/Step 1 of 3 · Learn/);const assessment=page.locator(".academy-unit-check"),exercise=page.locator(".academy-unit-exercise");assert.equal(await assessment.isVisible(),false);assert.equal(await exercise.isVisible(),false);await page.locator("#mechanicalLessonContinue").click();assert.equal(await intro.isVisible(),false);assert.ok(await exercise.isVisible());assert.equal(await assessment.isVisible(),false);await page.locator("#mechanicalLessonContinue").click();assert.ok(await assessment.isVisible());assert.equal(await exercise.isVisible(),false);assert.equal(await intro.isVisible(),false);}
   }
   // Stale electrical sessions must preserve earned checks and cross-course bookmarks.
   await page.goto(origin+"/learning.html?lesson=basic");
   const staleProgress=await page.evaluate(()=>{
    const api=window.IronKnuckleAcademyProgress, data=new Map();
    const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
    const a=api.createProgress(storage,api.electricalIds),b=api.createProgress(storage,api.electricalIds);
    a.answer("basic",true);
    api.rememberLesson(storage,"engine","airflow");
    b.visit("ohms-law");
    b.answer("ohms-law",true);
    a.visit("drop");
    const fresh=api.createProgress(storage,api.electricalIds);
    return {count:fresh.count,basic:fresh.has("basic"),ohms:fresh.has("ohms-law"),next:fresh.nextIncomplete,resume:api.lastLesson(storage),last:fresh.last};
   });
   assert.deepEqual(staleProgress,{count:2,basic:true,ohms:true,next:"electrical-power",resume:{track:"engine",id:"airflow"},last:"drop"});
   // Existing range/splitter lab: all illustrative combinations and motion controls.
   await page.goto(origin+"/learning.html?system=transmission&unit=range-splitter");
   const rangeMap=page.locator("#transmissionLearnMap");
   for(const [range,split,ratio,rpm] of [["low","low",7.5,160],["low","high",6,200],["high","low",2.5,480],["high","high",2,600]]){
    await page.locator("#academyRangeMode").selectOption(range);
    await page.locator("#academySplitMode").selectOption(split);
    assert.equal(await rangeMap.getAttribute("data-range-ratio"),String(ratio));
    assert.match(await page.locator("#academyRangeReading").textContent(),new RegExp("Output: "+rpm+" rpm"));
   }
   const rangeRotor=rangeMap.locator('[data-range-rotor="main-0"]');
   const initialRangeAngle=await rangeRotor.getAttribute("transform");
   await rangeRotor.evaluate(node=>{node.dataset.playbackIdentity="retained";});
   await page.locator("#academyRangePlay").click();
   await page.waitForFunction(initial=>document.querySelector('[data-range-rotor="main-0"]')?.getAttribute("transform")!==initial,initialRangeAngle);
   await page.locator("#academyRangePlay").click();
   assert.equal(await page.locator("#academyRangePlay").getAttribute("aria-pressed"),"false");
   assert.equal(await rangeRotor.getAttribute("data-playback-identity"),"retained");
   await page.locator("#academyRangeReset").click();
   assert.equal(await rangeRotor.getAttribute("transform"),initialRangeAngle);
   assert.equal(await rangeMap.getAttribute("data-range-ratio"),"2");
   // Academy progress is distinct correct quick checks, not course certification.
   await page.goto(origin+"/learning.html?lesson=basic");
   await page.evaluate(()=>localStorage.removeItem("ironknuckle.academy.quickchecks.v1"));
   await page.reload();
   assert.match(await page.locator("#academyProgressText").textContent(),/^0 of 19/);
   await page.getByRole("button",{name:"3. Test",exact:true}).click();
   await title("#electricalApplicationCheck legend",/return wire was disconnected/);assert.equal(await page.locator("#electricalApplicationCheck legend").innerText().then(s=>/Ω|calculate/.test(s)),false);
   await page.locator('#lessonPanel [data-a="1"]').click();
   assert.match(await page.locator("#academyProgressText").textContent(),/^0 of 19/);
   await page.locator('#lessonPanel [data-a="0"]').click();
   assert.match(await page.locator("#academyProgressText").textContent(),/^0 of 19/);
   await page.locator('#electricalApplicationCheck [data-application-answer="0"]').click();
   assert.match(await page.locator("#academyProgressText").textContent(),/^0 of 19/);
   await page.locator('#electricalApplicationCheck [data-application-answer="1"]').click();
   await title("#electricalLessonCheckResult",/Both questions correct/);
   assert.match(await page.locator("#academyProgressText").textContent(),/^1 of 19/);
   await page.locator('#lessonPanel [data-a="0"]').click();
   assert.match(await page.locator("#academyProgressText").textContent(),/^1 of 19/);
   await page.goto(origin+"/learning.html");
   assert.equal(await page.locator("#academyHomeResume").getAttribute("href"),"./learning.html?lesson=ohms-law");
   await page.goto(origin+"/learning.html?lesson=drop");
   await page.goto(origin+"/learning.html?view=progress");
   await title("#academyProgressText",/^1 of 19/);
   assert.equal(await page.locator("#academyNextIncomplete").getAttribute("href"),"./learning.html?lesson=ohms-law");
   await page.goto(origin+"/learning.html");
   await title("#academyHomeCourseProgress",/^1 of 19/);
   assert.equal(await page.locator("#academyHomeResume").getAttribute("href"),"./learning.html?lesson=drop");
   await page.goto(origin+"/learning.html?view=progress");
   await screen("academy-progress",".ik-academy-progress");
   await page.locator("#academyResume").click();
   await title("#lessonPanel h2",/Voltage drop/i);
   // A completion in another tab must refresh both the electrical summary and Passport.
   await page.goto(origin+"/learning.html?view=progress");await title("#academyProgressText",/^1 of 19/);
   const progressTab=await page.context().newPage();try{await progressTab.goto(origin+"/learning.html?system=electrical");await progressTab.evaluate(()=>{const api=window.IronKnuckleAcademyProgress;api.createProgress(localStorage,api.electricalIds).answer("ohms-law",true)});await title("#academyProgressText",/^2 of 19/);await title('[data-skill="electrical"] strong',/^2 \/ 19$/);assert.equal(await page.locator("#academyNextIncomplete").getAttribute("href"),"./learning.html?lesson=electrical-power");}finally{await progressTab.close()}
   // Isolate the unfinished-bookmark cases from earlier successful lesson assessments.
   await page.evaluate(()=>localStorage.clear());
   // Global resume stores valid lesson visits, not reference visits or achievement.
   for(const [url,course,total] of [["/learning.html?system=engine&unit=airflow","Diesel Engines & Fuel",8],["/learning.html?system=transmission&unit=gear-ratios","Transmissions",6],["/learning.html?system=differential&unit=differential-action","Drivetrain",5],["/aftertreatment-trainer.html?lesson=sensor","Aftertreatment",3],["/academy-j1939.html?lesson=j1939-isolation","Vehicle Networks",3]]){
    await page.goto(origin+url);await page.goto(origin+"/learning.html");await title("#academyHomeCourseName",new RegExp("^"+course+"$"));assert.equal(await page.locator("#academyHomeCourseBar").getAttribute("max"),String(total));assert.equal(await page.locator("#academyHomeResume").getAttribute("href"),"."+url);
   }
   await page.goto(origin+"/learning.html?system=engine");await page.goto(origin+"/learning.html");await title("#academyHomeCourseName",/^Vehicle Networks$/);
   await page.goto(origin+"/learning.html?lesson=drop");await page.goto(origin+"/learning.html");await title("#academyHomeCourseName",/^Electrical Fundamentals$/);
   // Meter bay: actual responsive schematic and shared probe model.
   await page.goto(origin+"/learning.html?view=meter");
   await title("#benchReading",/^12\.60 V$/);
   if(name==="mobile"){
    for(const width of [320,375,390,430]){
     await page.setViewportSize({width,height:844});
     const geometry=await page.locator(".circuit-board .board-layout>svg").evaluate(svg=>{
      const r=svg.getBoundingClientRect(),board=svg.closest(".circuit-board").getBoundingClientRect();
      return {left:r.left,right:r.right,width:r.width,boardLeft:board.left,boardRight:board.right,viewport:document.documentElement.clientWidth,body:document.body.scrollWidth};
     });
     assert.ok(geometry.width>0&&geometry.left>=geometry.boardLeft&&geometry.right<=geometry.boardRight+1,JSON.stringify(geometry));
     assert.ok(geometry.body<=geometry.viewport+2,"Learning Center overflow at "+width+": "+JSON.stringify(geometry));
     const buttons=page.locator("[data-bench-point]");
     assert.equal(await buttons.count(),9);
     for(const button of await buttons.all()){
      const box=await button.boundingBox();
      assert.ok(box&&box.height>=44&&box.width>=44&&box.x>=0&&box.x+box.width<=width+1,"Touch point outside viewport at "+width);
     }
    }
    await page.setViewportSize(viewport);
    await page.locator("#learningBench").scrollIntoViewIfNeeded();
    await page.evaluate(()=>{const e=document.querySelector(".bench-workspace");window.scrollTo(0,window.scrollY+e.getBoundingClientRect().top+130);});
    await page.waitForFunction(()=>{const m=document.querySelector(".bench-meter").getBoundingClientRect();return m.top>=0&&m.top<=10;});
    await page.screenshot({path:"browser-evidence/mobile-learning-meter-sticky.png"});
   }else{
    assert.equal(await page.locator("[data-bench-point]").first().isVisible(),false);
   }
   const benchPoint=key=>page.locator(name==="mobile"?'[data-bench-point="'+key+'"]':'.probe-point[data-point="'+key+'"]');
   await page.locator("#benchFault").selectOption("fuse");
   await page.locator("#selectRed").click();
   await benchPoint("fuseOut").click();
   await title("#benchReading",/^0\.0+ V$/);
   await title("#benchRedPosition",/^Red: C$/);
   await page.locator("#selectBlack").click();
   await benchPoint("fuseIn").click();
   await title("#benchBlackPosition",/^Black: B$/);
   if(name==="mobile"){
    assert.equal(await benchPoint("fuseOut").getAttribute("data-red"),"true");
    assert.equal(await benchPoint("fuseIn").getAttribute("data-black"),"true");
    assert.equal(await benchPoint("fuseIn").getAttribute("aria-pressed"),"true");
   }
   await page.locator("#benchMode").selectOption("resistance");
   await title("#benchReading",/^—$/);
   assert.ok(await page.locator("#benchSafetyHint").isVisible());
   await page.locator("#batteryIsolation").selectOption("isolated");
   await title("#benchReading",/^OL$/);
   assert.equal(await page.locator("#benchSafetyHint").isVisible(),false);
   await page.locator("#benchMode").selectOption("voltage");
   await page.locator("#batteryIsolation").selectOption("connected");
   await page.locator("#benchFault").selectOption("good");
   await page.locator("#resetProbes").click();
   await title("#benchReading",/^12\.60 V$/);
   await title("#benchRedPosition",/^Red: A$/);
   await title("#benchBlackPosition",/^Black: I$/);
   await screen("learning-meter",".bench-meter");
   await page.goto(origin+"/learning.html?lesson=basic");
   await title("#basicLessonStage",/Step 1 of 3 · Learn/);
   await title("#lessonObjective",/Current is the flow of charge/);assert.equal(await page.locator(".academy-visual-concepts>div").count(),5);assert.deepEqual(await page.locator("#lessonObjective dt").allTextContents(),["01 · Power source","02 · Conductors (wires)","03 · Switch (control)","04 · Load","05 · Ground return"]);assert.equal(await page.locator("#learningLessonDiagram [data-basic-part]").count(),5);await svgTitle("[data-basic-part=conductors]",/Conductors/);await title("#lessonObjective",/bonded chassis path/);await screen("academy-basic-learn","#lessonPanel");
   assert.equal(await page.locator("#lessonPractice").isVisible(),false);assert.equal(await page.locator("#lessonEvidence").isVisible(),false);assert.equal(await page.locator("#lessonKnowledgeCheck").isVisible(),false);
   assert.equal(await page.locator("#lessonPanel .ik-learning-details").count(),0);assert.equal(await page.locator("#academyLessonGuide").count(),0);
   await page.locator("#basicLessonContinue").click();await title("#lessonPractice",/First predict the current/);await title("#lessonEvidence",/model shows 2 A/);await title("#lessonEvidence",/next lesson on Ohm.s law/);
   assert.equal(await page.locator("#lessonObjective").isVisible(),false);assert.ok(await page.locator("#lessonPanel .tip").isVisible());
   const lessonExpand=page.locator('[data-ik-expand="learningLessonDiagram"]');
   await lessonExpand.click();
   assert.equal(await page.locator("#learningLessonDiagram").getAttribute("role"),"dialog");
   await page.locator(".ik-expand-close").click();
   assert.equal(await lessonExpand.getAttribute("aria-expanded"),"false");
   // Visual evidence must track the lesson controls, including boundary states.
   await page.goto(origin+"/learning.html?lesson=ohms-law");
   await title("#lessonObjective",/What is Ohm.s law/);await title("#lessonObjective",/R = V ÷ I/);await page.locator("#basicLessonContinue").click();
   await page.locator("#lessonOhmsResistance").evaluate(el=>{el.value="6";el.dispatchEvent(new Event("input",{bubbles:true}))});
   await svgTitle("#ohmsVisualResistance",/^6 Ω$/);await svgTitle("#ohmsVisualCurrent",/^2\.00 A$/);assert.equal(await page.locator("#ohmsVisualPower").getAttribute("visibility"),"hidden");await page.goto(origin+"/learning.html?lesson=electrical-power");await title("#lessonObjective",/P = I² × R/);await title("#lessonObjective",/Total resistance is 6 Ω; current = 12 ÷ 6 = 2 A/);await title("#lessonObjective",/connection dissipates 2² × 2 = 8 W/);await page.locator("#basicLessonContinue").click();await page.locator("#lessonOhmsResistance").evaluate(el=>{el.value="6";el.dispatchEvent(new Event("input",{bubbles:true}))});await svgTitle("#ohmsVisualPower",/^24\.00 W$/);assert.equal(await page.locator("#ohmsVisualPower").getAttribute("visibility"),"visible");await title("#lessonPractice",/calculate current and power at 6 Ω, then at 12 Ω/);await svgTitle("#ohmsVisualCurrent",/^2\.00 A$/);await page.locator("#lessonOhmsResistance").evaluate(el=>{el.value="12";el.dispatchEvent(new Event("input",{bubbles:true}))});await svgTitle("#ohmsVisualCurrent",/^1\.00 A$/);await svgTitle("#ohmsVisualPower",/^12\.00 W$/);
   await page.goto(origin+"/learning.html?lesson=isolate");await page.locator("#basicLessonContinue").click();
   await page.locator("#shortIsolation").selectOption("b");await svgTitle("#shortIsolationState",/B isolated/);
   await page.locator("#shortIsolation").selectOption("a");await svgTitle("#shortIsolationState",/unintended path remains/);
   // The second check must advance from suspect branch to suspect section.
   await page.locator("#basicLessonContinue").click();await title("#electricalApplicationCheck legend",/upstream section still reads near zero to ground/);
   await page.locator('#electricalApplicationCheck [data-application-answer="1"]').click();await title("#electricalApplicationFeedback",/^Reconsider.*do not identify the exact damaged conductor/);
   await page.locator('#electricalApplicationCheck [data-application-answer="2"]').click();await title("#electricalApplicationFeedback",/^Supported.*isolated upstream section/);
   await page.goto(origin+"/learning.html?lesson=sensors");await page.locator("#basicLessonContinue").click();
   await page.locator("#sensorCondition").selectOption("signal");assert.equal(await page.locator("#evidenceLink1").getAttribute("d"),"M218 80H222M230 80H234");
   await page.locator("#sensorCondition").selectOption("normal");assert.equal(await page.locator("#evidenceLink1").getAttribute("d"),"M218 80H234");
   await page.goto(origin+"/learning.html?lesson=actuators");await page.locator("#basicLessonContinue").click();
   await page.locator("#actuatorCondition").selectOption("on");assert.equal(await page.locator("#evidenceReturn").getAttribute("stroke"),"#70c69a");
   await page.locator("#actuatorCondition").selectOption("open");assert.equal(await page.locator("#evidenceReturn").getAttribute("stroke"),"#91a9b6");
   await page.goto(origin+"/learning.html?lesson=schematics");await page.locator("#basicLessonContinue").click();
   await page.locator("#schematicCondition").selectOption("shared");assert.equal(await page.locator("#evidenceSharedFeed").getAttribute("d"),"M148 35H170V49M170 61V78");
   await page.locator("#schematicCondition").selectOption("branch");assert.equal(await page.locator("#evidenceBranchB").getAttribute("d"),"M170 78H210M224 78H255V110");assert.equal(await page.locator("#evidenceLoadA").getAttribute("stroke"),"#70c69a");
   await page.goto(origin+"/learning.html?lesson=current");await page.locator("#basicLessonContinue").click();
   await page.locator("#currentCondition").selectOption("both");assert.equal(await page.locator("#evidenceClamp").getAttribute("height"),"44");
   await page.locator("#currentCondition").selectOption("sleep");assert.equal(await page.locator("#evidenceClamp").getAttribute("height"),"20");
   await page.goto(origin+"/learning.html?lesson=pwm");await page.locator("#basicLessonContinue").click();
   for(const [n,width] of [[0,"0"],[5,"150"],[10,"300"]]){await page.locator("#lessonPwmHigh").evaluate((el,value)=>{el.value=String(value);el.dispatchEvent(new Event("input",{bubbles:true}))},n);assert.equal(await page.locator("#pwmHighWindow").getAttribute("width"),width);}
   // Assess changing period independently from the fixed-period practice model.
   await page.locator("#basicLessonContinue").click();await title("#lessonKnowledgeCheck h3",/period changes from 20 ms to 40 ms/);
   await page.locator('#lessonKnowledgeCheck [data-a="1"]').click();await title("#feedback",/^Not quite.*fixed high time does not mean fixed duty/i);
   await page.locator('#lessonKnowledgeCheck [data-a="0"]').click();await title("#feedback",/^Correct.*4 ÷ 40 = 10%/);
   await page.goto(origin+"/learning.html?lesson=electrical-case");await page.locator("#basicLessonContinue").click();
   assert.equal(await page.locator("#evidenceReturn").getAttribute("stroke"),"#91a9b6");
   await page.locator("#caseCondition").selectOption("measure");assert.equal(await page.locator("#evidenceReturn").getAttribute("stroke"),"#ffb34d");
   await page.locator("#caseCondition").selectOption("verify");assert.equal(await page.locator("#evidenceReturn").getAttribute("stroke"),"#70c69a");
   // Correcting one measured defect does not establish that the original complaint is resolved.
   await page.locator("#basicLessonContinue").click();await title("#electricalApplicationCheck legend",/lamp is still dim/i);
   await page.locator('#electricalApplicationCheck [data-application-answer="0"]').click();await title("#electricalApplicationFeedback",/^Reconsider.*does not verify operation/);
   await page.locator('#electricalApplicationCheck [data-application-answer="2"]').click();await title("#electricalApplicationFeedback",/^Supported.*12 − 8 = 4 V/);
   // Verify all electrical lessons share the focused three-stage interface.
   for(const id of ["ohms-law","electrical-power","parallel","protection","relay","voltage","resistance","drop","isolate","battery","starting","charging","sensors","actuators","schematics","current","pwm","electrical-case"]){
    await page.goto(origin+"/learning.html?lesson="+id);await title("#basicLessonStage",/Step 1 of 3 · Learn/);assert.equal(await page.locator("#lessonKnowledgeCheck").isVisible(),false);assert.equal(await page.locator("#lessonPanel .academy-inline-demo").isVisible(),false);await page.locator("#basicLessonContinue").click();assert.equal(await page.locator("#lessonPanel .academy-inline-demo").isVisible(),true);assert.equal(await page.locator("#lessonObjective").isVisible(),false);assert.ok(await page.locator("#lessonPanel .tip").isVisible(),id+" missing safety guidance");await page.locator("#basicLessonContinue").click();assert.equal(await page.locator("#lessonPanel .academy-inline-demo").isVisible(),false);assert.equal(await page.locator("#lessonKnowledgeCheck").isVisible(),true);assert.equal(await page.locator("#learningLessonDiagram").isVisible(),false);assert.equal(await page.locator("#lessonPanel .ik-learning-details").count(),0);
   }
   // A new calculation checks transfer, not recall of the worked 12 V example.
   await page.goto(origin+"/learning.html?lesson=ohms-law");
   await page.locator("#basicLessonContinue").click();await page.locator("#basicLessonContinue").click();
   await title("#lessonKnowledgeCheck h3",/24 V circuit has a total resistance of 6 Ω/);
   await page.locator('#lessonKnowledgeCheck [data-a="0"]').click();await title("#feedback",/^Not quite/);
   await page.locator('#lessonKnowledgeCheck [data-a="1"]').click();await title("#feedback",/^Correct.*24 ÷ 6 = 4 A/);
   await page.goto(origin+"/learning.html?lesson=basic");
   await page.goto(origin+"/learning.html?view=meter");
   const benchExpand=page.locator('[data-ik-expand="learningBenchSurface"]');
   await benchExpand.click();
   assert.equal(await page.locator("#learningBenchSurface").getAttribute("aria-modal"),"true");
   await page.locator("#selectRed").click();
   await benchPoint("load").click();
   await title("#benchRedPosition",/^Red: F$/);
   await page.locator(".ik-expand-close").click();
   await title("#benchRedPosition",/^Red: F$/);
   assert.equal(await benchExpand.getAttribute("aria-expanded"),"false");
   if(name==="mobile"){
    for(const trainer of ["manual-10-speed.html","amt-transmission.html"]){
     await page.goto(origin+"/"+trainer);
     await page.locator("#gear").selectOption("2");
     const expand=page.locator('[data-ik-expand="transmissionView"]');
     await expand.click();
     assert.equal(await page.locator("#transmissionView").getAttribute("aria-modal"),"true");
     assert.equal(await page.locator("#stage").count(),1);
     await page.locator("#gear").selectOption("3");
     await page.locator(".ik-expand-close").click();
     assert.equal(await page.locator("#gear").inputValue(),"3");
     await screen(trainer.replace(".html",""),"#stage");
     if(trainer==="amt-transmission.html"){
      await page.locator('#parts [data-part="control"]').click();
      assert.equal(await page.locator('#parts [aria-pressed="true"]').count(),1);
      assert.equal(await page.locator('#parts [data-part="control"]').getAttribute("aria-pressed"),"true");
      await title("#partTitle",/Transmission controller/);
      await screen("amt-selected-component","#stage");
     }
    }
   }
   // Diesel Arena: evidence, interpretation and repair verification gates.
   await page.goto(origin+"/academy-challenges.html");
   await page.getByRole("link",{name:/Diesel Engine Arena/}).click();
   assert.equal(await page.locator("#interpret").isVisible(),false);
   await page.locator("#pump").click();
   assert.equal(await page.locator("#restriction").isVisible(),false);
   await page.locator("#supply").click();
   await page.locator("#restriction").click();
   await page.locator("#wrong").click();
   assert.equal(await page.locator("#repair").isVisible(),false);
   await page.locator("#correct").click();
   await page.locator("#apply").click();
   assert.equal(await page.locator("#actual").innerText(),"85 bar");
   await page.locator("#retest").click();
   assert.equal(await page.locator("#actual").innerText(),"300 bar");
   assert.match(await page.locator("#result").innerText(),/Scenario verified/);
   await page.locator("#reset").click();
   await page.locator("#supply").waitFor();
   assert.equal(await page.locator("#verify").isVisible(),false);
   assert.equal(errors.length,0,errors.join("\n"));
   // Mobile password sign-in stays in the initiating browser and shares the
   // SDK-owned session. A secured mock models the auth server, never live accounts.
   if(name==="mobile"){
    const authPage=await context.newPage();
    const authFixture=`
    import {legacyAuthCallbackKind,bindLegacyAccountCallback} from "./workspace-auth.js";
    const owner={id:"fixture-auth-owner",email:"fixture@example.invalid"}, key="synthetic-auth-session", flag="synthetic-password-updated";
    const listeners=[];const onAuth=(event,value)=>listeners.forEach(fn=>fn(event,value));
    function session(){return localStorage.getItem(key)==="signed-in"?{user:owner}:null;}
    export const supabase={auth:{
     async getSession(){return {data:{session:session()},error:null};},
     onAuthStateChange(fn){listeners.push(fn);if(location.hash.includes("type=recovery")&&localStorage.getItem("synthetic-recovery-requested")==="yes"){localStorage.removeItem("synthetic-recovery-requested");localStorage.setItem(key,"signed-in");history.replaceState(null,"",location.pathname);queueMicrotask(()=>onAuth("PASSWORD_RECOVERY",session()));}return {data:{subscription:{unsubscribe(){}}}};},
     async signInWithOtp({email,options}){if(email!==owner.email||options.shouldCreateUser!==false||!options.emailRedirectTo.startsWith(location.origin+"/"))throw Error("Unexpected email request");return {error:null};},
     async resetPasswordForEmail(email,{redirectTo}){if(email!==owner.email||redirectTo!==new URL("./technical-library.html",location.href).href)return {error:{message:"Bad recovery redirect"}};if(localStorage.getItem("synthetic-email-limit")==="yes")return {error:{code:"over_email_send_rate_limit",status:429}};localStorage.setItem("synthetic-recovery-requested","yes");return {error:null};},
     async signInWithPassword({email,password}){const expected=localStorage.getItem(flag)==="yes"?"Fixture-new-password-456":"Fixture-original-password-123";if(email!==owner.email||password!==expected)return {data:{session:null},error:{message:"Invalid credentials"}};localStorage.setItem(key,"signed-in");onAuth?.("SIGNED_IN",session());return {data:{session:session()},error:null};},
     async updateUser({password}){if(!session()||password!=="Fixture-new-password-456")return {data:{user:null},error:{message:"Password update rejected"}};localStorage.setItem(flag,"yes");onAuth?.("USER_UPDATED",session());return {data:{user:owner},error:null};},
     async signOut({scope}={}){if(scope!=="local"&&scope!=="global")throw Error("Sign-out missing explicit scope");sessionStorage.setItem("synthetic-signout-scope",scope);localStorage.removeItem(key);onAuth?.("SIGNED_OUT",null);return {error:null};}
    },from(){if(!session())throw Error("Private query without session");const q={select(){return q;},eq(field,value){if(field==="owner_id"&&value!==owner.id)throw Error("Unexpected owner");return q;},order(){return q;},limit(){return q;},then(resolve,reject){return Promise.resolve({data:[],error:null}).then(resolve,reject);}};return q;},rpc:async()=>({data:[],error:null})};
    const kind=legacyAuthCallbackKind(location.href);if(kind)bindLegacyAccountCallback(supabase.auth,kind,location.href,url=>location.replace(url));
    `;
    await authPage.route("**/js/supabase-client.js",route=>route.fulfill({contentType:"text/javascript",body:authFixture}));
    await authPage.goto(origin+"/account.html");
    await authPage.locator("#email").fill("fixture@example.invalid");
    await authPage.locator("#sendSignInLink").click();assert.match(await authPage.locator("#authStatus").innerText(),/email app/);
    await authPage.locator("#accountPassword").fill("wrong-password");await authPage.locator("#signIn").click();
    assert.match(await authPage.locator("#authStatus").innerText(),/Sign-in unsuccessful/);
    assert.equal(await authPage.locator("#accountApp").isVisible(),false);
    await authPage.locator("#accountPassword").fill("Fixture-original-password-123");await authPage.locator("#signIn").click();
    await authPage.locator("#accountApp").waitFor({state:"visible"});
    assert.equal(await authPage.locator("#accountPassword").inputValue(),"");
    assert.equal(await authPage.locator("#accountIdentity").innerText(),"fixture@example.invalid");
    const visit=async(url)=>{await authPage.locator(".ik-site-trigger").click();await authPage.locator('.ik-site-link[href="./'+url+'"]').click();};
    for(const [route,app] of [["case-vault.html","#cloudActions"],["technical-library.html","#libraryApp"],["oem-specification-assistant.html","#app"]]){
     await visit(route);await authPage.locator(app).waitFor({state:"visible"});
     assert.equal(await authPage.locator("#signIn,#signOut,#passwordSettings,#cloudSignIn,#cloudSignOut").count(),0);
    }
    await authPage.reload();await authPage.locator("#app").waitFor({state:"visible"});
    await visit("account.html");await authPage.locator("#passwordSettings summary").click();
    await authPage.locator("#newAccountPassword").fill("Fixture-new-password-456");await authPage.locator("#confirmAccountPassword").fill("Fixture-new-password-456");
    await authPage.locator("#saveAccountPassword").click();assert.match(await authPage.locator("#passwordSetupStatus").innerText(),/Password set/);
    assert.equal(await authPage.locator("#newAccountPassword").inputValue(),"");
    await authPage.locator("#signOut").click();
    await authPage.locator("#authPanel").waitFor({state:"visible"});
    assert.equal(await authPage.evaluate(()=>sessionStorage.getItem("synthetic-signout-scope")),"local");
    await visit("oem-specification-assistant.html");await authPage.locator("#authPanel").waitFor({state:"visible"});assert.equal(await authPage.locator("#app").isVisible(),false);
    await authPage.locator("#authPanel a[href='./account.html']").click();
    await authPage.locator("#email").fill("fixture@example.invalid");await authPage.locator("#accountPassword").fill("Fixture-new-password-456");await authPage.locator("#signIn").click();
    await authPage.locator("#accountApp").waitFor({state:"visible"});
    await visit("technical-library.html");await authPage.locator("#libraryApp").waitFor({state:"visible"});
    await visit("account.html");await authPage.locator("#signOut").click();
    await authPage.locator("#email").fill("fixture@example.invalid");
    await authPage.evaluate(()=>localStorage.setItem("synthetic-email-limit","yes"));
    await authPage.locator("#forgotPassword").click();assert.match(await authPage.locator("#authStatus").innerText(),/Wait up to an hour/);
    assert.equal(await authPage.locator("#accountApp").isVisible(),false);
    await authPage.evaluate(()=>localStorage.removeItem("synthetic-email-limit"));
    await authPage.locator("#forgotPassword").click();assert.match(await authPage.locator("#authStatus").innerText(),/If the account is eligible/);
    assert.equal(await authPage.locator("#accountApp").isVisible(),false);
    await authPage.goto("about:blank");
    await authPage.goto(origin+"/technical-library.html#access_token=synthetic&refresh_token=synthetic&type=recovery");
    await authPage.waitForURL("**/account.html");
    await authPage.locator("#newAccountPassword").waitFor({state:"visible"});
    assert.equal(await authPage.locator("#passwordAccountEmail").inputValue(),"fixture@example.invalid");
    assert.ok(!authPage.url().includes("access_token"));
    await authPage.locator("#newAccountPassword").fill("Fixture-new-password-456");
    await authPage.locator("#confirmAccountPassword").fill("Fixture-new-password-456");
    await authPage.locator("#showNewPassword").check();
    assert.equal(await authPage.locator("#newAccountPassword").getAttribute("type"),"text");
    await authPage.locator("#saveAccountPassword").click();
    assert.match(await authPage.locator("#passwordSetupStatus").innerText(),/Password set/);
    assert.equal(await authPage.locator("#newAccountPassword").inputValue(),"");
    assert.equal(await authPage.locator("#newAccountPassword").getAttribute("type"),"password");
    authPage.once("dialog",dialog=>dialog.accept());
    await authPage.locator("#signOutAllDevices").click();
    await authPage.locator("#authPanel").waitFor({state:"visible"});
    assert.equal(await authPage.evaluate(()=>sessionStorage.getItem("synthetic-signout-scope")),"global");
    await authPage.close();
   }
   // Knowledge retrieval uses isolated synthetic records, never live account data.
   const knowledge=await context.newPage();
   await knowledge.route("**/js/supabase-client.js",route=>route.fulfill({contentType:"text/javascript",body:"function createClient(){return {auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{user:{id:\"fixture\",email:\"fixture@example.invalid\"}}},error:null})},from(){return {select(){return {eq(column,value){if(column!==\"owner_id\"||value!==\"fixture\")throw Error(\"Expected signed-in owner scope\");return this;},order:async()=>({data:[{id:\"fixture-manual\",owner_id:\"fixture\",title:\"Fixture service manual\",category:\"service_manual\",manufacturer:\"Mack\",original_name:\"manual.pdf\",size_bytes:1024,created_at:\"2026-01-01\",source_type:\"oem_service_info\"},{id:\"fixture-wiring\",owner_id:\"fixture\",title:\"Fixture wiring diagram\",category:\"wiring_diagram\",manufacturer:\"Volvo\",original_name:\"wiring.pdf\",size_bytes:1024,created_at:\"2026-01-02\"}],error:null})}}}}}}\nexport const supabase=createClient();"}));
   await knowledge.goto(origin+"/technical-library.html");
   await knowledge.locator("#libraryApp").waitFor({state:"visible"});
   const catalogCount=await knowledge.evaluate(async()=>(await import("./js/public-bulletin-catalog.js")).PUBLIC_BULLETIN_REFERENCES.length);
   assert.ok(catalogCount>=18,"Expected curated Mack/Volvo bulletin references");
   const totalLibraryItems=2+catalogCount;
   await knowledge.waitForFunction(total=>document.getElementById("docCount").textContent===total+" of "+total+" items",totalLibraryItems);
   assert.equal(await knowledge.locator("#documentList .doc").count(),totalLibraryItems);
   // Restore every category as a real, count-bearing, keyboard-accessible browse card.
   const categoryTypes=await knowledge.evaluate(async()=>(await import("./js/technical-library-categories.js")).types.map(type=>type[0]));
   const typeCards=knowledge.locator("#documentTypes button");
   assert.equal(await typeCards.count(),categoryTypes.length);
   assert.equal(await knowledge.locator("#filterCategory").count(),0,"The clickable cards replace the document category dropdown");
   assert.equal(await knowledge.locator("#filterSource select, #filterKind select").count(),0,"Collection and publication refinements must be buttons, not dropdowns");
   await knowledge.locator("#documentTypes.has-art").waitFor({state:"visible"});
   assert.equal(await knowledge.locator("#documentTypes .library-type-art").count(),categoryTypes.length);
   assert.match(await knowledge.locator("#documentTypes .library-type-icon").first().evaluate(el=>getComputedStyle(el).backgroundImage),/library-category-art\.webp/);
   assert.equal(await knowledge.locator("#publicationFilters").isVisible(),false,"Publication filters should stay out of the way outside bulletins");
   assert.ok(categoryTypes.length>=11,"All document categories should be represented as cards");
   const categoryCounts={"":totalLibraryItems,technical_bulletin:catalogCount,service_manual:1,wiring_diagram:1};
   for(const type of categoryTypes){
    const card=knowledge.locator('#documentTypes button[data-type="'+type+'"]');
    const expected=categoryCounts[type]||0;
    assert.equal(await card.locator("[data-count]").innerText(),String(expected));
    assert.equal(await card.locator("[data-count-label]").textContent(),expected===1?"doc":"docs");
    await card.click();
    assert.equal(await knowledge.locator("#resultsTitle").innerText(),await card.locator("strong").innerText());
    assert.equal(await card.getAttribute("aria-pressed"),"true");
    assert.equal(await knowledge.locator('#documentTypes button[aria-pressed="true"]').count(),1);
    assert.equal(await knowledge.locator("#documentList .doc").count(),expected);
   }
   const wiringCard=knowledge.locator('#documentTypes button[data-type="wiring_diagram"]');
   await wiringCard.focus();
   await wiringCard.press("Enter");
   assert.equal(await wiringCard.getAttribute("aria-pressed"),"true");
   const knowledgeViewport=knowledge.viewportSize();
   await knowledge.setViewportSize({width:390,height:844});
   assert.ok(await knowledge.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1&&[...document.querySelectorAll("#documentTypes button")].every(card=>card.scrollWidth<=card.clientWidth+1)),"Category cards must fit on narrow screens");
   assert.equal(await knowledge.locator("#documentTypes button").count(),categoryTypes.length);
   if(knowledgeViewport)await knowledge.setViewportSize(knowledgeViewport);
   await knowledge.locator('#documentTypes button[data-type=""]').click();
   assert.equal(await knowledge.locator("#documentList .doc").count(),totalLibraryItems);
   await knowledge.locator('#documentTypes button[data-type="technical_bulletin"]').click();
   assert.equal(await knowledge.locator('#documentTypes button[data-type="technical_bulletin"]').getAttribute("aria-pressed"),"true");
   assert.ok(await knowledge.locator("#publicationFilters").isVisible(),"Bulletins reveal the publication-type refinements");
   assert.equal(await knowledge.locator("#docCount").innerText(),catalogCount+" of "+totalLibraryItems+" items");
   const primerReference=knowledge.locator("#documentList .doc").filter({hasText:"CBR-2606-1"});
   assert.equal(await primerReference.count(),1);
   assert.ok(await primerReference.locator(".pill").isVisible(),"Curated reference classification must be visible");
   assert.match(await primerReference.locator(".pill").innerText(),/^Service bulletin$/i);
   assert.match(await primerReference.getByRole("link",{name:"Open Mack source ↗"}).innerText(),/Filing index/);
   await primerReference.locator("summary").click();
   assert.match(await primerReference.innerText(),/Confirm current revision and vehicle applicability/);
   assert.equal(await primerReference.getByRole("link",{name:"Open Mack source ↗"}).getAttribute("href"),"https://oemdtc.com/tsb/11040311/");
   assert.equal(await primerReference.getByRole("link",{name:"Open Volvo source ↗"}).getAttribute("href"),"https://oemdtc.com/tsb/11040297/");
   await knowledge.locator('#filterSource button[data-value="public"]').click();
   assert.equal(await knowledge.locator('#documentTypes button[data-type="service_manual"] [data-count]').textContent(),"0");
   assert.equal(await knowledge.locator('#documentTypes button[data-type="service_manual"] [data-count-label]').textContent(),"docs");
   assert.equal(await knowledge.locator("#docCount").innerText(),catalogCount+" of "+catalogCount+" items");
   assert.equal(await knowledge.locator("#documentTypes button").count(),categoryTypes.length);
   const kindCounts=await knowledge.evaluate(async()=>{const {PUBLIC_BULLETIN_REFERENCES:refs}=await import("./js/public-bulletin-catalog.js");return Object.fromEntries(["service","recall","software"].map(kind=>[kind,refs.filter(r=>r.documentKind===kind).length]));});
   for(const kind of ["service","recall","software"]){
    await knowledge.locator("#filterKind button[data-value="+kind+"]").click();
    assert.equal(await knowledge.locator("#filterKind button[data-value="+kind+"]").getAttribute("aria-pressed"),"true");
    assert.equal(await knowledge.locator("#docCount").innerText(),kindCounts[kind]+" of "+catalogCount+" items");
    assert.equal(await knowledge.locator("#documentList .doc[data-kind="+kind+"]").count(),kindCounts[kind]);
   }
   await knowledge.locator('#filterKind button[data-value="all"]').click();
   await knowledge.locator("#search").fill("P20E8-92");
   assert.match(await knowledge.locator("#documentList").innerText(),/GDC21-010/);
   assert.match(await knowledge.locator("#documentList").innerText(),/RD21-038/);
   assert.equal(await knowledge.locator("#documentList .doc").count(),2);
   assert.equal(await knowledge.locator("#documentList .doc").filter({hasText:"RD21-038"}).getByRole("link",{name:"Open Volvo source ↗"}).getAttribute("href"),"https://static.nhtsa.gov/odi/tsbs/2021/MC-10199739-0001.pdf");
   await knowledge.locator("#search").fill("");
   assert.doesNotMatch(await knowledge.locator("#documentList").innerText(),/Fixture (service manual|wiring diagram)/);
   const wheelReference=knowledge.locator("#documentList .doc").filter({hasText:"CBR-2585-3"});
   assert.equal(await wheelReference.count(),1);
   assert.equal(await wheelReference.getByRole("link",{name:"Open Volvo source ↗"}).getAttribute("href"),"https://static.nhtsa.gov/odi/tsbs/2026/MC-11035481-0001.pdf");
   assert.ok(await knowledge.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"Public bulletins must fit the viewport");
   await knowledge.locator('#filterSource button[data-value="private"]').click();
   assert.equal(await knowledge.locator('#documentTypes button[data-type="service_manual"] [data-count]').textContent(),"1");
   assert.equal(await knowledge.locator('#documentTypes button[data-type="service_manual"] [data-count-label]').textContent(),"doc");
   assert.equal(await knowledge.locator('#filterSource button[data-value="private"]').getAttribute("aria-pressed"),"true");
   assert.equal(await knowledge.locator("#publicationFilters").isVisible(),false);
   await knowledge.locator('#documentTypes button[data-type=""]').click();
   assert.equal(await knowledge.locator("#docCount").innerText(),"2 of 2 items");
   assert.match(await knowledge.locator("#documentList").innerText(),/Fixture service manual/);
   const manualCard=knowledge.locator("#documentList .doc").filter({hasText:"Fixture service manual"});
   assert.ok(await manualCard.getByRole("button",{name:"Open original"}).isVisible());
   assert.equal(await manualCard.getByRole("button",{name:"Delete",exact:true}).isVisible(),false);
   await manualCard.getByText("Document tools",{exact:true}).click();
   assert.ok(await manualCard.getByRole("button",{name:"Delete",exact:true}).isVisible());
   await knowledge.locator('#filterSource button[data-value="all"]').click();
   await knowledge.locator('#documentTypes button[data-type="technical_bulletin"]').click();
   assert.equal(await primerReference.locator("button").count(),0,"Curated source links must not expose private document actions");
   const equipmentFilters=knowledge.locator("summary").filter({hasText:"Equipment and document filters"});
   assert.equal(await knowledge.locator("#filterReference").isVisible(),false);
   await equipmentFilters.click();
   assert.ok(await knowledge.locator("#filterReference").isVisible(),"Open equipment filters before entering a document number");
   await knowledge.locator("#filterReference").fill("CBR-2606-1");
   assert.equal(await knowledge.locator("#docCount").innerText(),"1 of "+totalLibraryItems+" items");
   await knowledge.locator("#filterReference").fill("");
   assert.equal(await knowledge.locator("#docCount").innerText(),catalogCount+" of "+totalLibraryItems+" items");
   await equipmentFilters.click();
   assert.equal(await knowledge.locator("#documentUpload").evaluate(el=>el.open),false);
   assert.ok(await knowledge.locator("#search").isVisible());
   assert.equal(await knowledge.locator("#uploadForm").isVisible(),false);
   await knowledge.locator('#documentTypes button[data-type="wiring_diagram"]').click();
   assert.equal(await knowledge.locator("#docCount").innerText(),"1 of "+totalLibraryItems+" items");
   assert.match(await knowledge.locator("#documentList").innerText(),/Fixture wiring diagram/);
   await knowledge.locator("#documentUpload summary").click();
   assert.ok(await knowledge.locator("#uploadForm").isVisible());
   await knowledge.locator("#docTitle").fill("Unsaved fixture");
   await knowledge.locator("#documentUpload summary").click();
   await knowledge.locator("#documentUpload summary").click();
   assert.equal(await knowledge.locator("#docTitle").inputValue(),"Unsaved fixture");
   await knowledge.addInitScript(()=>{if(location.pathname.endsWith("/case-vault.html")){
    const native=Storage.prototype.getItem;
    Storage.prototype.getItem=function(key){if(key==="ironknuckle.sessions.v1")return JSON.stringify([{id:"fixture-a",workflowId:"crank_no_start",vehicle:{},entries:{},complaint:"Older repair",status:"completed",updatedAt:"2026-01-01T00:00:00Z"},{id:"fixture-b",workflowId:"crank_no_start",vehicle:{},entries:{},complaint:"Newer repair",verification:"verified",updatedAt:"2026-02-01T00:00:00Z"}]);if(key==="ironknuckle.wiringhound.cases.v2")return JSON.stringify([{id:"fixture-c",workflowId:"j1939_network",vehicle:{},entries:{},complaint:"Network follow-up",status:"finished-early"}]);return native.call(this,key)};
   }});
   await knowledge.goto(origin+"/case-vault.html");
   assert.equal(await knowledge.locator("#localCount").innerText(),"3 / 3 cases");
   assert.match(await knowledge.locator("#localCases .case-card").first().innerText(),/Newer repair/);
   await knowledge.locator("#localSource").selectOption("WiringHound");
   assert.equal(await knowledge.locator("#localCount").innerText(),"1 / 3 cases");
   assert.match(await knowledge.locator("#localCases").innerText(),/Not recorded/);
   await knowledge.locator("#localStatus").selectOption("verified");
   assert.equal(await knowledge.locator("#localCount").innerText(),"0 / 3 cases");
   await knowledge.locator("#clearLocalFilters").click();
   await knowledge.locator("#localStatus").selectOption("verified");
   assert.match(await knowledge.locator("#localCases").innerText(),/Recorded verified/i);
   assert.equal(await knowledge.locator("#localCount").innerText(),"1 / 3 cases");
   await knowledge.close();
   // Reviewed-reference panel uses the same shared module as DCC/WiringHound.
   const reviewPage=await context.newPage();
   const reviewStub=`const owner="fixture-owner", doc={id:"fixture-bulletin",owner_id:owner,title:"Fixture reviewed bulletin",manufacturer:"Mack",model:"Anthem",model_year:"2022",category:"technical_bulletin",source_type:"oem_bulletin",revision:"A"};
   const approved={owner_id:owner,document_id:doc.id,review_status:"approved",reviewed_at:"2026-01-01",extracted_data:{reviewStatus:"approved",document:{manufacturer:"Mack",model:"Anthem",revision:"A",bulletinNumber:"Fixture TSB"},faultCodes:["P016F00"],procedureSteps:[{text:"PRIVATE PROCEDURE MUST NOT RENDER"}]}};
   let onAuth;
   export const supabase={auth:{getSession:async()=>({data:{session:{user:{id:owner}}},error:null}),onAuthStateChange(fn){onAuth=fn;}},from(table){const q={select(){return q;},eq(k,v){if(k==="owner_id"&&v!==owner)throw Error("Incorrect owner scope");if(k==="review_status"&&v!=="approved")throw Error("Incorrect approval scope");return q;},order(){return q;},limit(){return Promise.resolve({data:[approved,{...approved,owner_id:"other"}],error:null});},in(){return Promise.resolve({data:[doc],error:null});}};return q;}};
   export function simulateSignOut(){onAuth?.("SIGNED_OUT",null);}`;
   await reviewPage.route("**/js/supabase-client.js",route=>route.fulfill({contentType:"text/javascript",body:reviewStub}));
   await reviewPage.goto(origin+"/index.html");
   await reviewPage.evaluate(async()=>{const {mountReviewedBulletins}=await import("./js/shared-bulletin-research.js");const panel=document.createElement("div");panel.id="fixtureReviewed";document.body.append(panel);mountReviewedBulletins(panel,{make:"Mack",model:"Anthem",year:"2022"},"P016F-00");});
   await reviewPage.locator("#fixtureReviewed").getByText("Fixture reviewed bulletin",{exact:true}).waitFor({state:"visible"});
   assert.match(await reviewPage.locator("#fixtureReviewed").innerText(),/applicability remain unconfirmed/);
   assert.doesNotMatch(await reviewPage.locator("#fixtureReviewed").innerText(),/PRIVATE PROCEDURE/);
   assert.equal(await reviewPage.locator("#fixtureReviewed").getByRole("link",{name:/Review original in Technical Library/}).getAttribute("href"),"./technical-library.html?document=fixture-bulletin");
   const curatedPanel=reviewPage.locator("#fixtureReviewed .case-card").filter({hasText:"CBR-2606-1"});
   assert.equal(await curatedPanel.count(),1);
   assert.match(await reviewPage.locator("#fixtureReviewed").innerText(),/Source-referenced only/);
   assert.match(await curatedPanel.getByRole("link",{name:/Technical Library/}).getAttribute("href"),/reference=CBR-2606-1/);
   const publicLibraryHref=await curatedPanel.getByRole("link",{name:/Technical Library/}).getAttribute("href");
   const publicSourceHref=await curatedPanel.getByRole("link",{name:/Source/}).getAttribute("href");
   assert.ok(publicSourceHref,"Public bulletin must link to its source");
   await reviewPage.evaluate(async()=>{const {simulateSignOut}=await import("./js/supabase-client.js");simulateSignOut();});
   const signedOutPanel=reviewPage.locator("#fixtureReviewed");
   assert.match(await signedOutPanel.innerText(),/Private bulletin references cleared after account change/);
   assert.doesNotMatch(await signedOutPanel.innerHTML(),/Fixture reviewed bulletin|Fixture TSB|fixture-bulletin|PRIVATE PROCEDURE|Reviewed private references/,"Sign-out must remove private record content and links");
   assert.equal(await signedOutPanel.getByRole("link",{name:/Review original in Technical Library/}).count(),0);
   assert.equal(await signedOutPanel.locator(".case-card").count(),1,"Only the public reference remains");
   assert.equal(await curatedPanel.count(),1,"Public source evidence survives sign-out");
   assert.match(await signedOutPanel.innerText(),/Source-referenced only/);
   assert.equal(await curatedPanel.getByRole("link",{name:/Technical Library/}).getAttribute("href"),publicLibraryHref);
   assert.equal(await curatedPanel.getByRole("link",{name:/Source/}).getAttribute("href"),publicSourceHref);
   await reviewPage.close();

   // VIN lookup populates the existing editable truck model in the primary
   // vehicle form, without expanding transmission details or retaining the VIN.
   const vinContext=await browser.newContext({viewport,isMobile:name==="mobile",hasTouch:name==="mobile"});
   try{
    let decodedModel="LR";
    const syntheticVin="1M2TESTA0KM123456";
    await vinContext.route("**/*",route=>{
     const url=new URL(route.request().url());
     if(url.hostname==="vpic.nhtsa.dot.gov"&&url.pathname.startsWith("/api/vehicles/DecodeVinValues/")){
      assert.ok(url.pathname.endsWith("/"+syntheticVin));
      return route.fulfill({contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:JSON.stringify({Results:[{ErrorCode:"0",ModelYear:"2019",Make:"MACK",Model:decodedModel,EngineManufacturer:"MACK",EngineModel:"MP7"}]})});
     }
     if(url.origin!==origin)return route.abort();
     if(url.pathname==="/js/supabase-client.js")return route.fulfill({contentType:"text/javascript",body:stub});
     return route.continue();
    });
    const vinPage=await vinContext.newPage(),vinErrors=[];
    vinPage.on("pageerror",error=>vinErrors.push(error.message));
    for(const [path,prefix] of [["diagnostics.html","dcc"],["wiringhound.html","wh"]]){
     for(const model of ["LR",""]){
      decodedModel=model;
      await vinPage.goto(origin+"/"+path);
      await vinPage.locator("#ikDecodeVin").waitFor({state:"visible"});
      assert.equal(await vinPage.locator("#"+prefix+"Vehicle .ik-intake-optional").evaluate(el=>el.open),false);
      assert.equal(await vinPage.locator("#model").count(),1);
      assert.ok(await vinPage.locator("#model").isVisible());
      assert.ok(await vinPage.locator("#model").isEditable());
      await vinPage.locator("#ikFullVin").fill(syntheticVin);
      await vinPage.locator("#ikDecodeVin").click();
      await vinPage.waitForFunction(()=>document.querySelector("#ikVinStatus")?.textContent.startsWith("VIN decoded:"));
      assert.equal(await vinPage.locator("#year").inputValue(),"2019");
      assert.equal(await vinPage.locator("#make").inputValue(),"MACK");
      assert.equal(await vinPage.locator("#model").inputValue(),model);
      assert.equal(await vinPage.locator("#engine").inputValue(),"MP7");
      assert.equal(await vinPage.locator("#ikFullVin").inputValue(),"");
      assert.equal(await vinPage.locator("#vin").inputValue(),syntheticVin.slice(-6));
      assert.match(await vinPage.locator("#ikVinStatus").innerText(),model?/2019 MACK LR/:/Truck model not returned by lookup/);
      assert.equal(await vinPage.locator("#"+prefix+"Vehicle .ik-intake-optional").evaluate(el=>el.open),false);
      await vinPage.locator("#model").fill("LR64");
      await vinPage.locator("#"+prefix+"Vehicle ."+prefix+"-continue").click();
      assert.match(await vinPage.locator("#"+prefix+"VehicleRecap").innerText(),/2019 MACK LR64 MP7/);
      await vinPage.locator("."+prefix+"-back").click();
      assert.equal(await vinPage.locator("#model").inputValue(),"LR64");
      assert.equal(await vinPage.evaluate(vin=>Object.values(localStorage).some(value=>value.includes(vin))||Object.values(sessionStorage).some(value=>value.includes(vin)),syntheticVin),false);
     }
    }
    assert.deepEqual(vinErrors,[],"VIN lookup must render without errors");
   }finally{await vinContext.close();}

   // A damaged evidence row or unknown workflow must not crash history or be opened.
   const records=[{id:"safe-case",product:"IronKnuckle WiringHound",workflowId:"starting_system",complaint:"Stored starting test",entries:{},vehicle:{},status:"in-progress",currentStep:0},{id:"future-case",workflowId:"unsupported",complaint:"Unsupported workflow"},{id:"damaged-case",workflowId:"starting_system",complaint:"Damaged evidence",entries:{broken:null},verification:"verified"},null];
   const recoveryContext=await browser.newContext({viewport,storageState:{cookies:[],origins:[{origin,localStorage:[{name:"ironknuckle.wiringhound.cases.v2",value:JSON.stringify(records)}]}]}});
   await recoveryContext.route("**/*",route=>{const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();if(url.pathname==="/js/supabase-client.js")return route.fulfill({contentType:"text/javascript",body:stub});return route.continue();});
   const recovery=await recoveryContext.newPage(),recoveryErrors=[];
   recovery.on("pageerror",error=>recoveryErrors.push(error.message));
   await recovery.goto(origin+"/wiringhound.html");
   assert.deepEqual(await recovery.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.wiringhound.cases.v2"))),records,"Recovery fixture must exist before evaluating the UI");
   assert.deepEqual(recoveryErrors,[],"Recovery workspace failed to initialize");
   await recovery.locator("#localCaseWarning").waitFor({state:"visible"});
   assert.match(await recovery.locator("#localCaseWarning").innerText(),/3 stored record/);
   assert.equal(await recovery.locator("#similarPanel").isVisible(),false);
   assert.match(await recovery.locator("#resumeDetails").innerText(),/Stored starting test/);
   await recovery.locator("#resumeLast").click();
   assert.equal(await recovery.locator("#resumePanel").isVisible(),false);
   assert.deepEqual(await recovery.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.wiringhound.cases.v2"))),records);
   await recovery.goto(origin+"/case-vault.html");
   const damaged=recovery.locator("#localCases .case-card").filter({hasText:"Damaged evidence"});
   await damaged.waitFor();
   assert.match(await damaged.innerText(),/Needs record review/i);
   assert.equal(await damaged.getByRole("link",{name:"Open workspace"}).count(),0);
   assert.deepEqual(await recovery.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.wiringhound.cases.v2"))),records);
   assert.deepEqual(recoveryErrors,[],"Recovery pages must render without errors");

   // DCC must preserve held records even when a valid backup is imported.
   const dccRecords=[{id:"valid-dcc",workflowId:"crank_no_start",workflowVersion:2,vehicle:{make:"Mack"},entries:{},complaint:"Stored DCC case",status:"in-progress",currentStep:0},{id:"unsupported-dcc",workflowId:"unknown",vehicle:{},entries:{}},{id:"broken-dcc",workflowId:"crank_no_start",vehicle:{},entries:{bad:null}},null];
   await recovery.evaluate(records=>localStorage.setItem("ironknuckle.sessions.v1",JSON.stringify(records)),dccRecords);
   await recovery.goto(origin+"/diagnostics.html");
   await recovery.locator("#dccLocalCaseWarning").waitFor({state:"visible"});
   assert.match(await recovery.locator("#dccLocalCaseWarning").innerText(),/3 stored record/);
   assert.match(await recovery.locator("#resumeDetails").innerText(),/Stored DCC case/);
   await recovery.locator(".ik-case-tools > summary").click();
   assert.equal(await recovery.locator(".ik-case-tools").evaluate(el=>el.open),false);
   assert.equal(await recovery.locator("#resumeLast").isVisible(),true);
   assert.equal(await recovery.locator("#resumeLast").isEnabled(),true);
   assert.equal(await recovery.locator("#similarCases").isVisible(),false);
   assert.deepEqual(await recovery.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1"))),dccRecords);
   recovery.on("dialog",dialog=>dialog.accept());
   const imported={...dccRecords[0],id:"imported-dcc",complaint:"Imported valid DCC case"};
   await recovery.goto(origin+"/case-vault.html");
   await recovery.locator("#localSource").selectOption("DCC");
   await recovery.locator("#localImportFile").setInputFiles({name:"fixture.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({sessions:[imported]}))});
   await recovery.waitForFunction(()=>document.querySelectorAll("#localCases .case-card").length===4);
   const retained=await recovery.evaluate(()=>JSON.parse(localStorage.getItem("ironknuckle.sessions.v1")));
   assert.deepEqual(retained,[...dccRecords,imported]);
   assert.deepEqual(recoveryErrors,[],"DCC must remain usable with held records");
   // Resume and references must not open unrelated cases or replace an active hunt.
   await recovery.evaluate(()=>{
    const record={product:"IronKnuckle WiringHound",workflowId:"starting_system",vehicle:{make:"Mack",model:"Anthem"},complaint:"Engine does not crank",entries:{baseline:{faultCodes:[{code:"SPN 168 FMI 0"}]}}};
    localStorage.setItem("ironknuckle.wiringhound.cases.v2",JSON.stringify([
     {...record,id:"resume-fixture",status:"in-progress",currentStep:2,updatedAt:"2026-12-25"},
     {...record,id:"match-fixture",status:"completed",verification:"verified",currentStep:0,rootCause:"Open cable",repairPerformed:"Repaired cable",updatedAt:"2026-12-26"}
    ]));
   });
   await recovery.goto(origin+"/wiringhound.html");
   assert.equal(await recovery.locator("#similarPanel").isVisible(),false);
   await recovery.locator("#resumeLast").waitFor({state:"visible"});
   assert.match(await recovery.locator("#resumeDetails").innerText(),/Stage 3/);
   await recovery.locator("#resumeLast").click();
   await recovery.locator("#similarPanel").waitFor({state:"visible"});
   assert.match(await recovery.locator("#similarCases").innerText(),/Repaired cable/);
   const reference=recovery.locator("#similarCases a").first();
   assert.equal(await reference.getAttribute("target"),"_blank");
   const [referenceTab]=await Promise.all([recoveryContext.waitForEvent("page"),reference.click()]);
   await referenceTab.locator("#localCases .case-card").waitFor({state:"visible"});
   assert.match(await referenceTab.locator("#localCases").innerText(),/Repaired cable/);
   assert.equal(await recovery.locator("#resumePanel").isVisible(),false);
   await referenceTab.close();
   assert.deepEqual(recoveryErrors,[],"Case reference must not replace the active workspace");


   // A draft from the signed-in private vault is resumable even on a new browser.
   // A newer terminal copy supersedes the same older unfinished local record.
   const cloudDraft={...dccRecords[0],id:"cloud-resume-fixture",complaint:"Private cloud DCC resume fixture",currentStep:1,updatedAt:"2026-12-27T10:00:00Z"};
   const cloudWh={...records[0],id:"cloud-wh-fixture",complaint:"Private cloud electrical resume fixture",currentStep:1,updatedAt:"2026-12-27T10:00:00Z"};
   await recovery.evaluate(()=>{localStorage.removeItem("ironknuckle.sessions.v1");localStorage.removeItem("ironknuckle.wiringhound.cases.v2");});
   const cloudMock='const user={id:"fixture-resume-owner"};const rows='+JSON.stringify([{id:"dcc-cloud",raw_case:cloudDraft},{id:"wh-cloud",raw_case:cloudWh}])+';export const supabase={auth:{getSession:async()=>({data:{session:{user}},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from(table){const q={select(){return q},eq(){return q},order(){return q},then(a,b){return Promise.resolve({data:table==="diagnostic_cases"?rows:[],error:null}).then(a,b)}};return q},rpc:async()=>({data:[],error:null})};export const SUPABASE_URL="https://example.invalid";export const SUPABASE_PUBLISHABLE_KEY="test";';
   await recovery.route("**/js/supabase-client.js",route=>route.fulfill({contentType:"text/javascript",body:cloudMock}));
   for(const [route,complaint,id] of [["diagnostics.html",cloudDraft.complaint,cloudDraft.id],["wiringhound.html",cloudWh.complaint,cloudWh.id]]){
    await recovery.goto(origin+"/"+route);
    await recovery.getByText(complaint+" · Stage 2 · private vault",{exact:true}).waitFor({state:"visible"});
    await recovery.locator("#resumeLast").click();
    assert.equal(await recovery.locator("body").getAttribute("data-ik-case-id"),id);
    assert.equal(await recovery.locator("#resumePanel").isVisible(),false);
   }
   assert.equal(await recovery.evaluate(()=>localStorage.getItem("ironknuckle.sessions.v1")),null,"Opening a cloud draft should not overwrite local history");
   assert.equal(await recovery.evaluate(()=>localStorage.getItem("ironknuckle.wiringhound.cases.v2")),null);
   assert.deepEqual(recoveryErrors,[]);
   await recoveryContext.close();

   console.log("PASS "+name+" DCC branching, blank-result hold, intake and saved handoffs, active workflow isolation, sensor retest, verification guard and multi-fault evidence isolation");
  }catch(error){await page.screenshot({path:"browser-evidence/"+name+"-failure.png",fullPage:true});throw error;}
  finally{await context.close();}
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}

