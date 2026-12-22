import assert from "node:assert/strict";
import {bindEmailCodeSignIn} from "../js/email-code-sign-in.js";
const input=value=>({value,validity:{valid:true},disabled:false,focus(){this.focused=true;},addEventListener(event,fn){this[event]=fn;}});
const emailInput=input(""),codeInput=input(""),sendButton=input(""),verifyButton=input("");
const events=[],messages=[];
let otpError=null,verifyError=null,verifiedSession=true,waitSend=null;
const auth={
 async signInWithOtp(args){events.push(["send",args]);if(waitSend)await waitSend;if(otpError)throw otpError;return {error:null};},
 async verifyOtp(args){events.push(["verify",args]);return {data:{session:verifiedSession?{user:{id:"synthetic-owner"}}:null},error:verifyError};}
};
const redirectTo="https://example.invalid/technical-library.html";
const flow=bindEmailCodeSignIn({auth,emailInput,codeInput,sendButton,verifyButton,redirectTo,report:(message,kind)=>messages.push([message,kind])});
await flow.request();assert.equal(events.length,0);assert.equal(messages.at(-1)[1],"bad");
emailInput.value="fixture@example.invalid";await flow.request();
assert.deepEqual(events.at(-1),["send",{email:emailInput.value,options:{shouldCreateUser:false,emailRedirectTo:redirectTo}}]);
assert.equal(messages.at(-1)[1],"good");
codeInput.value="135abc";await flow.verify();assert.equal(events.length,1);assert.equal(messages.at(-1)[1],"bad");
codeInput.value="012345";verifyError=Error("Code expired");await flow.verify();
assert.deepEqual(events.at(-1),["verify",{email:emailInput.value,token:"012345",type:"email"}]);
assert.equal(messages.at(-1)[1],"bad");assert.equal(verifyButton.disabled,false);
verifyError=null;verifiedSession=false;await flow.verify();assert.equal(messages.at(-1)[1],"bad");
verifiedSession=true;await flow.verify();assert.equal(codeInput.value,"");assert.equal(messages.at(-1)[1],"good");
otpError=Error("Rate limit reached");await flow.request();assert.equal(messages.at(-1)[1],"bad");assert.equal(sendButton.disabled,false);
otpError=null;let finish;waitSend=new Promise(resolve=>finish=resolve);const pending=flow.request();const n=events.length;
await flow.request();await flow.verify();assert.equal(events.length,n);assert.equal(codeInput.disabled,true);
finish();await pending;assert.equal(codeInput.disabled,false);codeInput.value="123456";flow.clearCode();assert.equal(codeInput.value,"");
console.log("SHARED PASSWORDLESS EMAIL CODE SIGN-IN REGRESSIONS PASSED");
