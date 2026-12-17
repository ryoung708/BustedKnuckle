// Inactive server-side lookup adapter. Never import from the public site.
// authorize MUST be the trusted createProductAuthorizer result.
// readReleasedSpecification MUST query only company_specification_lookup
// using a bound publication_id filter and a server-only read connection.
// No browser inputs may determine identity, entitlement, SQL, or projection.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const limits=Object.freeze({release_label:200,release_scope:1000,release_conditions:1000,release_citation:300,unit:32});
const numericKeys=Object.freeze(["minimum_value","maximum_value","nominal_value"]);
const numeric=value=>value===null||typeof value==="number"&&Number.isFinite(value)||
 typeof value==="string"&&/^[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value)&&Number.isFinite(Number(value));
const deny=reason=>({allowed:false,reason});
function projection(row,id){
 if(!row||row.publication_id!==id)return null;
 const result={publication_id:id};
 for(const [key,max] of Object.entries(limits)){
  const value=row[key];
  if(typeof value!=="string"||!value.trim()||value.length>max)return null;
  result[key]=value;
 }
 for(const key of numericKeys){
  const value=row[key];
  if(!numeric(value))return null;
  result[key]=value;
 }
 if(numericKeys.every(key=>result[key]===null))return null;
 // The SQL view verifies review, rights, current revision, bounds and expiry.
 // This adapter deliberately does not infer vehicle applicability or compare
 // a technician's measurement; the caller must treat it as reference-only.
 return result;
}
export function createReleasedSpecificationLookup({authorize,readReleasedSpecification}={}){
 if(typeof authorize!=="function"||typeof readReleasedSpecification!=="function")
  throw new TypeError("Trusted lookup dependencies required");
 return async function lookup(request={}){
  try{
   const {credential,publicationId}=request??{};
   // Authorization precedes existence checking; caller cannot inject an
   // operation, account, plan, founder grant or raw query.
   const decision=await authorize({credential,operation:"specification.lookup"});
   if(decision?.allowed!==true)return deny("access_denied");
   if(typeof publicationId!=="string"||!UUID.test(publicationId))return deny("invalid_publication_id");
   const id=publicationId.toLowerCase();
   const row=await readReleasedSpecification(id);
   if(row===null)return {allowed:true,specification:null};
   const specification=projection(row,id);
   if(!specification)return deny("lookup_unavailable");
   return {allowed:true,specification};
  }catch{return deny("lookup_unavailable");}
 };
}
