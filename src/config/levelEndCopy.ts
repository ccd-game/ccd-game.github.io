/**
 * 十二關香港 DSE 指定文言範文之通關（勝）與戰敗（敗）結算短語。
 * 嚴守 level-quote-from-set-text：每句均出自各關指定節錄原文（經 Grok Bot Worker reply-001 逐字核對）。
 */
export interface LevelEndCopy {
  /** 通關引文行（顯示於 VictoryScreen） */
  victoryLines: readonly string[];
  /** 戰敗引文行（顯示於 GameOverScreen） */
  defeatLines: readonly string[];
}

export const LEVEL_END_COPY: Record<number, LevelEndCopy> = {
  1: {
    victoryLines: ['完璧歸趙', '先國家之急而後私讎。'],
    defeatLines: ['兩虎共鬥，', '其勢不俱生。'],
  },
  2: {
    victoryLines: ['元和四年九月二十八日，遊西山。', '心凝形釋，與萬化冥合。', '故為之文以志。'],
    defeatLines: ['自余為僇人，', '居是州，恒惴慄。'],
  },
  3: {
    victoryLines: ['先天下之憂而憂，', '後天下之樂而樂。'],
    defeatLines: ['去國懷鄉，', '憂讒畏譏。'],
  },
  4: {
    victoryLines: ['道之所存，', '師之所存也。'],
    defeatLines: ['惑而不從師，', '其為惑也，終不解矣。'],
  },
  5: {
    victoryLines: ['鍥而不舍，', '金石可鏤。'],
    defeatLines: ['蟹六跪而二螯，', '用心躁也。'],
  },
  6: {
    victoryLines: ['克己復禮為仁，', '君子坦蕩蕩。'],
    defeatLines: ['小人長戚戚，', '未知其仁也。'],
  },
  7: {
    victoryLines: ['二者不可得兼，', '舍生而取義者也。'],
    defeatLines: ['萬鍾不辯禮義，', '此之謂失其本心。'],
  },
  8: {
    victoryLines: ['無所可用，', '安所困苦哉！'],
    defeatLines: ['今子之言，', '大而無用。'],
  },
  9: {
    victoryLines: ['受任於敗軍之際，', '奉命於危難之間。'],
    defeatLines: ['今當遠離，', '臨表涕零。'],
  },
  10: {
    victoryLines: ['六國破滅，', '弊在賂秦。'],
    defeatLines: ['奉之彌繁，', '侵之愈急。'],
  },
  11: {
    victoryLines: ['舉杯邀明月，', '對影成三人。'],
    defeatLines: ['花間一壺酒，', '獨酌無相親。'],
  },
  12: {
    victoryLines: ['大江東去，', '浪淘盡千古風流人物。'],
    defeatLines: ['這次第，', '怎一箇愁字了得！'],
  },
};

export const DEFAULT_LEVEL_END_COPY: LevelEndCopy = LEVEL_END_COPY[2];

export function getLevelEndCopy(levelId?: number | null): LevelEndCopy {
  if (levelId != null && Object.prototype.hasOwnProperty.call(LEVEL_END_COPY, levelId)) {
    return LEVEL_END_COPY[levelId];
  }
  return DEFAULT_LEVEL_END_COPY;
}
