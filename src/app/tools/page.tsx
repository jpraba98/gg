import type { Metadata } from "next";

import { ToolsHub } from "@/components/sections/tools/tools-hub";

export const metadata: Metadata = {
  title: "Free Tools",
  description:
    "Free tools from TheDripRoom6ix: Event Profit Calculator, Stream Royalties Calculator and the Artist Readiness Check.",
};

export default function ToolsPage() {
  return <ToolsHub />;
}
