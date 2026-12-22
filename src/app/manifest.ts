import type { MetadataRoute } from "next";
import { appManifest } from "@/kit/manifest";
import { product } from "./product";

export const dynamic = "force-static";
export default function manifest(): MetadataRoute.Manifest {
  return appManifest(product.id, {
    description: product.about,
    themeColor: "#0b4fc4",
    backgroundColor: "#eef3fc",
    shortcuts: [
      { name: "New tour", url: "/editor/?new" },
      { name: "Sample tour", url: "/editor/?sample" },
    ],
  });
}
