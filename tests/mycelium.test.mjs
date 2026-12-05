import test from 'node:test';
import assert from 'node:assert/strict';
import { connect, disconnect, indexThreads } from '../src/utils/manualThreads.js';
import { neighborhood, treasureLabel } from '../src/utils/mycelium.js';

const cards = [{id:1,text:'Moon',nest:'Witchy Things'},{id:'b',text:'Bread',nest:'Snacks'},{id:3,text:'Yarn',nest:'Crafts'},{id:4,text:'Alone'}];
const index = hoard => new Map(hoard.map(card => [String(card.id), card]));
const map = (hoard, id) => neighborhood(id, index(hoard), indexThreads(hoard));

test('neighborhood follows only intentional links across nests and preserves notes', () => {
  const hoard = connect(cards, 1, 'b', 'same texture');
  assert.equal(map(hoard, '1').center.text, 'Moon');
  assert.deepEqual(map(hoard, 1).neighbors.map(n => [n.card.id,n.note]), [['b','same texture']]);
  assert.equal(map(hoard, 'b').neighbors[0].card.id, 1);
  assert.equal(cards[0].manualThreads, undefined);
});

test('onward paths exclude the immediate return but allow cycles without recursion', () => {
  let hoard = connect(cards,1,'b');
  hoard = connect(hoard,'b',3);
  hoard = connect(hoard,3,1);
  assert.deepEqual(map(hoard,1).neighbors.map(n => [n.card.id,n.onward.map(c => c.id)]), [['b',[3]],[3,['b']]]);
});

test('isolated or missing centers are not populated with guesses', () => {
  assert.deepEqual(map(cards,4).neighbors, []);
  assert.equal(map(cards,'missing'), null);
});

test('unlinking and edits are reflected immediately; stale targets are omitted', () => {
  const hoard = connect(cards,1,'b');
  assert.equal(map(disconnect(hoard,1,'b'),1).neighbors.length,0);
  const edited = hoard.map(c => c.id === 'b' ? {...c,text:'New bread'} : c);
  assert.equal(map(edited,1).neighbors[0].card.text,'New bread');
  assert.equal(map(hoard.filter(c => c.id !== 'b'),1).neighbors.length,0);
});

test('labels support image-only and URL-only treasures', () => {
  assert.equal(treasureLabel({imageName:'moon.png'}),'moon.png');
  assert.equal(treasureLabel({link:'https://example.org'}),'https://example.org');
  assert.equal(treasureLabel({}),'Unnamed treasure');
});
