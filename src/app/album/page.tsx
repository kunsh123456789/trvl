import type { Metadata } from "next";
import { AlbumPage } from "@/components/AlbumPage";

export const metadata: Metadata = { title: "Album" };

export default function Album() { return <AlbumPage />; }
