/**
 * 登入頁：所有關卡背景與人物圖在背景以低優先度分批預載＋解碼。
 * 登入頁三張圖（背景、遊戲名稱、人物）由開機遮罩先載完；這裡在其後才開始，不擋登入按鈕。
 * 有同名 .webp 版本時優先用 WebP（目前第一關背景已改用像素一致的 WebP）。
 */
import type { LevelConfig } from '../../types';
import { LAYERED_PORTRAITS } from '../../data/portraits';
import {
  HERO_SCENES,
  HOME_SHANSHUI,
  HOME_SHANSHUI_2X,
  HOME_SHANSHUI_NIGHT,
  HOME_SHANSHUI_NIGHT_2X,
  INK_WASH_MASK,
  SCROLL_ENTER_AXLE_LEFT,
  SCROLL_ENTER_AXLE_LEFT_NIGHT,
  SCROLL_ENTER_AXLE_RIGHT,
  SCROLL_ENTER_AXLE_RIGHT_NIGHT,
  SCROLL_ENTER_PAPER,
  SCROLL_ENTER_PAPER_NIGHT,
} from '../../components/home/heroScene';

const IMG_RE = /\.(png|jpe?g|webp)(\?.*)?$/i;

/** 主頁五個標籤頁（豪杰／庙堂／江湖／殊遇／通习）與頂底欄共用的介面圖資與圖鑑立繪 */
export function collectHomeTabArt(levels: LevelConfig[]): string[] {
  const base = import.meta.env.BASE_URL;
  const chrome = `${base}resources/ui/chrome`;
  const nav = `${chrome}/nav-icons`;
  const av = `${base}resources/avatar`;
  const bg = `${base}resources/background`;
  const out = new Set<string>([
    // 頂欄方案三（日／夜雙版）HUD 與底欄導覽殼／1920px 無縫金環／五鍵雙態圖示
    `${chrome}/hud-s3-orb-day.webp`,
    `${chrome}/hud-s3-orb-night.webp`,
    `${chrome}/hud-s3-exp-fill-day.webp`,
    `${chrome}/hud-s3-exp-fill-night.webp`,
    `${chrome}/hud-s3-exp-alpha.png`,
    `${chrome}/hud-s3-sta-day.webp`,
    `${chrome}/hud-s3-sta-night.webp`,
    `${chrome}/hud-s3-coin-day.webp`,
    `${chrome}/hud-s3-coin-night.webp`,
    `${chrome}/bottom-bar-shell-day.webp`,
    `${chrome}/bottom-bar-shell-night.webp`,
    `${chrome}/nav-gold-frame-1920-day.webp`,
    `${chrome}/nav-gold-frame-1920-night.webp`,
    `${nav}/codex.png`, `${nav}/codex-active.png`,
    `${nav}/rank.png`, `${nav}/rank-active.png`,
    `${nav}/dungeon.png`, `${nav}/dungeon-active.png`,
    `${nav}/visit.png`, `${nav}/visit-active.png`,
    `${nav}/settings.png`, `${nav}/settings-active.png`,
    // 江湖（地城）分頁：日／夜全頁山水底、水墨遮罩、日／夜三層入陣卷軸
    typeof window !== 'undefined' && window.devicePixelRatio > 1 ? HOME_SHANSHUI_2X : HOME_SHANSHUI,
    typeof window !== 'undefined' && window.devicePixelRatio > 1 ? HOME_SHANSHUI_NIGHT_2X : HOME_SHANSHUI_NIGHT,
    INK_WASH_MASK,
    SCROLL_ENTER_AXLE_LEFT,
    SCROLL_ENTER_PAPER,
    SCROLL_ENTER_AXLE_RIGHT,
    SCROLL_ENTER_AXLE_LEFT_NIGHT,
    SCROLL_ENTER_PAPER_NIGHT,
    SCROLL_ENTER_AXLE_RIGHT_NIGHT,
    // 豪杰（圖鑑）分頁外頁卡片素材（含廉頗、藺相如、柳宗元、孔子）
    `${av}/lin_xiang_ru/lin_xiang_ru_character.webp`,
    `${av}/lin_xiang_ru/lin_xiang_ru_weapon.webp`,
    `${av}/lian_po/lian_po_character.webp`,
    `${av}/lian_po/lian_po_weapon.webp`,
    `${bg}/lian_lin_bg.webp`,
    `${av}/liu_zong_yuan/liu_zong_yuan.webp`,
    `${av}/kong_zi/kong_zi_character.webp`,
    `${bg}/kong_zi_bg.webp`,
    `${bg}/bg_level_2.png`,
  ]);

  // 已開放關卡的英雄預覽圖、背景、分層與武器層
  for (const url of collectAllArt(levels.filter(l => !l.locked))) {
    out.add(url);
  }
  return [...out];
}

/** 在登入頁預載主頁五分頁會用到的所有自訂字型，避免進入主頁或切換分頁時字型閃爍 */
let fontsWarmed = false;
export function preloadHomeFonts(): Promise<void> {
  if (fontsWarmed || typeof document === 'undefined' || !('fonts' in document)) {
    return Promise.resolve();
  }
  fontsWarmed = true;
  const specs = [
    '400 18px "Soukou Mincho Display"',
    '600 18px "GenWan Mincho SB"',
    '400 14px "Aa MeiRen Zhuan"',
    '600 24px "GenWanMin2 TC Display"',
    '400 20px "Wang InJang Seal"',
  ];
  return Promise.all(
    specs.map(s => document.fonts.load(s).catch(() => [])),
  ).then(() => undefined);
}

/** 由關卡資料（含巢狀欄位）與分層立繪收集所有圖片網址（去重） */
export function collectAllArt(levels: LevelConfig[], webp: ReadonlySet<string> = new Set()): string[] {
  const out = new Set<string>();
  const walk = (v: unknown, depth: number) => {
    if (depth > 4 || v == null) return;
    if (typeof v === 'string') { if (IMG_RE.test(v)) out.add(v); return; }
    if (Array.isArray(v)) { v.forEach(x => walk(x, depth + 1)); return; }
    if (typeof v === 'object') Object.values(v as Record<string, unknown>).forEach(x => walk(x, depth + 1));
  };
  levels.forEach(l => walk(l, 0));
  Object.values(LAYERED_PORTRAITS).forEach(p => { out.add(p.character); out.add(p.effect); });
  Object.values(HERO_SCENES).forEach(h => { out.add(h.bg); if (h.front) out.add(h.front); });
  return [...out].map(u => { const w = u.replace(IMG_RE, '.webp'); return w !== u && webp.has(w) ? w : u; });
}

const held = new Map<string, HTMLImageElement>();
const queued = new Set<string>();
const MAX_CONCURRENT_IMAGE_PRELOADS = 4;

/** 預載並解碼指定圖片（自動去重、限制同時工作數；結果留在記憶體避免切頁閃爍） */
export function preloadAllArtInBackground(urls: string[]): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  const pending = [...new Set(urls)].filter(src => !held.has(src) && !queued.has(src));
  if (pending.length === 0) return Promise.resolve();
  pending.forEach(src => queued.add(src));

  return new Promise<void>(resolve => {
    let nextIndex = 0;
    let active = 0;
    let resolved = false;
    let pump: () => void = () => undefined;

    const finishOne = (src: string) => {
      active -= 1;
      queued.delete(src);
      pump();
    };

    const startOne = (src: string) => {
      active += 1;
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        finishOne(src);
      };

      let img: HTMLImageElement;
      try {
        img = new Image();
      } catch {
        done();
        return;
      }
      (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = 'low';
      img.decoding = 'async';
      img.onload = done;
      img.onerror = done;
      held.set(src, img);
      try {
        img.src = src;
        if (typeof img.decode === 'function') void img.decode().then(done, done);
      } catch {
        done();
      }
    };

    pump = () => {
      while (active < MAX_CONCURRENT_IMAGE_PRELOADS && nextIndex < pending.length) {
        startOne(pending[nextIndex++]);
      }
      if (!resolved && nextIndex >= pending.length && active === 0) {
        resolved = true;
        resolve();
      }
    };
    pump();
  });
}
