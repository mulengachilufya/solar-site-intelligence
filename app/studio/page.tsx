import { Suspense } from "react";
import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";
import StudioClient from "@/components/StudioClient";

export const metadata: Metadata = {
  title: "Map Studio — SolarSite Intelligence",
};

export default function StudioPage() {
  return (
    <>
      <SiteNav />
      <main>
        <Suspense
          fallback={
            <div className="grid h-[calc(100dvh-4rem)] place-items-center text-sm text-ink-400">
              Loading studio…
            </div>
          }
        >
          <StudioClient />
        </Suspense>
      </main>
    </>
  );
}
