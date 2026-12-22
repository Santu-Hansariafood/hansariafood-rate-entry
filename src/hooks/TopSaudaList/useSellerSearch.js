"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import useDebouncedValue from "@/hooks/useDebouncedValue/useDebouncedValue";
import { toast } from "@/utils/toast/toast";

const useSellerSearch = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm.trim());
  const sellersQuery = useQuery({
    queryKey: ["top-sauda-sellers", debouncedSearch],
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const response = await axiosInstance.get(
        "/save-sauda/sauda-descriptions",
        {
          signal,
          params: { search: debouncedSearch },
        },
      );
      return response.data;
    },
  });
  const sellers = sellersQuery.data?.sellers || [];

  useEffect(() => {
    if (sellersQuery.error) {
      console.error("Failed to load seller search results:", sellersQuery.error);
      toast.error("Failed to load seller search results");
    }
  }, [sellersQuery.error]);

  return {
    searchTerm,
    setSearchTerm,
    filteredSellers: sellers,
    clearSearch: () => setSearchTerm(""),
    hasSearchResults: sellers.length > 0,
    searchCount: sellersQuery.data?.matchedSellers || 0,
    totalCount: sellersQuery.data?.totalSellers || 0,
    loading: sellersQuery.isPending,
    isFetching: sellersQuery.isFetching,
  };
};

export default useSellerSearch;
