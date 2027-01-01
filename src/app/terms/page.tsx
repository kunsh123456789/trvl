import type { Metadata } from "next";
import { Document } from "@/components/Document";
import { APP_NAME, CONTACT } from "@/lib/config";

export const metadata: Metadata = { title: "Terms" };

export default function Terms() {
  return (
    <Document title="Terms">
      <h2>Who can use it</h2>
      <p>You need to be 13 or older to have a {APP_NAME} account.</p>
      <h2>Your things stay yours</h2>
      <p>You own your photos and stories. You let us store them and show them back to you, and nothing more.</p>
      <h2>What not to add</h2>
      <p>Don’t add anything illegal, or photos you have no right to use. Don’t try to reach other people’s accounts or disrupt the app. We may close accounts that do.</p>
      <h2>Limits</h2>
      <p>Each account holds a set number of photos, shown under More.</p>
      <h2>No promises yet</h2>
      <p>{APP_NAME} is still being built. It may change, stop working for a while or lose something, so keep your original photos and download a backup now and then. Places and distances on the map can be wrong, so don’t rely on them to find your way safely.</p>
      <h2>Leaving</h2>
      <p>You can delete your account at any time under More.</p>
      <h2>Contact</h2>
      <p>{CONTACT || "A contact address will be added before launch."}</p>
    </Document>
  );
}
