import { describe, expect, it } from 'vitest';
import {
  applyDamageToLevel1State,
  classifyLianLinStory,
  createLevel1PhaseState,
  pickQuestionIndexForPhase,
} from './level1MultiBoss';
import type { Question } from '../../types';

describe('level1MultiBoss', () => {
  it('classifies Sheet 1 questions into the 3 historical stories', () => {
    expect(classifyLianLinStory({ question: '「城入趙而璧留秦；城不入，臣請_____。」', answers: ['完璧歸趙'] })).toBe(1);
    expect(classifyLianLinStory({ question: '秦王在澠池之會要求趙王「鼓瑟」，其用意是甚麼？', answers: ['羞辱趙王'] })).toBe(2);
    expect(classifyLianLinStory({ question: '「廉頗聞之，_____。」', answers: ['肉袒負荊'] })).toBe(3);
  });

  it('transitions Phase 1 -> Phase 2 -> Phase 3 and enrages survivor when first Phase 3 boss falls', () => {
    const p1 = createLevel1PhaseState(1);
    expect(p1.bosses).toHaveLength(1);
    expect(p1.bosses[0].name).toBe('藺相如');

    const toP2 = applyDamageToLevel1State(p1, 1000);
    expect(toP2.phaseAdvancedTo).toBe(2);
    expect(toP2.nextState.bosses[0].name).toBe('廉頗');
    expect(toP2.allDefeated).toBe(false);

    const toP3 = applyDamageToLevel1State(toP2.nextState, 1000);
    expect(toP3.phaseAdvancedTo).toBe(3);
    expect(toP3.nextState.bosses).toHaveLength(2);
    expect(toP3.nextState.bosses.map((b) => b.name)).toEqual(['藺相如', '廉頗']);

    // Defeat first boss in Phase 3 -> survivor enters enraged state
    const enrageRes = applyDamageToLevel1State(toP3.nextState, 1000);
    expect(enrageRes.allDefeated).toBe(false);
    expect(enrageRes.newlyEnragedBossName).toBe('廉頗');
    expect(enrageRes.nextState.bosses[1].enraged).toBe(true);

    // Defeat survivor -> victory
    const winRes = applyDamageToLevel1State(enrageRes.nextState, 1000);
    expect(winRes.allDefeated).toBe(true);
  });

  it('picks questions matching the active phase first', () => {
    const qs: Question[] = [
      { id: 1, type: '內容', question: '廉頗為何負荊請罪？', answer: '謝罪', answers: ['謝罪'], options: [] },
      { id: 2, type: '內容', question: '澠池之會秦王為何擊缻？', answer: '屈服', answers: ['屈服'], options: [] },
      { id: 3, type: '內容', question: '相如如何完璧歸趙？', answer: '智謀', answers: ['智謀'], options: [] },
    ];
    const used = new Set<number>();
    expect(pickQuestionIndexForPhase(qs, 1, used, 0)).toBe(2);
    expect(pickQuestionIndexForPhase(qs, 2, used, 0)).toBe(1);
    expect(pickQuestionIndexForPhase(qs, 3, used, 0)).toBe(0);
  });
});
