"use client";

import { useEffect, useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartItem {
  /** Unique key = variantId + condition */
  key: string;
  productId: string;
  productName: string;
  brand: string;
  slug: string;
  variantId: string;
  /** First product photo. Missing on carts saved before 2026-12-15. */
  image?: string;
  /** Storage ("128GB"), empty when the product has none. Carts saved before 2026-12-15
      repeat the condition here instead. */
  specs: string;
  colour: string;
  condition: string;    // "Fair" | "Good" | "Excellent" | "Premium"
  price: number;
  gradient: string;     // unused
  /** Units available when the line was last added or refused at checkout. Missing on
      carts saved before 2026-12-15; the server has the final say either way. */
  stock?: number;
  qty: number;
}

/** Mirrors the per-line ceiling enforced inside create_cod_order() (migration 0005). */
export const MAX_QTY = 99;

/** The most of one variant a basket may hold. */
export function cartLimit(stock: number | undefined): number {
  return Math.min(MAX_QTY, stock ?? MAX_QTY);
}

interface CartState {
  items: CartItem[];
  /** Adds up to the available stock and returns how many units actually went in, so the
      button can say so when that is fewer than asked. */
  addItem: (item: Omit<CartItem, "qty"> & { qty?: number }) => number;
  removeItem: (key: string) => void;
  updateQty: (key: string, qty: number) => void;
  /** Records the stock the server just reported, lowering the line's quantity to it.
      A sold-out line (0) keeps its quantity: the customer decides to remove it. */
  setStock: (variantId: string, stock: number) => void;
  clearCart: () => void;
  totalItems: () => number;
  totalPrice: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (item) => {
        // React hydrates the page in pieces, so this button can be live before anything
        // has read the saved basket. Adding first would save over it.
        rehydrateCart();
        const existing = get().items.find((i) => i.key === item.key);
        const before = existing?.qty ?? 0;
        const qty = Math.min(before + (item.qty ?? 1), cartLimit(item.stock));
        if (qty <= 0) return 0;

        // The line takes the new item's details, so its price and stock are the ones the
        // customer just saw.
        const line = { ...item, qty };
        set((state) => ({
          items: existing
            ? state.items.map((i) => (i.key === item.key ? line : i))
            : [...state.items, line],
        }));
        return Math.max(0, qty - before);
      },

      removeItem: (key) =>
        set((state) => ({ items: state.items.filter((i) => i.key !== key) })),

      updateQty: (key, qty) =>
        set((state) => ({
          items:
            qty <= 0
              ? state.items.filter((i) => i.key !== key)
              : state.items.map((i) =>
                  i.key === key ? { ...i, qty: Math.min(qty, Math.max(1, cartLimit(i.stock))) } : i
                ),
        })),

      setStock: (variantId, stock) =>
        set((state) => ({
          items: state.items.map((i) =>
            i.variantId === variantId
              ? { ...i, stock, qty: stock > 0 ? Math.min(i.qty, stock) : i.qty }
              : i
          ),
        })),

      clearCart: () => set({ items: [] }),

      totalItems: () => get().items.reduce((s, i) => s + i.qty, 0),

      totalPrice: () => get().items.reduce((s, i) => s + i.price * i.qty, 0),
    }),
    // The server has no basket, so the first browser render must not have one either:
    // reading localStorage on creation made the two differ. useCartHydrated() reads it.
    { name: "levelx-cart", skipHydration: true }
  )
);

// ── Reading the saved basket ─────────────────────────────────────────────────

let hydrated = false;
const listeners = new Set<() => void>();

function rehydrateCart() {
  if (hydrated) return;
  hydrated = true;
  // localStorage is synchronous, so the items are in the store when this returns.
  // `persist` is missing when the browser blocks storage: the basket then starts empty.
  void useCartStore.persist?.rehydrate();
  listeners.forEach((notify) => notify());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * False on the server and on the first browser render, true once the saved basket has
 * been read. Anything showing the basket waits for it: until then "empty" only means
 * "not read yet".
 */
export function useCartHydrated(): boolean {
  useEffect(rehydrateCart, []);
  return useSyncExternalStore(subscribe, () => hydrated, () => false);
}
