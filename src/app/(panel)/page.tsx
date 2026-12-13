import type { Metadata } from "next";
import { getDashboardData } from "@/lib/data/dashboard";
import { getSession } from "@/lib/auth";
import { DashboardView } from "@/components/dashboard";

export const metadata: Metadata = { title: "Panel" };

export default async function DashboardPage() {
  const [data, session] = await Promise.all([getDashboardData(), getSession()]);
  return <DashboardView data={data} userName={session?.username ?? null} />;
}
