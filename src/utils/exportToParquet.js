import { saveAs } from "file-saver";
import { createParquetBuffer } from "@/lib/parquet/createParquetBuffer";

export function exportRowsToParquet(rows, filename, columns) {
  const buffer = createParquetBuffer(rows, columns);
  const baseFilename = String(filename || "export")
    .replace(/\.parquet$/i, "")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .trim() || "export";
  const blob = new Blob([buffer], { type: "application/vnd.apache.parquet" });

  saveAs(blob, `${baseFilename}.parquet`);
}
