import { createFileRoute, redirect } from "@tanstack/react-router";

import { DashboardPage } from "@/components/jobcare/Dashboard";
import { supabase } from "@/integrations/supabase/client";
import { jobsQueryOptions, profileQueryOptions } from "@/lib/jobcare-data";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
  },
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(profileQueryOptions()),
      context.queryClient.ensureQueryData(jobsQueryOptions()),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Hiring workspace | Job Care" },
      { name: "description", content: "Manage Job Care openings, applicants, candidate contacts, and hiring credits." },
      { property: "og:title", content: "Hiring workspace | Job Care" },
      { property: "og:description", content: "Manage Job Care openings, applicants, candidate contacts, and hiring credits." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});