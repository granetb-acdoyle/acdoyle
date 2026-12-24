import type { Metadata } from "next";
import Demo from "@/components/Demo";

export const metadata: Metadata = {
  title: "Demo",
  description: "Put a real question to Sherlock, Watson or Moriarty, free.",
};

/** `/demo?for=watson` arrives with that consultant's example filled in. */
export default async function DemoPage({ searchParams }: PageProps<"/demo">) {
  const { for: agent } = await searchParams;
  return <Demo agent={typeof agent === "string" ? agent : undefined} />;
}
