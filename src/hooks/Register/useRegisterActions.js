"use client";

import { useState } from "react";
import { toast } from "@/utils/toast/toast";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";

export default function useRegisterActions({
  companies,
  fetchUsers,
  loadingCompanies,
  companiesError,
}) {
  const [selectedCompanies, setSelectedCompanies] = useState([]);
  const [selectedLocations, setSelectedLocations] = useState({});
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  const handleOpenPopup = async (user) => {
    if (!user?.mobile) {
      toast.error("Invalid user data");
      return;
    }
    if (loadingCompanies) {
      toast.error("Company options are still loading. Please try again.");
      return;
    }
    if (companiesError) {
      toast.error("Company options could not be loaded. Please try again.");
      return;
    }

    setSelectedUser(user);
    try {
      const res = await axiosInstance.get(
        `/user-companies?mobile=${user.mobile}`
      );

      if (Array.isArray(res.data?.companies) && res.data.companies.length > 0) {
        const preselectedCompanies = res.data.companies.filter(
          (assignment) =>
            assignment?.companyId?._id &&
            companies.some(
              (company) =>
                company._id === String(assignment.companyId._id),
            ),
        );

        setSelectedCompanies(
          preselectedCompanies.map((assignment) =>
            String(assignment.companyId._id),
          ),
        );
        setSelectedLocations(
          Object.fromEntries(
            preselectedCompanies.map((assignment) => [
              String(assignment.companyId._id),
              Array.isArray(assignment.locations) ? assignment.locations : [],
            ]),
          ),
        );
      } else {
        setSelectedCompanies([]);
        setSelectedLocations({});
      }
    } catch (err) {
      if (err.response?.status === 404) {
        setSelectedCompanies([]);
        setSelectedLocations({});
      } else {
        console.error("Error loading preselected companies:", err);
        toast.error(
          err.response?.data?.error || "Failed to load existing assignments",
        );
        setSelectedUser(null);
        return;
      }
    }
    setOpen(true);
  };

  const handleClosePopup = () => {
    setOpen(false);
    setSelectedCompanies([]);
    setSelectedLocations({});
    setSelectedUser(null);
  };

  const handleCompanyChange = (companyId) => {
    if (!selectedCompanies.includes(companyId)) {
      setSelectedCompanies((prev) => [...prev, companyId]);
    }
  };

  const handleRemoveCompany = (companyId) => {
    setSelectedCompanies((prev) => prev.filter((id) => id !== companyId));
    setSelectedLocations((prev) => {
      const next = { ...prev };
      delete next[companyId];
      return next;
    });
  };

  const handleLocationToggle = (companyId, location) => {
    setSelectedLocations((prev) => {
      const companyLocations = prev[companyId] || [];
      return {
        ...prev,
        [companyId]: companyLocations.includes(location)
          ? companyLocations.filter((item) => item !== location)
          : [...companyLocations, location],
      };
    });
  };

  const handleSelectAllLocations = (companyId) => {
    const company = companies.find((c) => c._id === companyId);
    if (company) {
      setSelectedLocations((prev) => ({
        ...prev,
        [companyId]: [...company.location],
      }));
    }
  };

  const handleDeselectAllLocations = (companyId) => {
    setSelectedLocations((prev) => ({ ...prev, [companyId]: [] }));
  };

  const isAllLocationsSelected = (companyId) => {
    const company = companies.find((c) => c._id === companyId);
    if (!company) return false;
    const companyLocations = selectedLocations[companyId] || [];
    return company.location.every((loc) => companyLocations.includes(loc));
  };

  const handleSave = async () => {
    if (
      selectedCompanies.some(
        (companyId) => !(selectedLocations[companyId] || []).length,
      )
    ) {
      toast.error("Please select at least one location");
      return;
    }

    try {
      setSaving(true);
      const companiesData = selectedCompanies.map((companyId) => ({
        companyId,
        locations: selectedLocations[companyId] || [],
      }));

      if (!companiesData.every((company) => company.locations.length > 0)) {
        toast.error("Each selected company must have at least one location");
        return;
      }

      await axiosInstance.put("/user-companies", {
        mobile: selectedUser.mobile,
        companies: companiesData,
      });

      toast.success("Company and location assignments updated successfully");
      handleClosePopup();
      fetchUsers();
    } catch (error) {
      console.error(error);
      toast.error(
        error.response?.data?.error ||
          "Failed to assign companies and locations"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!userId) return;

    if (!confirm("Are you sure you want to delete this user?")) {
      return;
    }

    try {
      setSaving(true);
      await axiosInstance.delete("/auth/register", {
        data: { id: userId },
      });
      toast.success("User deleted successfully");
      fetchUsers();
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Failed to delete user");
    } finally {
      setSaving(false);
    }
  };

  return {
    open,
    selectedUser,
    saving,
    selectedCompanies,
    selectedLocations,
    handleOpenPopup,
    handleClosePopup,
    handleSave,
    handleDeleteUser,
    handleCompanyChange,
    handleRemoveCompany,
    handleLocationToggle,
    handleSelectAllLocations,
    handleDeselectAllLocations,
    isAllLocationsSelected,
  };
}
