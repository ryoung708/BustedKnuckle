// Shared sign-in controls. Supabase is the sole credential and session authority.
// No app-owned token cache, password storage, account creation, or URL credentials.
export function bindWorkspaceSignIn({auth,emailInput,passwordInput,signInButton,linkButton,report,redirectTo}){
 let busy=false;
 const lock=value=>{busy=value;for(const el of [emailInput,passwordInput,signInButton,linkButton])el.disabled=value;};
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
  }catch(error){report(error?.message||"Couldn't send the sign-in email. Please try again.","bad");}
  finally{lock(false);}
 };
 const signIn=async()=>{
  if(busy||!requireEmail())return;
  const password=passwordInput.value;
  if(!password){report("Enter your password, or use a secure email link to set one up.","bad");passwordInput.focus();return;}
  lock(true);report("Signing in securely…","");
  try{
   const {data,error}=await auth.signInWithPassword({email:address(),password});
   if(error||!data?.session?.user)throw error||Error("Sign-in could not be verified.");
   report("Signed in. Your session is shared across IronKnuckle in this browser.","good");
  }catch{report("Sign-in unsuccessful. Check your email and password, or use a secure email link.","bad");}
  finally{passwordInput.value="";lock(false);}
 };
 linkButton.addEventListener("click",requestLink);
 signInButton.addEventListener("click",signIn);
 passwordInput.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();signIn();}});
 emailInput.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();passwordInput.focus();}});
 return {requestLink,signIn,clear:()=>{passwordInput.value="";}};
}
// Optional password setup for an already signed-in user. Backend password
// requirements and any fresh-authentication requirement remain in force.
export function bindPasswordSetup({auth,currentUser,passwordInput,confirmInput,saveButton,report}){
 let busy=false;
 const clear=()=>{passwordInput.value="";confirmInput.value="";};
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
   report("Password set. Open IronKnuckle in your usual browser and sign in with this email and password.","good");
  }catch{if(currentUser()?.id===owner)report("Password was not saved. Check password requirements or use a fresh secure email sign-in before trying again.","bad");}
  finally{clear();busy=false;for(const el of [passwordInput,confirmInput,saveButton])el.disabled=false;}
 };
 saveButton.addEventListener("click",save);
 return {save,clear};
}
