/**
 * 手機視窗幾何回歸：江湖模式卡、章節網格、圖鑑詳情與戰鬥 HUD 均保持可見且不被裁切。
 * 戰鬥 hold 仍驗證玩家血條可見、主選單已退場，避免只測到尚未切換的過場畫面。
 */
import { expect, test } from '@playwright/test';
import { blockFirebase, enterAsGuest, levelBank, openBattle, waitTurnActive } from './support/battle';

const TOL = 2;

test.describe('手機視窗幾何（390×844）', () => {
  test.beforeEach(async ({ context }) => {
    await blockFirebase(context);
  });

  test('江湖模式／章節／圖鑑／戰鬥 HUD 均可見；戰鬥血條存在且主選單退場', async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enterAsGuest(page);

    const modeCard = page.getByTestId('jianghu-mode-campaign');
    await expect(modeCard).toBeVisible();
    await expect(modeCard).toBeInViewport();
    const modeGeometry = await modeCard.evaluate((el) => {
      const card = el.getBoundingClientRect();
      const root = document.getElementById('root')!.getBoundingClientRect();
      return { top: card.top, bottom: card.bottom, rootTop: root.top, rootBottom: root.bottom };
    });
    expect(modeGeometry.top).toBeGreaterThanOrEqual(modeGeometry.rootTop - TOL);
    expect(modeGeometry.bottom).toBeLessThanOrEqual(modeGeometry.rootBottom + TOL);

    await modeCard.click();
    const chapterGrid = page.getByTestId('campaign-chapter-grid');
    const kong = levelBank(6);
    const chapter = page.getByTestId(`campaign-chapter-${kong.id}`);
    await expect(chapterGrid).toBeVisible();
    await expect(chapter).toBeVisible();
    await chapter.scrollIntoViewIfNeeded();
    await expect(chapter).toBeInViewport();
    const chapterGeometry = await chapter.evaluate((el) => {
      const card = el.getBoundingClientRect();
      const grid = el.parentElement!.parentElement!.getBoundingClientRect();
      return { top: card.top, bottom: card.bottom, gridTop: grid.top, gridBottom: grid.bottom };
    });
    expect(chapterGeometry.top).toBeGreaterThanOrEqual(chapterGeometry.gridTop - TOL);
    expect(chapterGeometry.bottom).toBeLessThanOrEqual(chapterGeometry.gridBottom + TOL);

    await page.getByTestId('campaign-back-to-hub').click();
    await page.getByRole('navigation', { name: '主選單' }).getByRole('button', { name: '豪杰' }).click();
    // 以角色卡的無障礙名稱定位，避免命中 keep-alive 的隱藏隊伍欄。
    await page.getByRole('button', { name: /^孔子（《/ }).click({ force: true });
    const desc = page.locator('[data-testid="codex-info-chrome"].codex-inner-desc');
    await expect(desc).toBeVisible();
    await expect(desc).toBeInViewport();
    const detailGeometry = await desc.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, height: rect.height };
    });
    expect(detailGeometry.height).toBeGreaterThan(0);

    await page.getByRole('navigation', { name: '主選單' }).getByRole('button', { name: '江湖' }).click();
    await openBattle(page, kong);
    await waitTurnActive(page, kong);

    const battle = await page.evaluate(() => {
      const track = Array.from(document.querySelectorAll('div')).find((el) => {
        return el.classList.contains('h-[10px]')
          && !!el.querySelector(':scope > .hp-text')
          && (el.innerHTML || '').includes('#28a745');
      }) as HTMLElement | undefined;
      const nav = document.querySelector('nav[aria-label="主選單"]');
      const clip = document.querySelector('.battle-clip');
      if (!track || !nav || !clip) return null;
      let menuOpacity = 1;
      let el: HTMLElement | null = nav as HTMLElement;
      while (el) {
        const v = parseFloat(getComputedStyle(el).opacity || '1');
        if (Number.isFinite(v)) menuOpacity *= v;
        el = el.parentElement;
      }
      const rect = track.getBoundingClientRect();
      const clipRect = clip.getBoundingClientRect();
      const hpText = track.querySelector('.hp-text')?.textContent ?? '';
      return {
        hpTop: rect.top,
        hpBottom: rect.bottom,
        hpH: rect.height,
        trackOpacity: parseFloat(getComputedStyle(track).opacity || '1'),
        menuOpacity,
        hasHpText: /\d/.test(hpText),
        clipTop: clipRect.top,
        clipBottom: clipRect.bottom,
      };
    });

    expect(battle, 'battle hold probe').toBeTruthy();
    expect(battle!.hasHpText).toBe(true);
    expect(battle!.trackOpacity).toBeGreaterThan(0.9);
    expect(battle!.menuOpacity).toBeLessThan(0.05);
    expect(battle!.hpH).toBeGreaterThan(8);
    expect(battle!.hpH).toBeLessThan(14);
    expect(battle!.hpTop).toBeGreaterThanOrEqual(battle!.clipTop - TOL);
    expect(battle!.hpBottom).toBeLessThanOrEqual(battle!.clipBottom + TOL);
  });
});
