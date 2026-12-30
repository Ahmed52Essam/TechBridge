import { describe, expect, it } from 'vitest';
import {
  addToCart,
  AI_BUDDY_MAX_HISTORY,
  buildAiBuddyHistory,
  formatEgp,
  getCartCount,
  getRequestStatusMeta,
  getSafeNextPath,
  MAX_ITEM_QUANTITY,
  removeFromCart,
  updateCartQuantity,
} from './store';

describe('store cart helpers', () => {
  it('adds new items and merges duplicate product IDs', () => {
    let cart = addToCart([], 1, 2);
    cart = addToCart(cart, 2, 1);
    cart = addToCart(cart, 1, 3);

    expect(cart).toEqual([
      { productId: 1, quantity: 5 },
      { productId: 2, quantity: 1 },
    ]);
    expect(getCartCount(cart)).toBe(6);
  });

  it('caps quantities at MAX_ITEM_QUANTITY', () => {
    const cart = addToCart([], 1, MAX_ITEM_QUANTITY + 50);
    expect(cart).toEqual([{ productId: 1, quantity: MAX_ITEM_QUANTITY }]);
  });

  it('updates and removes cart items cleanly', () => {
    let cart = addToCart([], 1, 2);
    cart = updateCartQuantity(cart, 1, 4);
    expect(cart).toEqual([{ productId: 1, quantity: 4 }]);

    cart = updateCartQuantity(cart, 1, 0);
    expect(cart).toEqual([]);

    cart = addToCart(cart, 3, 2);
    cart = removeFromCart(cart, 3);
    expect(cart).toEqual([]);
  });

  it('formats EGP currency and validates safe redirect paths', () => {
    expect(formatEgp(6800)).toBe('EGP 6,800');
    expect(getSafeNextPath('/cart')).toBe('/cart');
    expect(getSafeNextPath('//evil.example.com')).toBe('/');
    expect(getSafeNextPath('https://evil.example.com')).toBe('/');
    expect(getSafeNextPath(null)).toBe('/');
  });

  it('maps request statuses to color-coded labels with a safe fallback', () => {
    expect(getRequestStatusMeta('pending')).toEqual({
      label: 'Pending',
      className: 'bg-amber-100 text-amber-800',
    });
    expect(getRequestStatusMeta('CONFIRMED').className).toContain('emerald');
    expect(getRequestStatusMeta('cancelled').className).toContain('rose');
    expect(getRequestStatusMeta('under_review')).toEqual({
      label: 'Under Review',
      className: 'bg-slate-100 text-slate-700',
    });
  });

  it('caps and trims AI Buddy conversation history', () => {
    const turns = Array.from({ length: AI_BUDDY_MAX_HISTORY + 4 }, (_, index) => ({
      role: (index % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `  message ${index}  `,
    }));
    const history = buildAiBuddyHistory([
      ...turns,
      { role: 'user', content: '   ' },
    ]);

    expect(history).toHaveLength(AI_BUDDY_MAX_HISTORY);
    expect(history[0]).toEqual({ role: 'user', content: 'message 4' });
    expect(history[history.length - 1]).toEqual({ role: 'assistant', content: 'message 13' });
  });
});
