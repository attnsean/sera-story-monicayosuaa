"use client";

import React from "react";
import { usePathname } from "next/navigation";

export default function LayoutFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/dashboard")) {
    return <>{children}</>;
  }
  return (
    <div className="min-h-screen w-full flex justify-center items-center bg-[#1c1a19] sm:py-6">
      <main className="w-full max-w-[450px] min-h-screen bg-[#FAF8F5] relative shadow-2xl overflow-x-hidden border-x border-[#33312f]/40 sm:rounded-2xl">
        {children}
      </main>
    </div>
  );
}
