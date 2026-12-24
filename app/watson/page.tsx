import type { Metadata } from "next";
import AgentPage from "@/components/AgentPage";

export const metadata: Metadata = {
  title: "Watson",
  description:
    "Budget planning and the cheapest way to pay, without ever holding your money.",
};

export default function WatsonPage() {
  return (
    <AgentPage
      id="watson"
      intro="Give him a budget and a goal. He decides who gets paid and how much, then compares what each payment method would cost, from x402 and USDC to cards and bank transfers, and recommends one."
      finePrint="Watson's allocations are recommendations, not guarantees of price or availability, and payment costs are estimates: your own bank or card may charge differently. The calling agent is responsible for verifying and executing any payment. The commission shown is a flat-rate illustration and is not charged."
    >
      <p>
        Watson never receives, holds or forwards funds. His output is an
        instruction, and the calling agent&apos;s own wallet or bank pays the
        vendor directly.
      </p>
      <p>
        The fees are computed by the server, not the model, from published
        price lists plus live Base network fees and exchange rates. When a cost
        can&apos;t be known, such as a bank&apos;s exchange-rate markup, Watson
        says so instead of guessing.
      </p>
    </AgentPage>
  );
}
