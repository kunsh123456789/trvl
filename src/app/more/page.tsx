import type { Metadata } from "next";
import { MorePage } from "@/components/MorePage";

export const metadata: Metadata = { title: "More" };

export default function More() { return <MorePage />; }
