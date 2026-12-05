/**
 * 《文言地城》第一篇《廉頗藺相如列傳》三階段首領戰引擎：
 * - 第一階段（完璧歸趙）：單打「藺相如」
 * - 第二階段（澠池之會）：單打「廉頗」
 * - 第三階段（負荊請罪）：同時對戰「藺相如」＋「廉頗」（雙血條）；先擊倒其中一人後，另一人立即進入「狂暴狀態」（反擊傷害 1.5 倍）。
 */
import type { Question } from '../../types';

export type Level1Phase = 1 | 2 | 3;

export interface PhaseBossState {
  id: 'lin_xiang_ru' | 'lian_po';
  name: string;
  img: string;
  weaponImg: string;
  hp: number;
  maxHp: number;
  enraged: boolean;
}

export interface Level1BattleState {
  phase: Level1Phase;
  storyTitle: string;
  bosses: PhaseBossState[];
  /** 第三階段雙 Boss 時，玩家目前鎖定的目標索引（0 或 1） */
  targetIdx: number;
}

const AV = `${import.meta.env.BASE_URL}resources/avatar`;
export const LIN_BOSS_IMG = `${AV}/lin_xiang_ru/lin_xiang_ru_character.webp`;
export const LIN_WEAPON_IMG = `${AV}/lin_xiang_ru/lin_xiang_ru_weapon.webp`;
export const LIAN_BOSS_IMG = `${AV}/lian_po/lian_po_character.webp`;
export const LIAN_WEAPON_IMG = `${AV}/lian_po/lian_po_weapon.webp`;

export const PHASE_BOSS_MAX_HP = 1000;
export const ENRAGE_DAMAGE_MULTIPLIER = 1.5;

export function createLevel1PhaseState(phase: Level1Phase): Level1BattleState {
  if (phase === 1) {
    return {
      phase: 1,
      storyTitle: '第一階段・完璧歸趙',
      targetIdx: 0,
      bosses: [
        {
          id: 'lin_xiang_ru',
          name: '藺相如',
          img: LIN_BOSS_IMG,
          weaponImg: LIN_WEAPON_IMG,
          hp: PHASE_BOSS_MAX_HP,
          maxHp: PHASE_BOSS_MAX_HP,
          enraged: false,
        },
      ],
    };
  }
  if (phase === 2) {
    return {
      phase: 2,
      storyTitle: '第二階段・澠池之會',
      targetIdx: 0,
      bosses: [
        {
          id: 'lian_po',
          name: '廉頗',
          img: LIAN_BOSS_IMG,
          weaponImg: LIAN_WEAPON_IMG,
          hp: PHASE_BOSS_MAX_HP,
          maxHp: PHASE_BOSS_MAX_HP,
          enraged: false,
        },
      ],
    };
  }
  return {
    phase: 3,
    storyTitle: '第三階段・負荊請罪',
    targetIdx: 0,
    bosses: [
      {
        id: 'lin_xiang_ru',
        name: '藺相如',
        img: LIN_BOSS_IMG,
        weaponImg: LIN_WEAPON_IMG,
        hp: PHASE_BOSS_MAX_HP,
        maxHp: PHASE_BOSS_MAX_HP,
        enraged: false,
      },
      {
        id: 'lian_po',
        name: '廉頗',
        img: LIAN_BOSS_IMG,
        weaponImg: LIAN_WEAPON_IMG,
        hp: PHASE_BOSS_MAX_HP,
        maxHp: PHASE_BOSS_MAX_HP,
        enraged: false,
      },
    ],
  };
}

/** 依題目關鍵詞對應《廉頗藺相如列傳》三個故事階段（1＝完璧歸趙；2＝澠池之會；3＝負荊請罪） */
export function classifyLianLinStory(q: Pick<Question, 'question' | 'answers'>): Level1Phase {
  const text = `${q.question} ${(q.answers ?? []).join(' ')}`;
  if (/澠池|鼓瑟|盆缻|缻|濺|左右皆靡|咸陽|石城|三十日|竟酒|送至境|太子/.test(text)) {
    return 2;
  }
  if (/廉頗|負荊|肉袒|私讎|兩虎|引車|避匿|宣言|刎頸|上卿|位在.*右|舍人.*諫|鄙賤|寬之|駑|趙之良將/.test(text)) {
    return 3;
  }
  if (/璧|柱|齋戒|九賓|從者|衣褐|徑道|瑕|均之|秦貪|十五城|完璧|怒髮|上大夫|繆賢|亡走燕|湯鑊|睨柱|乃辭謝/.test(text)) {
    return 1;
  }
  return 1;
}

/** 挑選符合當前階段故事的未作答題目索引；若該故事題目已出盡則順延下一個可用索引 */
export function pickQuestionIndexForPhase(
  questions: readonly Question[],
  phase: Level1Phase,
  usedQuestionIndices: ReadonlySet<number>,
  fallbackIndex: number,
): number {
  for (let i = 0; i < questions.length; i++) {
    if (!usedQuestionIndices.has(i) && classifyLianLinStory(questions[i]) === phase) {
      return i;
    }
  }
  for (let i = 0; i < questions.length; i++) {
    if (!usedQuestionIndices.has(i)) return i;
  }
  return questions.length > 0 ? fallbackIndex % questions.length : 0;
}

export interface PhaseDamageResult {
  nextState: Level1BattleState;
  phaseAdvancedTo: Level1Phase | null;
  newlyEnragedBossName: string | null;
  allDefeated: boolean;
  /** 供 HUD 顯示之主血條數值 */
  hudEnemyHp: number;
  hudMaxEnemyHp: number;
  announcement: string | null;
}

/**
 * 對當前階段目標造成傷害，並自動處理：
 * - 第一／二階段歸零 → 無縫轉場進入下一階段；
 * - 第三階段雙 Boss 先倒一人 → 另一人立即進入狂暴狀態；
 * - 第三階段兩人皆歸零 → 宣告本關大獲全勝。
 */
export function applyDamageToLevel1State(
  state: Level1BattleState,
  damage: number,
): PhaseDamageResult {
  const activeIdx =
    state.bosses[state.targetIdx]?.hp > 0
      ? state.targetIdx
      : Math.max(0, state.bosses.findIndex((b) => b.hp > 0));

  const updatedBosses = state.bosses.map((b, idx) =>
    idx === activeIdx ? { ...b, hp: Math.max(0, b.hp - damage) } : b,
  );

  // 階段一／二：單首領歸零即進入下一階段
  if (state.phase < 3) {
    const solo = updatedBosses[0];
    if (solo.hp <= 0) {
      const nextPhase = (state.phase + 1) as Level1Phase;
      const nextState = createLevel1PhaseState(nextPhase);
      return {
        nextState,
        phaseAdvancedTo: nextPhase,
        newlyEnragedBossName: null,
        allDefeated: false,
        hudEnemyHp: nextState.bosses[0].hp,
        hudMaxEnemyHp: nextState.bosses[0].maxHp,
        announcement:
          nextPhase === 2
            ? '【第二階段・澠池之會】廉頗出陣迎戰！'
            : '【第三階段・負荊請罪】廉頗、藺相如雙將同陣！先倒一人則餘者狂暴！',
      };
    }
    return {
      nextState: { ...state, bosses: updatedBosses },
      phaseAdvancedTo: null,
      newlyEnragedBossName: null,
      allDefeated: false,
      hudEnemyHp: solo.hp,
      hudMaxEnemyHp: solo.maxHp,
      announcement: null,
    };
  }

  // 階段三：雙 Boss 同時作戰
  const aliveBosses = updatedBosses.filter((b) => b.hp > 0);
  if (aliveBosses.length === 0) {
    return {
      nextState: { ...state, bosses: updatedBosses },
      phaseAdvancedTo: null,
      newlyEnragedBossName: null,
      allDefeated: true,
      hudEnemyHp: 0,
      hudMaxEnemyHp: PHASE_BOSS_MAX_HP,
      announcement: null,
    };
  }

  let newlyEnragedBossName: string | null = null;
  const finalBosses = updatedBosses.map((b) => {
    if (aliveBosses.length === 1 && b.hp > 0 && !b.enraged) {
      newlyEnragedBossName = b.name;
      return { ...b, enraged: true };
    }
    return b;
  });

  const nextTargetIdx = finalBosses.findIndex((b) => b.hp > 0);
  const focused = finalBosses[Math.max(0, nextTargetIdx)];

  return {
    nextState: {
      ...state,
      bosses: finalBosses,
      targetIdx: Math.max(0, nextTargetIdx),
    },
    phaseAdvancedTo: null,
    newlyEnragedBossName,
    allDefeated: false,
    hudEnemyHp: focused.hp,
    hudMaxEnemyHp: focused.maxHp,
    announcement: newlyEnragedBossName
      ? `${newlyEnragedBossName}見同袍倒下，怒氣衝冠進入【狂暴狀態】！`
      : null,
  };
}
