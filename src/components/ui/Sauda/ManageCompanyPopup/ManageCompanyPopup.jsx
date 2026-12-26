"use client";

import React, { Suspense, useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { X } from "lucide-react";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import Loading from "@/components/common/Loading/Loading";
import { useCompanyData } from "@/hooks/ManageCompanyPopup/useCompanyData";
import { useRateData } from "@/hooks/ManageCompanyPopup/useRateData";
import { useSaudaEntries } from "@/hooks/ManageCompanyPopup/useSaudaEntries";
import { useToday } from "@/hooks/ManageCompanyPopup/useToday";
import { useSaudaSave } from "@/hooks/ManageCompanyPopup/useSaudaSave";
import { useSaudaExport } from "@/hooks/ManageCompanyPopup/useSaudaExport";
import { useFirstLoadBlocker } from "@/hooks/ManageCompanyPopup/useFirstLoadBlocker";
import { useSellers } from "@/hooks/ManageCompanyPopup/useSellers";
import { useUser } from "@/context/UserContext";

const Title = dynamic(() => import("@/components/common/Title/Title"), {
  suspense: true,
});
const SaudaSharePopup = dynamic(
  () => import("@/components/ui/Sauda/SaudaSharePopup/SaudaSharePopup"),
  { suspense: true }
);
const CommodityPickerPopup = dynamic(
  () =>
    import("@/components/ui/Sauda/CommodityPickerPopup/CommodityPickerPopup"),
  { suspense: true }
);
const ActionButtons = dynamic(
  () => import("@/components/ui/Sauda/ActionButtons/ActionButtons"),
  { suspense: true }
);
const SaudaTable = dynamic(
  () => import("@/components/ui/Sauda/SaudaTable/SaudaTable"),
  { suspense: true }
);
const TradeModeSelector = dynamic(
  () => import("@/components/ui/Sauda/TradeModeSelector/TradeModeSelector"),
  { suspense: true }
);

export default function ManageCompanyPopup({
  company,
  companyNameToId,
  onClose,
  onSaudaAdded,
}) {
  const { mobile } = useUser();
  const today = useToday();
  const {
    company: companyDetail,
    loading: loadingCompany,
    role,
  } = useCompanyData(company?.name);
  const { rates, rateMap, loading: loadingRates } = useRateData(
    companyDetail?.name
  );
  const { sellers, loading: loadingSellers } = useSellers();
  const {
    entries,
    displayEntries,
    sellerIdToName,
    companyIdToName,
    handleChange,
    addRow,
    removeRow,
    totalTons,
    applyServerEntries,
    loading: loadingSauda,
  } = useSaudaEntries(companyDetail, rateMap, sellers, companyNameToId);

  const [lastUpdated, setLastUpdated] = useState(null);
  const [tradeMode, setTradeMode] = useState("");

  const { handleUnitSave, saveStatus } = useSaudaSave(
    companyDetail,
    entries,
    role,
    tradeMode,
    today,
    lastUpdated,
    setLastUpdated,
    mobile,
    applyServerEntries,
    sellerIdToName,
    companyIdToName
  );
  const exportHook = useSaudaExport({
    company: companyDetail,
    today,
    rates,
    entries: displayEntries,
  });

  const firstLoading = useFirstLoadBlocker([!loadingCompany, companyDetail]);

  useEffect(() => {
    let isCancelled = false;
    const fetchSauda = async () => {
      if (!companyDetail?.name) return;
      try {
        const res = await axiosInstance.get(
          `/save-sauda?company=${companyDetail.name}&date=${today}`
        );
        if (!isCancelled && res?.data?.entry) {
          setLastUpdated(res.data.entry.lastUpdated);
        }
      } catch (error) {
        if (!isCancelled) console.error("Failed to fetch sauda:", error);
      }
    };
    fetchSauda();
    return () => {
      isCancelled = true;
    };
  }, [companyDetail?.name, today]);

  useEffect(() => {
    if (!tradeMode && (role === "buyer" || role === "seller")) {
      setTradeMode(role === "buyer" ? "buying" : "selling");
    }
  }, [role, tradeMode]);

  if (firstLoading || !companyDetail) return <Loading />;

  const loading = loadingRates || loadingSauda || loadingSellers;

  const handleUnitSaveWithRefresh = async (...args) => {
    const result = await handleUnitSave(...args);

    if (result !== false) {
      onSaudaAdded?.();
    }

    return result;
  };

  return (
    <Suspense fallback={<Loading />}>
      <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/50 dark:bg-black/80 backdrop-blur-sm p-2 pt-16 sm:p-4 sm:pt-20">
        <div className="relative w-full max-w-7xl max-h-[calc(100dvh-4.5rem)] sm:max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl bg-gradient-to-br from-white to-gray-50 dark:from-gray-900 dark:to-gray-800 p-3 sm:p-6 shadow-2xl border border-gray-200 dark:border-gray-700">
          <div className="sticky top-0 z-20 -mx-3 -mt-3 mb-4 flex flex-col gap-3 border-b border-gray-200 bg-gradient-to-br from-white to-gray-50 px-3 pb-4 pt-3 dark:border-gray-700 dark:from-gray-900 dark:to-gray-800 sm:-mx-6 sm:-mt-6 sm:mb-6 sm:px-6 sm:pt-6">
            <button
              aria-label="Close"
              onClick={() => onClose("red")}
              className="absolute right-3 top-3 rounded-full p-2 text-gray-500 dark:text-gray-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all duration-200 sm:right-6 sm:top-6"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex flex-col gap-3 pr-10 sm:flex-row sm:items-center sm:justify-between">
              <Title text={companyDetail.name} />
              <div className="flex items-center gap-4">
                <p className="text-sm font-semibold text-gray-600 dark:text-gray-400">
                  📅 Date:{" "}
                  <span className="text-red-600 dark:text-red-400">
                    {today}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loading />
              </div>
            ) : (
              <SaudaTable
                company={companyDetail}
                rateMap={rateMap}
                entries={entries}
                totalTons={totalTons}
                handleChange={handleChange}
                handleUnitSave={handleUnitSaveWithRefresh}
                addRow={addRow}
                removeRow={removeRow}
                saveStatus={saveStatus}
                sellers={sellers}
                companyNameToId={companyNameToId}
                sellerIdToName={sellerIdToName}
                companyIdToName={companyIdToName}
                date={today}
                mobile={mobile}
              />
            )}
          </div>

          {exportHook.showSharePopup && (
            <SaudaSharePopup
              company={companyDetail.name}
              date={today}
              saudaEntries={displayEntries}
              rateData={rates}
              onClose={() => exportHook.setShowSharePopup(false)}
            />
          )}
          {exportHook.showCommodityPicker && (
            <CommodityPickerPopup
              options={companyDetail.commodities}
              onCancel={() => exportHook.setShowCommodityPicker(false)}
              onDone={exportHook.handleCommodityDone}
              onDoneParquet={exportHook.handleCommodityParquet}
            />
          )}
          {exportHook.showRatePicker && (
            <CommodityPickerPopup
              options={companyDetail.commodities}
              onCancel={() => exportHook.setShowRatePicker(false)}
              onDone={exportHook.handleRateDone}
              onDoneParquet={exportHook.handleRateParquet}
            />
          )}

          <ActionButtons
            onShare={() => exportHook.handleShare(loading)}
            onExportRate={() => exportHook.handleExportRate(loading)}
          />
        </div>
      </div>
      {companyDetail?.type?.length === 2 && !tradeMode && (
        <TradeModeSelector onSelect={setTradeMode} />
      )}
    </Suspense>
  );
}
