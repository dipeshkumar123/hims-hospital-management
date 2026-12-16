import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import BillingClient from "./BillingClient";

export default function BillingPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Loading bills..." />}>
      <BillingClient />
    </Suspense>
  );
}
