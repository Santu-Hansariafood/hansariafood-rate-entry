"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import useDebouncedValue from "@/hooks/useDebouncedValue/useDebouncedValue";

export default function useDebouncedSearch(
  query,
  url,
  delay = 300,
  enabled = true,
) {
  const debouncedQuery = useDebouncedValue(query.trim(), delay);
  const searchQuery = useQuery({
    queryKey: ["rate-company-search", url, debouncedQuery],
    enabled: enabled && Boolean(debouncedQuery),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
    queryFn: async ({ signal }) => {
      const response = await axiosInstance.get(url, {
        signal,
        params: {
          search: debouncedQuery,
          excludeTodayNoBuying: true,
        },
      });
      return response.data.companies || [];
    },
  });

  return {
    results: searchQuery.data || [],
    loading: enabled && searchQuery.isPending,
    isFetching: searchQuery.isFetching,
    debouncedQuery,
  };
}
