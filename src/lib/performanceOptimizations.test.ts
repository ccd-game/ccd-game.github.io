import { describe, expect, it, vi } from 'vitest';
import { preloadAllArtInBackground } from './artPreload';
import { createRafCoalescer } from './rafCoalescer';

describe('createRafCoalescer', () => {
  it('同一影格只提交最後一個值，並可取消尚未提交的更新', () => {
    const frames = new Map<number, () => void>();
    let nextId = 0;
    const committed: number[] = [];
    const coalescer = createRafCoalescer<number>(
      value => committed.push(value),
      callback => {
        const id = ++nextId;
        frames.set(id, callback);
        return id;
      },
      id => { frames.delete(id); },
    );

    coalescer.push(1);
    coalescer.push(2);
    coalescer.push(3);
    expect(frames.size).toBe(1);
    const [frameId, callback] = [...frames.entries()][0];
    frames.delete(frameId);
    callback();
    expect(committed).toEqual([3]);

    coalescer.push(4);
    expect(frames.size).toBe(1);
    coalescer.cancel();
    expect(frames.size).toBe(0);
    expect(committed).toEqual([3]);
  });
});

describe('preloadAllArtInBackground', () => {
  it('最多同時解碼四張低優先圖，並合併重複的佇列請求', async () => {
    class MockImage {
      static active = 0;
      static peak = 0;
      static created = 0;
      static instances: MockImage[] = [];
      fetchPriority = '';
      decoding = '';
      src = '';

      constructor() {
        MockImage.created += 1;
        MockImage.instances.push(this);
      }

      decode(): Promise<void> {
        MockImage.active += 1;
        MockImage.peak = Math.max(MockImage.peak, MockImage.active);
        return new Promise(resolve => {
          setTimeout(() => {
            MockImage.active -= 1;
            resolve();
          }, 1);
        });
      }
    }

    vi.stubGlobal('Image', MockImage);
    try {
      const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const urls = Array.from({ length: 16 }, (_, i) => `/perf-test-${token}-${i}.webp`);
      const first = preloadAllArtInBackground([...urls, urls[0]]);
      const overlapping = preloadAllArtInBackground(urls);
      await Promise.all([first, overlapping]);

      expect(MockImage.peak).toBe(4);
      expect(MockImage.active).toBe(0);
      expect(MockImage.created).toBe(urls.length);
      expect(MockImage.instances.every(image => image.fetchPriority === 'low')).toBe(true);
      expect(MockImage.instances.every(image => image.decoding === 'async')).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
