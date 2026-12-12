import { redirect } from "next/navigation";

// Görselden ürün bulma artık küçük işletme girişinden sonra açılır.
export default function KesfetPage() {
  redirect("/isletme/gorsel");
}
