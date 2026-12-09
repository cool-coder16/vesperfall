import { useState } from 'preact/hooks';
import { navigate, profile } from '../../state/store';
import { TopBar, BotPortrait } from '../Chrome';
import { BOTS, type BotProfile } from '../../ai/bots';
import { validateDeck } from '../../engine/deck';
import { deckToSpec } from './Decks';
import { sfx } from '../../audio/synth';

const FACTION_LABEL = { dawn: 'Dawnvigil', umbral: 'Umbral Court', neutral: 'Unaligned' } as const;

/** Twelve pips, filled up to the bot's difficulty. */
function Difficulty({ level }: { level: number }) {
  return <span class="difficulty" role="img" aria-label={`Difficulty ${level} of 12`}>{Array.from({ length: 12 }, (_, i) => <i key={i} class={i < level ? 'on' : ''} />)}</span>;
}

export function Practice() {
  const p = profile.value;
  const decks = p ? p.decks.map((d) => ({ deck: d, problems: validateDeck(deckToSpec(d, p.collection)) })) : [];
  const firstValid = decks.find((d) => d.problems.length === 0)?.deck.id;
  const [deckId, setDeckId] = useState<string>(p ? (decks.find((d) => d.deck.id === p.activeDeck && d.problems.length === 0)?.deck.id ?? firstValid ?? '') : 'starter_dawn');
  const [picked, setPicked] = useState<BotProfile | null>(null);
  const ready = p ? !!deckId : true;
  const start = (b: BotProfile) => { sfx('click'); navigate({ name: 'match', mode: 'practice', botId: b.id, deckId: deckId || undefined }); };

  return (
    <main class="screen narrow">
      <TopBar title="Practice" />
      <h2 class="mb">Practice</h2>
      <p class="muted mb">Face any opponent at any difficulty. Practice matches earn no rewards and change no stats, so try the hard ones without risk.</p>

      <div class="panel">
        <div class="field">
          <label for="pdeck">Your deck</label>
          {p ? (
            <select id="pdeck" value={deckId} onChange={(e) => setDeckId((e.target as HTMLSelectElement).value)}>
              {decks.map(({ deck, problems }) => <option key={deck.id} value={deck.id} disabled={problems.length > 0}>{deck.name} ({deck.cards.length}/30){problems.length ? ' · invalid' : ''}</option>)}
            </select>
          ) : (
            <select id="pdeck" value={deckId} onChange={(e) => setDeckId((e.target as HTMLSelectElement).value)}>
              <option value="starter_dawn">Emberhearth Vigil (Dawn starter)</option>
              <option value="starter_umbral">Court of Husks (Umbral starter)</option>
            </select>
          )}
        </div>
        {p && !ready && <p class="error">None of your decks are valid yet. Finish a 30-card deck in the <a href="#/decks" onClick={(e) => { e.preventDefault(); navigate({ name: 'decks' }); }}>Deck forge</a> first.</p>}
        {!p && <p class="hint">Playing as a guest with a starter deck. <a href="#/auth/signup" onClick={(e) => { e.preventDefault(); navigate({ name: 'auth', mode: 'signup' }); }}>Create an account</a> to practise with your own decks.</p>}
      </div>

      <div class="ladder mt">
        {BOTS.map((b) => (
          <div key={b.id} class="ladder-node">
            <BotPortrait motif={b.portrait.motif} seed={b.portrait.seed} faction={b.faction} />
            <div>
              <div class="lvl">Difficulty {b.level}/12 · {FACTION_LABEL[b.faction]} · cards at level {b.cardLevel}</div>
              <h3>{b.name}, {b.title}</h3>
              <Difficulty level={b.level} />
              <p class="story">{b.playstyle}</p>
            </div>
            <div class="actions"><button class="btn primary" disabled={!ready} onClick={() => setPicked(b)}>Practice</button></div>
          </div>
        ))}
      </div>

      {picked && (
        <div class="bot-intro" role="dialog" aria-modal="true" aria-label={`Practice against ${picked.name}`} onKeyDown={(e) => { if (e.key === 'Escape') setPicked(null); }}>
          <div class="panel">
            <BotPortrait motif={picked.portrait.motif} seed={picked.portrait.seed} faction={picked.faction} />
            <h2>{picked.name}</h2>
            <p class="gold">{picked.title} · difficulty {picked.level}/12</p>
            <p class="lore">{picked.lore}</p>
            <p><b>Personality:</b> {picked.personality}</p>
            <p><b>Deck:</b> {picked.deck.name}</p>
            <div class="btn-row" style="justify-content:center">
              <button class="btn primary big" autoFocus onClick={() => start(picked)}>Begin practice</button>
              <button class="btn ghost" onClick={() => setPicked(null)}>Back</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
