import { Suspense } from "react";
import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";
import Footer from "@/components/Footer";
import ReportClient from "@/components/ReportClient";

export const metadata: Metadata = {
  title: "Feasibility Report — SolarSite Intelligence",
};

export default function ReportPage({ params }: { params: { id: string } }) {
  return (
    <>
      <SiteNav />
      <main className="min-h-screen">
        <Suspense fallback={<div className="p-16 text-center text-ink-400">Loading…</div>}>
          <ReportClient reportId={params.id} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
