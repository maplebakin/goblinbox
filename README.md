# GoblinBox

GoblinBox is a cozy React + Vite playground for stashing the delightfully weird things you find online. Drop in screenshots, links, or little notes and the app will suggest which "nest" (collection) they should live in based on the keywords you curate.

## Highlights
- **Smarter auto-sorting** – The Goblin Oracle now weighs base keywords, your custom keywords, image names, and even URL fragments to pick the most relevant nest automatically.
- **Friendly nest management** – Duplicate nest names and keywords are prevented with inline feedback, so every collection stays unique.
- **Drag, drop, paste** – Images, URLs, and text can all be tossed into the hoard; cards can be edited or re-assigned after the fact.
- **Local persistence** – Your hoard and nests live in `localStorage`, so shinies are still there on refresh.

## Forage: curiosity without a to-do list

- **Forgotten shinies:** least recently foraged cards, using saved date for unseen cards.
- **Unexpected pairings:** deterministic picks that favor neglected items, different nests and low word overlap. The relationship is yours to discover; the app does not claim to infer meaning.
- **Around this time:** treasures from earlier years within 21 calendar days of today's month/day, including across New Year.
- **Follow this thread:** start from any card and explore shared words or a shared assigned nest. No fabricated results if nothing matches.

All modes work within the current nest and search scope. Changing either returns to the regular hoard. Results keep their ranked order while displaying live edits. Showing a result updates its existing `lastViewed` field; nothing changes the contents or assignments of your cards. All analysis is local and deterministic, with no AI service or new dependency.

### Discovery trails

Follow threads from one card to another without losing your starting point. Back, Forward, and clickable breadcrumbs restore the exact ranked IDs and reasons from each step (live card content still comes from the hoard). Choosing a different thread after going back replaces the forward branch, like browser history. Previously followed anchors in the active path are marked as revisits, not blocked. Starting a fresh forage, changing scope, importing, or leaving Forage clears the trail; trails are session-only and never modify your collection. Revisiting history does not update `lastViewed` again.

### Your connections (Resonance)

Tie a thread between any two treasures, across nests, with an optional note about why they belong together. Threads are undirected, stored once in existing card metadata, and visible from both endpoints. Unlinking removes the relationship, not the treasures. They are distinct from inferred keyword matches: deliberate links rank first in related Forage results within the selected scope. Opening a saved link explicitly visits its target across filters, with normal trail navigation. No connections are created automatically. Backup export includes thread metadata; replace restores valid links and merge preserves existing cards and notes while importing new valid links. Older backups without threads continue to work.

### Mycelium: walk your own connections

Choose **Explore Mycelium** on any treasure to see its immediate neighborhood of deliberate threads, even across nest and search filters. Each branch shows your original note, its destination's nest, and a small preview of what lies beyond (excluding the immediate return). Select a neighbor to make it the new center; the existing Back, Forward and breadcrumbs work across Forage, direct links and Mycelium. Only the newly opened center updates its last-viewed date, not the previewed treasures. History revisits do not update dates. The neighborhood is calculated from live links, so edits and unlinks appear immediately. Large neighborhoods start with eight branches and can be expanded. Isolated treasures are welcome; there are no invented edges, progress meters, or new storage formats.

Run the pure discovery-engine tests with `npm test`.

## Getting started
```bash
npm install
npm run dev
```
Then visit the printed URL (typically <http://localhost:5173>) to open the GoblinBox UI.

## Scripts
- `npm run dev` – start the Vite dev server with HMR.
- `npm run build` – produce a production build.
- `npm run preview` – serve the production build locally.
- `npm run lint` – run ESLint across the project.

## Project structure
- `src/App.jsx` – top-level orchestration: hoard state, filters, and nest management.
- `src/components/` – UI components such as `GoblinInput`, `GoblinCard`, and `NestManager`.
- `src/utils/keywordOracle.js` – heuristics for seeding new nests with starter keywords.
- `src/GoblinBox.css` – primary styling for the application.

Have fun hoarding!
