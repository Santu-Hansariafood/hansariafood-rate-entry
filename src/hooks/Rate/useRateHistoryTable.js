"use client";

import { useEffect } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useSocket } from "@/context/SocketContext";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import useDebouncedValue from "@/hooks/useDebouncedValue/useDebouncedValue";
import { toast } from "@/utils/toast/toast";
import { sortRateReportRows } from "@/utils/sortRateReportRows";

const Diff = ({ value }) => {
  if (value === 0 || value === null || value === undefined) return null;

  return (
    <span
      className={`ml-1 text-xs font-semibold ${
        value > 0 ? "text-green-600" : "text-red-600"
      }`}
    >
      ({value > 0 ? `+${value}` : value})
    </span>
  );
};

const renderRateWithTemps = ({ oldRate, tempRates, finalRate }) => {
  if (!finalRate && (!tempRates || tempRates.length === 0)) return "-";

  const previousRate = oldRate || 0;
  let lastRate = finalRate ?? previousRate;

  return (
    <div className="space-y-1">
      {finalRate !== null && finalRate !== undefined && (
        <div className="font-semibold text-gray-900 flex items-center">
          <span>{finalRate}</span>
          <Diff value={finalRate - previousRate} />
        </div>
      )}
      {tempRates?.length > 0 && (
        <div className="space-y-0.5">
          {tempRates.map((rate, index) => {
            const difference = rate.rate - lastRate;
            lastRate = rate.rate;
            return (
              <div
                key={index}
                className="text-xs text-gray-600 flex items-center gap-1"
              >
                <span>{rate.rate}</span>
                <Diff value={difference} />
                <span className="text-[10px] text-gray-400">{rate.time}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const buildRateText = ({ oldRate, tempRates, finalRate }) => {
  if (!finalRate && (!tempRates || tempRates.length === 0)) return "-";

  let previousRate = oldRate || 0;
  const parts = [];

  if (finalRate !== null && finalRate !== undefined) {
    const difference = finalRate - previousRate;
    parts.push(
      difference === 0
        ? `${finalRate}`
        : `${finalRate} (${difference > 0 ? "+" : ""}${difference})`,
    );
    previousRate = finalRate;
  }

  tempRates?.forEach((rate) => {
    const difference = rate.rate - previousRate;
    parts.push(
      `${rate.rate} (${difference > 0 ? "+" : ""}${difference}) @ ${rate.time}`,
    );
    previousRate = rate.rate;
  });

  return parts.join(" | ");
};

const toTableRows = (rates, commodities) => {
  const rowsByLocation = new Map();

  rates.forEach((rate) => {
    const key = `${rate.company}|||${rate.location}`;
    let row = rowsByLocation.get(key);
    if (!row) {
      row = { company: rate.company, location: rate.location };
      rowsByLocation.set(key, row);
    }

    const value = {
      oldRate: rate.oldRate,
      tempRates: rate.tempRates,
      finalRate: rate.newRate,
    };
    row[rate.commodity] = renderRateWithTemps(value);
    row[`${rate.commodity}__text`] = buildRateText(value);
  });

  return sortRateReportRows(
    [...rowsByLocation.values()].map((row) => {
      commodities.forEach((commodity) => {
        if (row[commodity] === undefined) {
          row[commodity] = "-";
          row[`${commodity}__text`] = "-";
        }
      });
      return row;
    }),
  );
};

export default function useRateHistoryTable({
  date,
  search,
  queryName,
  commodities,
  errorMessage,
}) {
  const socket = useSocket();
  const queryClient = useQueryClient();
  const debouncedSearch = useDebouncedValue(search.trim());
  const queryKey = ["rate-history-table", queryName, date, debouncedSearch];

  const query = useQuery({
    queryKey,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const response = await axiosInstance.get("/ratehistory/table", {
        signal,
        params: {
          type: queryName,
          date,
          search: debouncedSearch,
        },
      });
      return toTableRows(response.data?.rows || [], commodities);
    },
  });

  useEffect(() => {
    if (query.error) {
      console.error(errorMessage, query.error);
      toast.error(errorMessage);
    }
  }, [errorMessage, query.error]);

  useEffect(() => {
    if (!socket) return;

    const refreshOnRateUpdate = (payload) => {
      if (payload.type === "rate") {
        queryClient.invalidateQueries({
          queryKey: ["rate-history-table", queryName, date],
        });
      }
    };
    socket.on("notification", refreshOnRateUpdate);
    return () => socket.off("notification", refreshOnRateUpdate);
  }, [date, queryClient, queryName, socket]);

  return {
    loading: query.isPending,
    isFetching: query.isFetching,
    rows: query.data || [],
    commodities,
  };
}
