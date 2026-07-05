import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";
import Footer from "@/components/Footer";
import AccountClient from "@/components/AccountClient";

export const metadata: Metadata = {
  title: "Account — SolarSite Intelligence",
};

export default function AccountPage() {
  return (
    <>
      <SiteNav />
      <main className="min-h-screen">
        <AccountClient />
      </main>
      <Footer />
    </>
  );
}
