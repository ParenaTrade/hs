import { Suspense } from "react";
import type { Metadata } from "next";
import { getSetting } from "@/lib/data/settings";
import { ListSkeleton } from "@/components/ui/list-skeleton";
import { TelegramBotView } from "./view";

export const metadata: Metadata = { title: "Telegram Bot" };

interface TelegramValue {
  enabled?: boolean;
  token?: string;
  brand?: string;
  approver?: string;
  chatId?: string;
  admins?: Array<{ id: string; name: string; chatId: string }>;
}

export default function TelegramBotPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <Suspense fallback={<ListSkeleton />}>
        <TelegramBotSection />
      </Suspense>
    </div>
  );
}

async function TelegramBotSection() {
  const telegram = await getSetting<TelegramValue>("telegram");
  return <TelegramBotView initial={telegram} />;
}
