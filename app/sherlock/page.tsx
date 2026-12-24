import type { Metadata } from "next";
import AgentPage from "@/components/AgentPage";

export const metadata: Metadata = {
  title: "Sherlock",
  description: "One confident recommendation on any well-defined problem.",
};

export default function SherlockPage() {
  return (
    <AgentPage
      id="sherlock"
      intro="Hand him any well-defined problem. He comes back with one recommendation he will stand behind, the reasoning that led there, and what would prove him wrong."
      finePrint="Sherlock runs on the same underlying model any caller could access directly. What you pay for is the charter, the decisiveness and an answer with a consistent structure. Not professional advice: verify independently before a high-stakes decision."
    >
      <p>
        Every answer has the same shape: a summary of the problem, one
        recommendation, the rationale, the conventional answer he passed over,
        and caveats. Your agent can read it without parsing prose.
      </p>
      <p>
        If your question leaves something out, Sherlock makes the most
        reasonable assumption, says so, and answers. He searches the web when
        the answer depends on current facts.
      </p>
    </AgentPage>
  );
}
