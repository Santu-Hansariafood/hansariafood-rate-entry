"use client";

import useRateHistoryTable from "@/hooks/Rate/useRateHistoryTable";

const COMMODITIES = ["M DOC", "Maize Ddgs Doc"];

export default function useMDOCRates(date, search) {
  return useRateHistoryTable({
    date,
    search,
    queryName: "mdoc",
    commodities: COMMODITIES,
    errorMessage: "Failed to load MDOC rates",
  });
}
