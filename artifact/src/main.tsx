import { createRoot } from "react-dom/client";
import { HomeMap } from "@/components/HomeMap";
import { AlbumPage } from "@/components/AlbumPage";
import { MorePage } from "@/components/MorePage";
import { Nav } from "@/components/Nav";
import { PassportPage } from "@/components/PassportPage";
import "@/app/globals.css";
import { usePathname } from "./next";

function App() {
  const path = usePathname();
  return <>{path === "/passport" ? <PassportPage /> : path === "/album" ? <AlbumPage /> : path === "/more" ? <MorePage /> : <HomeMap />}<Nav /></>;
}
// The map draws its labels with the page's own font, so wait briefly for it.
const font = document.fonts.load('700 16px "Atkinson Hyperlegible Next"').catch(() => {});
Promise.race([font, new Promise((r) => setTimeout(r, 2500))]).then(() => createRoot(document.getElementById("root")!).render(<App />));
