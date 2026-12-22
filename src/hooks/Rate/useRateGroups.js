"use client";

import { useEffect, useState } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import useDebouncedValue from "@/hooks/useDebouncedValue/useDebouncedValue";

const GROUPS_PER_PAGE = 12;

export default function useRateGroups(
  searchQuery = "",
  { onlyWithRateToday = false, enabled = true } = {},
) {
  const [currentPage, setCurrentPage] = useState(1);
  const debouncedSearch = useDebouncedValue(searchQuery.trim());
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [
      "company-groups",
      debouncedSearch,
      onlyWithRateToday,
      currentPage,
      GROUPS_PER_PAGE,
    ],
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: String(GROUPS_PER_PAGE),
        search: debouncedSearch,
        includeLocations: "true",
      });
      if (onlyWithRateToday) params.set("onlyWithRateToday", "true");
      const response = await axiosInstance.get(`/groups?${params}`, {
        signal,
      });
      return response.data;
    },
  });

  useEffect(() => {
    if (!onlyWithRateToday) return;

    const refreshGroups = () =>
      queryClient.invalidateQueries({
        queryKey: ["company-groups"],
      });
    window.addEventListener("rates-updated", refreshGroups);
    return () => window.removeEventListener("rates-updated", refreshGroups);
  }, [onlyWithRateToday, queryClient]);

  const groups = query.data?.groups || [];
  const error = query.error
    ? query.error.response?.data?.error || "Failed to load company groups"
    : "";

  return {
    groups,
    filteredGroups: groups,
    visibleGroups: groups,
    loading: query.isPending,
    isFetching: query.isFetching,
    loaded: query.isSuccess || query.isError,
    error,
    currentPage,
    setCurrentPage,
    totalGroups: query.data?.total || 0,
    itemsPerPage: GROUPS_PER_PAGE,
  };
}
