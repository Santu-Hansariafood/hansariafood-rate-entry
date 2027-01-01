"use client";

import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  ChevronRight,
  X,
  IndianRupee,
  TrendingUp,
  Package,
  Truck,
  Building2,
  Users,
  MapPin,
  Factory,
  Clock,
  Leaf,
  Handshake,
  Filter,
} from "lucide-react";
import { ADMINS } from "@/config/navigation";
import axiosInstance from "@/lib/axiosInstance/axiosInstance";
import {
  StatusDot,
  buildStatusTitle,
} from "../StatusIndicator/StatusIndicator";

const ITEM_ICONS = {
  "/rate": IndianRupee,
  "/landingcost": TrendingUp,
  "/soyarate": Leaf,
  "/mdocrate": Package,
  "/ddgsrate": Package,
  "/freight": Truck,
  "/company": Building2,
  "/group": Users,
  "/managecompany": Building2,
  "/sellercompany": Building2,
  "/location": MapPin,
  "/selfcompany": Factory,
  "/previoussauda": Clock,
  "/buyercompany": Building2,
  "/seller": Users,
  "/soya": Leaf,
  "/mdoc": Package,
  "/ddgs": Package,
  "/sauda": Handshake,
  "/register": Users,
  "/commodity": Package,
  "/category": Filter,
};

const getIcon = (path) => ITEM_ICONS[path] || ChevronRight;

const NotificationBell = dynamic(() =>
  import("../NotificationBell/NotificationBell")
);

const LogoutButton = dynamic(() => import("../LogoutButton/LogoutButton"));

export default function MobileNav({
  isOpen,
  setIsOpen,
  activeLink,
  setActiveLink,
  notifications,
  currentUserMobile,
  currentUserName,
  currentUserPages = [],
}) {
  const [rateDropdownOpen, setRateDropdownOpen] = useState(false);
  const [companyDropdownOpen, setCompanyDropdownOpen] = useState(false);
  const [displayStatus, setDisplayStatus] = useState("available");
  const [otherStatuses, setOtherStatuses] = useState([]);
  const [onlineLabel, setOnlineLabel] = useState("");
  const lastHeartbeatRef = useRef(0);
  const isAdmin = ADMINS.includes(currentUserMobile);

  const allRateDropdownItems = [
    { label: "Rate", path: "/rate" },
    { label: "Landing Cost", path: "/landingcost" },
    { label: "Soya Rate", path: "/soyarate" },
    { label: "M DOC", path: "/mdocrate" },
    { label: "DDGS Rate", path: "/ddgsrate" },
    { label: "Maize DDGS DOC", path: "/maizeddgsdoc" },
    { label: "Freight", path: "/freight" },
  ];

  const rateDropdownItems = isAdmin
    ? allRateDropdownItems
    : allRateDropdownItems.filter((item) => currentUserPages.includes(item.path));

  const allCompanyDropdownItems = [
    { label: "Company", path: "/company" },
    { label: "Group", path: "/group" },
    { label: "Manage Company", path: "/managecompany" },
    { label: "Seller Company", path: "/sellercompany" },
    { label: "Location", path: "/location" },
    { label: "Self Company", path: "/selfcompany" },
    { label: "Previous Sauda", path: "/previoussauda" },
    { label: "Buyer Company", path: "/buyercompany" },
    { label: "Seller", path: "/seller" },
    { label: "Soya", path: "/soya" },
    { label: "M DOC", path: "/mdoc" },
    { label: "DDGS", path: "/ddgs" },
  ];

  const companyDropdownItems = isAdmin
    ? allCompanyDropdownItems
    : allCompanyDropdownItems.filter((item) =>
        currentUserPages.includes(item.path)
      );

  const possibleLinks = ["Sauda", "Register", "Commodity", "Category"];

  const navLinks = possibleLinks.filter((label) => {
    if (isAdmin) return true;
    const path = `/${label.toLowerCase().replace(/ /g, "")}`;
    return currentUserPages.includes(path);
  });

  useEffect(() => {
    const fetchStatus = async () => {
      if (!currentUserMobile) return;
      try {
        const res = await axiosInstance.get(
          `/employee-status?mobile=${encodeURIComponent(currentUserMobile)}`
        );
        const list = Array.isArray(res.data) ? res.data : [];
        if (list[0]?.effectiveStatus) {
          setDisplayStatus(list[0].effectiveStatus);
        } else if (list[0]?.status) {
          setDisplayStatus(
            list[0].status === "busy"
              ? "busy"
              : list[0].status === "not_available"
              ? "not_logged_in"
              : "available"
          );
        }
        if (typeof list[0]?.onlineLabel === "string") {
          setOnlineLabel(list[0].onlineLabel);
        } else {
          setOnlineLabel("");
        }
      } catch (error) {
        console.error("Failed to fetch employee status (mobile)", error);
      }
    };

    fetchStatus();
  }, [currentUserMobile]);

  const loadOtherStatuses = async (mobile) => {
    if (!mobile) return;
    try {
      const res = await axiosInstance.get(
        `/employee-status?excludeMobile=${encodeURIComponent(mobile)}`
      );
      setOtherStatuses(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error("Failed to fetch other employee statuses (mobile)", error);
    }
  };

  useEffect(() => {
    if (!currentUserMobile) return;
    loadOtherStatuses(currentUserMobile);
  }, [currentUserMobile]);

  useEffect(() => {
    if (!currentUserMobile) return;

    const handleActivity = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastHeartbeatRef.current < 5 * 60 * 1000) return;
      lastHeartbeatRef.current = now;
      axiosInstance
        .post("/employee-status", {
          mobile: currentUserMobile,
          status: "active",
          name: currentUserName,
        })
        .catch((error) => {
          console.error("Failed to send activity heartbeat (mobile)", error);
        });
    };

    window.addEventListener("touchstart", handleActivity);
    window.addEventListener("touchmove", handleActivity);
    window.addEventListener("scroll", handleActivity);
    window.addEventListener("keydown", handleActivity);

    return () => {
      window.removeEventListener("touchstart", handleActivity);
      window.removeEventListener("touchmove", handleActivity);
      window.removeEventListener("scroll", handleActivity);
      window.removeEventListener("keydown", handleActivity);
    };
  }, [currentUserMobile, currentUserName]);

  useEffect(() => {
    if (!currentUserMobile) return;

    const intervalId = setInterval(() => {
      (async () => {
        try {
          const res = await axiosInstance.get(
            `/employee-status?mobile=${encodeURIComponent(currentUserMobile)}`
          );
          const list = Array.isArray(res.data) ? res.data : [];
          if (list[0]?.effectiveStatus) {
            setDisplayStatus(list[0].effectiveStatus);
          } else if (list[0]?.status) {
            setDisplayStatus(
              list[0].status === "busy"
                ? "busy"
                : list[0].status === "not_available"
                ? "not_logged_in"
                : "available"
            );
          }
        } catch (error) {
          console.error("Failed to refresh employee status (mobile)", error);
        }
        try {
          await loadOtherStatuses(currentUserMobile);
        } catch {
        }
      })();
    }, 5 * 60 * 1000);

    return () => clearInterval(intervalId);
  }, [currentUserMobile]);

  const filteredOtherStatuses = (otherStatuses || [])
    .filter((s) => s.mobile !== currentUserMobile && s.effectiveStatus)
    .map((s) => ({
      ...s,
      displayName: s.name || s.mobile,
    }))
    .sort((a, b) => {
      const statusOrder = {
        available: 0,
        busy: 1,
        away: 2,
        not_logged_in: 3,
      };
      const pa =
        statusOrder[a.effectiveStatus] != null
          ? statusOrder[a.effectiveStatus]
          : 99;
      const pb =
        statusOrder[b.effectiveStatus] != null
          ? statusOrder[b.effectiveStatus]
          : 99;
      if (pa !== pb) return pa - pb;
      return (a.displayName || "").localeCompare(b.displayName || "");
    });

  useEffect(() => {
    if (!isOpen) return;

    window.history.pushState({ mobileNavOpen: true }, "");
    const handlePopState = () => setIsOpen(false);
    window.addEventListener("popstate", handlePopState);

    return () => window.removeEventListener("popstate", handlePopState);
  }, [isOpen, setIsOpen]);

  const handleCloseDrawer = () => {
    setIsOpen(false);
    if (window.history.state?.mobileNavOpen) {
      window.history.back();
    }
  };

  const drawerVariants = {
    hidden: { x: "100%" },
    visible: { x: 0, transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] } },
    exit: { x: "100%", transition: { duration: 0.25, ease: [0.4, 0, 1, 1] } },
  };

  const listVariants = {
    hidden: {},
    visible: {
      transition: { staggerChildren: 0.04, delayChildren: 0.1 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, x: 20 },
    visible: { opacity: 1, x: 0, transition: { duration: 0.2 } },
  };

  const dropdownVariants = {
    hidden: {
      opacity: 0,
      height: 0,
      marginTop: 0,
      transition: { duration: 0.2 },
    },
    visible: {
      opacity: 1,
      height: "auto",
      marginTop: "0.5rem",
      transition: {
        duration: 0.3,
        height: { duration: 0.3 },
        opacity: { duration: 0.2, delay: 0.1 },
      },
    },
    exit: {
      opacity: 0,
      height: 0,
      marginTop: 0,
      transition: { duration: 0.2 },
    },
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleCloseDrawer}
          />
          <motion.div
            variants={drawerVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="fixed top-0 right-0 w-[min(88vw,24rem)] h-dvh bg-gradient-to-b from-neutral-950 via-neutral-900 to-black text-white z-50 shadow-2xl flex flex-col overflow-hidden border-l border-emerald-500/10"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-500/60 to-transparent" />
            <div className="pt-safe border-b border-gray-800/50 bg-gradient-to-r from-gray-900/50 to-transparent backdrop-blur-sm">
              <div className="flex items-center justify-between px-5 py-3.5">
                <h2 className="text-lg font-semibold tracking-wide bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
                  Menu
                </h2>
                <button
                  onClick={handleCloseDrawer}
                  className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/10 active:bg-white/20 transition-all duration-200"
                  aria-label="Close menu"
                >
                  <X size={20} className="text-gray-300" />
                </button>
              </div>
            </div>
            <nav className="flex-1 overflow-y-auto scroll-touch overscroll-contain px-4 pt-4 pb-safe scrollbar-hidden">
              <motion.ul
                variants={listVariants}
                initial="hidden"
                animate="visible"
                className="flex flex-col gap-1.5"
              >
                <motion.li
                  variants={itemVariants}
                  className="mb-3 pb-3 border-b border-gray-800/50"
                >
                  <div className="flex items-center gap-3 px-4">
                    <div className="relative flex items-center justify-center h-10 w-10 rounded-full bg-emerald-500/30 text-white text-sm font-semibold uppercase">
                      {currentUserName
                        ? currentUserName
                            .split(" ")
                            .filter(Boolean)
                            .map((part) => part[0])
                            .join("")
                            .slice(0, 2)
                        : "U"}
                      <StatusDot
                        status={displayStatus}
                        className="absolute bottom-0.5 right-0.5 ring-2 ring-black"
                      />
                    </div>
                    <div
                      className="flex flex-col"
                      title={buildStatusTitle(
                        displayStatus,
                        null,
                        onlineLabel || ""
                      )}
                    >
                      <span className="text-sm font-semibold text-white">
                        {currentUserName || "Profile"}
                      </span>
                      {onlineLabel && (
                        <span className="text-[11px] text-white/50">
                          Logged in: {onlineLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  {filteredOtherStatuses.length > 0 && (
                    <div className="mt-3 px-4">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-white/60 mb-2">
                        Others status
                      </p>
                      <div className="space-y-1 max-h-40 overflow-y-auto pr-1 scrollbar-hidden">
                        {filteredOtherStatuses.map((s) => {
                          const title = buildStatusTitle(
                            s.effectiveStatus,
                            s.statusDurationLabel,
                            s.onlineLabel
                          );
                          return (
                            <div
                              key={s.mobile}
                              className="flex items-center justify-between text-xs text-white/80"
                            >
                              <div className="flex items-center gap-2">
                                <StatusDot status={s.effectiveStatus} />
                                <span title={title}>{s.displayName}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </motion.li>

                {/* Rate Dropdown */}
                {rateDropdownItems.length > 0 && (
                <motion.li variants={itemVariants}>
                  <button
                    onClick={() => {
                      setRateDropdownOpen((p) => !p);
                      setCompanyDropdownOpen(false);
                    }}
                    className={`w-full flex justify-between items-center px-4 py-3 rounded-xl transition-all duration-200 ${
                      rateDropdownOpen ||
                      rateDropdownItems.some(
                        (item) => activeLink && activeLink.startsWith(item.path)
                      )
                        ? "bg-emerald-500/20 text-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.25)]"
                        : "hover:bg-white/10 text-gray-200"
                    }`}
                  >
                    <span className="flex items-center gap-3 font-medium text-sm">
                      <IndianRupee size={18} className="shrink-0" />
                      Rate
                    </span>
                    <ChevronDown
                      size={18}
                      className={`transition-transform duration-300 ${
                        rateDropdownOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {rateDropdownOpen && (
                      <motion.ul
                        variants={dropdownVariants}
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                        className="ml-4 flex flex-col gap-1 border-l-2 border-emerald-500/30 pl-4 overflow-hidden"
                      >
                        {rateDropdownItems.map((item, idx) => {
                          const isActive =
                            activeLink && activeLink.startsWith(item.path);
                          const Icon = getIcon(item.path);
                          return (
                            <motion.li
                              key={item.path}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: idx * 0.05 }}
                            >
                              <Link
                                href={item.path}
                                prefetch
                                onClick={() => {
                                  setActiveLink(item.path);
                                  setRateDropdownOpen(false);
                                  setIsOpen(false);
                                }}
                                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 ${
                                  isActive
                                    ? "bg-emerald-500/30 text-emerald-300 font-medium shadow-[0_0_8px_rgba(52,211,153,0.2)]"
                                    : "text-gray-300 hover:bg-white/10 hover:text-white"
                                }`}
                              >
                                <Icon size={16} className="shrink-0 opacity-80" />
                                {item.label}
                              </Link>
                            </motion.li>
                          );
                        })}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </motion.li>
                )}

                {/* Company Dropdown */}
                {companyDropdownItems.length > 0 && (
                <motion.li variants={itemVariants}>
                  <button
                    onClick={() => {
                      setCompanyDropdownOpen((p) => !p);
                      setRateDropdownOpen(false);
                    }}
                    className={`w-full flex justify-between items-center px-4 py-3 rounded-xl transition-all duration-200 ${
                      companyDropdownOpen ||
                      companyDropdownItems.some(
                        (item) => activeLink && activeLink.startsWith(item.path)
                      )
                        ? "bg-emerald-500/20 text-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.25)]"
                        : "hover:bg-white/10 text-gray-200"
                    }`}
                  >
                    <span className="flex items-center gap-3 font-medium text-sm">
                      <Building2 size={18} className="shrink-0" />
                      Company
                    </span>
                    <ChevronDown
                      size={18}
                      className={`transition-transform duration-300 ${
                        companyDropdownOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {companyDropdownOpen && (
                      <motion.ul
                        variants={dropdownVariants}
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                        className="ml-4 flex flex-col gap-1 border-l-2 border-emerald-500/30 pl-4 overflow-hidden"
                      >
                        {companyDropdownItems.map((item, idx) => {
                          const isActive =
                            activeLink && activeLink.startsWith(item.path);
                          const Icon = getIcon(item.path);
                          return (
                            <motion.li
                              key={item.path}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: idx * 0.05 }}
                            >
                              <Link
                                href={item.path}
                                prefetch
                                onClick={() => {
                                  setActiveLink(item.path);
                                  setCompanyDropdownOpen(false);
                                  setIsOpen(false);
                                }}
                                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 ${
                                  isActive
                                    ? "bg-emerald-500/30 text-emerald-300 font-medium shadow-[0_0_8px_rgba(52,211,153,0.2)]"
                                    : "text-gray-300 hover:bg-white/10 hover:text-white"
                                }`}
                              >
                                <Icon size={16} className="shrink-0 opacity-80" />
                                {item.label}
                              </Link>
                            </motion.li>
                          );
                        })}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </motion.li>
                )}
                {navLinks.map((label) => {
                  const path = `/${label.toLowerCase().replace(/ /g, "")}`;
                  const isActive = activeLink === path;
                  const Icon = getIcon(path);

                  return (
                    <motion.li key={path} variants={itemVariants}>
                      <Link
                        href={path}
                        prefetch
                        onClick={() => {
                          setActiveLink(path);
                          setIsOpen(false);
                        }}
                        className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                          isActive
                            ? "bg-emerald-500/20 text-emerald-400 font-medium shadow-[0_0_12px_rgba(52,211,153,0.25)]"
                            : "text-gray-200 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <Icon size={18} className="shrink-0 opacity-80" />
                        {label}
                      </Link>
                    </motion.li>
                  );
                })}
                <motion.li
                  variants={itemVariants}
                  className="mt-4 pt-4 border-t border-gray-800/50"
                >
                  <div className="px-2">
                    <NotificationBell notifications={notifications} />
                  </div>
                </motion.li>
                <motion.li variants={itemVariants} className="px-2">
                  <LogoutButton />
                </motion.li>
              </motion.ul>
            </nav>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
