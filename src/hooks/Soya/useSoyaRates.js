"use client";

import useRateHistoryTable from "@/hooks/Rate/useRateHistoryTable";

const COMMODITIES = [
  "SBM 46%",
  "SBM 47%",
  "SBM 48%",
  "SBM 49%",
  "SBM 50%",
  "SBM 51%",
];

export default function useSoyaRates(date, search) {
  return useRateHistoryTable({
    date,
    search,
    queryName: "soya",
    commodities: COMMODITIES,
    errorMessage: "Failed to load Soya rates",
  });
}
