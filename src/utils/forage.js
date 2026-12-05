// Deterministic, local-only discovery. No network calls or mutations.
const stopWords = new Set(["the","and","for","with","from","this","that","those","these","into","about","your","our","you","are","was","were","have","has","had","not","but","can","could","would","should","will","just","some","more","what","when","where","which","there","their","them","then","than","here","http","https","www","com","org","png","jpg","jpeg","webp","screenshot","image","saved","note"]);
function tokens(card) {
  return new Set([card.text,card.imageName,card.link].filter(v=>typeof v==="string").join(" ").toLowerCase().normalize("NFKD").replace(/\p{Mark}/gu,"").split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>2&&!stopWords.has(w)&&! /^\d+$/.test(w)));
}

function nest(card) { return card.nest ?? card.mood ?? "Unsorted"; }

function time(value) { const t=Date.parse(value); return Number.isFinite(t)?t:0; }

function byNeglect(a,b) { return time(a.lastViewed || a.timestamp)-time(b.lastViewed || b.timestamp) || time(a.timestamp)-time(b.timestamp) || String(a.id).localeCompare(String(b.id)); }

function overlap(a,b) { return [...a].filter(w=>b.has(w)).sort(); }

function similarity(a,b) { const common=overlap(a,b).length; return common/(a.size+b.size-common||1); }

function seasonalDistance(value, now) {
  const d=new Date(value);
  if(!Number.isFinite(d.getTime())||d.getFullYear()>=now.getFullYear())return Infinity;
  const x=Date.UTC(2000,d.getMonth(),d.getDate()),y=Date.UTC(2000,now.getMonth(),now.getDate());
  const delta=Math.abs(x-y)/86400000; return Math.min(delta,366-delta);
}

export function selectForage(cards,{mode="forgotten",anchor=null,now=new Date(),limit=5,manualThreads=[]}={}) {
  const ordered=[...new Map(cards.filter(c=>c&&c.id!=null).map(c=>[c.id,c])).values()].sort(byNeglect);
  const count=Math.max(0,Math.floor(limit));
  if(!count)return [];
  const result=(card,reason)=>({id:card.id,reason});
  if(mode==="seasonal")return ordered.map(c=>({c,d:seasonalDistance(c.timestamp,now)})).filter(x=>x.d<=21).sort((a,b)=>a.d-b.d||byNeglect(a.c,b.c)).slice(0,count).map(({c,d})=>result(c,d===0?"Saved on this date in a previous year":`Saved within ${d} calendar days of this date in a previous year`));
  if(mode==="related"){
    if(!anchor)return [];
    const anchorWords = tokens(anchor);
    const intentional = new Map(manualThreads.map(link => [String(link.targetId), link.note || ""]));
    return ordered.filter(c => String(c.id) !== String(anchor.id)).map(c => {
      const words = tokens(c);
      const shared = overlap(anchorWords, words);
      const same = nest(c) === nest(anchor) && nest(c) !== "Unsorted";
      const manual = intentional.has(String(c.id));
      return { c, shared, same, manual, score: similarity(anchorWords, words) + Number(same) * 0.15 };
    }).filter(x => x.manual || x.shared.length || x.same)
      .sort((a,b) => Number(b.manual) - Number(a.manual) || b.score-a.score || byNeglect(a.c,b.c))
      .slice(0,count).map(({c,shared,same,manual}) => {
        const note = intentional.get(String(c.id));
        return result(c, manual ? (note ? "Connected by you: " + note : "Connected by you")
          : shared.length ? `Shared words: ${shared.slice(0,4).join(", ")}${same?" · same nest":""}` : "From the same nest");
      });
  }
  if(mode==="serendipity"){
    const pool=ordered.slice(), chosen=[],seen=new Set(),words=new Map(pool.map(c=>[c.id,tokens(c)]));
    while(pool.length&&chosen.length<count){
      let best=0,bestScore=-Infinity;
      pool.forEach((c,i)=>{const novelty=seen.has(nest(c))?0:1;const similarityPenalty=chosen.length?Math.max(...chosen.map(x=>similarity(words.get(c.id),words.get(x.id)))):0;const rank=1-ordered.indexOf(c)/Math.max(1,ordered.length);const score=2*novelty-similarityPenalty+0.4*rank;if(score>bestScore){best=i;bestScore=score;}});
      const c=pool.splice(best,1)[0];chosen.push(c);seen.add(nest(c));
    }
    const seenNests=new Set();
    return chosen.map((c,i)=>{const first=!seenNests.has(nest(c));seenNests.add(nest(c));return result(c,i===0?"An overlooked starting point":first?"A different nest from the previous picks":"Another overlooked treasure for an unexpected pairing");});
  }
  return ordered.slice(0,count).map(c=>result(c,c.lastViewed?"One of your least recently foraged treasures":"An older treasure not yet foraged"));
}
