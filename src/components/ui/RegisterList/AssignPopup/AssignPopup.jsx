"use client";

import Loading from "@/components/common/Loading/Loading";
import { motion } from "framer-motion";
import { X, Loader2, Check, Search } from "lucide-react";
import dynamic from "next/dynamic";
import { Suspense, useMemo, useState } from "react";
import { toTitleCase } from "@/utils/formatName/formatName";

const CompanyCard = dynamic(() =>
  import("@/components/ui/RegisterList/CompanyCard/CompanyCard")
);

export default function AssignPopup({
  open,
  companies,
  selectedUser,
  selectedCompanies,
  selectedLocations,
  handleClosePopup,
  handleSave,
  saving,
  handleCompanyChange,
  handleRemoveCompany,
  handleLocationToggle,
  handleSelectAllLocations,
  handleDeselectAllLocations,
  isAllLocationsSelected,
}) {
  const [search, setSearch] = useState("");
  const filteredCompanies = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    if (!normalizedSearch) return companies;
    return companies.filter((company) =>
      company.name?.toLowerCase().includes(normalizedSearch),
    );
  }, [companies, search]);

  return (
    <Suspense fallback={<Loading />}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70 p-4 sm:p-6"
      >
        <motion.div
          initial={{ y: -50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -50, opacity: 0 }}
          className="w-full max-w-3xl flex flex-col max-h-[90vh] relative rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 shadow-lg transition-colors duration-300 overflow-hidden"
        >
          <div className="flex justify-between items-center p-6 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
            <h3 className="text-xl font-semibold">
              Assign Companies & Locations to{" "}
              <span className="text-blue-600 dark:text-blue-400">
                {toTitleCase(selectedUser?.name) || ""}
              </span>
            </h3>
            <button
              onClick={handleClosePopup}
              className="text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors p-1"
            >
              <X size={24} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            <label className="relative mb-4 block">
              <Search
                size={18}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search companies"
                aria-label="Search companies"
                className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-3 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
              />
            </label>
            <div className="space-y-4">
              {filteredCompanies.map((company) => (
                <CompanyCard
                  key={company._id}
                  company={company}
                  selectedCompanies={selectedCompanies}
                  selectedLocations={selectedLocations}
                  handleCompanyChange={handleCompanyChange}
                  handleRemoveCompany={handleRemoveCompany}
                  handleLocationToggle={handleLocationToggle}
                  handleSelectAllLocations={handleSelectAllLocations}
                  handleDeselectAllLocations={handleDeselectAllLocations}
                  isAllLocationsSelected={isAllLocationsSelected}
                />
              ))}
              {!filteredCompanies.length && (
                <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                  No companies match your search.
                </p>
              )}
            </div>
          </div>

          <div className="p-6 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-4 flex-shrink-0 bg-gray-50 dark:bg-gray-900/50">
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={handleClosePopup}
              className="px-6 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors font-medium"
            >
              Cancel
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={handleSave}
              disabled={saving}
              className={`px-6 py-2 rounded-lg text-white flex items-center gap-2 transition-colors font-medium ${
                saving
                  ? "bg-blue-300 dark:bg-blue-500 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 shadow-md hover:shadow-lg"
              }`}
            >
              {saving ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Check size={18} />
              )}
              Save Changes
            </motion.button>
          </div>
        </motion.div>
      </motion.div>
    </Suspense>
  );
}
