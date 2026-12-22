import { beforeEach, describe, expect, it, vi } from 'vitest';
import { installBrowserShim, type BrowserShim } from '../helpers/browser';

const KEY = 'ntg.cart.v1';
let shim: BrowserShim;
let cart: typeof import('../../src/lib/cart-client');

beforeEach(async () => {
  vi.resetModules(); // fresh module state (storage probe, cached index) per test
  shim = installBrowserShim();
  shim.setIndex({
    ebook: { max: 1, options: ['standard'] },
    training: { max: 10, options: ['single', 'pack-5'] },
    mobile: { max: 1, options: ['mvp'] },
  });
  cart = await import('../../src/lib/cart-client');
});

const stored = () => JSON.parse(shim.store.get(KEY)!).lines;

describe('cart-client', () => {
  it('limits digital products to one copy and reports the cap', () => {
    expect(cart.addToCart('ebook', 'standard', 1, 1)).toEqual({ quantity: 1, capped: false });
    expect(cart.addToCart('ebook', 'standard', 1, 1)).toEqual({ quantity: 1, capped: true });
    expect(cart.cartCount()).toBe(1);
  });

  it('accumulates service quantities up to the product limit', () => {
    cart.addToCart('training', 'pack-5', 4, 10);
    expect(cart.addToCart('training', 'pack-5', 8, 10)).toEqual({ quantity: 10, capped: true });
    cart.setQuantity('training', 'pack-5', 0, 10);
    expect(cart.findLine('training', 'pack-5')?.quantity).toBe(1);
  });

  it('sanitises tampered storage against the catalogue index', () => {
    shim.store.set(
      KEY,
      JSON.stringify({
        v: 1,
        lines: [
          { productId: 'ebook', optionId: 'standard', quantity: 5 },
          { productId: 'ebook', optionId: 'standard', quantity: 2 },
          { productId: 'gone', optionId: 'x', quantity: 1 },
          { productId: 'training', optionId: 'nope', quantity: 1 },
          { productId: 'training', optionId: 'single', quantity: -3 },
          { productId: 'training', optionId: 'single', quantity: 'many' },
          null,
          'junk',
          { productId: 'training', optionId: 'single', quantity: 2.7 },
          { productId: 'mobile', optionId: 'mvp', quantity: 4 },
        ],
      }),
    );
    expect(cart.readCart()).toEqual([
      { productId: 'ebook', optionId: 'standard', quantity: 1 },
      { productId: 'training', optionId: 'single', quantity: 2 },
      { productId: 'mobile', optionId: 'mvp', quantity: 1 },
    ]);
    expect(cart.cartCount()).toBe(4);
  });

  it('reconcile writes back once, reports pruning, and does not loop', () => {
    shim.store.set(KEY, JSON.stringify({ v: 1, lines: [{ productId: 'gone', optionId: 'x', quantity: 1 }, { productId: 'ebook', optionId: 'standard', quantity: 1 }] }));
    const listener = vi.fn();
    cart.onCartChange(listener);
    expect(cart.reconcileCart().pruned).toBe(true);
    expect(stored()).toHaveLength(1);
    expect(cart.reconcileCart().pruned).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('treats corrupt or foreign-version storage as an empty cart', () => {
    shim.store.set(KEY, '{"v":2,"lines":[]}');
    expect(cart.readCart()).toEqual([]);
    shim.store.set(KEY, '{not json');
    expect(cart.readCart()).toEqual([]);
  });

  it('keeps working in memory when storage writes fail', () => {
    cart.addToCart('training', 'single', 1, 10); // probe succeeds, storage in use
    shim.failWrites(true);
    cart.addToCart('ebook', 'standard', 1, 1);
    expect(cart.readCart().map((l) => l.productId).sort()).toEqual(['ebook', 'training']);
  });

  it('clears and totals', () => {
    cart.addToCart('training', 'single', 2, 10);
    const catalog = { products: { training: { options: { single: { price: 7900 } } } } } as never;
    expect(cart.cartTotal(cart.readCart(), catalog)).toBe(15800);
    cart.clearCart();
    expect(cart.cartCount()).toBe(0);
  });
});
