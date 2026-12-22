"use client";

import React from "react";
import { motion } from "framer-motion";

const Title = ({ text }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="w-full flex flex-col items-center justify-center text-center py-4 sm:py-5"
    >
      <h2
        className="
          font-heading
          text-2xl sm:text-3xl
          font-semibold
          tracking-tight
          text-gray-900 dark:text-white
          leading-tight
          inline-block
        "
      >
        {text}
      </h2>

      <motion.span
        initial={{ scaleX: 0, opacity: 0 }}
        whileInView={{ scaleX: 1, opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.35, ease: "easeOut", delay: 0.1 }}
        className="
          mt-2 h-0.5 w-12 origin-center
          rounded-full
          bg-gradient-to-r from-emerald-500 via-green-600 to-lime-500
          shadow-[0_0_6px_rgba(34,197,94,0.25)]
        "
      />
    </motion.div>
  );
};

export default Title;
