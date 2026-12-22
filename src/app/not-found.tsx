import type { Metadata } from "next";
import { RoadEnd } from "./RoadEnd";
import "./pages.css";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return <RoadEnd />;
}
