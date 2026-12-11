import type { Metadata } from "next";
import { getDashboardData } from "@/lib/data/dashboard";
import { DashboardView } from "@/components/dashboard";

export const metadata: Metadata = { title: "Panel" };

export default async function DashboardPage() {
  const data = await getDashboardData();
  return <DashboardView data={data} />;
}
