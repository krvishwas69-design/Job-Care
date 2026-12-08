import { createFileRoute } from "@tanstack/react-router";

import { ResetPasswordPage } from "@/components/jobcare/ResetPasswordPage";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password | Job Care" },
      { name: "description", content: "Set a new password for your Job Care employer account." },
      { property: "og:title", content: "Reset password | Job Care" },
      { property: "og:description", content: "Set a new password for your Job Care employer account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});