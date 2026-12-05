import test from 'node:test';
import assert from 'node:assert/strict';
import { selectForage } from '../src/utils/forage.js';
const cards = [
  {
    "id": "a",
    "nest": "Craft",
    "text": "crochet moon blanket",
    "timestamp": "2024-12-05T12:00:00"
  },
  {
    "id": "b",
    "nest": "Craft",
    "text": "crochet yarn",
    "timestamp": "2025-07-02T12:00:00"
  },
  {
    "id": "c",
    "nest": "Space",
    "text": "moon orbit",
    "timestamp": "2025-12-10T12:00:00"
  },
  {
    "id": "d",
    "nest": "Food",
    "text": "banana bread",
    "timestamp": "2026-11-20T12:00:00"
  },
  {
    "id": "e",
    "nest": "Craft",
    "text": "hook",
    "timestamp": "2025-01-01T12:00:00",
    "lastViewed": "2026-12-03T12:00:00"
  }
];
const ids = results => results.map(x=>x.id);
test('forgotten mode sorts by last viewed or saved date, without mutation',()=>{ const copy=JSON.stringify(cards); assert.deepEqual(ids(selectForage(cards)),['a','b','c','d','e']); assert.equal(JSON.stringify(cards),copy); });
test('related mode excludes anchor, ranks shared words, and explains fallback',()=>{const results=selectForage(cards,{mode:'related',anchor:cards[0]});assert.deepEqual(ids(results),['b','c','e']);assert.match(results[0].reason,/crochet/);assert.equal(results[2].reason,'From the same nest');});
test('seasonal mode only returns previous-year dates within the window',()=>{assert.deepEqual(ids(selectForage(cards,{mode:'seasonal',now:new Date(2026,11,5,12)})),['a','c']);});
test('seasonal mode wraps year boundary and tolerates invalid dates',()=>{assert.deepEqual(ids(selectForage([{id:'x',timestamp:'2025-12-31T12:00:00'},{id:'y',timestamp:'invalid'},{id:'z',timestamp:'2026-01-01T12:00:00'}],{mode:'seasonal',now:new Date(2026,0,1,12)})),['x']);});
test('serendipity diversifies nests, is deterministic, and respects limit',()=>{const picks=selectForage(cards,{mode:'serendipity',limit:3});assert.equal(new Set(picks.map(p=>cards.find(c=>c.id===p.id).nest)).size,3);assert.deepEqual(picks,selectForage(cards,{mode:'serendipity',limit:3}));});
test('empty, missing anchor, duplicate IDs and zero limit',()=>{assert.deepEqual(selectForage([]),[]);assert.deepEqual(selectForage(cards,{mode:'related'}),[]);assert.deepEqual(selectForage(cards,{limit:0}),[]);assert.equal(selectForage([cards[0],cards[0]]).length,1);});
test('unrelated unsorted items do not manufacture a connection',()=>{assert.deepEqual(selectForage([{id:'x',text:'banana',nest:'Unsorted'}],{mode:'related',anchor:{id:'y',text:'crochet',nest:'Unsorted'}}),[]);});
