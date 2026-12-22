"use client";

import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState, useCallback } from "react";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import { toast } from "@/utils/toast/toast";

const PAGE_SIZE = 50;
const EXPORT_PAGE_SIZE = 100;

const formatDateForAPI = (isoDate) => {
  if (!isoDate) return "";
  const [year, month, day] = isoDate.split("-");
  return `${day}-${month}-${year}`;
};

const getSaudaPageQueryKey = (date, page, search, limit) => [
  "previous-sauda",
  date,
  page,
  search,
  limit,
];

const fetchSaudaPage = async ({ date, page, search, limit, signal }) => {
  const params = new URLSearchParams({
    date: formatDateForAPI(date),
    page: String(page),
    limit: String(limit),
  });
  if (search) params.set("search", search);

  const response = await axiosInstance.get(
    `/save-sauda/get-by-date?${params.toString()}`,
    { signal },
  );
  return response?.data || {};
};

const todayISO = new Date().toISOString().split("T")[0];

const usePreviousSauda = () => {
  const [date, setDate] = useState(todayISO);
  const [statuses, setStatuses] = useState({});
  const [search, setSearch] = useState("");
  const [querySearch, setQuerySearch] = useState("");
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: getSaudaPageQueryKey(date, page, querySearch, PAGE_SIZE),
    enabled: Boolean(date),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) =>
      fetchSaudaPage({
        date,
        page,
        search: querySearch,
        limit: PAGE_SIZE,
        signal,
      }),
  });

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setQuerySearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [search]);

  useEffect(() => {
    if (query.data?.entries) {
      setStatuses(
        Object.fromEntries(
          query.data.entries.map((entry) => [entry.saudaNo, entry.status]),
        ),
      );
    }
  }, [query.data]);

  useEffect(() => {
    if (query.error) {
      toast.error("Failed to fetch Sauda data");
      console.error("Fetch error:", query.error);
    }
  }, [query.error]);

  const fetchStatuses = useCallback(
    () =>
      queryClient.invalidateQueries({
        queryKey: getSaudaPageQueryKey(date, page, querySearch, PAGE_SIZE),
      }),
    [date, page, queryClient, querySearch],
  );

  const fetchAllEntries = useCallback(async () => {
    const fetchExportPage = (exportPage) =>
      queryClient.fetchQuery({
        queryKey: getSaudaPageQueryKey(
          date,
          exportPage,
          querySearch,
          EXPORT_PAGE_SIZE,
        ),
        queryFn: ({ signal }) =>
          fetchSaudaPage({
            date,
            page: exportPage,
            search: querySearch,
            limit: EXPORT_PAGE_SIZE,
            signal,
          }),
      });

    const firstPage = await fetchExportPage(1);
    const allEntries = [...(firstPage.entries || [])];

    for (
      let nextPage = 2;
      nextPage <= (firstPage.totalPages || 0);
      nextPage += 1
    ) {
      const pageData = await fetchExportPage(nextPage);
      allEntries.push(...(pageData.entries || []));
    }

    return allEntries;
  }, [date, queryClient, querySearch]);

  return {
    date,
    setDate,
    entries: query.data?.entries || [],
    total: query.data?.total || 0,
    page,
    pageSize: PAGE_SIZE,
    setPage,
    loading: query.isPending,
    isFetching: query.isFetching,
    search,
    setSearch,
    statuses,
    setStatuses,
    fetchStatuses,
    fetchAllEntries,
  };
};

export default usePreviousSauda;
