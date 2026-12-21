"use client";

import { Database, FileDown } from "lucide-react";
import { saveAs } from "file-saver";
import { toast } from "@/utils/toast/toast";
import useSaudaNotifications from "@/hooks/SaudaData/useSaudaNotifications";
import { toTitleCase } from "@/utils/formatName/formatName";
import { exportRowsToParquet } from "@/utils/exportToParquet";

const DownloadExcelButton = ({ data }) => {
  const { filteredNotifications, notifications } = useSaudaNotifications();

  const handleDownloadExcel = async () => {
    // Heavy library loaded on demand so it never weighs down the initial page.
    const ExcelJS = (await import("exceljs")).default;

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Sauda Notifications");

    sheet.columns = [
      { header: "Buyer", key: "buyer", width: 25 },
      { header: "Mode", key: "mode", width: 10 },
      { header: "Date", key: "date", width: 15 },
      { header: "Location", key: "location", width: 20 },
      { header: "Commodity", key: "commodity", width: 20 },
      { header: "Tons", key: "tons", width: 10 },
      { header: "Loading From", key: "loadingFrom", width: 24 },
      { header: "Rate", key: "rate", width: 15 },
      { header: "Payment Terms", key: "payment", width: 18 },
      { header: "Seller", key: "seller", width: 25 },
      { header: "Seller Company", key: "sellerCompany", width: 25 },
      { header: "Sauda No", key: "saudaNo", width: 15 },
      { header: "Notes", key: "others", width: 20 },
    ];

    sheet.getRow(1).eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1F4E78" },
      };
      cell.font = {
        color: { argb: "FFFFFFFF" },
        bold: true,
        size: 12,
      };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });

    const rows = Array.isArray(data) && data.length > 0 ? data : notifications;

    rows.forEach((item, index) => {
      const mode = item.sellerCompany === item.company ? "Seller" : "Buyer";

      const row = sheet.addRow({
        buyer: toTitleCase(item.company),
        mode,
        date: item.date,
        location: item.location,
        loadingFrom: item.loadingFrom ?? "",
        commodity: item.commodity,
        tons: item.tons,
        rate: item.rate ?? "N/A",
        payment: item.payment ?? "",
        seller: toTitleCase(item.sellerName),
        sellerCompany: toTitleCase(item.sellerCompany),
        saudaNo: item.saudaNo ?? "",
        others: item.others ?? "",
      });

      row.eachCell((cell) => {
        cell.border = {
          top: { style: "thin" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" },
        };
        cell.alignment = { vertical: "middle", horizontal: "left" };
      });

      if (index % 2 === 0) {
        row.eachCell((cell) => {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF2F2F2" },
          };
        });
      }
    });

    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: sheet.columns.length },
    };

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    saveAs(blob, `sauda_notifications_${new Date().toISOString()}.xlsx`);
    toast.success("📁 Excel downloaded with Seller and Company details!");
  };

  const handleDownloadParquet = () => {
    try {
      const rows = Array.isArray(data) && data.length > 0 ? data : notifications;
      const exportRows = rows.map((item) => ({
        Buyer: toTitleCase(item.company),
        Mode: item.sellerCompany === item.company ? "Seller" : "Buyer",
        Date: item.date,
        Location: item.location,
        Commodity: item.commodity,
        Tons: item.tons,
        "Loading From": item.loadingFrom ?? "",
        Rate: item.rate ?? "N/A",
        "Payment Terms": item.payment ?? "",
        Seller: toTitleCase(item.sellerName),
        "Seller Company": toTitleCase(item.sellerCompany),
        "Sauda No": item.saudaNo ?? "",
        Notes: item.others ?? "",
      }));

      if (exportRows.length === 0) {
        toast.error("No Sauda notifications available to export");
        return;
      }

      exportRowsToParquet(
        exportRows,
        `sauda_notifications_${new Date().toISOString().slice(0, 10)}`
      );
      toast.success("Parquet downloaded successfully!");
    } catch (error) {
      console.error("Error downloading Sauda Parquet:", error);
      toast.error("Failed to download Parquet file");
    }
  };

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={handleDownloadExcel}
        title="Download Excel"
        className="text-white hover:text-gray-200 transition-colors"
      >
        <FileDown className="w-5 h-5" />
      </button>
      <button
        onClick={handleDownloadParquet}
        title="Download Parquet"
        className="text-white hover:text-gray-200 transition-colors"
      >
        <Database className="w-5 h-5" />
      </button>
    </div>
  );
};

export default DownloadExcelButton;
