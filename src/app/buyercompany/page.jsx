import dynamic from "next/dynamic";
import React, { Suspense } from "react";
import Loading from "@/components/common/Loading/Loading";
import { buildPageMetadata } from "@/lib/seo";
const BuyerCompany = dynamic(
  () => import("@/components/ui/BuyerCompany/BuyerCompany"),
  {
    loading: () => <Loading />,
  },
);

export const metadata = buildPageMetadata({
  title: "Animal Feed and Commodity Buyer Companies",
  description:
    "Find buyer companies associated with Hansaria Food's maize and poultry and animal feed raw material trading workflows.",
  path: "/buyercompany",
  indexable: true,
  keywords: [
    "buyer companies India",
    "animal feed commodity buyers",
    "poultry feed buyers India",
    "maize buyers India",
  ],
});

const page = () => {
  return (
    <Suspense fallback={<Loading />}>
      <BuyerCompany />
    </Suspense>
  );
};

export default page;
