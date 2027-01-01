"use client";

import React, { Suspense, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Loading from "@/components/common/Loading/Loading";
import useMDOCRates from "@/hooks/MDOC/useMDOCRates";
import {
  exportMaizeDdgsDoc,
  exportToExcel,
  exportToPDF,
} from "@/utils/mdoc/exportMDOC";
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

export default function MDOC() {
  const [search, setSearch] = useState("");
  const [date, setDate] = useState(todayISO);
  const [reportCommodity, setReportCommodity] = useState("all");

  const { rows, loading, commodities } = useMDOCRates(date, search);

  const tableData = useMemo(
    () =>
      sortRateReportRows(rows).map((row, index) => ({
        ...row,
        sl: index + 1,
      })),
    [rows]
  );

  const baseColumns = useMemo(
    () => [
      { header: "S.No", accessor: "sl" },
      { header: "Company", accessor: "company" },
      { header: "Location", accessor: "location" },
    ],
    [],
  );

  const selectedCommodities =
    reportCommodity === "maize-ddgs-doc"
      ? commodities.filter((commodity) => commodity === "Maize Ddgs Doc")
      : commodities;
  const columns = [
    ...baseColumns,
    ...selectedCommodities.map((commodity) => ({
      header: commodity,
      accessor: commodity,
    })),
  ];
  const reportRows = sortRateReportRows(
    reportCommodity === "maize-ddgs-doc"
      ? tableData.filter((row) => row["Maize Ddgs Doc"] !== "-")
      : tableData,
  );
  const maizeDdgsDocRows = sortRateReportRows(
    tableData.filter((row) => row["Maize Ddgs Doc"] !== "-"),
  );
  const maizeDdgsDocColumns = [
    ...baseColumns,
    { header: "Maize DDGS DOC", accessor: "Maize Ddgs Doc" },
  ];
  const reportName =
    reportCommodity === "maize-ddgs-doc"
      ? "Maize DDGS DOC"
      : "M DOC & Maize Ddgs Doc";
  const reportKey =
    reportCommodity === "maize-ddgs-doc" ? "maize_ddgs_doc" : "mdoc";

  const handleExportParquet = () => {
    try {
      exportRowsToParquet(reportRows, `${reportKey}_rates_${date}`, columns);
    } catch (error) {
      console.error("Failed to export MDOC rates to Parquet:", error);
      toast.error("Failed to download the Parquet file");
    }
  };

  const handleExportMaizeDdgsDocParquet = () => {
    try {
      exportRowsToParquet(
        maizeDdgsDocRows,
        `maize_ddgs_doc_rates_${date}`,
        maizeDdgsDocColumns,
      );
    } catch (error) {
      console.error("Failed to export Maize DDGS DOC rates to Parquet:", error);
      toast.error("Failed to download the Parquet file");
    }
  };

  return (
    <Suspense fallback={<Loading />}>
      <div className="p-4 md:p-6 space-y-5 bg-gray-50 dark:bg-gray-900 min-h-screen transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <Title
            text={
              reportCommodity === "maize-ddgs-doc"
                ? "Maize DDGS DOC Rate Report"
                : "M DOC & Maize Ddgs Doc Rate"
            }
          />

          <div className="flex flex-wrap gap-2 justify-end">
            <button
              onClick={() => exportToExcel(reportRows, columns, reportName)}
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
              onClick={() => exportToPDF(reportRows, columns, date, reportName)}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium"
            >
              Export PDF
            </button>
            {reportCommodity === "all" && (
              <details className="relative">
                <summary className="cursor-pointer list-none rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700">
                  Maize DDGS DOC Export
                </summary>
                <div className="absolute right-0 z-20 mt-2 flex min-w-max flex-col gap-2 rounded-lg border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() =>
                      exportToExcel(
                        maizeDdgsDocRows,
                        maizeDdgsDocColumns,
                        "Maize DDGS DOC",
                      )
                    }
                    className="rounded px-3 py-2 text-left text-sm text-slate-900 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    Export Excel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportMaizeDdgsDoc(
                        maizeDdgsDocRows,
                        maizeDdgsDocColumns,
                        date,
                      )
                    }
                    className="rounded px-3 py-2 text-left text-sm text-slate-900 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    Export PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleExportMaizeDdgsDocParquet}
                    className="rounded px-3 py-2 text-left text-sm text-slate-900 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    Export Parquet
                  </button>
                </div>
              </details>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={reportCommodity === "all"}
            onClick={() => setReportCommodity("all")}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              reportCommodity === "all"
                ? "bg-green-700 text-white"
                : "bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            }`}
          >
            All M DOC Rates
          </button>
          <button
            type="button"
            aria-pressed={reportCommodity === "maize-ddgs-doc"}
            onClick={() => setReportCommodity("maize-ddgs-doc")}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              reportCommodity === "maize-ddgs-doc"
                ? "bg-green-700 text-white"
                : "bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            }`}
          >
            Maize DDGS DOC Report
          </button>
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
            <Table
              data={reportRows}
              columns={columns}
              variant="rate-report"
            />
          )}
        </div>
      </div>
    </Suspense>
  );
}
