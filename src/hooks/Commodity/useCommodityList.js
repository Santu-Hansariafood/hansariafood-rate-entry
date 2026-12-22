"use client";

import { useState, useCallback, useEffect } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import useDebouncedValue from "@/hooks/useDebouncedValue/useDebouncedValue";
import { toast } from "@/utils/toast/toast";

export function useCommodityList() {
  const [selectedCommodity, setSelectedCommodity] = useState(null);
  const [modal, setModal] = useState({ open: false, type: "", data: null });
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebouncedValue(searchQuery.trim());
  const queryClient = useQueryClient();

  const openModal = useCallback((type, data = null) => {
    setModal({ open: true, type, data });
  }, []);

  const closeModal = useCallback(() => {
    setModal({ open: false, type: "", data: null });
  }, []);

  const query = useQuery({
    queryKey: ["commodities", currentPage, debouncedQuery],
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: "10",
        q: debouncedQuery,
      });
      const response = await axiosInstance.get(`/commodity?${params}`, {
        signal,
      });
      return response.data;
    },
  });
  const commodities = query.data?.commodities || [];
  useEffect(() => {
    if (query.error) {
      console.error("Error fetching commodities:", query.error);
      toast.error("Failed to fetch commodities");
    }
  }, [query.error]);

  const handleSearchChange = useCallback((value) => {
    setSearchQuery(value);
    setCurrentPage(1);
  }, []);

  const fetchCommodities = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ["commodities"] }),
    [queryClient],
  );

  const handleEdit = useCallback(
    async (index, newName) => {
      const id = commodities[index]._id;
      try {
        await axiosInstance.put(`/commodity/${id}`, { name: newName });
        await queryClient.invalidateQueries({ queryKey: ["commodities"] });
        closeModal();
      } catch (error) {
        console.error("Error updating commodity", error);
      }
    },
    [commodities, closeModal, queryClient],
  );

  const handleDelete = useCallback(
    async (index) => {
      const id = commodities[index]._id;
      try {
        await axiosInstance.delete(`/commodity/${id}`);
        await queryClient.invalidateQueries({ queryKey: ["commodities"] });
        closeModal();
      } catch (error) {
        console.error("Error deleting commodity", error);
      }
    },
    [commodities, closeModal, queryClient],
  );

  const handleView = useCallback((commodity) => {
    setSelectedCommodity(commodity);
  }, []);

  return {
    commodities,
    selectedCommodity,
    modal,
    currentPage,
    totalEntries: query.data?.total || 0,
    loading: query.isPending,
    isFetching: query.isFetching,
    searchQuery,
    setSearchQuery: handleSearchChange,
    setCurrentPage,
    handleEdit,
    handleDelete,
    openModal,
    closeModal,
    handleView,
  };
}
