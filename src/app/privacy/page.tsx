import type { Metadata } from "next";
import { Document } from "@/components/Document";
import { APP_NAME, CONTACT } from "@/lib/config";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <Document title="Privacy policy">
      <h2>Without an account</h2>
      <p>Your mementos, photos and home stay in this browser. We don’t receive them.</p>
      <h2>With an account</h2>
      <p>We store:</p>
      <ul>
        <li>your email address, to sign you in</li>
        <li>that you confirmed you’re 13 or older, when, and which terms you accepted. We check your birth date on your device and don’t keep it</li>
        <li>your mementos: title, story, tags, date, place and the exact spot on the map</li>
        <li>your photos, made smaller, with hidden details such as camera and location removed from the file first</li>
      </ul>
      <p>Only you can open your mementos and photos in the app. We don’t sell your information, show ads or use your photos to train AI.</p>
      <h2>Location</h2>
      <p>Live location is off until you turn it on. It’s used on your device to show you on the map and to notice places you’ve been before. It isn’t sent to us, unless you pin a memento where you are.</p>
      <h2>Companies that help run {APP_NAME}</h2>
      <ul>
        <li>Supabase keeps accounts, mementos and photos</li>
        <li>Vercel delivers the app, and sees ordinary connection details such as your IP address</li>
        <li>OpenFreeMap sends the map, and can see which areas you look at</li>
        <li>OpenStreetMap answers address searches, and sees what you search for</li>
      </ul>
      <h2>Keeping and deleting</h2>
      <p>We keep what you save until you delete it. Delete my account, under More, removes your account, mementos and photos straight away. Copies in our providers’ routine backups can last a little longer.</p>
      <h2>Your copy</h2>
      <p>Download a backup, under More, gives you every memento and photo in one file.</p>
      <h2>Children</h2>
      <p>Accounts are for people aged 13 and over.</p>
      <h2>Contact</h2>
      <p>{CONTACT || "A contact address will be added before launch."}</p>
    </Document>
  );
}
