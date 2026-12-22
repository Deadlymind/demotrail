import type { Metadata } from "next";
import { Privacy } from "./Privacy";
import "../pages.css";

export const metadata: Metadata = {
  title: "Privacy",
  description: "DemoTrail works inside your browser. What it keeps on your device, how to clear it, and what is in the files you share.",
  alternates: { canonical: "/privacy/" },
};

export default function Page() {
  return <Privacy />;
}
