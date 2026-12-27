import {supabase as client} from "./supabase-client.js";
import {bindWorkspaceSignIn,bindPasswordSetup,showPasswordRecovery,bindGlobalSignOut} from "./workspace-auth.js";
const $=id=>document.getElementById(id);
const report=(id,message,kind="")=>{const node=$(id);node.textContent=message;node.className="status"+(kind?" "+kind:"");};
let user=null,authRevision=0;
const signIn=bindWorkspaceSignIn({auth:client.auth,emailInput:$("email"),passwordInput:$("accountPassword"),signInButton:$("signIn"),linkButton:$("sendSignInLink"),recoveryButton:$("forgotPassword"),report:(message,kind)=>report("authStatus",message,kind),
 // Preserve the two existing allowed email callback URLs; SDK handles their
 // verification before routing to the central account screen.
 redirectTo:new URL("./case-vault.html",location.href).href,recoveryRedirectTo:new URL("./technical-library.html",location.href).href});
const passwordSetup=bindPasswordSetup({auth:client.auth,currentUser:()=>user,passwordInput:$("newAccountPassword"),confirmInput:$("confirmAccountPassword"),saveButton:$("saveAccountPassword"),form:$("passwordSetupForm"),revealInput:$("showNewPassword"),report:(message,kind)=>report("passwordSetupStatus",message,kind)});
function render(next,event=""){
 if(user?.id!==next?.id){passwordSetup.clear();$("passwordSettings").open=false;report("passwordSetupStatus","");report("sessionStatus","");}
 user=next||null;
 $("sessionChecking").hidden=true;$("authPanel").hidden=!!user;$("accountApp").hidden=!user;
 $("accountIdentity").textContent=user?.email||"Signed-in account";$("passwordAccountEmail").value=user?.email||"";
 if(user){
  signIn.clear();
  if(!showPasswordRecovery({event,user,panel:$("passwordSettings"),report:(message,kind)=>report("passwordSetupStatus",message,kind)})&&location.hash==="#password"){
   $("passwordSettings").open=true;report("passwordSetupStatus","Choose and confirm a password for your signed-in account.");
   history.replaceState(history.state,"",location.pathname+location.search);
  }
 }else{
  passwordSetup.clear();
  if(event==="SIGNED_OUT"){signIn.clear();report("authStatus","Signed out of IronKnuckle. Your saved records have not been deleted.","good");}
  else if(location.hash==="#link-error"){report("authStatus","The email link could not be completed. Sign in or request a new secure link.","bad");history.replaceState(history.state,"",location.pathname+location.search);}
 }
}
client.auth.onAuthStateChange((event,session)=>{authRevision++;render(session?.user,event);});
const initialRevision=authRevision;
client.auth.getSession().then(({data,error})=>{if(authRevision!==initialRevision)return;if(error)throw error;render(data?.session?.user);}).catch(()=>{if(authRevision!==initialRevision)return;render(null);report("authStatus","Could not check your secure session. Try again when connected.","bad");});
$("signOut").addEventListener("click",async()=>{
 const button=$("signOut");if(button.disabled)return;button.disabled=true;
 try{const {error}=await client.auth.signOut({scope:"local"});if(error)throw error;}
 catch{report("sessionStatus","Could not sign out. Try again when connected.","bad");}finally{button.disabled=false;}
});
bindGlobalSignOut({auth:client.auth,button:$("signOutAllDevices"),confirmAction:()=>window.confirm("Sign out of IronKnuckle on all devices?"),report:(message,kind)=>report("sessionStatus",message,kind)});
