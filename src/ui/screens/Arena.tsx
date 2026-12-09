import { useState } from 'preact/hooks';
import { navigate, profile } from '../../state/store';
import { TopBar, BotPortrait } from '../Chrome';
import { BOTS, type BotProfile } from '../../ai/bots';
import { validateDeck } from '../../engine/deck';
import { arenaPayout, ARENA, type ArenaPrize } from '../../firebase/profile';
import { deckToSpec } from './Decks';
import { sfx } from '../../audio/synth';

const FACTION_LABEL = { dawn: 'Dawnvigil', umbral: 'Umbral Court', neutral: 'Unaligned' } as const;

function Prize({ level, prize }: { level: number; prize: ArenaPrize }) {
  const { cinders, packs } = arenaPayout(level, prize);
  if (cinders > 0) return <span><i class="cinder-icon" /> {cinders}</span>;
  if (packs > 0) return <span><i class="pack-icon" /> ×{packs}</span>;
  return <span class="muted">No reliquary at this level</span>;
}

/** The arena: replayable bot matches that pay a prize of your choosing on every win. */
export function Arena() {
  const p = profile.value!;
  const decks = p.decks.map((d) => ({ deck: d, problems: validateDeck(deckToSpec(d, p.collection)) }));
  const firstValid = decks.find((d) => d.problems.length === 0)?.deck.id;
  const [deckId, setDeckId] = useState<string>(decks.find((d) => d.deck.id === p.activeDeck && d.problems.length === 0)?.deck.id ?? firstValid ?? '');
  const [prize, setPrize] = useState<ArenaPrize>('cinders');
  const [picked, setPicked] = useState<BotProfile | null>(null);
  const ready = !!deckId;
  const start = (b: BotProfile) => { sfx('click'); navigate({ name: 'match', mode: 'arena', botId: b.id, deckId, prize }); };

  return (
    <main class="screen narrow">
      <TopBar title="Arena" />
      <h2 class="mb">The Arena</h2>
      <p class="muted mb">Wager your deck against any opponent. Choose the prize before the match: win and it is yours, lose and the stake is forfeit. Harder opponents pay more, and only the hardest will stake a reliquary. The arena is open to every difficulty from the start and can be played as often as you like.</p>

      <div class="panel">
        <div class="field">
          <label for="adeck">Your deck</label>
          <select id="adeck" value={deckId} onChange={(e) => setDeckId((e.target as HTMLSelectElement).value)}>
            {decks.map(({ deck, problems }) => <option key={deck.id} value={deck.id} disabled={problems.length > 0}>{deck.name} ({deck.cards.length}/30){problems.length ? ' · invalid' : ''}</option>)}
          </select>
        </div>
        <div class="field">
          <label id="aprize">Prize on a win</label>
          <div class="btn-row" role="radiogroup" aria-labelledby="aprize">
            <button class={`btn ${prize === 'cinders' ? 'primary' : ''}`} role="radio" aria-checked={prize === 'cinders'} onClick={() => { sfx('click'); setPrize('cinders'); }}><i class="cinder-icon" /> Cinders</button>
            <button class={`btn ${prize === 'reliquary' ? 'primary' : ''}`} role="radio" aria-checked={prize === 'reliquary'} onClick={() => { sfx('click'); setPrize('reliquary'); }}><i class="pack-icon" /> Reliquary</button>
          </div>
          {prize === 'reliquary' && <p class="hint">Reliquary stakes are only offered by opponents of difficulty {ARENA.minReliquaryLevel} or higher.</p>}
        </div>
        {!ready && <p class="error">None of your decks are valid yet. Finish a 30-card deck in the <a href="#/decks" onClick={(e) => { e.preventDefault(); navigate({ name: 'decks' }); }}>Deck forge</a> first.</p>}
      </div>

      <div class="ladder mt">
        {BOTS.map((b) => {
          const { cinders, packs } = arenaPayout(b.level, prize);
          const offered = cinders > 0 || packs > 0;
          return (
            <div key={b.id} class="ladder-node">
              <BotPortrait motif={b.portrait.motif} seed={b.portrait.seed} faction={b.faction} />
              <div>
                <div class="lvl">Difficulty {b.level}/12 · {FACTION_LABEL[b.faction]}</div>
                <h3>{b.name}, {b.title}</h3>
                <p class="story">{b.playstyle}</p>
                <div class="rewards mt"><span class="muted">Prize:</span><Prize level={b.level} prize={prize} /></div>
              </div>
              <div class="actions"><button class="btn primary" disabled={!ready || !offered} onClick={() => setPicked(b)}>{offered ? 'Enter' : 'No stake'}</button></div>
            </div>
          );
        })}
      </div>

      {picked && (
        <div class="bot-intro" role="dialog" aria-modal="true" aria-label={`Arena match against ${picked.name}`} onKeyDown={(e) => { if (e.key === 'Escape') setPicked(null); }}>
          <div class="panel">
            <BotPortrait motif={picked.portrait.motif} seed={picked.portrait.seed} faction={picked.faction} />
            <h2>{picked.name}</h2>
            <p class="gold">{picked.title} · difficulty {picked.level}/12</p>
            <p class="lore">{picked.lore}</p>
            <p><b>Prize on a win:</b> <Prize level={picked.level} prize={prize} /></p>
            <p class="muted">"{picked.lines.intro}"</p>
            <div class="btn-row" style="justify-content:center">
              <button class="btn primary big" autoFocus onClick={() => start(picked)}>Enter the arena</button>
              <button class="btn ghost" onClick={() => setPicked(null)}>Back</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
