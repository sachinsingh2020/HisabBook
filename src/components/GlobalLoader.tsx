"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export function RouteProgressBar() {
  const pathname = usePathname();
  const [active, setActive] = useState(false);

  useEffect(() => {
    const startId = setTimeout(() => setActive(true), 0);
    const stopId = setTimeout(() => setActive(false), 320);
    return () => {
      clearTimeout(startId);
      clearTimeout(stopId);
    };
  }, [pathname]);

  if (!active) return null;

  return (
    <div className="fixed top-0 inset-x-0 z-[70] h-1 bg-teal-100 dark:bg-teal-950 overflow-hidden">
      <div className="h-full w-1/2 bg-teal-600 animate-[pulse_0.6s_ease-in-out_infinite] rounded-r-full" />
    </div>
  );
}

export function FullPageLoader({
  visible,
  label = "Loading...",
}: {
  visible: boolean;
  label?: string;
}) {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-3xl px-7 py-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-center gap-3 min-w-[200px]">
        <div className="w-11 h-11 rounded-full border-4 border-teal-600/20 border-t-teal-600 animate-spin" />
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{label}</p>
      </div>
    </div>
  );
}
