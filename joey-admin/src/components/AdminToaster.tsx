"use client";

import { Toaster } from "sonner";

/** Global toast host for admin saves and mutations. */
export function AdminToaster() {
  return (
    <Toaster
      position="top-right"
      theme="light"
      richColors
      closeButton
      className="!z-[10050]"
      toastOptions={{
        classNames: {
          toast:
            "!bg-white !border !border-zinc-200 !text-[#272b36] shadow-[0_18px_50px_rgba(28,30,34,0.14)]",
          title: "!text-[#272b36] !font-semibold",
          description: "!text-[#272b36]/70",
          icon: "!text-[#272b36]",
          closeButton:
            "!bg-[#efede8] !text-[#272b36] !border-zinc-200 hover:!bg-[#e6e3dc] [&>svg]:!text-[#272b36]",
          actionButton: "!bg-[#272b36] !text-[#efede8] !font-semibold hover:!opacity-90",
          cancelButton: "!border-zinc-200 !bg-[#efede8] !text-[#272b36] hover:!bg-[#e6e3dc]",
          success: "!bg-[#ecfdf5] !border !border-emerald-500/35",
          error: "!bg-[#fef2f2] !border !border-red-500/35",
          warning: "!bg-[#fffbeb] !border !border-amber-500/35",
          info: "!bg-[#eff6ff] !border !border-sky-500/35",
          loading: "!bg-white !border !border-zinc-200",
        },
      }}
    />
  );
}
