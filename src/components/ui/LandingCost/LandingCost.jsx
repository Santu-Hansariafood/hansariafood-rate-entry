"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingUp,
  Info,
  X,
  Clock,
  History,
  Download,
  Plus,
  Trash2,
} from "lucide-react";
import dynamic from "next/dynamic";
import Loading from "@/components/common/Loading/Loading";
import { toast } from "@/utils/toast/toast";
import useLandingCost from "@/hooks/LandingCost/useLandingCost";
import { exportLandingCostToExcel } from "@/utils/landingCostExcel";
import { calculateLandingCost } from "@/utils/landingCost";
import { exportRowsToParquet } from "@/utils/exportToParquet";
import DownloadLandingCostPDF from "./DownloadLandingCostPDF";

const Title = dynamic(() => import("@/components/common/Title/Title"));
const Dropdown = dynamic(() => import("@/components/common/Dropdown/Dropdown"));
const Table = dynamic(() => import("@/components/common/Tables/Tables"));

export default function LandingCost() {
  const {
    companies,
    loading,
    error,
    selectedCategory,
    setSelectedCategory,
    selectedCompany,
    setSelectedCompany,
    selectedCommodity,
    setSelectedCommodity,
    selectedLocation,
    setSelectedLocation,
    rates,
    ratesLoading,
    freightLoading,
    history,
    historyLoading,
    categoryOptions,
    companyOptions,
    commodityOptions,
    locationOptions,
    isSelectionComplete,
    tableRows,
  } = useLandingCost();

  const [savedLocationData, setSavedLocationData] = useState([]);

  useEffect(() => {
    setSavedLocationData([]);
  }, [selectedCategory, selectedCompany, selectedCommodity]);

  const exportRows = useMemo(() => {
    const rowsByLocation = new Map(
      savedLocationData.map((entry) => [
        entry.location.toLowerCase().trim(),
        entry.rows,
      ])
    );

    if (selectedLocation && !ratesLoading && !freightLoading && tableRows.length > 0) {
      rowsByLocation.set(selectedLocation.toLowerCase().trim(), tableRows);
    }

    return Array.from(rowsByLocation.values())
      .flat()
      .map((row, index) => ({ ...row, slno: index + 1 }));
  }, [savedLocationData, selectedLocation, tableRows, ratesLoading, freightLoading]);

  const handleAddLocation = useCallback(() => {
    if (!selectedLocation || ratesLoading || freightLoading || tableRows.length === 0) {
      toast.error("Select a location with landing cost data before adding it");
      return;
    }

    setSavedLocationData((current) => {
      const locationKey = selectedLocation.toLowerCase().trim();
      const existingIndex = current.findIndex(
        (entry) => entry.location.toLowerCase().trim() === locationKey
      );
      const next = [...current];
      const entry = { location: selectedLocation, rows: tableRows };

      if (existingIndex === -1) {
        next.push(entry);
      } else {
        next[existingIndex] = entry;
      }

      return next;
    });
    toast.success(`${selectedLocation} added to selected locations`);
  }, [selectedLocation, tableRows, ratesLoading, freightLoading]);

  const handleRemoveLocation = useCallback((location) => {
    const locationKey = location.toLowerCase().trim();
    setSavedLocationData((current) =>
      current.filter(
        (entry) => entry.location.toLowerCase().trim() !== locationKey
      )
    );
  }, []);

  const handleDownloadExcel = useCallback(async () => {
    if (!selectedCommodity || exportRows.length === 0) {
      toast.error("No landing cost data available to export");
      return;
    }
    const locations = [
      ...new Set(exportRows.map((row) => row.destination).filter(Boolean)),
    ].join("_");
    try {
      await exportLandingCostToExcel(exportRows, selectedCommodity, locations);
    } catch (downloadError) {
      console.error("Error exporting landing cost to Excel:", downloadError);
      toast.error("Failed to download the Excel file");
    }
  }, [selectedCommodity, exportRows]);

  const handleDownloadParquet = useCallback(() => {
    if (!selectedCommodity || exportRows.length === 0) {
      toast.error("No landing cost data available to export");
      return;
    }

    const locations = [
      ...new Set(exportRows.map((row) => row.destination).filter(Boolean)),
    ].join("_");

    try {
      exportRowsToParquet(
        exportRows,
        `landing_cost_${selectedCommodity}_${locations}`,
        [
          { header: "Sl No", accessor: "slno" },
          { header: "Company", accessor: "companyName" },
          { header: "Commodity", accessor: "commodity" },
          { header: "Location", accessor: "location" },
          { header: "Destination", accessor: "destination" },
          { header: "Base Rate", accessor: "baseRate" },
          { header: "Freight", accessor: "freight" },
          { header: "GST", accessor: "gst" },
          { header: "Landed Cost", accessor: "landed" },
        ]
      );
    } catch (downloadError) {
      console.error("Error exporting landing cost to Parquet:", downloadError);
      toast.error("Failed to download the Parquet file");
    }
  }, [selectedCommodity, exportRows]);

  return (
    <Suspense fallback={<Loading />}>
      <div className="p-4 md:p-8 max-w-6xl mx-auto min-h-screen space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="mb-2"
        >
          <div className="relative overflow-hidden rounded-3xl border border-emerald-100/70 dark:border-emerald-500/20 bg-gradient-to-r from-emerald-50/80 via-white to-sky-50/80 dark:from-emerald-950/60 dark:via-slate-950/80 dark:to-sky-950/60 shadow-lg">
            <div className="absolute -right-20 -top-16 h-40 w-40 rounded-full bg-emerald-400/20 blur-3xl" />
            <div className="absolute -left-16 -bottom-16 h-40 w-40 rounded-full bg-sky-400/15 blur-3xl" />
            <div className="relative flex flex-col gap-6 px-6 py-6 md:px-10 md:py-8 md:flex-row md:items-center">
              <div className="flex items-center justify-center md:justify-start">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg">
                  <TrendingUp className="w-7 h-7" />
                </div>
              </div>
              <div className="flex-1 text-center md:text-left">
                <Title text="Landing Cost" />
                <p className="mt-2 max-w-xl text-sm md:text-base text-gray-500 dark:text-gray-400 mx-auto md:mx-0">
                  Select a category, buyer company, commodity, and location to see landed cost with freight and applicable GST.
                </p>
              </div>
              {selectedCompany || selectedCommodity || selectedLocation ? (
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs md:text-[11px] text-gray-600 dark:text-gray-300">
                  {selectedCompany && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/80 dark:bg-slate-900/70 px-3 py-1 shadow-sm border border-emerald-100/80 dark:border-slate-700">
                      <History className="w-3 h-3 text-sky-500" />
                      {selectedCompany}
                    </span>
                  )}
                  {selectedCommodity && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/80 dark:bg-slate-900/70 px-3 py-1 shadow-sm border border-emerald-100/80 dark:border-slate-700">
                      <TrendingUp className="w-3 h-3 text-emerald-500" />
                      {selectedCommodity}
                    </span>
                  )}
                  {selectedLocation && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/80 dark:bg-slate-900/70 px-3 py-1 shadow-sm border border-emerald-100/80 dark:border-slate-700">
                      <Clock className="w-3 h-3 text-amber-500" />
                      {selectedLocation}
                    </span>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </motion.div>

        <div className="bg-white dark:bg-gray-900 rounded-[2.5rem] shadow-xl border border-gray-100 dark:border-gray-800 p-6 md:p-10 mb-8 relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-64 h-64 bg-green-500/5 rounded-full blur-3xl"></div>
          <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl"></div>

          <div className="relative z-10 space-y-6">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 items-center rounded-full bg-emerald-50 text-emerald-700 px-3 text-xs font-semibold tracking-wide dark:bg-emerald-900/30 dark:text-emerald-300">
                  Step 1
                </span>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Configure your market selection
                </p>
              </div>
              {isSelectionComplete && (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Ready • Showing landed cost and history
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <Dropdown
                label="1. Select Category"
                options={categoryOptions}
                value={selectedCategory}
                onChange={setSelectedCategory}
              />
              <Dropdown
                label="2. Buyer company"
                placeholder="Choose Buyer company..."
                options={companyOptions}
                value={selectedCompany}
                onChange={setSelectedCompany}
                disabled={loading}
              />
              <Dropdown
                label="3. Select Commodity"
                placeholder="Choose Commodity..."
                options={commodityOptions}
                value={selectedCommodity}
                onChange={setSelectedCommodity}
                disabled={!selectedCompany}
              />
              <div className="flex items-end gap-2">
                <Dropdown
                  label="4. Select Location"
                  placeholder="Choose Location..."
                  options={locationOptions}
                  value={selectedLocation}
                  onChange={setSelectedLocation}
                  disabled={!selectedCommodity}
                />
                <button
                  type="button"
                  onClick={handleAddLocation}
                  disabled={
                    !selectedLocation ||
                    tableRows.length === 0 ||
                    ratesLoading ||
                    freightLoading
                  }
                  aria-label="Add selected location"
                  title="Save this location's landing cost data"
                  className="mb-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>
            </div>

            {savedLocationData.length > 0 && (
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                  Saved location sections
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {savedLocationData.map((entry) => (
                    <div
                      key={entry.location}
                      className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs text-gray-700 dark:border-emerald-800 dark:bg-gray-900 dark:text-gray-200"
                    >
                      <span>
                        {entry.location} · {entry.rows.length} rates
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveLocation(entry.location)}
                        aria-label={`Remove ${entry.location}`}
                        className="text-gray-400 transition-colors hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <AnimatePresence mode="wait">
            {error ? (
              <motion.div
                key="error"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mt-12 p-10 text-center border-2 border-red-100 dark:border-red-900/30 bg-red-50/50 dark:bg-red-900/10 rounded-3xl"
              >
                <div className="mx-auto w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-4 text-red-500">
                  <X size={32} />
                </div>
                <h3 className="text-lg font-bold text-red-900 dark:text-red-400">Error Loading Data</h3>
                <p className="text-red-600 dark:text-red-500/70 mt-1">{error}</p>
                <button 
                  onClick={() => window.location.reload()}
                  className="mt-4 px-6 py-2 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-colors"
                >
                  Retry
                </button>
              </motion.div>
            ) : ratesLoading && exportRows.length === 0 ? (
              <div className="mt-12 flex justify-center">
                <Loading />
              </div>
            ) : selectedCommodity && exportRows.length > 0 ? (
              <motion.div
                key="results"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-12 space-y-6"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                    Latest {selectedCommodity} Market Rates
                  </h3>
                  <div className="flex items-center gap-3">
                    <span className="bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                      {exportRows.length} Rates Found
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadExcel}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        Excel
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadParquet}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        Parquet
                      </button>
                      <DownloadLandingCostPDF
                        tableRows={exportRows}
                        selectedCompany={selectedCompany}
                        selectedCommodity={selectedCommodity}
                        selectedLocation={[
                          ...new Set(exportRows.map((row) => row.destination).filter(Boolean)),
                        ].join(", ")}
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-4">
                  <div className="max-h-[70vh] overflow-y-auto">
                    <Table
                      data={exportRows}
                      columns={[
                        { header: "Sl No", accessor: "slno" },
                        { header: "Company", accessor: "companyName" },
                        { header: "Commodity", accessor: "commodity" },
                        { header: "Location", accessor: "location" },
                        {
                          header: "Destination",
                          cell: (row) => row.destination || "—",
                        },
                        {
                          header: "Base Rate",
                          cell: (row) =>
                            Number(row.baseRate).toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            }),
                        },
                        {
                          header: "Freight",
                          cell: (row) =>
                            Number(row.freight).toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            }),
                        },
                        {
                          header: "GST",
                          cell: (row) =>
                            Number(row.gst).toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            }),
                        },
                        {
                          header: "Landed Cost",
                          cell: (row) =>
                            Number(row.landed).toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            }),
                        },
                      ]}
                    />
                  </div>
                </div>
              </motion.div>
            ) : selectedCommodity && !ratesLoading ? (
              <motion.div
                key="no-data"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mt-12 p-10 text-center border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-3xl"
              >
                <div className="mx-auto w-16 h-16 bg-gray-50 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4 text-gray-400">
                  <Info size={32} />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">No Rate Updated</h3>
                <p className="text-gray-500 dark:text-gray-400 mt-1">There is no rate available for {selectedCommodity}.</p>
              </motion.div>
            ) : (
              <motion.div
                key="placeholder"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mt-12 p-10 text-center border-2 border-dashed border-gray-100 dark:border-gray-800 rounded-3xl"
              >
                <p className="text-gray-400 font-medium">Please complete the selection above to continue.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {isSelectionComplete && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8 p-6 md:p-8 bg-white dark:bg-gray-900 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <History size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                    {selectedCommodity} rate history
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {selectedCompany} • {selectedLocation}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                <Clock size={14} />
                <span>Latest updates first</span>
              </div>
            </div>

            {historyLoading ? (
              <div className="flex justify-center py-6">
                <Loading />
              </div>
            ) : history.length === 0 ? (
              <div className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                No historical rates found for this selection.
              </div>
            ) : (
              <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
                {history.map((entry, idx) => {
                  const baseRate = Number(entry.finalRate ?? entry.oldRate ?? 0) || 0;
                  const freight = Number(entry.freightRate || 0);
                  const { gst, landed } = calculateLandingCost(
                    baseRate,
                    freight,
                    entry.commodity || selectedCommodity
                  );
                  const formatAmount = (amount) =>
                    amount.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    });

                  return (
                    <div
                      key={`${entry.date}-${idx}`}
                      className="flex items-center justify-between rounded-2xl border border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40 px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                          <TrendingUp size={18} />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-gray-900 dark:text-white">
                            Landed Cost: {formatAmount(landed)}
                          </div>
                          <div className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                            Base: {formatAmount(baseRate)} + Freight:{" "}
                            {formatAmount(freight)} + GST: {formatAmount(gst)}
                          </div>
                          <div className="text-[11px] text-gray-500 dark:text-gray-400">
                            Previous: {entry.oldRate ? formatAmount(Number(entry.oldRate)) : "—"}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-medium text-gray-600 dark:text-gray-300">
                          {new Date(entry.date).toLocaleDateString("en-IN")}
                        </div>
                        {entry.destinationLocation ? (
                          <div className="text-[11px] text-gray-500 dark:text-gray-400">
                            Destination: {entry.destinationLocation}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="p-8 bg-gray-50 dark:bg-gray-800/50 rounded-3xl border border-gray-100 dark:border-gray-700 flex flex-col md:flex-row items-center justify-between gap-6"
        >
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center text-green-600 dark:text-green-400">
                <TrendingUp size={24} />
             </div>
             <div>
                <h4 className="font-bold text-gray-900 dark:text-white">Hansaria Food Private Limited</h4>
                <p className="text-sm text-gray-500 dark:text-gray-400">Reliable procurement through data-driven insights.</p>
             </div>
          </div>
          <div className="flex gap-3">
             <div className="px-4 py-2 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                <span className="text-xs font-bold uppercase tracking-wider">Live Market Data</span>
             </div>
          </div>
        </motion.div>
      </div>
    </Suspense>
  );
}
