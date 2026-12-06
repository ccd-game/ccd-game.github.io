/**
 * 題庫與關主台詞的延遲載入模組。
 * 將 QUESTION_BANK.md（51 KB）、BOSS_SPEECHES.md 與干擾字池（data/distractors.ts）
 * 從首屏入口（index.js）拆出，改於進入主頁預熱或選擇關卡時才非同步載入與解析。
 */
import type { LevelConfig, Question } from '../../types';
import { parseBossSpeeches } from '../utils/speechParser';
import { parseQuestionBank } from '../utils/questionParser';
import { buildQuestionBoard } from '../../data/questionBoard';
import bossSpeechesMd from '../../BOSS_SPEECHES.md?raw';
import questionBankMd from '../../QUESTION_BANK.md?raw';

let cachedBank: Question[] | null = null;
let cachedSpeeches: ReturnType<typeof parseBossSpeeches> | null = null;

function getQuestionBank(): Question[] {
  if (!cachedBank) cachedBank = parseQuestionBank(questionBankMd);
  return cachedBank;
}

function getBossSpeeches(): ReturnType<typeof parseBossSpeeches> {
  if (!cachedSpeeches) cachedSpeeches = parseBossSpeeches(bossSpeechesMd);
  return cachedSpeeches;
}

/** 取得含台詞注入的關卡設定（不修改原始 LEVELS_DATA，可安全重複呼叫） */
export function enrichLevelWithSpeeches(level: LevelConfig): LevelConfig {
  const speeches = getBossSpeeches()[level.id];
  if (!speeches) return level;
  return {
    ...level,
    startSpeech: speeches.startSpeech,
    victorySpeech: speeches.victorySpeech,
    defeatSpeech: speeches.defeatSpeech,
    hpThresholds: speeches.hpThresholds,
  };
}

/** 為指定關卡篩選題目並生成干擾字盤面 */
export function buildQuestionsForLevel(level: LevelConfig): Question[] {
  return getQuestionBank()
    .filter(q => level.sheetIds.includes(Number(q.id)))
    .map(q => ({
      ...q,
      options: buildQuestionBoard(q),
    }))
    .sort((a, b) => a.id - b.id);
}

/** 若單題缺少盤面，動態補建 */
export function buildFallbackBoard(q: Question): string[] {
  return buildQuestionBoard(q);
}

/** 取得完整解析後的題庫（供溫故重煉場解析手札題目與盤面使用） */
export function getAllQuestions(): Question[] {
  return getQuestionBank();
}
