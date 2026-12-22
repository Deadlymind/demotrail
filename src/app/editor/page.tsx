import type { Metadata } from "next";
import { Editor } from "@/workspace/Editor";

export const metadata: Metadata = {
  title: "Editor",
  description: "Put markers on your screenshots, cover what is private, and download the tour as an HTML file or a video.",
  alternates: { canonical: "/editor/" },
};

export default function Page() {
  return <Editor />;
}
