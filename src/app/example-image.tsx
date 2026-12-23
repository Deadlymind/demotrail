"use client";
import { useMemo } from "react";
import { useLocale } from "../use-locale";
import { sampleImage } from "../tool/sample";
import { product } from "./product";

export function ExampleImage() {
  const lang = useLocale();
  const src = useMemo(
    () => lang === "en" ? "/example.jpg" : sampleImage(0, lang, true),
    [lang],
  );
  return (
    <img
      src={src}
      alt={product.headline}
      width="1024"
      height="620"
      fetchPriority="high"
    />
  );
}
