export function sortRateReportRows(rows) {
  return [...rows]
    .sort(
      (left, right) =>
        String(left.company || "").localeCompare(
          String(right.company || ""),
          "en",
          { sensitivity: "base", numeric: true },
        ) ||
        String(left.location || "").localeCompare(
          String(right.location || ""),
          "en",
          { sensitivity: "base", numeric: true },
        ),
    )
    .map((row, index) =>
      row.sl === undefined ? row : { ...row, sl: index + 1 },
    );
}
