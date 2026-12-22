import assert from "node:assert/strict";
import {bindWorkspaceSignIn,bindPasswordSetup} from "../js/workspace-auth.js";
const input=value=>({value,validity:{valid:true},disabled:false,focus(){this.focused=true;},addEventListener(event,fn){this[event]=fn;}});
const emailInput=input(""),passwordInput=input(""),signInButton=input(""),linkButton=input("");
const newPass=input(""),confirmPass=input(""),saveButton=input("");
const events=[],messages=[];
let owner=null,validSession=false,linkError=null,updateError=null,waitLink=null;
const auth={
 async signInWithOtp(args){events.push(["link",args]);if(waitLink)await waitLink;if(linkError)throw linkError;return {error:null};},
 async signInWithPassword(args){events.push(["signin",args]);return {data:{session:validSession?{user:{id:"synthetic-owner"}}:null},error:validSession?null:Error("Invalid")};},
 async updateUser(args){events.push(["update",args]);return {data:{user:{id:"synthetic-owner"}},error:updateError};}
};
const report=(message,kind)=>messages.push([message,kind]),redirectTo="https://example.invalid/technical-library.html";
const signIn=bindWorkspaceSignIn({auth,emailInput,passwordInput,signInButton,linkButton,report,redirectTo});
const setup=bindPasswordSetup({auth,currentUser:()=>owner,passwordInput:newPass,confirmInput:confirmPass,saveButton,report});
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
linkError=Error("Rate limit reached");await signIn.requestLink();assert.equal(messages.at(-1)[1],"bad");assert.equal(linkButton.disabled,false);
linkError=null;let finish;waitLink=new Promise(resolve=>finish=resolve);const pending=signIn.requestLink();const n=events.length;
await signIn.requestLink();await signIn.signIn();assert.equal(events.length,n);assert.equal(passwordInput.disabled,true);
finish();await pending;assert.equal(passwordInput.disabled,false);
console.log("SHARED WORKSPACE SIGN-IN AND PASSWORD SETUP REGRESSIONS PASSED");
