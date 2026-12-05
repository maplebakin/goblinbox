// src/App.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './GoblinBox.css';
import GoblinInput from './components/GoblinInput.jsx';
import GoblinCard from './components/GoblinCard.jsx';
import NestManager from './components/NestManager.jsx';
import ConnectionPanel from './components/ConnectionPanel.jsx';
import MyceliumPanel from './components/MyceliumPanel.jsx';
import { connect, disconnect, indexThreads, mergeHoard } from './utils/manualThreads.js';
import { generateInitialKeywords } from './utils/keywordOracle.js';
import { loadHoard, saveHoard } from './utils/hoardStorage.js';
import { selectForage } from './utils/forage.js';
import { emptyTrail, appendStep, jumpToStep, currentStep, trailAnchors } from './utils/forageTrail.js';

const FORAGE_MODES = [
  ['forgotten', 'Forgotten shinies'],
  ['serendipity', 'Unexpected pairings'],
  ['seasonal', 'Around this time'],
];

const DEFAULT_NEST_DEFS = [
  { name: 'Witchy Things', emoji: '🌙' },
  { name: 'Brain Rot', emoji: '🧠' },
  { name: 'Snacks', emoji: '🥨' },
];

function createDefaultNests() {
  return DEFAULT_NEST_DEFS.map(({ name, emoji }) => ({
    id: `default-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name,
    emoji,
    baseKeywords: generateInitialKeywords(name),
    userKeywords: [],
  }));
}

function ensureNestIds(nests) {
  return nests.map((nest) => nest.id ? nest : {
    ...nest,
    id: globalThis.crypto?.randomUUID?.() || `nest-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  });
}

function migrateCard(card) {
  const { mood, ...metadata } = card;
  return { ...metadata, nest: card.nest ?? mood ?? 'Unsorted' };
}

export default function App() {
  const [hoard, setHoard] = useState([]);
  const [customNests, setCustomNests] = useState([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [showNestManager, setShowNestManager] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [trail, setTrail] = useState(emptyTrail);
  const [forageMode, setForageMode] = useState('forgotten');
  const step = currentStep(trail);
  const forageCards = step?.picks ?? null;
  const activeForage = step?.mode ?? null;
  const threadAnchor = step?.anchorId ?? null;
  const [importMode, setImportMode] = useState('merge');
  const inputRef = useRef(null);
  const importInputRef = useRef(null);

  // NEW: active filter
  const [selectedNest, setSelectedNest] = useState('All');

  // Load hoard + nests on mount
  useEffect(() => {
    loadHoard().then((cards) => setHoard(cards.map(migrateCard))).catch((error) => console.error('Could not load hoard', error)).finally(() => setHasLoaded(true));
    try {
      const savedN = localStorage.getItem('goblinNests');
      if (savedN) setCustomNests(ensureNestIds(JSON.parse(savedN)));
      else setCustomNests(createDefaultNests());
    } catch (err) {
      console.warn('Failed to load nests from storage', err);
      setCustomNests(createDefaultNests());
    }
  }, []);

  // Save hoard changes
  useEffect(() => {
    if (!hasLoaded) return;
    saveHoard(hoard).catch((error) => console.error('Could not save hoard', error));
  }, [hoard, hasLoaded]);

  // Save nests changes
  useEffect(() => {
    if (!hasLoaded) return;
    localStorage.setItem('goblinNests', JSON.stringify(customNests));
  }, [customNests, hasLoaded]);

  const updateCard = useCallback((id, patch) => {
    setHoard(prev => prev.map(c => (c.id === id ? { ...c, ...patch } : c)));
  }, [setHoard]);
  // Close dropdown with Escape
  useEffect(() => {
    if (!showNestManager) return;
    const onKey = (e) => e.key === 'Escape' && setShowNestManager(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showNestManager]);

  // Hoard ops
  const addToHoard = (card) => setHoard((prev) => [card, ...prev]);

  async function imageAsDataUrl(image) {
    if (!image) return undefined;
    if (typeof image === 'string' && image.startsWith('data:')) return image;
    const blob = image instanceof Blob ? image : await fetch(image).then((response) => response.blob());
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function exportBackup() {
    const cards = await Promise.all(hoard.map(async (card) => ({
      ...card,
      image: await imageAsDataUrl(card.image),
    })));
    const backup = { format: 'goblinbox-backup', version: 1, exportedAt: new Date().toISOString(), nests: customNests, cards };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `goblinbox-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importBackup(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const backup = JSON.parse(await file.text());
      if (!Array.isArray(backup.cards) || !Array.isArray(backup.nests)) throw new Error('This file is not a GoblinBox backup.');
      const importedCards = backup.cards.map(migrateCard);
      const importedNests = ensureNestIds(backup.nests);
      if (importMode === 'replace' && !window.confirm('Replace your current hoard and nests with this backup?')) return;
      if (importMode === 'replace') {
        setHoard(mergeHoard([], importedCards));
        setCustomNests(importedNests);
      } else {
        setHoard(current => mergeHoard(current, importedCards));
        setCustomNests((current) => {
          const knownNames = new Set(current.map((nest) => nest.name.toLowerCase()));
          return [...current, ...importedNests.filter((nest) => !knownNames.has(nest.name.toLowerCase()))];
        });
      }
      exitForage();
      setSelectedNest('All');
      setSearchQuery('');
    } catch (error) {
      window.alert(`Could not import backup: ${error.message}`);
    }
  }

  function startForage(mode = forageMode, anchor = null) {
    const chosen = selectForage(filteredHoard, { mode, anchor, manualThreads: threadsById.get(String(anchor?.id)) || [] });
    const viewedAt = new Date().toISOString();
    const chosenIds = new Set(chosen.map((card) => card.id));
    if (chosen.length) {
      setHoard((prev) => prev.map((card) => chosenIds.has(card.id) ? { ...card, lastViewed: viewedAt } : card));
    }
    setTrail(previous => appendStep(mode === 'related' ? previous : emptyTrail(), {
      mode, anchorId: anchor?.id, picks: chosen,
    }));
  }

  function visitConnection(anchor, target, note) {
    setHoard(previous => previous.map(card => card.id === target.id
      ? { ...card, lastViewed: new Date().toISOString() } : card));
    setTrail(previous => appendStep(previous, {
      mode: 'connection', anchorId: anchor.id,
      picks: [{ id: target.id, reason: note ? 'Connected by you: ' + note : 'Connected by you' }],
    }));
  }

  function exploreMycelium(card) {
    if (activeForage === 'mycelium' && threadAnchor === card.id) return;
    const viewedAt = new Date().toISOString();
    setHoard(previous => previous.map(item => item.id === card.id
      ? { ...item, lastViewed: viewedAt } : item));
    setTrail(previous => appendStep(previous, {
      mode: 'mycelium', anchorId: card.id,
      picks: [{ id: card.id, reason: 'Exploring your connections' }],
    }));
  }

  function exitForage() {
    setTrail(emptyTrail());
  }

  // Nest ops
  function addNest(name, emoji = '✨') {
    const trimmedName = name.trim();
    if (!trimmedName) return false;
    const duplicate = customNests.some((n) => n.name.toLowerCase() === trimmedName.toLowerCase());
    if (duplicate) return false;

    const cleanedEmoji = (emoji || '✨').trim() || '✨';
    const newNest = {
      id: globalThis.crypto?.randomUUID?.() || `nest-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: trimmedName,
      emoji: cleanedEmoji,
      baseKeywords: generateInitialKeywords(trimmedName),
      userKeywords: [],
    };
    setCustomNests((prev) => [...prev, newNest]);
    return true;
  }
  function addKeyword(nestIndex, kw) {
    const trimmed = kw.trim();
    if (!trimmed) return false;
    const lower = trimmed.toLowerCase();
    let added = false;
    setCustomNests((prev) =>
      prev.map((n, i) => {
        if (i !== nestIndex) return n;
        const existing = new Set([
          ...(n.baseKeywords || []),
          ...(n.userKeywords || []),
        ].map((k) => String(k).toLowerCase()));
        if (existing.has(lower)) return n;
        added = true;
        return { ...n, userKeywords: [...(n.userKeywords || []), trimmed] };
      })
    );
    return added;
  }
  function deleteNest(index) {
    const target = customNests[index];
    if (!target) return;
    setCustomNests((prev) => prev.filter((_, i) => i !== index));
    setHoard((prev) => prev.map((card) => (
      (card.nest ?? card.mood) === target.name ? { ...card, nest: 'Unsorted' } : card
    )));
    setSelectedNest((curr) => (curr === target.name ? 'All' : curr));
    exitForage();
  }

  // Filtered hoard by selected nest + live search
  const filteredHoard = useMemo(() => hoard.filter((card) => {
    const assignedNest = card.nest ?? card.mood;
    const matchesNest = selectedNest === 'All' || assignedNest === selectedNest;
    const nestName = customNests.find((nest) => nest.name === assignedNest)?.name || assignedNest || '';
    const searchable = [card.text, card.link, card.imageName, nestName].join(' ').toLowerCase();
    return matchesNest && searchable.includes(searchQuery.trim().toLowerCase());
  }), [hoard, selectedNest, searchQuery, customNests]);

  // Keep ranked IDs and explanations, but render live card data.
  const cardsById = new Map(hoard.map(card => [card.id, card]));
  const cardsByStringId = useMemo(() => new Map(hoard.map(card => [String(card.id), card])), [hoard]);
  const threadsById = useMemo(() => indexThreads(hoard), [hoard]);
  const forageReasons = new Map((forageCards ?? []).map(pick => [pick.id, pick.reason]));
  const visibleCards = forageCards
    ? forageCards.map(pick => cardsById.get(pick.id)).filter(Boolean)
    : filteredHoard;
  const activeAnchor = cardsById.get(threadAnchor);
  const activeLabel = activeForage === 'mycelium' ? 'Mycelium' : activeForage === 'connection' ? 'Your connection' : activeForage === 'related' ? 'Follow a thread'
    : FORAGE_MODES.find(([mode]) => mode === activeForage)?.[1];
  const scopeLabel = activeForage === 'mycelium' ? 'your connections · across all nests' : activeForage === 'connection' ? 'direct link · across nests' : selectedNest === 'All' ? 'all nests' : selectedNest;
  const visitedAnchors = trailAnchors(trail);
  function describeStep(item) {
    if (item.mode !== 'related' && item.mode !== 'connection' && item.mode !== 'mycelium') return FORAGE_MODES.find(([mode]) => mode === item.mode)?.[1] || 'Forage';
    const source = cardsById.get(item.anchorId);
    return (source?.text || source?.imageName || source?.link || 'Saved treasure').slice(0, 48);
  }

  // Helpers for clicking/toggling a nest
  function selectNest(name) {
    exitForage();
    setSelectedNest((curr) => (curr === name ? 'All' : name));
  }
  function handleNestKey(e, name) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectNest(name);
    }
  }

  return (
    <div className="goblinbox-container">
      <header>
        <h1>🟢 GOBLINBOX</h1>
        <p className="subtitle">A delightfully messy place to hoard your strange digital treasures.</p>
        <button className="cta" onClick={() => {
          inputRef.current?.scrollIntoView({ behavior: 'smooth' });
          inputRef.current?.querySelector('textarea')?.focus({ preventScroll: true });
        }}>Click. Hoard. Repeat.</button>
        <p className="question">What will you save?</p>

        <div className="topbar">
          <label className="forage-picker">
            <span className="sr-only">Forage mode</span>
            <select value={forageMode} onChange={event => setForageMode(event.target.value)}>
              {FORAGE_MODES.map(([mode, label]) => <option key={mode} value={mode}>{label}</option>)}
            </select>
          </label>
          <button className="pill" disabled={!hasLoaded} onClick={() => startForage()}>🔎 Forage</button>
          <button className="pill" onClick={exportBackup}>⬇ Export</button>
          <label className="backup-import">
            <span className="sr-only">Import backup file</span>
            <select aria-label="Import behavior" value={importMode} onChange={(event) => setImportMode(event.target.value)}>
              <option value="merge">Merge</option>
              <option value="replace">Replace</option>
            </select>
            <button className="pill" type="button" onClick={() => importInputRef.current?.click()}>⬆ Import</button>
          </label>
          <input ref={importInputRef} type="file" accept="application/json,.json" hidden onChange={importBackup} />
          <button
            className="pill"
            onClick={() => setShowNestManager((s) => !s)}
            aria-expanded={showNestManager}
            aria-controls="nest-dropdown"
          >
            🪺 Manage Nests {showNestManager ? '▴' : '▾'}
          </button>
        </div>
      </header>

      {showNestManager && (
        <>
          <div className="scrim" onClick={() => setShowNestManager(false)} aria-hidden="true" />
          <div id="nest-dropdown" className="dropdown-panel" role="dialog" aria-label="Nest Manager">
            <NestManager
              nests={customNests}
              addNest={addNest}
              addKeyword={addKeyword}
              deleteNest={deleteNest}
            />
          </div>
        </>
      )}

      <div ref={inputRef}>
        <GoblinInput onAdd={addToHoard} customNests={customNests} />
      </div>

      <section className="hoard-status">
        <h2>Your Hoard</h2>
        <p>You’ve gathered {hoard.length} shiny things.</p>
      </section>

      {/* Nests row with clickable filter */}
      <section className="nests">
        {/* All tile */}
        <div
          className={`nest-card ${selectedNest === 'All' ? 'active' : ''}`}
          role="button"
          tabIndex={0}
          aria-pressed={selectedNest === 'All'}
          onClick={() => { exitForage(); setSelectedNest('All'); }}
          onKeyDown={(e) => handleNestKey(e, 'All')}
          title="Show all items"
        >
          <div style={{ fontSize: '1.2rem', marginBottom: '.25rem' }}>✨ All</div>
          <div style={{ opacity: 0.8, fontSize: '0.9rem' }}>{hoard.length} items</div>
        </div>

        {customNests.map((n) => {
          const count = hoard.filter((h) => (h.nest ?? h.mood) === n.name).length;
          const active = selectedNest === n.name;
          return (
            <div
              key={n.id}
              className={`nest-card ${active ? 'active' : ''}`}
              role="button"
              tabIndex={0}
              aria-pressed={active}
              onClick={() => selectNest(n.name)}
              onKeyDown={(e) => handleNestKey(e, n.name)}
              title={`Filter by ${n.name}`}
            >
              <div style={{ fontSize: '1.2rem', marginBottom: '.25rem' }}>
                {n.emoji} {n.name}
              </div>
              <div style={{ opacity: 0.8, fontSize: '0.9rem' }}>{count} items</div>
            </div>
          );
        })}
      </section>

      {/* Filter bar */}
      <section className="filter-bar">
        <span className="chip">{selectedNest === 'All' ? 'Showing: All' : `Showing: ${selectedNest}`}</span>
        {forageCards && <button className="pill ghost" onClick={exitForage}>Back to hoard</button>}
        <label className="hoard-search">
          <span className="sr-only">Search your hoard</span>
          <input type="search" value={searchQuery} onChange={(e) => { exitForage(); setSearchQuery(e.target.value); }} placeholder="Search your hoard…" />
        </label>
        {selectedNest !== 'All' && (
          <button className="pill ghost" onClick={() => { exitForage(); setSelectedNest('All'); }}>Clear filter</button>
        )}
      </section>

      {forageCards && (
        <section className="forage-panel" aria-label="Forage results">
          <h2>{activeLabel}</h2>
          <p role="status">{visibleCards.length} treasures · {scopeLabel}{activeForage !== 'connection' && activeForage !== 'mycelium' && searchQuery.trim() ? ' · matching your search' : ''}</p>
          {activeAnchor && (activeForage === 'related' || activeForage === 'connection') && <p>Following: {(activeAnchor.text || activeAnchor.imageName || activeAnchor.link || 'saved treasure').slice(0, 120)}</p>}
          {trail.steps.length > 1 && (
            <nav className="trail-nav" aria-label="Discovery trail">
              <div className="trail-controls">
                <button type="button" className="pill" disabled={trail.index === 0} onClick={() => setTrail(previous => jumpToStep(previous, previous.index - 1))}>← Back</button>
                <button type="button" className="pill" disabled={trail.index === trail.steps.length - 1} onClick={() => setTrail(previous => jumpToStep(previous, previous.index + 1))}>Forward →</button>
              </div>
              <ol className="trail-crumbs">
                {trail.steps.map((item, index) => (
                  <li key={index}>
                    <button type="button" className="pill" aria-current={index === trail.index ? 'step' : undefined} onClick={() => setTrail(previous => jumpToStep(previous, index))}>{index + 1}. {describeStep(item)}</button>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {activeForage === 'mycelium' && <MyceliumPanel focusId={threadAnchor}
            cardsById={cardsByStringId} threadsById={threadsById} onExplore={exploreMycelium} />}
          {activeForage !== 'related' && activeForage !== 'connection' && activeForage !== 'mycelium' && <button type="button" className="pill" onClick={() => startForage(activeForage)}>Start a fresh forage</button>}
        </section>
      )}

      {/* Hoard list (filtered) */}
      <section className="hoard-list">
  {visibleCards.length === 0 ? (
    <div style={{ opacity: 0.8, fontStyle: 'italic' }}>{forageCards ? (activeForage === 'seasonal' ? 'No treasures from around this date in previous years, within this scope.' : activeForage === 'related' ? 'No deliberate connections, shared words or nest connections in this scope yet.' : 'No treasures in this scope. Try another nest or search.') : 'No items here yet.'}</div>
  ) : (
    visibleCards.map((card) => (
      <React.Fragment key={card.id}>
      {forageCards && activeForage !== 'mycelium' && <p className="forage-reason">✨ {forageReasons.get(card.id)}</p>}
      <GoblinCard
        card={card}
        customNests={customNests}
        onUpdate={updateCard}
      />
      <button type="button" className="pill thread-button" disabled={!hasLoaded} onClick={() => startForage('related', card)}>{visitedAnchors.has(card.id) ? '↩ Revisit this thread' : '🧵 Follow this thread'}</button>
      {activeForage !== 'mycelium' && <button type="button" className="pill mycelium-entry" disabled={!hasLoaded} onClick={() => exploreMycelium(card)}>🍄 Explore Mycelium</button>}
      <ConnectionPanel card={card} cards={hoard} cardsById={cardsByStringId}
        links={threadsById.get(String(card.id)) || []}
        disabled={!hasLoaded}
        onConnect={(targetId, note) => setHoard(previous => connect(previous, card.id, targetId, note))}
        onDisconnect={targetId => setHoard(previous => disconnect(previous, card.id, targetId))}
        onVisit={(target, note) => visitConnection(card, target, note)}
      />
      </React.Fragment>
    ))
  )}
</section>

      <footer>
        <p><strong>Forage:</strong> Rediscover shinies</p>
        <p>© 2025 Mira Ashe</p>
      </footer>
    </div>
  );
}
