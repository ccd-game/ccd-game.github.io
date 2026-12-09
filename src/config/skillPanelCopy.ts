/**
 * 戰鬥介面技能欄預留文案（reply-001 §3.3 審定）
 * 技能系統正式接線後，各槽將改接 data/characters.ts 之 leaderSkill / activeSkills。
 */
export const SKILL_PANEL_COPY = {
  slotEmpty: '未開放',
  slotLocked: '未解鎖',
  panelHint: '技能尚未開放',
  ariaDisabled: '技能槽未開放',
} as const;
