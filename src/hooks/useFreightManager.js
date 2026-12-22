import { useState, useEffect, useCallback, useMemo } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import useDebouncedValue from "@/hooks/useDebouncedValue/useDebouncedValue";
import { toast } from "@/utils/toast/toast";
import { exportRowsToParquet } from "@/utils/exportToParquet";
import { useSession } from "next-auth/react";
import {
  FREIGHT_COMMODITIES,
  freightRouteKey,
  matchesFreightCommodity,
  normalizeFreightValue,
} from "@/utils/freight";

export const COMMODITIES = FREIGHT_COMMODITIES;

export const useFreightManager = () => {
  const { data: session } = useSession();
  const [loading, setLoading] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [selectedCommodity, setSelectedCommodity] = useState(COMMODITIES[0]);
  const [editingId, setEditingId] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [paginationState, setPaginationState] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [viewingFreight, setViewingFreight] = useState(null);
  const [selectedCreator, setSelectedCreator] = useState("");
  const [creators, setCreators] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const debouncedSearch = useDebouncedValue(searchTerm.trim());
  const queryClient = useQueryClient();
  
  const [formData, setFormData] = useState({
    company: "",
    location: "",
    deliveryCompany: "",
    deliveryLocation: "",
    freightRate: "",
  });

  const checkCommodityMatch = matchesFreightCommodity;

  const sellerCompanies = useMemo(() => {
    return companies.filter(c => 
      c.type?.includes('seller') && 
      checkCommodityMatch(c.commodities, selectedCommodity)
    );
  }, [companies, selectedCommodity, checkCommodityMatch]);

  const buyerCompanies = useMemo(() => {
    return companies.filter(c => 
      c.type?.includes('buyer') && 
      checkCommodityMatch(c.commodities, selectedCommodity)
    );
  }, [companies, selectedCommodity, checkCommodityMatch]);

  const resetForm = useCallback(() => {
    setFormData({
      company: "",
      location: "",
      deliveryCompany: "",
      deliveryLocation: "",
      freightRate: "",
    });
    setEditingId(null);
    setIsEditModalOpen(false);
  }, []);

  const fetchCompanies = async () => {
    try {
      const response = await axiosInstance.get("/managecompany?limit=1000");
      if (response.data && response.data.companies) {
        setCompanies(response.data.companies);
      }
    } catch (error) {
      console.error("Error fetching companies:", error);
      toast.error("Failed to load companies");
    }
  };

  const fetchCreators = async () => {
    try {
      const response = await axiosInstance.get("/freight?getCreators=true");
      if (response.data.success) {
        setCreators(response.data.creators);
      }
    } catch (error) {
      console.error("Error fetching creators:", error);
    }
  };

  const freightsQuery = useQuery({
    queryKey: [
      "freights",
      selectedCommodity,
      paginationState.page,
      paginationState.limit,
      debouncedSearch,
      selectedCreator,
    ],
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
    queryFn: async ({ signal }) => {
      const response = await axiosInstance.get("/freight", {
        signal,
        params: {
          commodity: selectedCommodity,
          page: paginationState.page,
          limit: paginationState.limit,
          search: debouncedSearch,
          createdBy: selectedCreator || undefined,
        },
      });
      if (!response.data.success) {
        throw new Error("Failed to fetch freight records");
      }
      return response.data;
    },
  });
  const freights = freightsQuery.data?.freights || [];
  const pagination = freightsQuery.data?.pagination || paginationState;
  const setPagination = useCallback((updater) => {
    setPaginationState((previous) =>
      typeof updater === "function" ? updater(previous) : updater,
    );
  }, []);
  const handleSearchChange = useCallback((value) => {
    setSearchTerm(value);
    setPaginationState((previous) => ({ ...previous, page: 1 }));
  }, []);
  const handleCommodityChange = useCallback((value) => {
    setSelectedCommodity(value);
    setPaginationState((previous) => ({ ...previous, page: 1 }));
  }, []);
  const handleCreatorChange = useCallback((value) => {
    setSelectedCreator(value);
    setPaginationState((previous) => ({ ...previous, page: 1 }));
  }, []);
  useEffect(() => {
    if (freightsQuery.error) {
      console.error("Error fetching freight records:", freightsQuery.error);
      toast.error("Failed to load freight records");
    }
  }, [freightsQuery.error]);
  const fetchFreights = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ["freights"] }),
    [queryClient],
  );

  const fetchAllFreights = useCallback(async (commodities = COMMODITIES) => {
    const responses = await Promise.all(
      commodities.map((commodity) =>
        axiosInstance.get("/freight", {
          params: { commodity, page: 1, limit: 100000 },
        })
      )
    );

    return responses.flatMap((response, index) => {
      if (!response.data?.success || !Array.isArray(response.data.freights)) {
        throw new Error(`Failed to load freight records for ${commodities[index]}`);
      }
      return response.data.freights;
    });
  }, []);

  useEffect(() => {
    if (session?.user) {
      setCurrentUser({ 
        name: session.user.name || session.user.mobile || "Unknown" 
      });
    } else if (typeof window !== "undefined") {
      const storedUserName = localStorage.getItem("userName");
      const storedUserObj = localStorage.getItem("user");
      
      if (storedUserName) {
        setCurrentUser({ name: storedUserName });
      } else if (storedUserObj) {
        try {
          const parsed = JSON.parse(storedUserObj);
          // Prioritize registeredName, then name, then mobile
          const displayName = parsed.registeredName || parsed.name || parsed.mobile;
          setCurrentUser({ name: displayName });
        } catch (e) {
          console.error("Error parsing user from storage", e);
        }
      }
    }
    fetchCompanies();
    fetchCreators();
  }, [session]);

  useEffect(() => {
    if (!editingId) {
        setFormData({
        company: "",
        location: "",
        deliveryCompany: "",
        deliveryLocation: "",
        freightRate: "",
        });
    }
  }, [selectedCommodity, editingId]);

  const downloadFreightExcel = useCallback(async () => {
    try {
      setLoading(true);
      const XLSX = await import("xlsx");
      const workbook = XLSX.utils.book_new();

      for (const commodity of COMMODITIES) {
        const freightItems = await fetchAllFreights([commodity]);
        if (freightItems.length === 0) {
          continue;
        }

        const rows = [];
        rows.push(["Source Location", "Destination Location", "Freight Rate"]);

        freightItems.forEach((item) => {
          rows.push([
            item.location || "",
            item.deliveryLocation || "",
            item.freightRate != null ? item.freightRate : "",
          ]);
        });

        const worksheet = XLSX.utils.aoa_to_sheet(rows);
        let sheetName = commodity;
        if (sheetName.length > 31) {
          sheetName = sheetName.slice(0, 31);
        }
        XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
      }

      if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
        toast.error("No freight data available to export");
        return;
      }

      XLSX.writeFile(workbook, "freight_rates.xlsx");
    } catch (error) {
      console.error("Error exporting freight excel:", error);
      toast.error("Failed to download freight Excel");
    } finally {
      setLoading(false);
    }
  }, [fetchAllFreights]);

  const downloadFreightParquet = useCallback(async () => {
    try {
      setLoading(true);
      const freightItems = await fetchAllFreights();
      const rows = freightItems.map((item) => ({
        Commodity: item.commodity || "",
        "Source Location": item.location || "",
        "Destination Location": item.deliveryLocation || "",
        "Freight Rate": item.freightRate ?? null,
      }));

      if (rows.length === 0) {
        toast.error("No freight data available to export");
        return;
      }

      exportRowsToParquet(rows, "freight_rates");
    } catch (error) {
      console.error("Error exporting freight Parquet:", error);
      toast.error("Failed to download freight Parquet");
    } finally {
      setLoading(false);
    }
  }, [fetchAllFreights]);

  const getMissingFreightRows = useCallback(async () => {
    if (companies.length === 0) {
      toast.error("Company locations are not available for the missing-routes report");
      return null;
    }

    const existingFreights = await fetchAllFreights();
    const existingRoutes = new Set(
      existingFreights.map((freight) => freightRouteKey(freight))
    );
    const rows = [];

    COMMODITIES.forEach((commodity) => {
      const sellers = companies.filter(
        (company) =>
          company.type?.includes("seller") &&
          checkCommodityMatch(company.commodities, commodity)
      );
      const buyers = companies.filter(
        (company) =>
          company.type?.includes("buyer") &&
          checkCommodityMatch(company.commodities, commodity)
      );

      sellers.forEach((seller) => {
        (seller.location || []).forEach((sourceLocation) => {
          buyers.forEach((buyer) => {
            (buyer.location || []).forEach((destinationLocation) => {
              if (
                normalizeFreightValue(sourceLocation) ===
                normalizeFreightValue(destinationLocation)
              ) {
                return;
              }

              const route = {
                commodity,
                company: seller._id,
                location: sourceLocation,
                deliveryCompany: buyer._id,
                deliveryLocation: destinationLocation,
              };
              if (!existingRoutes.has(freightRouteKey(route))) {
                rows.push({
                  Commodity: commodity,
                  "Source Company": seller.name,
                  "Source Location": sourceLocation,
                  "Destination Company": buyer.name,
                  "Destination Location": destinationLocation,
                  "Freight Rate": null,
                });
              }
            });
          });
        });
      });
    });

    return rows;
  }, [companies, checkCommodityMatch, fetchAllFreights]);

  const downloadMissingFreightExcel = useCallback(async () => {
    try {
      setLoading(true);
      const XLSX = await import("xlsx");
      const rows = await getMissingFreightRows();
      if (rows === null) return;
      if (rows.length === 0) {
        toast.success("No missing freight routes found for available companies");
        return;
      }

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.json_to_sheet(rows),
        "Missing Freight"
      );
      XLSX.writeFile(workbook, "missing_freight_routes.xlsx");
    } catch (error) {
      console.error("Error exporting missing freight routes:", error);
      toast.error("Failed to download missing freight routes");
    } finally {
      setLoading(false);
    }
  }, [getMissingFreightRows]);

  const downloadMissingFreightParquet = useCallback(async () => {
    try {
      setLoading(true);
      const rows = await getMissingFreightRows();
      if (rows === null) return;
      if (rows.length === 0) {
        toast.success("No missing freight routes found for available companies");
        return;
      }

      exportRowsToParquet(rows, "missing_freight_routes");
    } catch (error) {
      console.error("Error exporting missing freight routes to Parquet:", error);
      toast.error("Failed to download missing freight routes");
    } finally {
      setLoading(false);
    }
  }, [getMissingFreightRows]);

  const downloadFreightTemplate = useCallback(async () => {
    try {
      const XLSX = await import("xlsx");
      const headers = [
        "Commodity",
        "Source Company",
        "Source Location",
        "Destination Company",
        "Destination Location",
        "Freight Rate",
      ];
      const workbook = XLSX.utils.book_new();
      const uploadSheet = XLSX.utils.aoa_to_sheet([headers]);
      const sampleRoute = COMMODITIES.flatMap((commodity) => {
        const seller = companies.find(
          (company) =>
            company.type?.includes("seller") &&
            checkCommodityMatch(company.commodities, commodity) &&
            company.location?.length
        );
        const buyer = companies.find(
          (company) =>
            company.type?.includes("buyer") &&
            checkCommodityMatch(company.commodities, commodity) &&
            company.location?.some(
              (location) =>
                !seller?.location?.some(
                  (sourceLocation) =>
                    normalizeFreightValue(sourceLocation) ===
                    normalizeFreightValue(location)
                )
            )
        );
        const sourceLocation = seller?.location?.[0];
        const destinationLocation = buyer?.location?.find(
          (location) =>
            normalizeFreightValue(location) !==
            normalizeFreightValue(sourceLocation)
        );

        return seller && buyer && sourceLocation && destinationLocation
          ? [[commodity, seller.name, sourceLocation, buyer.name, destinationLocation, 1000]]
          : [];
      })[0];

      XLSX.utils.book_append_sheet(workbook, uploadSheet, "Freight Upload");
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.aoa_to_sheet([
          ["Example only — do not upload this sheet"],
          headers,
          sampleRoute || [
            COMMODITIES[0],
            "Seller company",
            "Source location",
            "Buyer company",
            "Destination location",
            1000,
          ],
        ]),
        "Example"
      );
      XLSX.writeFile(workbook, "freight_bulk_upload_template.xlsx");
    } catch (error) {
      console.error("Error downloading freight upload template:", error);
      toast.error("Failed to download freight upload template");
    }
  }, [companies, checkCommodityMatch]);

  const allSourceLocations = useMemo(() => {
    const locations = new Set();
    sellerCompanies.forEach(c => {
      if (Array.isArray(c.location)) {
        c.location.forEach(loc => {
          if (loc) locations.add(loc);
        });
      }
    });
    return Array.from(locations).sort();
  }, [sellerCompanies]);

  const allDeliveryLocations = useMemo(() => {
    const locations = new Set();
    buyerCompanies.forEach(c => {
      if (Array.isArray(c.location)) {
        c.location.forEach(loc => {
          if (loc) locations.add(loc);
        });
      }
    });
    return Array.from(locations).sort();
  }, [buyerCompanies]);

  const handleSourceLocationChange = (location) => {
    const company = sellerCompanies.find(c => c.location.includes(location));
    setFormData(prev => ({
      ...prev,
      location: location,
      company: company ? company._id : ""
    }));
  };

  const handleDeliveryLocationChange = (location) => {
    const company = buyerCompanies.find(c => c.location.includes(location));
    setFormData(prev => ({
      ...prev,
      deliveryLocation: location,
      deliveryCompany: company ? company._id : ""
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.company || !formData.location || !formData.deliveryCompany || !formData.deliveryLocation || !formData.freightRate || !selectedCommodity) {
      toast.error("Please fill in all fields including Commodity");
      return;
    }

    if (formData.location === formData.deliveryLocation) {
      toast.error("Source Location and Destination Location are same");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        commodity: selectedCommodity,
        company: formData.company,
        location: formData.location,
        deliveryCompany: formData.deliveryCompany,
        deliveryLocation: formData.deliveryLocation,
        freightRate: Number(formData.freightRate),
        createdBy: currentUser?.name || "Unknown",
      };

      let response;
      if (editingId) {
        response = await axiosInstance.put(`/freight/${editingId}`, payload);
      } else {
        response = await axiosInstance.post("/freight", payload);
      }

      if (response.data.success) {
        toast.success(
          editingId ? "Freight updated successfully!" : "Freight added successfully!"
        );
        resetForm();
        setIsEditModalOpen(false);
        fetchFreights();
      }
    } catch (error) {
      console.error("Error saving freight:", error);
      toast.error(error.response?.data?.error || "Failed to save freight");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (freight) => {
    if (!confirm("Are you sure you want to edit this freight entry?")) return;
    
    // Use _id from freight object
    const id = freight._id || freight.id;
    if (!id) {
        toast.error("Freight ID missing");
        return;
    }

    // Set commodity first to ensure locations list is correct
    if (freight.commodity && freight.commodity !== selectedCommodity) {
        setSelectedCommodity(freight.commodity);
    }

    setFormData({
      company: freight.company?._id || freight.company,
      location: freight.location,
      deliveryCompany: freight.deliveryCompany?._id || freight.deliveryCompany,
      deliveryLocation: freight.deliveryLocation,
      freightRate: freight.freightRate,
    });
    setEditingId(id);
    setIsEditModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (!id) {
        toast.error("Freight ID missing");
        return;
    }
    if (!confirm("Are you sure you want to delete this freight entry?")) return;
    try {
      const response = await axiosInstance.delete(`/freight/${id}`);
      if (response.data.success) {
        toast.success("Freight deleted successfully");
        fetchFreights();
      }
    } catch (error) {
      console.error("Delete error:", error.response?.data || error.message);
      toast.error(error.response?.data?.error || "Failed to delete freight");
    }
  };

  return {
    loading: loading || freightsQuery.isPending,
    isFetchingFreights: freightsQuery.isFetching,
    companies,
    selectedCommodity,
    setSelectedCommodity: handleCommodityChange,
    editingId,
    setEditingId,
    isEditModalOpen,
    setIsEditModalOpen,
    freights,
    pagination,
    setPagination,
    searchTerm,
    setSearchTerm: handleSearchChange,
    selectedCreator,
    setSelectedCreator: handleCreatorChange,
    creators,
    viewingFreight,
    setViewingFreight,
    formData,
    setFormData,
    sellerCompanies,
    buyerCompanies,
    allSourceLocations,
    allDeliveryLocations,
    handleSourceLocationChange,
    handleDeliveryLocationChange,
    handleSubmit,
    handleEdit,
    handleDelete,
    resetForm,
    downloadFreightExcel,
    downloadFreightParquet,
    downloadMissingFreightExcel,
    downloadMissingFreightParquet,
    downloadFreightTemplate,
    fetchAllFreights,
    refreshFreights: fetchFreights,
    currentUser,
  };
};
