"use client";

import React, { useEffect, useState } from "react";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import useDebouncedValue from "@/hooks/useDebouncedValue/useDebouncedValue";
import { toast } from "@/utils/toast/toast";
import { X, Building2, CheckCircle, AlertTriangle, Info } from "lucide-react";
import { motion } from "framer-motion";
import Purchase from "./Purchase/Purchase";
import Title from "@/components/common/Title/Title";
import Loading from "@/components/common/Loading/Loading";
import InputBox from "@/components/common/InputBox/InputBox";

const SelfCompany = () => {
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm.trim());
  const companiesQuery = useQuery({
    queryKey: ["self-companies", debouncedSearch],
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const response = await axiosInstance.get("/managecompany", {
        signal,
        params: { self: true, limit: 50, search: debouncedSearch },
      });
      return response.data?.companies || [];
    },
  });
  const companies = companiesQuery.data || [];

  const [mode, setMode] = useState("combined");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const clearFilters = () => {
    setMode("combined");
    setFromDate("");
    setToDate("");
  };

  useEffect(() => {
    if (companiesQuery.error) {
      console.error("Error fetching self companies:", companiesQuery.error);
      toast.error(
        companiesQuery.error.response?.data?.error || "Failed to fetch companies",
      );
    }
  }, [companiesQuery.error]);

  // Status mapping with icons
  const getStatus = (company) => {
    const status = company.status || "green"; // fallback
    switch (status) {
      case "yellow":
        return {
          bg: "from-yellow-400 to-yellow-500",
          icon: <AlertTriangle className="w-5 h-5 mr-2" />,
        };
      case "blue":
        return {
          bg: "from-blue-400 to-blue-500",
          icon: <Info className="w-5 h-5 mr-2" />,
        };
      default:
        return {
          bg: "from-green-500 to-emerald-600",
          icon: <CheckCircle className="w-5 h-5 mr-2" />,
        };
    }
  };

  return (
    <div className="p-4">
      <Title text="Self Companies" />
      <div className="w-full max-w-md mx-auto my-4">
        <InputBox
          name="company-search"
          placeholder="Search by company name…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {companiesQuery.isPending ? (
        <Loading />
      ) : companies.length === 0 ? (
        <p className="text-gray-500 dark:text-gray-400 text-center mt-6">
          No self companies found.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mt-6">
          {companies.map((company) => {
            const { bg, icon } = getStatus(company);
            return (
              <motion.button
                key={company._id}
                whileHover={{ scale: 1.05, rotate: -1 }}
                whileTap={{ scale: 0.97 }}
                className={`flex items-center justify-center px-5 py-3 rounded-xl 
                  bg-gradient-to-r ${bg} text-white font-semibold shadow-lg 
                  transition-all duration-300`}
                onClick={() => setSelectedCompany(company)}
              >
                {icon}
                <Building2 className="w-5 h-5 mr-2 opacity-80" />
                {company.name}
              </motion.button>
            );
          })}
        </div>
      )}

      {selectedCompany && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
          <div className="bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 w-[90%] max-w-5xl h-[85%] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="flex justify-between items-center px-6 py-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Building2 className="w-5 h-5" />
                Sauda History - {selectedCompany.name}
              </h3>
              <button
                onClick={() => setSelectedCompany(null)}
                className="hover:text-red-300 transition"
              >
                <X size={22} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 bg-gray-50 dark:bg-gray-800">
              <Purchase
                company={selectedCompany?.name}
                mode={mode}
                fromDate={fromDate}
                toDate={toDate}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SelfCompany;
