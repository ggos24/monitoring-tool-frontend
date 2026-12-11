import { Footer } from "@/components/dashboard/footer";
import { TopBar } from "@/components/dashboard/top-bar";
import { FavorabilityReview } from "@/components/review/favorability-review";
import { SettingsNav } from "@/components/settings/settings-nav";
import { ReviewNav } from "@/components/review/review-nav";

export default function FavorabilityReviewPage() {
  return (
    <>
      <TopBar scope={null} />
      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-5 py-6">
        <header>
          <h1 className="font-mono text-sm uppercase tracking-[0.1em] text-foreground">Settings</h1>
          <p className="mt-1 text-xs text-text-tertiary">
            Help us check how the system scores articles for Ukraine. You read an
            article, answer four short questions, then see what the model said.
          </p>
        </header>
        <div><SettingsNav active="review" /></div>
        <ReviewNav active="favorability" />
        <FavorabilityReview />
      </main>
      <Footer />
    </>
  );
}
