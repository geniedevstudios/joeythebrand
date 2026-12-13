"use client";

import AdminTeamPanel from "@/components/AdminTeamPanel";
import PageHeader from "@/components/PageHeader";

export default function SettingsPage() {
  return (
    <div className="w-full max-w-3xl space-y-6 text-[#272b36]">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Manage who can sign into the JOEY studio. Edit existing operators or add a new admin."
      />
      <section className="rounded-2xl border border-zinc-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-[#272b36]">Dashboard admins</h2>
        <p className="mt-1 mb-5 text-sm text-[#272b36]/55">
          Add or remove people who can access this admin portal.
        </p>
        <AdminTeamPanel />
      </section>
    </div>
  );
}
