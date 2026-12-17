// Compose an internal, same-origin, bearer-authenticated owner endpoint.
// This file does not start a listener or deploy routes. A host must mount it
// behind TLS, request timeout, rate limit and private server configuration.
import {createCompanySpecificationPublisher} from "./company-specification-publisher.js";
import {createVerifiedPublisherAuthenticator} from "./company-publisher-auth.js";
import {createPublisherDatabaseTransport} from "./company-publisher-database.js";
const routes=Object.freeze({
 "/internal/company-specifications/prepare":"prepare",
 "/internal/company-specifications/publish":"publish",
 "/internal/company-specifications/revoke":"revoke"
});
const maxBytes=32768;
const bearer=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i;
const errors=Object.freeze({access_denied:403,invalid_review_request:400,review_stale:409,
 current_publication_exists:409,publication_ineligible:422,publication_unavailable:503});
function response(status,body,extra={}){
 return new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8",
  "Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...extra}});
}
const deny=(status,reason,extra)=>response(status,{allowed:false,reason},extra);
async function readJson(request){
 const length=request.headers.get("content-length");
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>maxBytes))return {tooLarge:true};
 if(!request.body)return {};
 const reader=request.body.getReader(),parts=[];
 let total=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   total+=value.byteLength;
   if(total>maxBytes){await reader.cancel();return {tooLarge:true};}
   parts.push(value);
  }
 }finally{reader.releaseLock();}
 const bytes=new Uint8Array(total);
 let offset=0;
 for(const part of parts){bytes.set(part,offset);offset+=part.byteLength;}
 try{
  const parsed=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  return parsed&&typeof parsed==="object"&&!Array.isArray(parsed)?{body:parsed}:{};
 }catch{return {};}
}
export function createCompanyPublisherHttpHandler({auth,issuer,pool,allowedOrigin,clock}={}){
 if(typeof allowedOrigin!=="string"||new URL(allowedOrigin).origin!==allowedOrigin||
   !/^https:\/\//.test(allowedOrigin))throw new TypeError("Exact HTTPS owner origin required");
 const transport=createPublisherDatabaseTransport({pool});
 const authenticate=createVerifiedPublisherAuthenticator({auth,issuer,verifySession:transport.verifySession,clock});
 const publisher=createCompanySpecificationPublisher({authenticate,runPublisherTransaction:transport.runPublisherTransaction});
 return async function handle(request){
  try{
   const url=new URL(request.url),path=url.pathname;
   if(!Object.hasOwn(routes,path)||url.search)return deny(404,"not_found");
   if(url.origin!==allowedOrigin||request.headers.has("origin")&&request.headers.get("origin")!==allowedOrigin)
    return deny(403,"access_denied");
   if(request.method!=="POST")return deny(405,"method_not_allowed",{Allow:"POST"});
   const match=request.headers.get("authorization")?.match(bearer);
   if(!match||match[1].length>8192)return deny(401,"authentication_required");
   if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return deny(415,"json_required");
   const parsed=await readJson(request);
   if(parsed.tooLarge)return deny(413,"request_too_large");
   if(!parsed.body)return deny(400,"invalid_review_request");
   // Only the header supplies the verified token. No cookie, query parameter,
   // request-body credential, account identifier, or operation can replace it.
   const result=await publisher[routes[path]]({...parsed.body,credential:match[1]});
   return result.allowed===true?response(200,result):deny(errors[result.reason]??503,result.reason);
  }catch{return deny(503,"publication_unavailable");}
 };
}
