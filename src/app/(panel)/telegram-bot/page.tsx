import type { Metadata } from "next";
import { TelegramBotView } from "./view";

export const metadata: Metadata = { title: "Telegram Bot" };

export default function TelegramBotPage() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <TelegramBotView />
    </div>
  );
}
