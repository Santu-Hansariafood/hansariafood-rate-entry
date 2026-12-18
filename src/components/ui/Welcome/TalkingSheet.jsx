"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Loader2, MessageSquareText, Trash2 } from "lucide-react";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";

const getTodayDate = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

export default function TalkingSheet({
  mobile,
  assignedCompanies,
}) {
  const [entries, setEntries] = useState([]);
  const [date, setDate] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [location, setLocation] = useState("");
  const [commodity, setCommodity] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const selectableCompanies = useMemo(
    () =>
      assignedCompanies.filter(
        (assignment) =>
          assignment?.companyId?._id && Array.isArray(assignment.locations),
      ),
    [assignedCompanies],
  );
  const selectedCompany = selectableCompanies.find(
    (assignment) => assignment.companyId._id === companyId,
  );
  const locations = selectedCompany?.locations || [];
  const commodities = selectedCompany?.companyId?.commodities || [];
  const assignedLocations = useMemo(
    () =>
      selectableCompanies.flatMap((assignment) =>
        assignment.locations.map((assignedLocation) => ({
          companyId: String(assignment.companyId._id),
          companyName: assignment.companyId.name,
          location: assignedLocation,
          commodities: assignment.companyId.commodities || [],
        })),
      ),
    [selectableCompanies],
  );
  const ownEntries = useMemo(
    () => entries.filter((entry) => String(entry.mobile) === String(mobile)),
    [entries, mobile],
  );
  const reportedLocations = useMemo(
    () =>
      new Set(
        ownEntries.map((entry) =>
          JSON.stringify([String(entry.companyId), entry.location]),
        ),
      ),
    [ownEntries],
  );
  const availableAssignedLocations = assignedLocations.filter(
    (item) =>
      !reportedLocations.has(
        JSON.stringify([item.companyId, item.location]),
      ),
  );

  const fetchSheet = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axiosInstance.get("/talking-sheet");
      setEntries(data.entries || []);
      setDate(data.date);
      setError("");
    } catch (fetchError) {
      console.error("Failed to fetch talking sheet:", fetchError);
      setError(
        fetchError.response?.data?.error || "Failed to load the talking sheet",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSheet();
  }, [fetchSheet]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (date && getTodayDate() !== date) {
        setEntries([]);
        fetchSheet();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [date, fetchSheet]);

  useEffect(() => {
    if (!selectableCompanies.some((item) => item.companyId._id === companyId)) {
      setCompanyId(selectableCompanies[0]?.companyId?._id || "");
    }
  }, [companyId, selectableCompanies]);

  useEffect(() => {
    if (!locations.includes(location)) setLocation(locations[0] || "");
  }, [location, locations]);

  useEffect(() => {
    if (!commodities.includes(commodity)) setCommodity(commodities[0] || "");
  }, [commodity, commodities]);

  const handleSelectAssignedLocation = async (item) => {
    const selectedCommodity =
      item.companyId === String(companyId) &&
      item.commodities.includes(commodity)
        ? commodity
        : item.commodities[0] || "";
    setCompanyId(item.companyId);
    setLocation(item.location);
    setCommodity(selectedCommodity);

    if (!selectedCommodity) {
      setError("This company has no commodities available to report.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const { data } = await axiosInstance.put("/talking-sheet", {
        mobile,
        companyId: item.companyId,
        location: item.location,
        commodity: selectedCommodity,
      });
      if (data?.entry) {
        setEntries((currentEntries) => [
          data.entry,
          ...currentEntries.filter((entry) => entry._id !== data.entry._id),
        ]);
      }
      await fetchSheet();
    } catch (saveError) {
      console.error("Failed to save talking sheet entry:", saveError);
      setError(
        saveError.response?.data?.error || "Failed to save your status",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async (entryId) => {
    setSaving(true);
    try {
      await axiosInstance.delete("/talking-sheet", {
        data: { mobile, entryId },
      });
      setEntries((currentEntries) =>
        currentEntries.filter(
          (entry) => entry._id !== entryId,
        ),
      );
      setError("");
    } catch (clearError) {
      console.error("Failed to clear talking sheet entry:", clearError);
      setError(
        clearError.response?.data?.error || "Failed to clear your status",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white/80 p-5 shadow-sm dark:border-white/10 dark:bg-gray-900/70">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
            <MessageSquareText size={20} />
          </span>
          <div>
            <h2 className="font-bold text-slate-900 dark:text-white">
              Talking Sheet
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Shared employee updates for {date || getTodayDate()}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          {entries.length} talking
        </span>
      </div>

      <div className="mt-5 space-y-4">
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
          Commodity
          <select
            value={commodity}
            onChange={(event) => setCommodity(event.target.value)}
            disabled={!commodities.length || saving}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-gray-800"
          >
            {commodities.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <div>
          <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            Click an assigned company/location to add it to today&apos;s list
          </p>
          {availableAssignedLocations.length ? (
            <div
              role="group"
              aria-label="Select an assigned company and location"
              className="grid max-h-56 gap-2 overflow-y-auto rounded-lg border border-slate-200 p-2 sm:grid-cols-2 dark:border-white/10"
            >
              {availableAssignedLocations.map((item) => {
                const isSelected =
                  item.companyId === String(companyId) &&
                  item.location === location;
                return (
                  <button
                    key={`${item.companyId}-${item.location}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectAssignedLocation(item)}
                    disabled={saving || !item.commodities.length}
                    className={`flex min-h-11 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      isSelected
                        ? "border-indigo-500 bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
                        : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 dark:border-white/10 dark:bg-gray-800 dark:text-slate-200"
                    }`}
                  >
                    <span className="min-w-0 truncate">
                      {item.companyName} - {item.location}
                    </span>
                    {saving && isSelected ? (
                      <Loader2 size={16} className="shrink-0 animate-spin" />
                    ) : (
                      isSelected && <Check size={16} className="shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-slate-300 px-3 py-4 text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              {assignedLocations.length
                ? "All your assigned company/location selections are on today's list."
                : "No assigned company locations are available for your status."}
            </p>
          )}
        </div>
      </div>

      {!commodities.length && selectableCompanies.length > 0 && (
        <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
          The selected company has no commodities available.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="mt-5 border-t border-slate-200 pt-4 dark:border-white/10">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Today&apos;s talking
        </h3>
        {loading ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Loading talking sheet...
          </p>
        ) : entries.length ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {entries.map((entry) => (
              <article
                key={entry._id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[0.03]"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {entry.employeeName}
                  </p>
                  <p className="mt-1 truncate text-sm text-indigo-700 dark:text-indigo-300">
                    {entry.company} - {entry.location}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Commodity: {entry.commodity}
                  </p>
                </div>
                {String(entry.mobile) === String(mobile) && (
                  <button
                    type="button"
                    onClick={() => handleClear(entry._id)}
                    disabled={saving}
                    aria-label={`Remove your ${entry.company} ${entry.location} talking status`}
                    title="Remove this selection"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-red-500/10 dark:hover:text-red-300"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No one has marked a location yet today.
          </p>
        )}
      </div>

      <p className="mt-3 text-[11px] text-slate-400 dark:text-slate-500">
        Your status is shared with all employees and resets automatically when
        the date changes in India.
      </p>
    </section>
  );
}
