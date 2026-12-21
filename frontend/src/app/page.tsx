import "./suzgec.css";
import { Suzgec } from "@/components/landing/Suzgec";
import { serif } from "@/components/landing/fonts";
import { Navbar } from "@/components/ui/Navbar";
import { PersonalizedHome } from "@/components/ui/PersonalizedHome";
import { SupportFeedback } from "@/components/ui/SupportFeedback";

export default function Home() {
  return (
    <main className={`fl-page ${serif.variable} relative flex min-h-screen flex-col overflow-x-clip`}>
      <Navbar />

      <PersonalizedHome>
        <Suzgec />
        <div className="sz-after">
          <SupportFeedback />
        </div>
      </PersonalizedHome>
    </main>
  );
}
