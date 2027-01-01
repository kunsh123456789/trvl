import type { Metadata } from "next";
import { PassportPage } from "@/components/PassportPage";

export const metadata: Metadata = { title: "Passport" };

export default function Passport() { return <PassportPage />; }
