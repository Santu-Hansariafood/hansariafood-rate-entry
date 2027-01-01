"use client";

import React, { Suspense, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Loading from "@/components/common/Loading/Loading";
import useSoyaRates from "@/hooks/Soya/useSoyaRates";
import { exportToExcel, exportToPDF } from "@/utils/soya/exportSoya";
import { exportRowsToParquet } from "@/utils/exportToParquet";
import { sortRateReportRows } from "@/utils/sortRateReportRows";
import { toast } from "@/utils/toast/toast";

const Table = dynamic(() => import("@/components/common/Tables/Tables"), {
  ssr: false,
});
const SearchBox = dynamic(() =>
  import("@/components/common/SearchBox/SearchBox")
);
const DateSelector = dynamic(() =>
  import("@/components/common/DateSelector/DateSelector")
);
const Title = dynamic(() => import("@/components/common/Title/Title"));

const todayISO = new Date().toISOString().split("T")[0];

export default function Soya() {
  const [search, setSearch] = useState("");
  const [date, setDate] = useState(todayISO);

  const { rows, loading, commodities } = useSoyaRates(date, search);

  const tableData = useMemo(
    () =>
      sortRateReportRows(rows).map((row, index) => ({
        ...row,
        sl: index + 1,
      })),
    [rows]
  );

  const columns = useMemo(
    () => [
      { header: "S.No", accessor: "sl" },
      { header: "Company", accessor: "company" },
      { header: "Location", accessor: "location" },
      ...commodities.map((c) => ({
        header: c,
        accessor: c,
      })),
    ],
    [commodities]
  );

  const handleExportParquet = () => {
    try {
      exportRowsToParquet(tableData, `soya_rates_${date}`, columns);
    } catch (error) {
      console.error("Failed to export Soya rates to Parquet:", error);
      toast.error("Failed to download the Parquet file");
    }
  };

  return (
    <Suspense fallback={<Loading />}>
      <div className="p-4 md:p-6 space-y-5 bg-gray-50 dark:bg-gray-900 min-h-screen transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <Title text="Soya Rate" />

          <div className="flex gap-2 justify-end">
            <button
              onClick={() => exportToExcel(tableData, columns)}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium"
            >
              Export Excel
            </button>
            <button
              onClick={handleExportParquet}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
            >
              Export Parquet
            </button>

            <button
              onClick={() => exportToPDF(tableData, columns, date)}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium"
            >
              Export PDF
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-4 bg-white dark:bg-gray-900 p-4 rounded-lg shadow-sm transition-colors">
          <DateSelector value={date} onChange={setDate} label="Rate Date" />

          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search Company or Location..."
          />
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-lg shadow-sm overflow-hidden transition-colors">
          {loading ? (
            <Loading />
          ) : (
            <Table data={tableData} columns={columns} variant="rate-report" />
          )}
        </div>
      </div>
    </Suspense>
  );
}
