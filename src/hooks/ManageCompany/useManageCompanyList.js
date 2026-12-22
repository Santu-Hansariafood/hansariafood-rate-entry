"use client";

import { useCallback, useEffect, useState } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import useDebouncedValue from "@/hooks/useDebouncedValue/useDebouncedValue";
import { toast } from "@/utils/toast/toast";

const ITEMS_PER_PAGE = 10;

const useManageCompanyList = () => {
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [editingCompany, setEditingCompany] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState("All");
  const debouncedQuery = useDebouncedValue(searchQuery.trim());
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["manage-companies", currentPage, debouncedQuery, typeFilter],
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: String(ITEMS_PER_PAGE),
        q: debouncedQuery,
      });
      if (typeFilter !== "All") params.set("type", typeFilter.toLowerCase());

      const { data } = await axiosInstance.get(`/managecompany?${params}`, {
        signal,
      });
      return {
        ...data,
        companies: (data.companies || []).map((company) => ({
          ...company,
          location: company.location || [],
          commodities: company.commodities || [],
          mobileNumbers: company.mobileNumbers || [],
        })),
      };
    },
  });

  useEffect(() => {
    if (query.error) {
      console.error("Failed to fetch companies:", query.error);
      toast.error("Failed to fetch companies");
    }
  }, [query.error]);

  const handleSearchChange = useCallback((value) => {
    setSearchQuery(value);
    setCurrentPage(1);
  }, []);

  const handleTypeFilterChange = useCallback((value) => {
    setTypeFilter(value);
    setCurrentPage(1);
  }, []);

  const fetchCompanies = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ["manage-companies"] }),
    [queryClient],
  );

  return {
    companies: query.data?.companies || [],
    totalCompanies: query.data?.total || 0,
    loading: query.isPending,
    isFetching: query.isFetching,
    selectedCompany,
    editingCompany,
    showModal,
    setSelectedCompany,
    setEditingCompany,
    setShowModal,
    searchQuery,
    handleSearchChange,
    currentPage,
    setCurrentPage,
    itemsPerPage: ITEMS_PER_PAGE,
    fetchCompanies,
    typeFilter,
    setTypeFilter: handleTypeFilterChange,
  };
};

export default useManageCompanyList;
