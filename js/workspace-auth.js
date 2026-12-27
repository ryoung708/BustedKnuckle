// Shared sign-in controls. Supabase is the sole credential and session authority.
// No app-owned token cache, password storage, account creation, or URL credentials.
const emailLimitError=error=>Number(error?.status)===429||/rate.?limit|too many requests/i.test(String(error?.code||"")+" "+String(error?.message||""));
const emailLimitMessage="Too many authentication emails requested. Wait up to an hour before trying one new link. If you have a recent unused email link, use it instead. Your account is not deleted.";
export function bindWorkspaceSignIn({auth,emailInput,passwordInput,signInButton,linkButton,recoveryButton,report,redirectTo,recoveryRedirectTo=redirectTo}){
 let busy=false;
 const lock=value=>{busy=value;for(const el of [emailInput,passwordInput,signInButton,linkButton,recoveryButton].filter(Boolean))el.disabled=value;};
 const address=()=>emailInput.value.trim();
 const validEmail=()=>Boolean(address()&&(!emailInput.validity||emailInput.validity.valid));
 const requireEmail=()=>{if(validEmail())return true;report("Enter your authorized account email.","bad");emailInput.focus();return false;};
 const requestLink=async()=>{
  if(busy||!requireEmail())return;
  lock(true);passwordInput.value="";report("Sending your secure sign-in link…","");
  try{
   const {error}=await auth.signInWithOtp({email:address(),options:{shouldCreateUser:false,emailRedirectTo:redirectTo}});
   if(error)throw error;
   report("Check your email. If the link opens inside your email app, set up a password after signing in there, then use email and password in your normal browser.","good");
  }catch(error){report(emailLimitError(error)?emailLimitMessage:"Couldn't send the sign-in email. Check your address or try again later.","bad");}
  finally{lock(false);}
 };
 const requestRecovery=async()=>{
  if(busy||!requireEmail())return;
  lock(true);passwordInput.value="";report("Requesting a secure password reset…","");
  const sent="If the account is eligible, check your email for a password reset link. Follow it to set a new password. If it opens inside your email app, set the password there before signing in to your usual browser.";
  try{
   const {error}=await auth.resetPasswordForEmail(address(),{redirectTo:recoveryRedirectTo});
   if(error)throw error;
   report(sent,"good");
  }catch(error){
   if(emailLimitError(error))report(emailLimitMessage,"bad");
   else if(error?.code==="user_not_found")report(sent,"good");
   else report("Password reset email could not be requested. Check your connection or try again later.","bad");
  }finally{lock(false);}
 };
 const signIn=async()=>{
  if(busy||!requireEmail())return;
  const password=passwordInput.value;
  if(!password){report("Enter your IronKnuckle password, or choose Forgot password.","bad");passwordInput.focus();return;}
  lock(true);report("Signing in securely…","");
  try{
   const {data,error}=await auth.signInWithPassword({email:address(),password});
   if(error||!data?.session?.user)throw error||Error("Sign-in could not be verified.");
   report("Signed in. Your session is shared across IronKnuckle in this browser.","good");
  }catch(error){report(emailLimitError(error)?"Too many sign-in attempts. Wait before trying again.":"Sign-in unsuccessful. Check your IronKnuckle email and password, or choose Forgot password.","bad");}
  finally{passwordInput.value="";lock(false);}
 };
 linkButton.addEventListener("click",requestLink);
 recoveryButton?.addEventListener("click",requestRecovery);
 signInButton.addEventListener("click",signIn);
 passwordInput.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();signIn();}});
 emailInput.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();passwordInput.focus();}});
 return {requestLink,requestRecovery,signIn,clear:()=>{passwordInput.value="";}};
}
// Optional password setup for an already signed-in user. Backend password
// requirements and any fresh-authentication requirement remain in force.
export function bindPasswordSetup({auth,currentUser,passwordInput,confirmInput,saveButton,form,revealInput,report}){
 let busy=false;
 const clear=()=>{passwordInput.value="";confirmInput.value="";if(revealInput){revealInput.checked=false;passwordInput.type=confirmInput.type="password";}};
 revealInput?.addEventListener("change",()=>{passwordInput.type=confirmInput.type=revealInput.checked?"text":"password";});
 const save=async()=>{
  if(busy)return;
  const owner=currentUser()?.id;
  if(!owner){clear();report("Sign in first to set your account password.","bad");return;}
  const password=passwordInput.value;
  if(password.length<12){report("Choose a strong password with at least 12 characters.","bad");return;}
  if(password!==confirmInput.value){report("The passwords do not match.","bad");return;}
  busy=true;for(const el of [passwordInput,confirmInput,saveButton])el.disabled=true;
  report("Saving your password securely…","");
  try{
   const {data,error}=await auth.updateUser({password});
   if(currentUser()?.id!==owner)return;
   if(error||data?.user?.id!==owner)throw error||Error("Password update not confirmed.");
   report("Password set. Save it securely, then sign in with your IronKnuckle email and new password in your usual browser. Other devices may need to sign in again.","good");
  }catch{if(currentUser()?.id===owner)report("Password was not saved. Check password requirements or use a fresh secure email sign-in before trying again.","bad");}
  finally{clear();busy=false;for(const el of [passwordInput,confirmInput,saveButton])el.disabled=false;}
 };
 if(form)form.addEventListener("submit",event=>{event.preventDefault();save();});
 else saveButton.addEventListener("click",save);
 return {save,clear};
}

// A recovery event is issued by the SDK after the reset link is verified; the
// URL alone is not treated as authentication or authority to update a password.
export function showPasswordRecovery({event,user,panel,report}){
 if(event!=="PASSWORD_RECOVERY"||!user?.id)return false;
 panel.open=true;
 report("Recovery link verified. Choose and confirm a new IronKnuckle password below.","good");
 return true;
}
// Normal sign-out is local; the owner can explicitly choose all-device sign-out.
export function bindGlobalSignOut({auth,button,confirmAction,report}){
 let busy=false;
 button.addEventListener("click",async()=>{
  if(busy||!confirmAction())return;
  busy=true;button.disabled=true;
  try{const {error}=await auth.signOut({scope:"global"});if(error)throw error;}
  catch{report("Could not sign out all devices. Try again when connected.","bad");}
  finally{busy=false;button.disabled=false;}
 });
}

// Historical email callback destinations remain valid, so no Supabase
// redirect allow-list change is necessary. Capture only a callback category
// before the SDK consumes the URL. Never copy or store any token.
const legacyAccountRoutes=new Set(["case-vault.html","technical-library.html","oem-specification-assistant.html"]);
export function legacyAuthCallbackKind(url){
 const address=new URL(url);
 if(!legacyAccountRoutes.has(address.pathname.split("/").pop()))return "";
 const fragment=new URLSearchParams(address.hash.slice(1)),query=address.searchParams;
 if(fragment.has("error")||fragment.has("error_code")||query.has("error")||query.has("error_code"))return "error";
 if(fragment.has("access_token")||query.has("code"))return fragment.get("type")==="recovery"?"recovery":"session";
 return "";
}
export function bindLegacyAccountCallback(auth,kind,address,replace){
 if(!kind)return;
 let redirected=false;
 const go=hash=>{if(redirected)return;redirected=true;replace(new URL("./account.html"+hash,address).href);};
 // Redirect only after SDK session verification. No private API calls inside
 // the auth callback, and no credential parameters forwarded to My account.
 auth.onAuthStateChange((event,session)=>{
  if(event==="PASSWORD_RECOVERY"&&session?.user)go("#password");
  else if(event==="SIGNED_IN"&&session?.user)go(kind==="recovery"?"#password":"");
  else if(event==="INITIAL_SESSION"&&!session?.user)go("#link-error");
 });
 if(kind==="error")go("#link-error");
}
