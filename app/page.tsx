import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"

import { LandingPage } from "@/components/page-status/landing-page"
import { createClient } from "@/lib/supabase/server"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing.page")
  const title = t("metaTitle")
  const description = t("metaDescription")

  return {
    title,
    description,
    openGraph: { type: "website", title, description },
  }
}

export default async function Page() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    redirect("/dashboard")
  }

  return <LandingPage />
}
