import type { Metadata } from "next";
import AgentPage from "@/components/AgentPage";

export const metadata: Metadata = {
  title: "Moriarty",
  description: "Business and monetization strategy, with the arithmetic shown.",
};

export default function MoriartyPage() {
  return (
    <AgentPage
      id="moriarty"
      intro="Ask him how something should make money. He names one plan, shows the arithmetic, says who loses by it, and rates the risk."
      finePrint="Moriarty never gives securities, investment or trading advice. All output is general business commentary, not professional financial or legal advice."
    >
      <p>
        Every answer has the same shape: the opportunity, one recommendation,
        the rationale, who loses by it, and a risk level of low, medium or high.
      </p>
      <p>
        A fixed disclaimer is added to every response by the server, never
        written by the model. He can sound as sure as he likes without the
        legal wording ever changing.
      </p>
    </AgentPage>
  );
}
