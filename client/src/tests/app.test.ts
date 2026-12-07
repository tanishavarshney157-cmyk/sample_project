import { describe, expect, it } from 'vitest';
import { formatMoneyMinor } from '../utils/currency';
import { isWebGLAvailable } from '../three/webglSupport';

describe('VASTA Frontend Utilities', () => {
  it('formats INR minor units accurately', () => {
    expect(formatMoneyMinor(15800000, 'INR')).toBe('₹1,58,000');
    expect(formatMoneyMinor(100000, 'USD')).toMatch(/^\$11\.90$/);
  });

  it('detects WebGL availability safely without throwing in jsdom', () => {
    expect(typeof isWebGLAvailable()).toBe('boolean');
  });
});
