import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";
import Footer from "@/components/Footer";
import CheckoutClient from "@/components/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout — SolarSite Intelligence",
};

export default function CheckoutPage({ params }: { params: { id: string } }) {
  return (
    <>
      <SiteNav />
      <main className="min-h-screen">
        <CheckoutClient reportId={params.id} />
      </main>
      <Footer />
    </>
  );
}
