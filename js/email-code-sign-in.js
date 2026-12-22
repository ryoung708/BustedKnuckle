// Shared passwordless UI. Supabase remains the sole session/verification authority.
// Never copy a session, password, or OTP to custom browser storage or a URL.
// Existing magic-link emails continue to work during template rollout.
export function bindEmailCodeSignIn({auth,emailInput,sendButton,codeInput,verifyButton,report,redirectTo}){
 let busy=false;
 const lock=value=>{busy=value;for(const el of [emailInput,sendButton,codeInput,verifyButton])el.disabled=value;};
 const address=()=>emailInput.value.trim();
 const validEmail=()=>Boolean(address()&&(!emailInput.validity||emailInput.validity.valid));
 const request=async()=>{
  if(busy)return;
  if(!validEmail()){report("Enter your authorized account email.","bad");emailInput.focus();return;}
  lock(true);codeInput.value="";report("Sending your secure sign-in email…","");
  try{
   const {error}=await auth.signInWithOtp({email:address(),options:{shouldCreateUser:false,emailRedirectTo:redirectTo}});
   if(error)throw error;
   report("Check your email for a verification code, then enter it here in this same browser. If your email only contains a link, open it in this browser instead.","good");
  }catch(error){report(error?.message||"Couldn't send the sign-in email. Please try again.","bad");}
  finally{lock(false);}
 };
 const verify=async()=>{
  if(busy)return;
  if(!validEmail()){report("Enter the account email that received your code.","bad");emailInput.focus();return;}
  const token=codeInput.value.trim();
  if(!/^\d{6,10}$/.test(token)){report("Enter the numeric code from your sign-in email.","bad");codeInput.focus();return;}
  lock(true);report("Verifying sign-in code…","");
  try{
   const {data,error}=await auth.verifyOtp({email:address(),token,type:"email"});
   if(error||!data?.session?.user)throw error||Error("Sign-in could not be verified.");
   // Supabase has established the browser session and notifies the workspace's
   // existing auth listener. The code is not persisted or used as a session.
   codeInput.value="";report("Signed in. Your session is shared across IronKnuckle in this browser.","good");
  }catch(error){report(error?.message||"Code verification failed. Request a new code if it expired.","bad");}
  finally{lock(false);}
 };
 sendButton.addEventListener("click",request);
 verifyButton.addEventListener("click",verify);
 codeInput.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();verify();}});
 emailInput.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();request();}});
 return {request,verify,clearCode:()=>{codeInput.value="";}};
}
