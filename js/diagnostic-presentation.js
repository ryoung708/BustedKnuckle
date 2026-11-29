// Shared presentation only; preserve every original sentence and all diagnostic semantics.
const esc=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);
export function actionSentences(value){
 const text=String(value??"").trim();
 if(!text)return [];
 // Split only sentence ends followed by an uppercase word. Keep decimal values,
 // identifiers, abbreviations and semicolon-linked safety conditions intact.
 return text.split(/(?<=[.!?])\s+(?=[A-Z][a-z])/).filter(Boolean);
}
export function renderActionList(value){
 const sentences=actionSentences(value);
 if(!sentences.length)return "";
 if(sentences.length===1)return '<p class="instruction">'+esc(sentences[0])+'</p>';
 return '<ol class="ik-action-list" aria-label="What to do">'+sentences.map(sentence=>'<li>'+esc(sentence)+'</li>').join("")+'</ol>';
}
