import dynamic from "next/dynamic";
import React, { Suspense } from "react";
import Loading from "@/components/common/Loading/Loading";
import { buildPageMetadata } from "@/lib/seo";
const SellerCompany = dynamic(
  () => import("@/components/ui/SellerCompany/SellerCompany"),
  {
    loading: () => <Loading />,
  }
);

export const metadata = buildPageMetadata({
  title: "Maize and Animal Feed Raw Material Sellers",
  description:
    "Find seller companies associated with Hansaria Food's maize, soya DOC, M DOC and DDGS trading workflows.",
  path: "/seller",
  canonicalPath: "/seller",
  indexable: true,
  keywords: [
    "seller companies India",
    "maize sellers India",
    "soya DOC sellers India",
    "DDGS sellers India",
  ],
});

const page = () => {
  return (
    <Suspense fallback={<Loading />}>
      <SellerCompany />
    </Suspense>
  );
};

export default page;
