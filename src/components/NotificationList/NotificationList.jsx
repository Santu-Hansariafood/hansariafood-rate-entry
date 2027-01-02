"use client";
import { useEffect, Suspense, useRef, useState } from "react";
import { CheckCircle, Info, List, Copy, Search } from "lucide-react";
import Loading from "@/components/common/Loading/Loading";
import useNotificationFilter from "@/hooks/Notifications/useNotificationFilter";
import useCopyNotification from "@/hooks/Notifications/useCopyNotification";
import { toTitleCase } from "@/utils/formatName/formatName";

const FILTER_BUTTONS = [
  { title: "All", icon: List, type: "all" },
  { title: "Unread", icon: Info, type: "unread" },
  { title: "Read", icon: CheckCircle, type: "read" },
];

export default function NotificationList({
  notifications = [],
  fullHeight = false,
}) {
  const [searchInput, setSearchInput] = useState("");

  const parseUpdateTime = (timeStr) => {
    if (!timeStr) return 0;
    const parts = timeStr.split(" ");
    const timePart = parts[0];
    const modifier = parts[1] ? parts[1].toLowerCase() : null;

    if (!timePart) return 0;

    let [hours, minutes] = timePart.split(":").map(Number);
    if (isNaN(hours) || isNaN(minutes)) return 0;

    if (modifier === "pm" && hours !== 12) hours += 12;
    if (modifier === "am" && hours === 12) hours = 0;

    return (hours * 60 + minutes) * 60 * 1000;
  };

  const {
    filter,
    setFilter,
    searchQuery,
    setSearchQuery,
    filteredNotifications,
  } = useNotificationFilter(notifications, parseUpdateTime);

  const { handleCopy } = useCopyNotification();

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, setSearchQuery]);

  return (
    <Suspense fallback={<Loading />}>
      <div
        className={`relative bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 no-scrollbar transition-all duration-500 hover:scale-[1.01] ${fullHeight
            ? "max-h-[500px] overflow-y-auto lg:flex lg:h-full lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-hidden"
            : "max-h-[500px] overflow-y-auto"
          }`}
        style={{
          backgroundImage:
            "linear-gradient(135deg, rgba(255,255,255,0.05) 25%, transparent 25%), " +
            "linear-gradient(225deg, rgba(255,255,255,0.05) 25%, transparent 25%), " +
            "linear-gradient(45deg, rgba(255,255,255,0.05) 25%, transparent 25%), " +
            "linear-gradient(315deg, rgba(255,255,255,0.05) 25%, transparent 25%)",
          backgroundPosition: "10px 0, 10px 0, 0 0, 0 0",
          backgroundSize: "20px 20px",
        }}
      >
        <div className="flex justify-between items-center px-4 py-2 border-b border-gray-200 dark:border-gray-700 bg-white/60 dark:bg-gray-800/60 backdrop-blur-md sticky top-0 z-10">
          <h2 className="text-gray-800 dark:text-gray-200 font-semibold text-lg flex items-center gap-2">
            🔔 <span>Notifications</span>
          </h2>

          <div className="space-x-2 flex items-center">
            {FILTER_BUTTONS.map(({ title, icon: Icon, type }) => (
              <button
                key={type}
                onClick={() => setFilter(type)}
                aria-label={title}
                className={`p-2 rounded-full border backdrop-blur-sm transition-all duration-300 shadow-md hover:shadow-lg ${
                  filter === type
                    ? "bg-gradient-to-r from-green-500 to-emerald-600 text-white border-green-600 scale-110"
                    : "bg-white/70 text-gray-700 hover:bg-gray-200 border-gray-300 dark:bg-gray-800/70 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-700"
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            ))}
          </div>
        </div>

        {/* Search Box */}
        <div className="px-4 py-2 bg-gray-50/50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
            <input
              type="text"
              placeholder="Search by company name..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-10 pr-4 py-1.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>
        </div>

        <div
          className={
            fullHeight ? "lg:min-h-0 lg:flex-1 lg:overflow-y-auto" : ""
          }
        >
          {filteredNotifications.length === 0 ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
              No notifications
            </div>
          ) : (
            <Suspense fallback={<Loading />}>
              {filteredNotifications.map((n, index) => {
                const isRead = n.read;
                const Icon = isRead ? CheckCircle : Info;

                const notificationDate =
                  n.lastUpdated || n.newRateDate || n.updatedAt || n.date;
                const datePart = notificationDate
                  ? new Date(notificationDate).toLocaleDateString("en-IN")
                  : "N/A";

                const time = `${datePart}, ${n.updateTime || "N/A"}`;
                const isNoBuying = n.notificationType === "no-buying";

                return (
                  <div
                    key={
                      n.id ||
                      `${n.company || n.companyName || "Unknown Company"
                      }-${n.location}-${n.lastUpdated || n.newRateDate || n.date || "no-date"}-${index}`
                    }
                    className={`group p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col gap-1 ${isRead ? "items-end text-right" : "items-start text-left"
                      } transition-all duration-300 hover:bg-gradient-to-r hover:from-gray-100/80 hover:to-gray-50/60 dark:hover:from-gray-800/50 dark:hover:to-gray-900/50`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon
                        className={`w-5 h-5 transition-transform duration-300 group-hover:scale-125 ${isRead
                            ? "text-green-500"
                            : "text-blue-500 dark:text-blue-400"
                          }`}
                      />
                      <div>
                        <div className="text-xs text-gray-400 dark:text-gray-500 mb-1">
                          Today, {time}
                        </div>
                        {n.groupNames?.length > 0 && (
                          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-1">
                            Group:{" "}
                            {n.groupNames
                              .map((name) => toTitleCase(name))
                              .join(", ")}
                          </div>
                        )}
                        <div className="font-medium">
                          <span className="text-green-600 dark:text-green-400">
                            {toTitleCase(n.company || n.companyName || "Unknown Company")}
                          </span>{" "}
                          (
                          <span className="text-yellow-600 dark:text-yellow-400">
                            {toTitleCase(n.location)}
                          </span>
                          )
                        </div>
                        <div className="text-sm text-gray-600 dark:text-gray-300 flex items-center gap-2 flex-wrap">
                          {isNoBuying ? (
                            <span className="rounded-full bg-amber-100 px-2.5 py-1 font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                              No Buying
                            </span>
                          ) : (
                            <>
                              <span className="font-medium text-blue-600 dark:text-blue-400">
                                {toTitleCase(n.commodity || n.type || "N/A")}
                              </span>
                              <span className="font-semibold text-red-500 dark:text-red-400">
                                ₹{n.newRate || n.rate}
                              </span>
                              {n.quantity && (
                                <span className="text-orange-500 dark:text-orange-400 font-medium">
                                  Qty: {n.quantity} Tons
                                </span>
                              )}
                              {n.payment && (
                                <span className="text-purple-500 dark:text-purple-400 font-medium">
                                  Payment: {toTitleCase(n.payment)}
                                </span>
                              )}
                              {n.others && (
                                <span
                                  className="text-indigo-500 dark:text-indigo-400 font-medium line-clamp-2"
                                  style={{
                                    display: "-webkit-box",
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: "vertical",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    maxWidth: "280px",
                                  }}
                                >
                                  Notes: {toTitleCase(n.others)}
                                </span>
                              )}
                            </>
                          )}
                          <button
                            onClick={() => handleCopy(n)}
                            className="hover:text-blue-600 dark:hover:text-blue-400 transition-transform duration-200 hover:scale-110"
                            aria-label="Copy notification"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </Suspense>
          )}
        </div>
      </div>
    </Suspense>
  );
}
