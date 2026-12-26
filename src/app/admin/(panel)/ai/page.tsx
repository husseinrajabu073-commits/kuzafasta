import { Bi } from "@/components/bi";
import { AiTrainerClient } from "./ai-trainer-client";

export const metadata = { title: "Mafunzo ya AI" };

export default function AdminAiPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="Mafunzo ya AI (AI Trainer)" en="AI Training" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Fundisha Kuzafasta AI kwa maandishi, picha au voice note."
            en="Train Kuzafasta AI with text, images, or voice notes."
          />
        </p>
      </div>
      <AiTrainerClient />
    </div>
  );
}
