import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import AppointmentsClient from "./AppointmentsClient";

export default function AppointmentsPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Loading appointments..." />}>
      <AppointmentsClient />
    </Suspense>
  );
}
