import { describe, expect, it } from 'vitest';
import { canEnterGame, enterGuestMode, isGuestAuth, watchAuthState } from './firebase';

describe('Firebase lazy facade', () => {
  it('makes guest mode synchronously observable without waiting for Firebase core', () => {
    const states: string[] = [];
    const unsubscribe = watchAuthState((state) => states.push(state.status));
    enterGuestMode();

    expect(states.at(-1)).toBe('guest');
    expect(isGuestAuth()).toBe(true);
    expect(canEnterGame()).toBe(true);
    unsubscribe();
  });
});
