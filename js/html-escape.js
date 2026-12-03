// Encode untrusted text for HTML text and quoted attribute values only.
// Not URL validation, JavaScript escaping, CSS escaping, or HTML sanitization.
export function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
