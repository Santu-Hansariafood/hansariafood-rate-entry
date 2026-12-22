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

const capitalizeWords = (str = "") =>
  str.replace(/\b\w/g, (char) => char.toUpperCase());

export default function useCompanyList() {
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    category: "",
    type: [],
  });
  const queryClient = useQueryClient();
  const debouncedSearchQuery = useDebouncedValue(searchQuery.trim());

  const query = useQuery({
    queryKey: [
      "companies",
      currentPage,
      ITEMS_PER_PAGE,
      debouncedSearchQuery,
      typeFilter,
    ],
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: String(ITEMS_PER_PAGE),
        search: debouncedSearchQuery,
      });
      if (typeFilter) params.set("type", typeFilter);
      const response = await axiosInstance.get(`/companies?${params}`, {
        signal,
      });
      return response.data;
    },
  });

  useEffect(() => {
    if (query.error) {
      console.error("Error fetching companies:", query.error);
      toast.error("Failed to fetch companies");
    }
  }, [query.error]);

  const companies = query.data?.companies || [];
  const totalCompanies = query.data?.total || 0;

  const handlePageChange = useCallback(
    (page) => {
      if (page >= 1 && page <= Math.ceil(totalCompanies / ITEMS_PER_PAGE)) {
        setCurrentPage(page);
      }
    },
    [totalCompanies],
  );

  const handleSearchChange = useCallback((value) => {
    setSearchQuery(value);
    setCurrentPage(1);
  }, []);

  const handleTypeFilter = useCallback((value) => {
    setTypeFilter(value);
    setCurrentPage(1);
  }, []);

  const handleView = useCallback(async (id) => {
    try {
      const res = await axiosInstance.get(`/companies/${id}`);
      setSelectedCompany(res.data);
      setEditMode(false);
      setModalOpen(true);
    } catch (error) {
      console.error("Error fetching company details:", error);
    }
  }, []);

  const handleEdit = useCallback(
    (company) => {
      const index = companies.findIndex((item) => item._id === company._id);
      if (index === -1) return;

      setSelectedIndex(index);
      setSelectedCompany(company);
      setFormData({
        name: company.name,
        category: company.category,
        type: Array.isArray(company.type) ? company.type : [company.type],
      });
      setEditMode(true);
      setModalOpen(true);
    },
    [companies],
  );

  const handleSaveEdit = useCallback(async () => {
    if (selectedIndex === null) return;

    try {
      const id = companies[selectedIndex]._id;
      await axiosInstance.put(`/companies/${id}`, formData);
      await queryClient.invalidateQueries({ queryKey: ["companies"] });
      setModalOpen(false);
      setEditMode(false);
      setSelectedIndex(null);
    } catch (error) {
      console.error("Error updating company:", error);
      toast.error("Failed to update company");
    }
  }, [companies, formData, queryClient, selectedIndex]);

  const handleDelete = useCallback(
    async (id) => {
      try {
        await axiosInstance.delete(`/companies/${id}`);
        const remainingTotal = Math.max(0, totalCompanies - 1);
        const lastPage = Math.max(
          1,
          Math.ceil(remainingTotal / ITEMS_PER_PAGE),
        );
        if (currentPage > lastPage) setCurrentPage(lastPage);
        await queryClient.invalidateQueries({ queryKey: ["companies"] });
      } catch (error) {
        console.error("Error deleting company:", error);
        toast.error("Failed to delete company");
      }
    },
    [currentPage, queryClient, totalCompanies],
  );

  const handleChange = useCallback((event) => {
    const { name, value, checked } = event.target;

    if (name === "type") {
      setFormData((previous) => {
        let updatedTypes = [...previous.type];
        if (checked) {
          if (!updatedTypes.includes(value)) updatedTypes.push(value);
        } else {
          updatedTypes = updatedTypes.filter((type) => type !== value);
        }
        return { ...previous, type: updatedTypes };
      });
      return;
    }

    setFormData((previous) => ({ ...previous, [name]: value }));
  }, []);

  const paginatedData = companies.map((company) => {
    const capitalizedName = capitalizeWords(company.name);
    const capitalizedCategory = capitalizeWords(company.category);
    const capitalizedType = Array.isArray(company.type)
      ? company.type.map(capitalizeWords).join(", ")
      : capitalizeWords(company.type || "");

    return {
      name: capitalizedName,
      category: capitalizedCategory,
      type: capitalizedType,
      actions: {
        title: capitalizedName,
        id: company._id,
        onDelete: () => handleDelete(company._id),
        onEdit: () => handleEdit(company),
        onView: () => handleView(company._id),
      },
    };
  });

  return {
    currentPage,
    totalCompanies,
    ITEMS_PER_PAGE,
    paginatedData,
    modalOpen,
    selectedCompany,
    formData,
    editMode,
    searchQuery,
    setSearchQuery: handleSearchChange,
    handlePageChange,
    setModalOpen,
    handleSaveEdit,
    handleChange,
    typeFilter,
    setTypeFilter: handleTypeFilter,
    loading: query.isPending,
    isFetching: query.isFetching,
  };
}
