import { createFileRoute } from "@tanstack/react-router";

import { PublicJobsPage } from "@/components/jobcare/PublicJobsPage";

export const Route = createFileRoute("/jobs")({
  head: () => ({
    meta: [
      { title: "Open jobs | Job Care" },
      { name: "description", content: "Search current Job Care openings and apply directly to local employers." },
      { property: "og:title", content: "Open jobs | Job Care" },
      { property: "og:description", content: "Search current Job Care openings and apply directly to local employers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PublicJobsPage,
});