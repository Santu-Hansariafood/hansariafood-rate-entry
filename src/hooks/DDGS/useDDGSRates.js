"use client";

import useRateHistoryTable from "@/hooks/Rate/useRateHistoryTable";

const COMMODITIES = ["Maize DDGS", "Rice DDGS", "Mix DDGS"];

export default function useDDGSRates(date, search) {
  return useRateHistoryTable({
    date,
    search,
    queryName: "ddgs",
    commodities: COMMODITIES,
    errorMessage: "Failed to load DDGS rates",
  });
}
