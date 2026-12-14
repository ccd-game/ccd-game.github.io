import { test, expect, type Page } from '@playwright/test';

async function enterAsGuest(page: Page) {
  await page.goto('./');
  await expect(page.getByText('載入中')).toHaveCount(0, { timeout: 20_000 });
  const guestBtn = page.getByTestId('guest-enter');
  await expect(guestBtn).toBeVisible({ timeout: 10_000 });
  await expect(guestBtn).toHaveText('遊客進入');
  await guestBtn.click();
  // Auto-enter animation, then LoginGate unmounts.
  await expect(page.locator('img[alt="遊戲名稱"]')).toHaveCount(0, { timeout: 25_000 });
  await expect(page.getByRole('navigation', { name: '主選單' })).toBeVisible();
}

test.describe('Guest mode (遊客進入)', () => {
  test('click 遊客進入 → current game menu without Google sign-in', async ({ page }) => {
    await enterAsGuest(page);
    await expect(page.getByRole('navigation', { name: '主選單' }).getByRole('button')).toHaveCount(6);
    await expect(page.getByTestId('google-sign-in')).toHaveCount(0);
  });

  test('guest button meets 44px touch target', async ({ page }) => {
    await page.goto('./');
    const box = await page.getByTestId('guest-enter').boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  });

  test('guest can switch between 江湖 and 行陣 pages without losing the guest session', async ({ page }) => {
    await enterAsGuest(page);
    const nav = page.getByRole('navigation', { name: '主選單' });
    await nav.getByRole('button', { name: '江湖' }).click();
    await expect(page.getByText('江湖歷練')).toBeVisible();
    await nav.getByRole('button', { name: '行阵' }).click();
    await expect(page.getByText('全隊總氣血')).toBeVisible();
    await expect(page.getByTestId('google-sign-in')).toHaveCount(0);
  });

  test('guest can open the party page and see its team summary', async ({ page }) => {
    await enterAsGuest(page);
    const nav = page.getByRole('navigation', { name: '主選單' });
    await nav.getByRole('button', { name: '行阵' }).click();
    await expect(page.getByText('全隊總氣血')).toBeVisible();
    await expect(page.getByText('全隊總文攻')).toBeVisible();
  });

  test('refresh restores guest session (sessionStorage)', async ({ page }) => {
    await enterAsGuest(page);
    await page.reload();
    await expect(page.getByTestId('login-guest-identity')).toContainText('目前身分：遊客', { timeout: 20_000 });
    // 登入頁已無進場動畫（「跳過動畫」已移除）：按「進入地城」直接進入
    await page.getByRole('button', { name: '進入地城' }).click();
    await expect(page.getByRole('navigation', { name: '主選單' })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('google-sign-in')).toHaveCount(0);
  });
});
