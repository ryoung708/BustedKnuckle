// Configured with a trusted server-side Supabase Auth client, never a
// user-provided client/issuer. getClaims cryptographically verifies the JWT;
// getUser checks the Auth server and binds it to the same real account.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const jwt=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const isUuid=value=>typeof value==="string"&&uuid.test(value);
export const PUBLISHER_MFA_MAX_AGE_SECONDS=600;
export function createVerifiedPublisherAuthenticator({auth,issuer,verifySession,clock=Date.now}={}){
 if(typeof auth?.getClaims!=="function"||typeof auth?.getUser!=="function"||
  typeof verifySession!=="function"||typeof clock!=="function"||typeof issuer!=="string"||!issuer.endsWith("/auth/v1"))
  throw new TypeError("Trusted Auth client, issuer and live session verifier required");
 return async function authenticate(token){
  try{
   if(typeof token!=="string"||token.length>8192||!jwt.test(token))return null;
   const verified=await auth.getClaims(token);
   const claims=verified?.data?.claims;
   const now=clock()/1000;
   if(verified?.error||!claims||!Number.isFinite(now)||claims.iss!==issuer||
     claims.aud!=="authenticated"||claims.role!=="authenticated"||claims.is_anonymous!==false||
     claims.aal!=="aal2"||!isUuid(claims.sub)||!isUuid(claims.session_id)||
     !Number.isSafeInteger(claims.exp)||claims.exp<=now||!Number.isSafeInteger(claims.iat)||claims.iat>now+30||
     !Array.isArray(claims.amr))return null;
   // Deliberately require a recent TOTP challenge for sensitive owner actions.
   // A refreshed access token alone is not evidence of fresh MFA.
   const times=claims.amr.filter(m=>m?.method==="totp"&&Number.isSafeInteger(m.timestamp)&&
    m.timestamp>=now-PUBLISHER_MFA_MAX_AGE_SECONDS&&m.timestamp<=now+30).map(m=>m.timestamp);
   if(!times.length)return null;
   const fetched=await auth.getUser(token);
   if(fetched?.error||fetched?.data?.user?.id!==claims.sub||fetched.data.user.is_anonymous===true)return null;
   const context={actorId:claims.sub.toLowerCase(),sessionId:claims.session_id.toLowerCase(),
    expiresAt:claims.exp,mfaVerifiedAt:Math.max(...times)};
   // The database checks the corresponding live Auth session and grant. The
   // publication transaction independently rechecks them, preventing caching.
   if(await verifySession(context)!==true)return null;
   return {accountId:context.actorId,sessionId:context.sessionId,expiresAt:context.expiresAt,
    mfaVerifiedAt:context.mfaVerifiedAt,aal:"aal2",sessionActive:true};
  }catch{return null;}
 };
}
