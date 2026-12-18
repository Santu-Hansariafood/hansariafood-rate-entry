"use client";
import { useState, useEffect } from "react";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import { toast } from "@/utils/toast/toast";

const EXCLUDED_CATEGORIES = new Set(["financer", "traders"]);

export default function useCompanies() {
  const [companies, setCompanies] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(true);
  const [companiesError, setCompaniesError] = useState(false);

  const fetchCompanies = async () => {
    try {
      setLoadingCompanies(true);
      setCompaniesError(false);
      const { data } = await axiosInstance.get("/managecompany?limit=1000");
      if (!Array.isArray(data?.companies)) {
        throw new Error("Company API returned an invalid response");
      }
      setCompanies(
        data.companies.filter((company) => {
          const category =
            typeof company?.category === "string"
              ? company.category.trim().toLowerCase()
              : "";
          return company?._id && !EXCLUDED_CATEGORIES.has(category);
        }),
      );
    } catch (error) {
      console.error(error);
      setCompaniesError(true);
      toast.error("Failed to fetch companies");
    } finally {
      setLoadingCompanies(false);
    }
  };

  useEffect(() => {
    fetchCompanies();
  }, []);

  return { companies, fetchCompanies, loadingCompanies, companiesError };
}
