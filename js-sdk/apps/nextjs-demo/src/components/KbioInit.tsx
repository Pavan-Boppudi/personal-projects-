"use client";

import { useEffect } from "react";
import { destroyKbio, getKbioConfigStatus, initKbio } from "@/services/kbio";

export default function KbioInit() {
  useEffect(() => {
    const status = getKbioConfigStatus();
    if (status.ready) {
      initKbio();
    }
    return () => {
      destroyKbio();
    };
  }, []);

  return null;
}
