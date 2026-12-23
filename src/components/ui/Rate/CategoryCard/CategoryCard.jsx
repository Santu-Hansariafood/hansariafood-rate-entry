"use client";

import React, { Suspense } from "react";
import { motion } from "framer-motion";
import Loading from "@/components/common/Loading/Loading";
import useCategories from "@/hooks/CardCategory/useCategories";
import { toTitleCase } from "@/utils/formatName/formatName";

const CategoryCard = ({ onFilterChange }) => {
  const { categories, isLoading, selectedFilters, handleFilterClick } =
    useCategories(onFilterChange);

  if (isLoading) return <Loading />;

  return (
    <Suspense fallback={<Loading />}>
      <div className="w-full">
        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {categories.slice(0, 15).map((category, index) => {
            const isSelected = selectedFilters[category._id];

            return (
              <motion.button
                type="button"
                key={category._id}
                initial={{ opacity: 0, y: 25, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: index * 0.04, duration: 0.4 }}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleFilterClick(category)}
                aria-pressed={Boolean(isSelected)}
                className={`group relative flex min-h-20 w-full items-center justify-between gap-3 overflow-hidden rounded-2xl border p-4 text-left shadow-md backdrop-blur-xl transition-all hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 sm:p-5 ${
                  isSelected
                    ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-600"
                    : "border-white/60 bg-white/80 hover:border-emerald-300 dark:border-white/10 dark:bg-gray-900/70 dark:hover:border-emerald-700"
                }`}
              >
                <span
                  className={`min-w-0 flex-1 break-words text-sm font-semibold leading-snug sm:text-base ${
                    isSelected
                      ? "text-white"
                      : "text-gray-900 dark:text-gray-100"
                  }`}
                >
                  {toTitleCase(category.name)}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </Suspense>
  );
};

export default CategoryCard;
