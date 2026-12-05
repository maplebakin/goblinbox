import { useState } from 'react';

function label(card) {
  const value = card.text || card.imageName || card.link || 'Unnamed treasure';
  return String(value).slice(0, 100) + ' · ' + (card.nest || 'Unsorted');
}

export default function ConnectionPanel({ card, cards, cardsById, links, disabled, onConnect, onDisconnect, onVisit }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [targetId, setTargetId] = useState('');
  const [note, setNote] = useState('');
  const linkedIds = new Set(links.map(link => link.targetId));
  const candidates = open ? cards.filter(c => String(c.id) !== String(card.id) &&
    !linkedIds.has(String(c.id)) && label(c).toLowerCase().includes(query.trim().toLowerCase())) : [];
  const selected = candidates.some(c => String(c.id) === targetId);
  return (
    <section className="connection-panel" aria-label="Your connections">
      <button type="button" className="pill" aria-expanded={open} disabled={disabled}
        onClick={() => setOpen(value => !value)}>🪢 Your connections ({links.length})</button>
      {open && (
        <div className="connection-body">
          <p>Connect treasures because they mean something together. No matching keywords required.</p>
          {links.length > 0 && <ul className="connection-list">{links.map(link => {
            const target = cardsById.get(link.targetId);
            if (!target) return null;
            return <li key={link.targetId}>
              <button type="button" className="pill" onClick={() => onVisit(target, link.note)}>{label(target)}</button>
              {link.note && <p>{link.note}</p>}
              <button type="button" className="pill ghost" aria-label={'Unlink ' + label(target)} onClick={() => onDisconnect(link.targetId)}>Unlink</button>
            </li>;
          })}</ul>}
          <form className="connection-form" onSubmit={event => {
            event.preventDefault();
            if (!selected) return;
            onConnect(targetId, note);
            setTargetId(''); setNote(''); setQuery('');
          }}>
            <label>Find a treasure<input type="search" value={query} onChange={event => { setQuery(event.target.value); setTargetId(''); }} placeholder="Search across nests" /></label>
            <label>Connect to<select value={selected ? targetId : ''} onChange={event => setTargetId(event.target.value)}>
              <option value="">Choose a treasure</option>
              {candidates.map(c => <option key={c.id} value={String(c.id)}>{label(c)}</option>)}
            </select></label>
            <label>Why do they belong together? (optional)<textarea rows={2} maxLength={500} value={note} onChange={event => setNote(event.target.value)} /></label>
            <button type="submit" className="pill save" disabled={!selected}>Tie a thread</button>
          </form>
        </div>
      )}
    </section>
  );
}
