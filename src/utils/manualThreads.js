// One canonical, undirected user-authored edge; stored in existing card metadata.
function cardId(value){return typeof value==="string"&&value.length?value:typeof value==="number"&&Number.isFinite(value)?String(value):null;}

function pair(a,b){a=cardId(a);b=cardId(b);return a===null||b===null||a===b?null:a<b?[a,b]:[b,a];}

function edgeKey(a,b){const p=pair(a,b);return p?JSON.stringify(p):null;}

function cleanNote(note){return typeof note==="string"?note.trim().slice(0,500):"";}

function collectThreads(cards){
  const ids=new Set(cards.map(c=>cardId(c.id)).filter(id=>id!==null)),edges=new Map();
  for(const card of cards){
    if(!Array.isArray(card.manualThreads))continue;
    for(const link of card.manualThreads){
      const p=pair(card.id,link?.targetId);
      if(!p||!ids.has(p[0])||!ids.has(p[1]))continue;
      const key=edgeKey(...p);
      if(!edges.has(key))edges.set(key,{a:p[0],b:p[1],note:cleanNote(link.note)});
    }
  }
  return edges;
}

function writeThreads(cards,edges){
  const byOwner=new Map();
  for(const e of edges.values()){if(!byOwner.has(e.a))byOwner.set(e.a,[]);byOwner.get(e.a).push({targetId:e.b,note:e.note});}
  return cards.map(c=>{const next=byOwner.get(cardId(c.id))||[];const previous=c.manualThreads;if(!next.length&&previous===undefined)return c;if(JSON.stringify(previous)===JSON.stringify(next))return c;return {...c,manualThreads:next};});
}

export function connect(cards,a,b,note=""){
  const p=pair(a,b),ids=new Set(cards.map(c=>cardId(c.id)));
  if(!p||!ids.has(p[0])||!ids.has(p[1]))return cards;
  const edges=collectThreads(cards),key=edgeKey(...p);if(edges.has(key))return cards;
  edges.set(key,{a:p[0],b:p[1],note:cleanNote(note)});return writeThreads(cards,edges);
}

export function disconnect(cards,a,b){const edges=collectThreads(cards);if(!edges.delete(edgeKey(a,b)))return cards;return writeThreads(cards,edges);}

export function indexThreads(cards){
  const map=new Map();
  for(const {a,b,note} of collectThreads(cards).values()){
    if(!map.has(a))map.set(a,[]);if(!map.has(b))map.set(b,[]);
    map.get(a).push({targetId:b,note});map.get(b).push({targetId:a,note});
  }
  return map;
}

export function mergeHoard(current,incoming){
  const byId=new Map();
  for(const c of [...current,...incoming]){const id=cardId(c.id);if(id!==null&&!byId.has(id))byId.set(id,c);}
  const edges=collectThreads([...current,...incoming]);return writeThreads([...byId.values()],edges);
}
