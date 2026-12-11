"use client";

import React from "react";
import { useT } from "@/lib/i18n/client";

/** The "Sample" pill on a design-system-v2 page: this content is not the couple's real data. */
export function DsSample() {
  const t = useT();
  return (
    <span className="ds-sample" title={t.sample.notice}>
      {t.common.sample}
    </span>
  );
}
