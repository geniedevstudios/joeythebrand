import Link from "next/link";
import ProblemScreen, { problemButton } from "@/components/ProblemScreen";

export default function NotFound() {
  return (
    <ProblemScreen title="We couldn’t find that page." text="It may have moved, or the link may be incomplete.">
      <Link href="/" style={problemButton}>Return to the studio</Link>
    </ProblemScreen>
  );
}
