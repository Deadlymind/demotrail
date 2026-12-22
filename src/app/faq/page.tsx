import type { Metadata } from "next";
import { Faq } from "./Faq";
import "../pages.css";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Which pictures work, what is in the HTML file, who can see your screenshots, and which browsers make videos.",
  alternates: { canonical: "/faq/" },
};

export default function Page() {
  return <Faq />;
}
