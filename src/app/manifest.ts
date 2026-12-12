import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CanlıRaf",
    short_name: "CanlıRaf",
    description: "Toptancının mağazası, kataloğu ve siparişleri tek yerde, canlı.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "tr",
    theme_color: "#7A1F3D",
    background_color: "#FBF8F3",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    // Bonus: Android'de ikona uzun basınca çıkan kısayollar.
    shortcuts: [
      {
        name: "Toplama görevleri",
        short_name: "Görevler",
        description: "Çalışan ekranı: bu şubenin sipariş toplama görevleri",
        url: "/calisan",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Gelen talepler",
        short_name: "Talepler",
        description: "Toptancı paneli: bekleyen sipariş talepleri",
        url: "/panel?sekme=talepler",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Stok güncelle",
        short_name: "Stok",
        description: "Çalışan ekranı: şube stoğunu güncelle",
        url: "/calisan?mod=stok",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
