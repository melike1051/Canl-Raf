"use client";

import { useCallback, useEffect, useState } from "react";

import { fetchCatalog } from "@/lib/catalog-data";
import {
  sampleProductsFor,
  type MarketProduct,
  type MarketWholesaler,
  type RatingSummary,
} from "@/lib/marketplace-demo";
import { useRetailer } from "@/lib/retailer-store";
import { getSupabaseBrowser, isSupabaseConfigured } from "@/lib/supabase-browser";

/** Örnek puan özeti + bu işletmenin verdiği puanlar (plan §4.4). */
export function useRatingOf(): (w: MarketWholesaler) => RatingSummary {
  const { reviews } = useRetailer();
  return useCallback(
    (w: MarketWholesaler) => {
      const mine = reviews.filter((r) => r.wholesalerId === w.id);
      const count = w.ratingCount + mine.length;
      if (!count) return { avg: 0, count: 0 };
      const sum = w.rating * w.ratingCount + mine.reduce((s, r) => s + r.stars, 0);
      return { avg: sum / count, count };
    },
    [reviews],
  );
}

export type ProductsState = { products: MarketProduct[]; live: boolean; loading: boolean };

/**
 * Toptancının ürünleri. Canlı kataloğu olan toptancı (Demo Bijuteri) için ürünler, fiyat ve
 * şube durumu Supabase'den okunur; okunamazsa örnek liste gösterilir ve sipariş yerel kalır.
 */
export function useWholesalerProducts(w: MarketWholesaler): ProductsState {
  const slug = w.slug;
  const canLoad = Boolean(slug) && isSupabaseConfigured();
  const [state, setState] = useState<ProductsState>(() => ({
    products: sampleProductsFor(w.id),
    live: false,
    loading: canLoad,
  }));

  useEffect(() => {
    if (!slug || !canLoad) return;
    let cancelled = false;
    fetchCatalog(getSupabaseBrowser(), slug)
      .then((data) => {
        if (cancelled) return;
        if (!data || !data.products.length) {
          setState((s) => ({ ...s, loading: false }));
          return;
        }
        const newest = [...data.products].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 2);
        setState({
          live: true,
          loading: false,
          products: data.products.map((p) => ({
            id: p.id,
            wholesalerId: w.id,
            code: p.code,
            name: p.name,
            category: p.category,
            price_per_dozen: p.price_per_dozen,
            status: p.overall_status,
            branchNote: p.branches.map((b) => `${b.short_name}: ${b.status}`).join(" · "),
            imageUrl: p.image_url,
            isNew: newest.some((n) => n.id === p.id),
          })),
        });
      })
      .catch(() => {
        if (!cancelled) setState((s) => ({ ...s, loading: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [slug, canLoad, w.id]);

  return state;
}
