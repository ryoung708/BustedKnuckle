import assert from "node:assert/strict";
import {bindWorkspaceSignIn,bindPasswordSetup,showPasswordRecovery,bindGlobalSignOut} from "../js/workspace-auth.js";
const input=value=>({value,validity:{valid:true},disabled:false,focus(){this.focused=true;},addEventListener(event,fn){this[event]=fn;}});
const emailInput=input(""),passwordInput=input(""),signInButton=input(""),linkButton=input(""),recoveryButton=input("");
const newPass=input(""),confirmPass=input(""),saveButton=input(""),form=input(""),revealInput=input("");
const events=[],messages=[];
let owner=null,validSession=false,linkError=null,updateError=null,waitLink=null,recoveryError=null,waitRecovery=null,confirmGlobal=false;
const auth={
 async signInWithOtp(args){events.push(["link",args]);if(waitLink)await waitLink;if(linkError)throw linkError;return {error:null};},
 async resetPasswordForEmail(email,options){events.push(["recover",email,options]);if(waitRecovery)await waitRecovery;return {error:recoveryError};},
 async signOut(options){events.push(["signout",options]);return {error:null};},
 async signInWithPassword(args){events.push(["signin",args]);return {data:{session:validSession?{user:{id:"synthetic-owner"}}:null},error:validSession?null:Error("Invalid")};},
 async updateUser(args){events.push(["update",args]);return {data:{user:{id:"synthetic-owner"}},error:updateError};}
};
const report=(message,kind)=>messages.push([message,kind]),redirectTo="https://example.invalid/technical-library.html";
const signIn=bindWorkspaceSignIn({auth,emailInput,passwordInput,signInButton,linkButton,recoveryButton,report,redirectTo});
const setup=bindPasswordSetup({auth,currentUser:()=>owner,passwordInput:newPass,confirmInput:confirmPass,saveButton,form,revealInput,report});
await signIn.requestLink();assert.equal(events.length,0);assert.equal(messages.at(-1)[1],"bad");
emailInput.value="fixture@example.invalid";await signIn.requestLink();
assert.deepEqual(events.at(-1),["link",{email:emailInput.value,options:{shouldCreateUser:false,emailRedirectTo:redirectTo}}]);
assert.equal(messages.at(-1)[1],"good");
await signIn.signIn();assert.equal(events.length,1);
passwordInput.value="Fixture-password-123";await signIn.signIn();assert.equal(messages.at(-1)[1],"bad");assert.equal(passwordInput.value,"");
passwordInput.value="Fixture-password-123";validSession=true;await signIn.signIn();assert.equal(messages.at(-1)[1],"good");assert.equal(passwordInput.value,"");
assert.deepEqual(events.at(-1),["signin",{email:emailInput.value,password:"Fixture-password-123"}]);
newPass.value=confirmPass.value="Fixture-password-456";await setup.save();assert.equal(messages.at(-1)[1],"bad");assert.equal(events.at(-1)[0],"signin");
owner={id:"synthetic-owner"};newPass.value="short";confirmPass.value="short";await setup.save();assert.equal(events.at(-1)[0],"signin");
newPass.value="Fixture-password-456";confirmPass.value="different-password-789";await setup.save();assert.equal(events.at(-1)[0],"signin");
confirmPass.value=newPass.value;updateError=Error("Requires fresh authentication");await setup.save();assert.equal(messages.at(-1)[1],"bad");assert.equal(newPass.value,"");
updateError=null;newPass.value=confirmPass.value="Fixture-password-456";await setup.save();assert.equal(messages.at(-1)[1],"good");assert.equal(newPass.value,"");assert.equal(confirmPass.value,"");
assert.deepEqual(events.at(-1),["update",{password:"Fixture-password-456"}]);
linkError=Error("Rate limit reached");await signIn.requestLink();assert.equal(messages.at(-1)[1],"bad");assert.equal(linkButton.disabled,false);assert.match(messages.at(-1)[0],/Wait up to an hour/);
linkError=null;let finish;waitLink=new Promise(resolve=>finish=resolve);const pending=signIn.requestLink();const n=events.length;
await signIn.requestLink();await signIn.requestRecovery();await signIn.signIn();assert.equal(events.length,n);assert.equal(passwordInput.disabled,true);
finish();await pending;assert.equal(passwordInput.disabled,false);
console.log("SHARED WORKSPACE SIGN-IN AND PASSWORD SETUP REGRESSIONS PASSED");

const recoveryPanel={open:false};
assert.equal(showPasswordRecovery({event:"SIGNED_IN",user:owner,panel:recoveryPanel,report}),false);
assert.equal(showPasswordRecovery({event:"PASSWORD_RECOVERY",user:null,panel:recoveryPanel,report}),false);
assert.equal(recoveryPanel.open,false);
assert.equal(showPasswordRecovery({event:"PASSWORD_RECOVERY",user:owner,panel:recoveryPanel,report}),true);
assert.equal(recoveryPanel.open,true);assert.match(messages.at(-1)[0],/Recovery link verified/);
emailInput.value="";await signIn.requestRecovery();assert.equal(messages.at(-1)[1],"bad");
emailInput.value="fixture@example.invalid";await signIn.requestRecovery();
assert.deepEqual(events.at(-1),["recover",emailInput.value,{redirectTo}]);assert.match(messages.at(-1)[0],/If the account is eligible/);
recoveryError={code:"over_email_send_rate_limit",status:429};await signIn.requestRecovery();assert.match(messages.at(-1)[0],/Wait up to an hour/);assert.equal(recoveryButton.disabled,false);
recoveryError={code:"user_not_found"};await signIn.requestRecovery();assert.equal(messages.at(-1)[1],"good");
recoveryError=null;let finishRecovery;waitRecovery=new Promise(resolve=>finishRecovery=resolve);
const pendingRecovery=signIn.requestRecovery();const recoveryCount=events.length;
await signIn.requestRecovery();await signIn.requestLink();await signIn.signIn();assert.equal(events.length,recoveryCount);assert.equal(recoveryButton.disabled,true);
finishRecovery();await pendingRecovery;assert.equal(recoveryButton.disabled,false);
revealInput.checked=true;revealInput.change();assert.equal(newPass.type,"text");assert.equal(confirmPass.type,"text");setup.clear();assert.equal(newPass.type,"password");assert.equal(revealInput.checked,false);
const globalButton=input("");bindGlobalSignOut({auth,button:globalButton,confirmAction:()=>confirmGlobal,report});
const beforeGlobal=events.length;await globalButton.click();assert.equal(events.length,beforeGlobal);
confirmGlobal=true;await globalButton.click();assert.deepEqual(events.at(-1),["signout",{scope:"global"}]);
console.log("PASSWORD RECOVERY, RATE LIMIT, RECOVERY EVENT AND EXPLICIT GLOBAL SIGN-OUT REGRESSIONS PASSED");

const {legacyAuthCallbackKind,bindLegacyAccountCallback}=await import("../js/workspace-auth.js");
const legacy="https://example.invalid/project/technical-library.html#access_token=synthetic&refresh_token=synthetic&type=recovery";
assert.equal(legacyAuthCallbackKind(legacy),"recovery");
assert.equal(legacyAuthCallbackKind("https://example.invalid/project/case-vault.html?code=synthetic"),"session");
assert.equal(legacyAuthCallbackKind("https://example.invalid/project/technical-library.html?category=bulletin"),"");
assert.equal(legacyAuthCallbackKind("https://example.invalid/project/account.html#access_token=synthetic"),"");
let callback,redirects=[];
bindLegacyAccountCallback({onAuthStateChange(fn){callback=fn;}},"recovery",legacy,url=>redirects.push(url));
callback("PASSWORD_RECOVERY",null);assert.equal(redirects.length,0);
callback("PASSWORD_RECOVERY",{user:owner});callback("SIGNED_IN",{user:owner});
assert.deepEqual(redirects,["https://example.invalid/project/account.html#password"]);
assert.doesNotMatch(redirects[0],/synthetic|access_token|refresh_token/);
console.log("LEGACY CALLBACK ROUTING PASSED");
