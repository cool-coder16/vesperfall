import { describe, it, expect } from 'vitest';
import { game, act, withEssence, endTurn } from './helpers';
import { findCreature, targetSlots } from '../src/engine/engine';
import { CARDS, getCard } from '../src/engine/cards';
import { cardText, levelRiders, scaleAmount } from '../src/engine/levels';
import type { EffectAction, GameState } from '../src/engine/types';

const spells = CARDS.filter((c) => c.type === 'spell' && !c.token);

/** Player 1 has a sturdy creature on the board; it is player 0's turn with plenty of essence. */
function duel(): GameState {
  let st = game();
  st = endTurn(st);
  st = withEssence(st, 1, 10);
  st.players[1].hand = [{ inst: 'tank', cardId: 'd_guard', level: 1 }];
  st = act(st, { type: 'play', player: 1, inst: 'tank' });
  const c = findCreature(st, 'tank')!.c; c.health = c.maxHealth = 30;
  st = endTurn(st);
  return withEssence(st, 0, 10);
}
function cast(cardId: string, level: number, targets: string[] = [], tweak?: (st: GameState) => void): GameState {
  const st = duel();
  st.players[0].hand = [{ inst: 's', cardId, level }];
  tweak?.(st);
  return act(st, { type: 'play', player: 0, inst: 's', targets });
}

describe('spell levels', () => {
  it('scaling amounts grow +1 at levels 3, 5 and 7', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((l) => scaleAmount(4, l))).toEqual([4, 4, 5, 5, 6, 6, 7]);
  });

  it('a damage spell hits harder and gains riders as it levels', () => {
    const base = duel();
    const heroHp = base.players[1].health;
    const l1 = cast('d_lance', 1, ['tank']);
    expect(findCreature(l1, 'tank')!.c.health).toBe(27);
    expect(l1.players[1].health).toBe(heroHp);
    const l4 = cast('d_lance', 4, ['tank']);
    expect(findCreature(l4, 'tank')!.c.health).toBe(26);         // 3 + 1
    expect(l4.players[1].health).toBe(heroHp - 2);               // level 4 rider
    const l7 = cast('d_lance', 7, ['tank'], (st) => { st.players[0].health = 10; });
    expect(findCreature(l7, 'tank')!.c.health).toBe(24);         // 3 + 3
    expect(l7.players[1].health).toBe(heroHp - 2);
    expect(l7.players[0].health).toBe(13);                       // level 7 rider heals the caster
  });

  it('riders do not fire below their level', () => {
    const l3 = cast('d_candle', 3, ['hero:0'], (st) => { st.players[0].health = 10; });
    expect(l3.players[0].hand.length).toBe(0);                   // the spell left the hand and nothing was drawn
    const l4 = cast('d_candle', 4, ['hero:0'], (st) => { st.players[0].health = 10; });
    expect(l4.players[0].hand.length).toBe(1);                   // level 4: draw a card
  });

  it('scaled buffs only raise the stats they already had', () => {
    let st = duel();
    st = endTurn(st); st = endTurn(st);
    st = withEssence(st, 0, 10);
    st.players[0].hand = [{ inst: 'k', cardId: 'd_footman', level: 1 }, { inst: 's', cardId: 'd_shield', level: 3 }];
    st = act(st, { type: 'play', player: 0, inst: 'k' });
    const k = st.players[0].board[0]; const [a, h] = [k.attack, k.health];
    st = act(st, { type: 'play', player: 0, inst: 's', targets: [k.inst] });
    expect(findCreature(st, k.inst)!.c.attack).toBe(a);          // +0 attack stays +0
    expect(findCreature(st, k.inst)!.c.health).toBe(h + 3);      // +2 scaled to +3 at level 3
  });

  it('Husk Tithe summons more husks at levels 4 and 7', () => {
    const husks = (lvl: number) => cast('u_husktithe', lvl).players[0].board.filter((c) => c.cardId === 't_husk').length;
    expect([husks(1), husks(3), husks(4), husks(6), husks(7)]).toEqual([3, 3, 4, 4, 5]);
  });
});

describe('spell definitions', () => {
  it('every rider has a note, and riders never add a new target prompt', () => {
    for (const def of spells) {
      const base = { ...def, effects: (def.effects ?? []).filter((e) => !e.minLevel) };
      for (const e of def.effects ?? []) if (e.minLevel) expect(e.note, def.name).toBeTruthy();
      expect(targetSlots(def), def.name).toEqual(targetSlots(base));
    }
  });
  it('card text mentions exactly the amounts that scale', () => {
    const scaled = (a: EffectAction | undefined, out: number[]) => {
      if (!a || !('scale' in a) || !a.scale) return;
      if ('amount' in a) out.push(a.amount);
      if (a.kind === 'buff') { if (a.attack > 0) out.push(a.attack); if (a.health > 0) out.push(a.health); }
    };
    for (const def of spells) {
      const amounts: number[] = [];
      for (const e of def.effects ?? []) { scaled(e.action, amounts); scaled(e.then?.action, amounts); }
      const marked = [...def.text.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]));
      expect(new Set(marked), def.name).toEqual(new Set(amounts));
      expect(cardText(def, 1), def.name).not.toContain('{');
    }
  });
  it('card text reads the scaled number', () => {
    expect(cardText(getCard('d_lance'), 1)).toBe('Deal 3 damage to an enemy creature.');
    expect(cardText(getCard('d_lance'), 7)).toBe('Deal 6 damage to an enemy creature.');
  });
  it('every spell has two level riders, at levels 4 and 7', () => {
    for (const def of spells) expect(levelRiders(def, 1).map((r) => r.level), def.name).toEqual([4, 7]);
  });
});
