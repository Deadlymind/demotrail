import type { Metadata } from "next";
import { Guide } from "./Guide";
import "../pages.css";

export const metadata: Metadata = {
  title: "How it works",
  description: "Seven stops from a handful of screenshots to a tour that people finish: pictures, markers, covers, forks, looks, notes and export.",
  alternates: { canonical: "/guide/" },
};

export default function Page() {
  return <Guide />;
}
