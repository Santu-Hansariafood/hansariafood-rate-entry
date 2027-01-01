"use client";

import { useEffect } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import useDebouncedValue from "@/hooks/useDebouncedValue/useDebouncedValue";

const ENDPOINTS = {
  soya: "/soyacompany",
  mdoc: "/mdoccompany",
  ddgs: "/ddgscompany",
};

export default function useRateCompanySearch(
  type,
  search = "",
  enabled = true,
  commodity,
) {
  const debouncedSearch = useDebouncedValue(search.trim());
  const endpoint = ENDPOINTS[type];
  const query = useQuery({
    queryKey: ["rate-company-cards", type, debouncedSearch, commodity],
    enabled: Boolean(enabled && endpoint),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
    queryFn: async ({ signal }) => {
      const response = await axiosInstance.get(endpoint, {
        signal,
        params: {
          search: debouncedSearch || undefined,
          commodity,
        },
      });
      return response.data?.companies || [];
    },
  });

  useEffect(() => {
    if (query.error) {
      console.error(`Failed to load ${type} rate companies:`, query.error);
    }
  }, [query.error, type]);

  return {
    companies: query.data || [],
    loading: query.isPending,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}
