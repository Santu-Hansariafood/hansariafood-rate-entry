"use client";

import React, { Suspense, useMemo, useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { toast } from "@/utils/toast/toast";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import usePreviousSauda from "@/hooks/PreviousSauda/PreviousSauda";
import Loading from "@/components/common/Loading/Loading";
import { downloadSaudaExcel } from "@/utils/exportToExcel/previousSauda/exportToExcel";
import { downloadSaudaPDF } from "@/utils/previousSauda/exportToPdf";
import { exportRowsToParquet } from "@/utils/exportToParquet";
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
const Pagination = dynamic(() =>
  import("@/components/common/Pagination/Pagination")
);

const formatSaudaNo = (value) =>
  value ? value.toString().split("-").pop() : "";

const PreviousSauda = () => {
  const {
    date,
    setDate,
    entries = [],
    total,
    page,
    pageSize,
    setPage,
    loading,
    isFetching,
    search,
    setSearch,
    statuses,
    setStatuses,
    fetchStatuses,
    fetchAllEntries,
  } = usePreviousSauda();
  const [exporting, setExporting] = useState(false);

  const handleMarkDone = useCallback(
    async (item) => {
      try {
        setStatuses((prev) => ({
          ...prev,
          [item.saudaNo]: "Done",
        }));

        toast.success(`Sauda ${item.saudaNo} marked as Done`);

        await axiosInstance.post("/sauda-status", {
          saudaNo: item.saudaNo,
          status: "Done",
          unit: item.unit,
          commodity: item.commodity,
          sellerName: item.sellerName,
          sellerCompany: item.sellerCompany,
        });

        fetchStatuses();
      } catch (error) {
        toast.error("Failed to update status");
        console.error(error);
      }
    },
    [fetchStatuses, setStatuses]
  );

  const dataWithStatus = useMemo(() => {
    return entries.map((item, index) => {
      const currentStatus = statuses[item.saudaNo] || "Pending";
      const isDone = currentStatus === "Done";

      return {
        ...item,
        saudaNo: formatSaudaNo(item.saudaNo),
        sl: item.sl ?? index + 1,
        consigneeName: item.consignee?.split("-")[0] || "",
        statusText: currentStatus,
        status: (
          <button
            onClick={() => handleMarkDone(item)}
            disabled={isDone}
            className={`min-w-[80px] px-3 py-1 rounded-full text-xs font-semibold transition
              ${
                isDone
                  ? "bg-green-500 text-white cursor-not-allowed"
                  : "bg-red-500 hover:bg-red-600 text-white"
              }`}
          >
            {isDone ? "Done" : "Pending"}
          </button>
        ),
      };
    });
  }, [entries, statuses, handleMarkDone]);

  const columns = useMemo(
    () => [
      { header: "S.No", accessor: "sl" },
      // { header: "Buyer Name", accessor: "buyerName" },
      { header: "Buyer Company", accessor: "buyerCompany" },
      { header: "Group", accessor: "groupName" },
      { header: "Consignee", accessor: "consigneeName" },
      { header: "Sauda No", accessor: "saudaNo" },
      { header: "Commodity", accessor: "commodity" },
      { header: "Delivery Date", accessor: "deliveryDate" },
      // { header: "Seller Name", accessor: "sellerName" },
      { header: "Seller Company", accessor: "sellerCompany" },
      { header: "Tons", accessor: "tons" },
      { header: "Loading From", accessor: "loadingFrom" },
      { header: "Final Rate", accessor: "finalRate" },
      { header: "Status", accessor: "status" },
      { header: "Others", accessor: "others" },
    ],
    []
  );

  const getExportRows = useCallback(async () => {
    const allEntries = await fetchAllEntries();
    return allEntries.map((item, index) => ({
      ...item,
      saudaNo: formatSaudaNo(item.saudaNo),
      sl: index + 1,
      consigneeName: item.consignee?.split("-")[0] || "",
      statusText: item.status || "Pending",
      status: item.status || "Pending",
    }));
  }, [fetchAllEntries]);

  const handleDownloadExcel = useCallback(async () => {
    if (!total) {
      toast.error("No data to download");
      return;
    }
    setExporting(true);
    try {
      const rows = await getExportRows();
      downloadSaudaExcel(rows, `Previous_Sauda_${date}.xlsx`);
    } catch (error) {
      console.error("Failed to export previous Sauda to Excel:", error);
      toast.error("Failed to download the Excel file");
    } finally {
      setExporting(false);
    }
  }, [date, getExportRows, total]);

  const handleDownloadPDF = useCallback(async () => {
    if (!total) {
      toast.error("No data to download");
      return;
    }
    setExporting(true);
    try {
      const rows = await getExportRows();
      downloadSaudaPDF(rows, `Previous_Sauda_${date}.pdf`);
    } catch (error) {
      console.error("Failed to export previous Sauda to PDF:", error);
      toast.error("Failed to download the PDF file");
    } finally {
      setExporting(false);
    }
  }, [date, getExportRows, total]);

  const handleDownloadParquet = useCallback(async () => {
    if (!total) {
      toast.error("No data to download");
      return;
    }

    setExporting(true);
    try {
      const rows = await getExportRows();
      exportRowsToParquet(rows, `Previous_Sauda_${date}`, [
        { header: "S.No", accessor: "sl" },
        { header: "Buyer Company", accessor: "buyerCompany" },
        { header: "Group", accessor: "groupName" },
        { header: "Consignee", accessor: "consigneeName" },
        { header: "Sauda No", accessor: "saudaNo" },
        { header: "Commodity", accessor: "commodity" },
        { header: "Delivery Date", accessor: "deliveryDate" },
        { header: "Seller Company", accessor: "sellerCompany" },
        { header: "Tons", accessor: "tons" },
        { header: "Loading From", accessor: "loadingFrom" },
        { header: "Final Rate", accessor: "finalRate" },
        { header: "Status", accessor: "statusText" },
        { header: "Others", accessor: "others" },
      ]);
    } catch (error) {
      console.error("Failed to export previous Sauda to Parquet:", error);
      toast.error("Failed to download the Parquet file");
    } finally {
      setExporting(false);
    }
  }, [date, getExportRows, total]);

  return (
    <Suspense fallback={<Loading />}>
      <div className="p-4 md:p-6 space-y-5 bg-gray-50 dark:bg-gray-900 min-h-screen">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <Title text="Previous Sauda Entries" />
          <div className="flex gap-2">
            <button
              onClick={handleDownloadExcel}
              disabled={exporting}
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md text-sm font-medium shadow-sm transition-colors"
            >
              {exporting ? "Preparing export..." : "Download Excel"}
            </button>
            <button
              onClick={handleDownloadParquet}
              disabled={exporting}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm font-medium shadow-sm transition-colors"
            >
              Download Parquet
            </button>
            <button
              onClick={handleDownloadPDF}
              disabled={exporting}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md text-sm font-medium shadow-sm transition-colors"
            >
              Download PDF
            </button>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-4 bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm">
          <DateSelector
            value={date}
            onChange={(nextDate) => {
              setPage(1);
              setDate(nextDate);
            }}
          />
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search by Sauda No..."
          />
        </div>
        <div
          className={`bg-white dark:bg-gray-800 rounded-lg shadow-sm overflow-x-auto transition-opacity ${
            isFetching && !loading ? "opacity-70" : "opacity-100"
          }`}
          aria-busy={isFetching}
        >
          {isFetching && !loading && (
            <p className="px-4 py-2 text-xs text-gray-500 dark:text-gray-400">
              Updating results...
            </p>
          )}
          {loading ? (
            <Loading />
          ) : (
            <Table data={dataWithStatus} columns={columns} />
          )}
          {!loading && total > 0 && (
            <Pagination
              currentPage={page}
              totalItems={total}
              itemsPerPage={pageSize}
              onPageChange={setPage}
              showPageNumbers
            />
          )}
        </div>
      </div>
    </Suspense>
  );
};

export default PreviousSauda;
