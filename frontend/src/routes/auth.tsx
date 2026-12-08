import { createFileRoute } from "@tanstack/react-router";

import { AuthPage } from "@/components/jobcare/AuthPage";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Employer sign in | Job Care" },
      { name: "description", content: "Sign in or create a verified Job Care employer account." },
      { property: "og:title", content: "Employer sign in | Job Care" },
      { property: "og:description", content: "Sign in or create a verified Job Care employer account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});