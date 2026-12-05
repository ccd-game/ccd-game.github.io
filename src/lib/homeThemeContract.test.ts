import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { EQUIPMENT_CATALOG } from '../../data/equipment';

const ROOT = path.resolve(__dirname, '../..');
const PUB = path.join(ROOT, 'public/resources');

describe('主頁日／夜美術與硬鎖回歸契約（reply-004 / decision-004）', () => {
  it('日／夜全頁山水、底欄、1920px 金環、HUD-S3 與三層卷軸均齊備原檔 PNG', () => {
    const requiredPngs = [
      'background/xuan-shanshui-page-bg-r11-full844.png',
      'background/xuan-shanshui-page-bg-r11-full844@2x.png',
      'background/xuan-shanshui-page-bg-night-full844.png',
      'background/xuan-shanshui-page-bg-night-full844@2x.png',
      'ui/chrome/bottom-bar-shell-day.png',
      'ui/chrome/bottom-bar-shell-night.png',
      'ui/chrome/nav-gold-frame-1920-day.png',
      'ui/chrome/nav-gold-frame-1920-night.png',
      'ui/chrome/hud-s3-orb-day.png',
      'ui/chrome/hud-s3-orb-night.png',
      'ui/chrome/hud-s3-exp-fill-day.png',
      'ui/chrome/hud-s3-exp-fill-night.png',
      'ui/chrome/hud-s3-sta-day.png',
      'ui/chrome/hud-s3-sta-night.png',
      'ui/chrome/hud-s3-coin-day.png',
      'ui/chrome/hud-s3-coin-night.png',
      'ui/scroll-enter/axle-left.png',
      'ui/scroll-enter/axle-right.png',
      'ui/scroll-enter/paper.png',
      'ui/scroll-enter/open.png',
      'ui/scroll-enter/axle-left-night.png',
      'ui/scroll-enter/axle-right-night.png',
      'ui/scroll-enter/paper-night.png',
      'ui/scroll-enter/open-night.png',
    ];
    for (const rel of requiredPngs) {
      expect(fs.existsSync(path.join(PUB, rel)), `缺 PNG 原檔：${rel}`).toBe(true);
    }
  });

  it('禁止以 CSS invert() 反色山水或 brightness(0.78) 壓暗底欄；鎖定日／夜玉佩光掃峰 α', () => {
    const indexCss = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
    const chromeCss = fs.readFileSync(path.join(ROOT, 'src/styles/home-chrome.css'), 'utf8');

    expect(indexCss).not.toMatch(/\.dark-mode\s+\.home-shanshui\s+img\s*\{[^}]*invert\(/);
    expect(indexCss).toContain('xuan-shanshui-page-bg-night-full844');
    expect(indexCss).toContain('--hud-vnext-zone-h: 121.8px');
    expect(indexCss).toContain('top: calc(-1 * var(--hud-vnext-zone-h))');
    expect(indexCss).toMatch(/\.dark-mode\s+\.home-cta\s*\{[^}]*color:\s*#f7e6ba/);
    expect(chromeCss).not.toMatch(/brightness\(0\.78\)/);
    expect(chromeCss).toMatch(/rgba\(255,\s*251,\s*238,\s*0\.52\)/);
    expect(chromeCss).toMatch(/rgba\(255,\s*234,\s*174,\s*0\.44\)/);
    expect(chromeCss).toMatch(/\.dark-mode\s+\.home-hud-vnext-sheen\s*\{\s*mix-blend-mode:\s*screen;/);
  });

  it('BOSS_SPEECHES.md 已清除全部非節錄禁句並對齊 L12 正體異體字', () => {
    const speeches = fs.readFileSync(path.join(ROOT, 'BOSS_SPEECHES.md'), 'utf8');
    for (const banned of ['尚能飯否', '朽木不可雕', '北冥有魚', '至人無己', '鞠躬盡瘁', '江山留勝跡', '人人生如夢']) {
      expect(speeches).not.toContain(banned);
    }
    expect(speeches).toContain('此能為大矣');
    expect(speeches).toContain('箇');
  });

  it('裝備典庫四槽無稀有度倒掛（每槽最弱絕品 ≥ 該槽最強珍品 ATK 與 HP）', () => {
    for (const slot of ['helm', 'armor', 'weapon', 'relic'] as const) {
      const rares = EQUIPMENT_CATALOG.filter((i) => i.slot === slot && i.rarity === 'rare');
      const epics = EQUIPMENT_CATALOG.filter((i) => i.slot === slot && i.rarity === 'epic');
      const maxRareAtk = Math.max(...rares.map((i) => i.atkBonus));
      const minEpicAtk = Math.min(...epics.map((i) => i.atkBonus));
      const maxRareHp = Math.max(...rares.map((i) => i.hpBonus));
      const minEpicHp = Math.min(...epics.map((i) => i.hpBonus));
      expect(minEpicAtk, `${slot} 絕品 ATK 不應低於珍品`).toBeGreaterThanOrEqual(maxRareAtk);
      expect(minEpicHp, `${slot} 絕品 HP 不應低於珍品`).toBeGreaterThanOrEqual(maxRareHp);
    }
  });
});
