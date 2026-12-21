import { parquetWriteBuffer } from "hyparquet-writer";

const getCellValue = (value) => {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? String(value) : value;
  }
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(getCellValue).join(", ");
  if (value.props && "children" in value.props) {
    return getCellValue(value.props.children);
  }

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

const getColumnType = (values) => {
  const nonNullValues = values.filter((value) => value !== null);
  if (
    nonNullValues.length &&
    nonNullValues.every((value) => typeof value === "boolean")
  ) {
    return "BOOLEAN";
  }
  if (
    nonNullValues.length &&
    nonNullValues.every(
      (value) => typeof value === "number" && Number.isFinite(value)
    )
  ) {
    return "DOUBLE";
  }
  if (
    nonNullValues.length &&
    nonNullValues.every((value) => value instanceof Date)
  ) {
    return "TIMESTAMP";
  }
  return "STRING";
};

const normalizeColumnData = (values, type) =>
  values.map((value) => {
    if (value === null) return null;
    if (type === "STRING") return String(value);
    return value;
  });

const getColumns = (rows, columns) => {
  if (Array.isArray(columns) && columns.length) {
    return columns.map((column) => ({
      name: column.header || column.accessor,
      accessor: column.accessor,
    }));
  }

  const accessors = [...new Set(rows.flatMap((row) => Object.keys(row || {})))];
  return accessors.map((accessor) => ({ name: accessor, accessor }));
};

export function createParquetBuffer(rows, columns) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("Cannot export an empty dataset to Parquet");
  }

  const columnData = getColumns(rows, columns).map(({ name, accessor }) => {
    const values = rows.map((row) => getCellValue(row?.[accessor]));
    const type = getColumnType(values);
    return {
      name: String(name || accessor),
      data: normalizeColumnData(values, type),
      type,
      nullable: true,
    };
  });

  if (columnData.length === 0) {
    throw new Error("Cannot export rows without columns to Parquet");
  }

  return parquetWriteBuffer({
    columnData,
    createdBy: "Hansaria Food Rate Entry",
  });
}
