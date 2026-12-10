"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import ResultCardComponent from "../../src/pages_components/ResultCardComponent";

// Standalone (no portal chrome) printable report card. The session is
// re-validated and the published result is fetched fresh; only the small
// term/type selectors travel via the URL.
function ResultCardContent() {
  const searchParams = useSearchParams();
  const term = searchParams.get("term") || searchParams.get("selectedTerm") || undefined;
  const type = searchParams.get("type") || searchParams.get("resultType") || undefined;
  return <ResultCardComponent selectedTerm={term} resultType={type} />;
}

export default function ResultCardPage() {
  return (
    <Suspense
      fallback={
        <div className="sp-boot">
          <div className="sp-loading">Loading result…</div>
        </div>
      }
    >
      <ResultCardContent />
    </Suspense>
  );
}
