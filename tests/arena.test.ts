import { describe, it, expect } from 'vitest';
import { arenaPayout, ARENA, ECONOMY } from '../src/firebase/profile';
import { BOTS } from '../src/ai/bots';

describe('arena payouts', () => {
  it('pays more cinders for harder bots', () => {
    const pay = BOTS.map((b) => arenaPayout(b.level, 'cinders').cinders);
    for (let i = 1; i < pay.length; i++) expect(pay[i]).toBeGreaterThan(pay[i - 1]);
    expect(arenaPayout(1, 'cinders')).toEqual({ cinders: 30, packs: 0 });
  });
  it('offers reliquaries only against the hardest bots', () => {
    for (const b of BOTS) {
      const { packs, cinders } = arenaPayout(b.level, 'reliquary');
      expect(cinders).toBe(0);
      expect(packs > 0).toBe(b.level >= ARENA.minReliquaryLevel);
    }
  });
  it('stays inside the per-grant bounds enforced by the security rules', () => {
    for (const b of BOTS) for (const kind of ['cinders', 'reliquary'] as const) {
      const { cinders, packs } = arenaPayout(b.level, kind);
      expect(cinders).toBeLessThanOrEqual(ECONOMY.maxRewardCinders);
      expect(packs).toBeLessThanOrEqual(ECONOMY.maxRewardPacks);
    }
  });
});
