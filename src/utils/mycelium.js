// Mycelium reads the same deliberate, undirected links as Resonance.
// It never guesses relationships or writes graph data back to the hoard.
export function neighborhood(focusId, cardsById, threadsById) {
  const centerId = String(focusId);
  const center = cardsById.get(centerId);
  if (!center) return null;

  const neighbors = (threadsById.get(centerId) || []).flatMap(link => {
    const card = cardsById.get(link.targetId);
    if (!card || link.targetId === centerId) return [];
    const onward = (threadsById.get(link.targetId) || [])
      .filter(next => next.targetId !== centerId && cardsById.has(next.targetId))
      .map(next => cardsById.get(next.targetId));
    return [{ card, note: link.note, onward }];
  });

  return { center, neighbors };
}

export function treasureLabel(card) {
  return String(card.text || card.imageName || card.link || 'Unnamed treasure').trim().slice(0, 100) || 'Unnamed treasure';
}
