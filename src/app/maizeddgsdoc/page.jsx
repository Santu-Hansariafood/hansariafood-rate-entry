import AuthWrapper from "@/components/AuthWrapper/AuthWrapper";
import dynamic from "next/dynamic";
import React from "react";
import { buildPageMetadata } from "@/lib/seo";

const MDOCRate = dynamic(() => import("@/components/ui/MDOCRate/MDOCRate"));

export const metadata = buildPageMetadata({
  title: "Maize DDGS DOC Rate",
  description:
    "View and update Maize DDGS DOC company rates with daily notifications.",
  path: "/maizeddgsdoc",
  keywords: [
    "Maize DDGS DOC rate",
    "Maize DDGS DOC price India",
    "Maize DDGS DOC supplier",
  ],
});

export default function MaizeDdgsDocPage() {
  return (
    <AuthWrapper>
      <section role="region" aria-label="Maize DDGS DOC Rate Section">
        <MDOCRate commodity="Maize Ddgs Doc" />
      </section>
    </AuthWrapper>
  );
}
