import { Home } from "@/home/Home";
import { product } from "./product";

const facts = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: product.name,
  url: product.url,
  description: product.about,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function Page() {
  return (
    <>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed text, nothing from outside goes in */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(facts) }} />
      <Home />
    </>
  );
}
