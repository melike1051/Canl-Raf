"use client";

import { useCatalogByCode } from "@/components/discover/demo-bits";
import { VisualSearch } from "@/components/discover/visual-search";

import { PageTitle } from "./retailer-shell";

/** Görselden ürün bulma: yalnızca giriş yapmış küçük işletmeler için. */
export function RetailerVisualSearch() {
  const catalog = useCatalogByCode();
  return (
    <>
      <PageTitle title="Görselden ürün bul">
        Elinizdeki ürünün fotoğrafını yükleyin; benzerini satan toptancıları ve katalog ürünlerini görün.
      </PageTitle>
      <VisualSearch catalog={catalog} />
    </>
  );
}
