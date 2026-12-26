import { Instrument_Sans } from "next/font/google"
import { getTranslations } from "next-intl/server"

import { cn } from "@/lib/utils"

import { AccountsSection } from "./components/accounts-section"
import { BudgetsSection } from "./components/budgets-section"
import { ClosingSection } from "./components/closing-section"
import { DashboardSection } from "./components/dashboard-section"
import { Footer } from "./components/footer"
import { GoalsSection } from "./components/goals-section"
import { Header } from "./components/header"
import { HeroSection } from "./components/hero-section"
import { LanguagesSection } from "./components/languages-section"
import { PrivacySection } from "./components/privacy-section"
import { RoadmapSection } from "./components/roadmap-section"
import { SubscriptionsSection } from "./components/subscriptions-section"

const instrumentSans = Instrument_Sans({ subsets: ["latin", "latin-ext"] })

export async function LandingPage() {
  const t = await getTranslations("landing.page")

  return (
    <div className={cn("landing", instrumentSans.className)}>
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-foreground px-5 py-3 text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t("skip")}
      </a>
      <Header />
      <main id="main">
        <HeroSection />
        <AccountsSection />
        <GoalsSection />
        <BudgetsSection />
        <SubscriptionsSection />
        <DashboardSection />
        <LanguagesSection />
        <PrivacySection />
        <RoadmapSection />
        <ClosingSection />
      </main>
      <Footer />
    </div>
  )
}
