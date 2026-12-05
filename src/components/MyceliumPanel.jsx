import { useRef, useState } from 'react';
import { neighborhood, treasureLabel } from '../utils/mycelium.js';

const PAGE_SIZE = 8;

export default function MyceliumPanel({ focusId, cardsById, threadsById, onExplore }) {
  const [expandedFor, setExpandedFor] = useState(null);
  const heading = useRef(null);
  const map = neighborhood(focusId, cardsById, threadsById);
  const expanded = expandedFor === String(focusId);
  if (!map) return <p role="status">This treasure is no longer in your hoard.</p>;
  const { center, neighbors } = map;
  const visible = expanded ? neighbors : neighbors.slice(0, PAGE_SIZE);

  function explore(card) {
    setExpandedFor(null);
    heading.current?.focus();
    onExplore(card);
  }

  return (
    <section className="mycelium-panel" aria-label="Mycelium neighborhood">
      <h3 ref={heading} tabIndex={-1}>🍄 {treasureLabel(center)}</h3>
      <p className="mycelium-nest">{center.nest || 'Unsorted'} · {neighbors.length} {neighbors.length === 1 ? 'thread' : 'threads'}</p>
      <p>Follow the connections you made, across all nests. Every treasure is another possible doorway.</p>
      {!neighbors.length && <p>No threads here yet. You can tie one below, or simply leave this treasure on its own.</p>}
      <ul className="mycelium-branches">
        {visible.map(({ card, note, onward }) => (
          <li key={String(card.id)}>
            <button type="button" className="mycelium-node" onClick={() => explore(card)}>
              <strong>{treasureLabel(card)}</strong>
              <span>{card.nest || 'Unsorted'} · {onward.length ? onward.length + (onward.length === 1 ? ' onward thread' : ' onward threads') : 'No onward threads'}</span>
            </button>
            {note && <p className="mycelium-note">{note}</p>}
            {onward.length > 0 && <p className="mycelium-preview">Beyond here: {onward.slice(0, 3).map(treasureLabel).join(' · ')}{onward.length > 3 ? ' · +' + (onward.length - 3) + ' more' : ''}</p>}
          </li>
        ))}
      </ul>
      {neighbors.length > PAGE_SIZE && <button type="button" className="pill" aria-expanded={expanded} onClick={() => setExpandedFor(expanded ? null : String(focusId))}>
        {expanded ? 'Show fewer threads' : 'Show all ' + neighbors.length + ' threads'}
      </button>}
    </section>
  );
}
