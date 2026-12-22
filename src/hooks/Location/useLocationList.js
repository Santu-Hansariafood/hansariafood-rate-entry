"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import { toast } from "@/utils/toast/toast";
import stateData from "@/data/state-city.json";
import useDebouncedValue from "@/hooks/useDebouncedValue/useDebouncedValue";

export default function useLocationList(itemsPerPage = 10) {
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState({ name: "", state: "" });
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebouncedValue(searchQuery.trim());
  const queryClient = useQueryClient();

  const states = useMemo(() => stateData.map((item) => item.state), []);
  const blocked = /[\[\]\{\}\(\)\.,&\?%#@_+\-=\/]/g;

  const query = useQuery({
    queryKey: ["locations", currentPage, itemsPerPage, debouncedSearchQuery],
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: String(itemsPerPage),
        search: debouncedSearchQuery,
      });
      const response = await axiosInstance.get(`/location?${params}`, {
        signal,
      });
      return {
        ...response.data,
        locations: (response.data.locations || []).sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      };
    },
  });
  const locations = query.data?.locations || [];

  useEffect(() => {
    if (query.error) {
      console.error("Error fetching locations:", query.error);
      toast.error("Error fetching locations");
    }
  }, [query.error]);

  const handleDelete = useCallback(async (id) => {
    try {
      await axiosInstance.delete(`/location/${id}`);
      await queryClient.invalidateQueries({ queryKey: ["locations"] });
      toast.success("Location deleted successfully");
      setShowModal(false);
    } catch (error) {
      toast.error("Failed to delete location");
    }
  }, [queryClient]);

  const handleEdit = useCallback(async () => {
    try {
      const { _id } = selectedLocation;
      await axiosInstance.put(`/location/${_id}`, formData);
      await queryClient.invalidateQueries({ queryKey: ["locations"] });
      toast.success("Location updated successfully");
      setShowModal(false);
    } catch (error) {
      toast.error("Failed to update location");
    }
  }, [formData, queryClient, selectedLocation]);

  const handleView = useCallback((location) => {
    setSelectedLocation(location);
    setShowModal(true);
    setEditMode(false);
  }, []);

  const handleEditClick = useCallback((location) => {
    setSelectedLocation(location);
    setFormData({ name: location.name, state: location.state });
    setEditMode(true);
    setShowModal(true);
  }, []);

  const handleInputChange = (e) => {
    let { name, value } = e.target;

    if (name === "name") {
      value = value.replace(blocked, "");
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  return {
    states,
    locations,
    loading: query.isPending,
    isFetching: query.isFetching,
    formData,
    setFormData,
    selectedLocation,
    setShowModal,
    showModal,
    editMode,
    currentPage,
    setCurrentPage,
    totalEntries: query.data?.total || 0,
    handleDelete,
    handleEdit,
    handleView,
    handleEditClick,
    handleInputChange,
    searchQuery,
    setSearchQuery,
  };
}
