import { describe, expect, it } from 'vitest';
import { LEVELS_DATA } from '../../data/levels';
import { LEVEL_END_COPY, getLevelEndCopy } from './levelEndCopy';

describe('levelEndCopy（十二關勝／敗節錄引文契約）', () => {
  it('覆蓋全部 12 關且每關勝／敗引文均非空', () => {
    for (const lvl of LEVELS_DATA) {
      const copy = LEVEL_END_COPY[lvl.id];
      expect(copy, `關卡 ${lvl.id}`).toBeDefined();
      expect(copy.victoryLines.length).toBeGreaterThan(0);
      expect(copy.defeatLines.length).toBeGreaterThan(0);
      expect(copy.victoryLines.every(l => l.trim().length > 0)).toBe(true);
      expect(copy.defeatLines.every(l => l.trim().length > 0)).toBe(true);
    }
  });

  it('嚴守 HKDSE 指定節錄禁句（不含非節錄名句）且第 12 關「箇」字正確', () => {
    const allText = Object.values(LEVEL_END_COPY)
      .flatMap(c => [...c.victoryLines, ...c.defeatLines])
      .join('');
    expect(allText).not.toContain('鞠躬盡瘁');
    expect(allText).not.toContain('朽木不可雕');
    expect(allText).not.toContain('北冥有魚');
    expect(allText).not.toContain('至人無己');
    expect(LEVEL_END_COPY[12].defeatLines.join('')).toContain('箇');
  });

  it('未知 levelId 安全回退至預設引文', () => {
    expect(getLevelEndCopy(undefined).victoryLines.length).toBeGreaterThan(0);
    expect(getLevelEndCopy(999).defeatLines.length).toBeGreaterThan(0);
  });
});
