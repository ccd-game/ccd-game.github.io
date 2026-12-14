import { describe, expect, it } from 'vitest';
import { LEVELS_DATA } from '../../data/levels';
import { collectAllArt, collectHomeTabArt } from './artPreload';

describe('collectAllArt', () => {
  it('收集所有關卡背景、立繪與分層人物圖（去重）', () => {
    const urls = collectAllArt(LEVELS_DATA);
    expect(new Set(urls).size).toBe(urls.length);
    for (const l of LEVELS_DATA) {
      expect(urls).toContain(l.bgImg);
      expect(urls).toContain(l.bossImg);
    }
    expect(urls.some(u => u.endsWith('liu_zong_yuan_character.png'))).toBe(true);
    expect(urls.some(u => u.endsWith('liu_zong_yuan_effect.png'))).toBe(true);
    expect(urls.every(u => /\.(png|jpe?g|webp)$/i.test(u))).toBe(true);
  });
  it('有 WebP 版本時優先用 WebP', () => {
    const png = LEVELS_DATA[0].bgImg!.replace(/\.webp$/, '.png');
    const webp = png.replace(/\.png$/, '.webp');
    const levelsWithPngBg = LEVELS_DATA.map((level, index) =>
      index === 0 ? { ...level, bgImg: png } : level,
    );
    const urls = collectAllArt(levelsWithPngBg, new Set([webp]));
    expect(urls).toContain(webp);
    expect(urls).not.toContain(png);
  });
});

describe('collectHomeTabArt', () => {
  it('涵蓋主頁五個標籤頁與頂底欄所需圖資（去重）', () => {
    const urls = collectHomeTabArt(LEVELS_DATA);
    expect(new Set(urls).size).toBe(urls.length);
    // 頂欄方案三（日／夜雙版）HUD 與底欄日／夜殼、1920px 無縫金環、五鍵
    expect(urls.some(u => u.endsWith('hud-s3-orb-day.webp'))).toBe(true);
    expect(urls.some(u => u.endsWith('hud-s3-orb-night.webp'))).toBe(true);
    expect(urls.some(u => u.endsWith('bottom-bar-shell-day.webp'))).toBe(true);
    expect(urls.some(u => u.endsWith('bottom-bar-shell-night.webp'))).toBe(true);
    expect(urls.some(u => u.endsWith('nav-gold-frame-1920-day.webp'))).toBe(true);
    expect(urls.some(u => u.endsWith('nav-gold-frame-1920-night.webp'))).toBe(true);
    expect(urls.some(u => u.endsWith('nav-icons/codex-active.png'))).toBe(true);
    expect(urls.some(u => u.endsWith('nav-icons/settings-active.png'))).toBe(true);
    // 江湖頁（日／夜山水與三層卷軸）與豪杰（圖鑑）頁核心素材
    expect(urls.some(u => u.includes('xuan-shanshui-page-bg-r11-full844'))).toBe(true);
    expect(urls.some(u => u.includes('xuan-shanshui-page-bg-night-full844'))).toBe(true);
    expect(urls.some(u => u.endsWith('scroll-enter/paper.webp'))).toBe(true);
    expect(urls.some(u => u.endsWith('scroll-enter/paper-night.webp'))).toBe(true);
    expect(urls.some(u => u.endsWith('lin_xiang_ru_character.webp'))).toBe(true);
    expect(urls.some(u => u.endsWith('lian_po_character.webp'))).toBe(true);
    expect(urls.some(u => u.endsWith('kong_zi_character.webp'))).toBe(true);
  });
});
