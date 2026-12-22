"use client";

import { useCallback, useEffect, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import useDebouncedValue from "@/hooks/useDebouncedValue/useDebouncedValue";
import { toast } from "@/utils/toast/toast";

const useCategories = () => {
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebouncedValue(searchQuery.trim());
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["categories", currentPage, debouncedSearchQuery],
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: "10",
        search: debouncedSearchQuery,
      });
      useEffect(() => {
        if (query.error) {
          console.error("Error fetching categories:", query.error);
          toast.error("Failed to fetch categories");
        }
      }, [query.error]);
      const response = await axiosInstance.get(`/categories?${params}`, {
        signal,
      });
      return response.data;
    },
  });

  const fetchCategories = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ["categories"] }),
    [queryClient],
  );

  const updateCategory = useCallback(
    async (index, newName) => {
      const id = query.data?.categories?.[index]?._id;
      if (!id) return;
      const res = await axiosInstance.put(`/categories/${id}`, {
        name: newName,
      });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      return res.data.category;
    },
    [query.data, queryClient],
  );

  const deleteCategory = useCallback(
    async (index) => {
      const id = query.data?.categories?.[index]?._id;
      if (!id) return;
      await axiosInstance.delete(`/categories/${id}`);
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    [query.data, queryClient],
  );

  return {
    categories: query.data?.categories || [],
    totalEntries: query.data?.total || 0,
    loading: query.isPending,
    isFetching: query.isFetching,
    currentPage,
    setCurrentPage,
    searchQuery,
    setSearchQuery,
    updateCategory,
    deleteCategory,
    fetchCategories,
  };
};

export default useCategories;
