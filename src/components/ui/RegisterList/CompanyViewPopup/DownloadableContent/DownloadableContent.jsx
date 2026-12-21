"use client";
import React, { Suspense } from "react";
import { format } from "date-fns";
import {
  exportWeeklyRateToExcel,
  exportWeeklyRateToParquet,
} from "@/utils/exportToExcel/exportToExcel";
import dynamic from "next/dynamic";
import Loading from "@/components/common/Loading/Loading";
import { toast } from "@/utils/toast/toast";

const CompanyRateTable = dynamic(() =>
  import("../CompanyRateTable/CompanyRateTable")
);

export default function DownloadableContent({
  refObj,
  weekDates,
  groupedCompanies,
  userName,
}) {
  const handleDownloadParquet = () => {
    try {
      exportWeeklyRateToParquet(groupedCompanies, weekDates, userName);
    } catch (error) {
      console.error("Failed to export weekly rates to Parquet:", error);
      toast.error("Failed to download the Parquet file");
    }
  };

  return (
    <Suspense fallback={<Loading/>}>
      <button
        onClick={() =>
          exportWeeklyRateToExcel(groupedCompanies, weekDates, userName)
        }
        className="mb-4 px-4 py-2 bg-green-600 text-white rounded"
      >
        Download Excel
      </button>
      <button
        onClick={handleDownloadParquet}
        className="mb-4 ml-2 px-4 py-2 bg-blue-600 text-white rounded"
      >
        Download Parquet
      </button>

      <Suspense fallback={<Loading />}>
        <div
          ref={refObj}
          className="overflow-x-auto border border-gray-200 dark:border-gray-700 rounded-md p-4 bg-white dark:bg-gray-900 text-black dark:text-gray-100 text-xs transition-colors duration-300"
        >
          <h2 className="text-lg font-semibold mb-4 text-center">
            Weekly Rate Sheet for {userName || "User"}
          </h2>

          <p className="mb-4 text-sm text-center text-gray-600 dark:text-gray-300">
            Week: {format(weekDates[0], "dd MMM yyyy")} -{" "}
            {format(weekDates[6], "dd MMM yyyy")}
          </p>

          {groupedCompanies.map((company, idx) => (
            <div key={idx} className="mb-6 break-inside-avoid">
              <CompanyRateTable company={company} weekDates={weekDates} />
            </div>
          ))}
        </div>
      </Suspense>
    </Suspense>
  );
}
