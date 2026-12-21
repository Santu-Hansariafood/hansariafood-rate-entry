import React from "react";
import {
  Truck,
  Download,
  FileSpreadsheet,
  Upload,
} from "lucide-react";

const FreightHeader = ({
  onDownloadExcel,
  onDownloadParquet,
  onDownloadMissingExcel,
  onDownloadMissingParquet,
  onDownloadTemplate,
  onOpenBulkUpload,
  loading,
}) => {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg">
          <Truck className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-50">
            Freight Management
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Set and track freight rates by route to power accurate landing cost.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onDownloadMissingExcel}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Missing Routes
        </button>
        <button
          type="button"
          onClick={onDownloadMissingParquet}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-700 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Missing Routes Parquet
        </button>
        <button
          type="button"
          onClick={onDownloadTemplate}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-600 px-3 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
        >
          <Download className="h-4 w-4" />
          Sample File
        </button>
        <button
          type="button"
          onClick={onOpenBulkUpload}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
        >
          <Upload className="h-4 w-4" />
          Bulk Upload
        </button>
        <button
          type="button"
          onClick={onDownloadExcel}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-md shadow-emerald-500/30 transition-all hover:bg-emerald-700 hover:shadow-emerald-500/40 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          Download Excel
        </button>
        <button
          type="button"
          onClick={onDownloadParquet}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          Download Parquet
        </button>
      </div>
    </div>
  );
};

export default FreightHeader;
