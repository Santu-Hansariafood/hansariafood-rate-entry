"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "@/utils/toast/toast";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import { validationPatterns } from "@/utils/validationPatterns/validationPatterns";
import useDebouncedValue from "@/hooks/useDebouncedValue/useDebouncedValue";

const ITEMS_PER_PAGE = 10;

const useSellerList = () => {
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedSeller, setSelectedSeller] = useState(null);
  const [formData, setFormData] = useState({ sellerName: "", companies: [] });
  const [saving, setSaving] = useState(false);
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 350);
  const queryClient = useQueryClient();

  const companiesQuery = useQuery({
    queryKey: ["seller-company-options"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const response = await axiosInstance.get("/companies", {
        params: { limit: "all" },
      });
      return response.data?.companies || [];
    },
  });
  const companies = companiesQuery.data || [];
  const companyOptions = useMemo(() => {
    return companies
      .filter((company) =>
        Array.isArray(company.type) && company.type.includes("seller")
      )
      .sort((a, b) =>
        (a?.name || "").localeCompare(b?.name || "")
      )
      .map((company) => ({
        label: company?.name || "Unknown",
        value: company?.name || "Unknown",
      }));
  }, [companies]);

  const sellersQuery = useQuery({
    queryKey: ["sellers", currentPage, ITEMS_PER_PAGE, debouncedSearch],
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const response = await axiosInstance.get("/seller", {
        signal,
        params: {
          page: currentPage,
          limit: ITEMS_PER_PAGE,
          search: debouncedSearch,
        },
      });
      return response.data;
    },
  });
  const sellers = useMemo(
    () =>
      (sellersQuery.data?.sellers || []).map((seller) => {
        const sellerCompanies = Array.isArray(seller.companies)
          ? seller.companies
          : [];
        return {
          ...seller,
          companies: sellerCompanies.map((company) => {
            if (typeof company === "string") return { name: company };
            if (company?.name) return { name: company.name };
            if (company?.companyId) {
              const match = companies.find(
                (item) => item._id === company.companyId,
              );
              return { name: match?.name || "Unknown" };
            }
            return { name: "Unknown" };
          }),
        };
      }),
    [companies, sellersQuery.data?.sellers],
  );
  const totalSellers = sellersQuery.data?.total || 0;

  useEffect(() => {
    if (sellersQuery.error) {
      console.error("Failed to load sellers:", sellersQuery.error);
      toast.error("Failed to load sellers");
    }
    if (companiesQuery.error) {
      console.error("Failed to load companies:", companiesQuery.error);
      toast.error("Failed to load companies");
    }
  }, [companiesQuery.error, sellersQuery.error]);

  const handlePageChange = useCallback((page) => setCurrentPage(page), []);
  const handleSearchChange = useCallback((value) => {
    setSearchQuery(value);
    setCurrentPage(1);
  }, []);
  const refreshSellers = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ["sellers"] }),
    [queryClient],
  );

  const handleEdit = (seller) => {
    setEditMode(true);
    const normalizedId = seller?._id || seller?.id;
    setSelectedSeller({ ...seller, _id: normalizedId });

    const companyNames =
      seller?.companies?.map((c) => {
        if (typeof c === "string") return c.trim();
        if (typeof c === "object" && c?.name) return c.name.trim();
        return String(c).trim();
      }).filter((c) => c && c !== "Unknown") || [];

    setFormData({
      sellerName: seller?.sellerName || "",
      companies: companyNames,
    });
    setModalOpen(true);
  };

  const handleView = (sellerOrId) => {
    setEditMode(false);
    const isPrimitive =
      typeof sellerOrId === "string" || typeof sellerOrId === "number";
    const normalizedId = isPrimitive
      ? String(sellerOrId)
      : sellerOrId?._id || sellerOrId?.id;
    const normalizedSeller = isPrimitive
      ? { _id: normalizedId }
      : { ...sellerOrId, _id: normalizedId };
    setSelectedSeller(normalizedSeller);
    setModalOpen(true);
  };

  const refreshAfterDelete = async () => {
    const newTotal = Math.max(0, totalSellers - 1);
    const newTotalPages = Math.max(1, Math.ceil(newTotal / ITEMS_PER_PAGE));
    const nextPage = Math.min(currentPage, newTotalPages);

    if (nextPage !== currentPage) {
      setCurrentPage(nextPage);
    } else {
      await refreshSellers();
    }
  };

  const handleDelete = async (sellerOrId) => {
    try {
      const id =
        typeof sellerOrId === "string" || typeof sellerOrId === "number"
          ? String(sellerOrId)
          : sellerOrId?._id || sellerOrId?.id;
      if (!id) {
        toast.error("Missing seller id");
        return;
      }
      await axiosInstance.delete(`/seller/${id}`);
      toast.success("Seller deleted");
      await refreshAfterDelete();
    } catch (error) {
      console.error(error);
      toast.error("Failed to delete seller");
    }
  };

  const handleSaveEdit = async () => {
    if (!formData.sellerName || !formData.sellerName.trim()) {
      toast.error("Seller name is required");
      return;
    }

    if (!validationPatterns.name.test(formData.sellerName.trim())) {
      toast.error(
        "Enter a valid seller name (letters, numbers, spaces and common symbols, 2-100 characters)"
      );
      return;
    }

    if (!formData.companies || !Array.isArray(formData.companies) || formData.companies.length === 0) {
      toast.error("At least one company is required");
      return;
    }

    const companyNames = formData.companies.map((c) => {
      if (typeof c === "string") return c.trim();
      if (typeof c === "object" && c?.name) return c.name.trim();
      if (typeof c === "object" && c?.value) return c.value.trim();
      return String(c).trim();
    }).filter(Boolean);

    if (companyNames.length === 0) {
      toast.error("At least one valid company is required");
      return;
    }

    const id = selectedSeller?._id || selectedSeller?.id;
    if (!id) {
      toast.error("Missing seller id");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        sellerName: formData.sellerName.trim(),
        companies: companyNames,
      };
      
      const response = await axiosInstance.put(`/seller/${id}`, payload);
      
      if (response.data && response.status === 200) {
        toast.success("Seller updated successfully");
        setModalOpen(false);
        setEditMode(false);
        await refreshSellers();
      } else {
        throw new Error("Update failed");
      }
    } catch (error) {
      console.error("Save error:", error);
      const errorMessage = error.response?.data?.error || error.message || "Failed to update seller";
      toast.error(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  return {
    sellers,
    totalSellers,
    companies,
    companyOptions,
    currentPage,
    searchQuery,
    modalOpen,
    editMode,
    selectedSeller,
    formData,
    setFormData,
    setModalOpen,
    setEditMode,
    setSearchQuery: handleSearchChange,
    handlePageChange,
    handleEdit,
    handleView,
    handleDelete,
    handleSaveEdit,
    saving,
    loading: sellersQuery.isPending,
    isFetching: sellersQuery.isFetching,
    ITEMS_PER_PAGE,
  };
};

export default useSellerList;
