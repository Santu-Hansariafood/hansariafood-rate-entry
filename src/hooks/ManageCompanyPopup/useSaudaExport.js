import { useState } from "react";
import { toast } from "@/utils/toast/toast";
import { generateSaudaPDF } from "@/utils/generateSaudaPDF/generateSaudaPDF";
import { generateRatePDF } from "@/utils/generateSaudaPDF/generateRatePDF";
import { exportRowsToParquet } from "@/utils/exportToParquet";

export const useSaudaExport = ({ company, today, rates, entries }) => {
  const [showCommodityPicker, setShowCommodityPicker] = useState(false);
  const [showSharePopup, setShowSharePopup] = useState(false);
  const [showRatePicker, setShowRatePicker] = useState(false);

  const handleShare = (loading) => {
    if (loading) return toast.error("Data still loading.");
    setShowCommodityPicker(true);
  };

  const handleCommodityDone = (selected) => {
    generateSaudaPDF({
      company: company.name,
      date: today,
      rateData: rates,
      saudaEntries: entries,
      allowedCommodities: selected,
    });
    setShowCommodityPicker(false);
    setShowSharePopup(true);
  };

  const handleCommodityParquet = (selected) => {
    const selectedCommodities = [...selected].sort(
      (a, b) => b.length - a.length
    );
    const rows = Object.entries(entries).flatMap(([key, list]) => {
      const commodity = selectedCommodities.find((value) =>
        key.endsWith(`-${value}`)
      );
      if (!commodity) return [];
      const location = key.slice(0, -(commodity.length + 1));

      return list
        .filter((entry) => Number(entry.tons) > 0 && Number(entry.finalRate) > 0)
        .map((entry) => ({
          Company: company.name,
          Date: today,
          Location: location,
          Commodity: commodity,
          Tons: entry.tons,
          "Final Rate": entry.finalRate,
          "Sauda No": entry.saudaNo,
          "Seller Name": entry.sellerName,
          "Seller Company": entry.sellerCompany,
          "Delivery Date": entry.deliveryDate,
          "Loading From": entry.loadingFrom,
          Notes: entry.others,
        }));
    });

    try {
      exportRowsToParquet(rows, `${company.name}_Sauda_${today}`);
      setShowCommodityPicker(false);
    } catch (error) {
      console.error("Failed to export Sauda to Parquet:", error);
      toast.error("Failed to download the Parquet file");
    }
  };

  const handleExportRate = (loading) => {
    if (loading) return toast.error("Data still loading.");
    setShowRatePicker(true);
  };

  const handleRateDone = (selected) => {
    generateRatePDF({
      company: company.name,
      date: today,
      rateData: rates,
      allowedCommodities: selected,
    });
    setShowRatePicker(false);
  };

  const handleRateParquet = (selected) => {
    const rows = rates
      .filter(
        (rate) =>
          rate.company === company.name &&
          selected.includes(rate.commodity) &&
          rate.newRate
      )
      .map((rate) => ({
        Company: rate.company,
        Location: rate.location,
        Commodity: rate.commodity,
        Quantity: rate.quantity,
        Rate: rate.newRate,
        "Last Updated": rate.lastUpdated,
      }));

    try {
      exportRowsToParquet(rows, `${company.name}_Rates_${today}`);
      setShowRatePicker(false);
    } catch (error) {
      console.error("Failed to export rates to Parquet:", error);
      toast.error("Failed to download the Parquet file");
    }
  };

  return {
    showCommodityPicker,
    setShowCommodityPicker,
    showSharePopup,
    setShowSharePopup,
    showRatePicker,
    setShowRatePicker,
    handleShare,
    handleCommodityDone,
    handleCommodityParquet,
    handleExportRate,
    handleRateDone,
    handleRateParquet,
  };
};
