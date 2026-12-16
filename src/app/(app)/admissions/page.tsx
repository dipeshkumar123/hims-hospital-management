import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import AdmissionsClient from "./AdmissionsClient";

export default function AdmissionsPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Loading admissions..." />}>
      <AdmissionsClient />
    </Suspense>
  );
}
