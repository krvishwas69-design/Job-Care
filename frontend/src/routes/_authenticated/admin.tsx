import { createFileRoute, redirect } from "@tanstack/react-router";

import { AdminDashboard } from "@/components/jobcare/AdminDashboard";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) throw redirect({ to: "/auth" });

    const { data: isAdmin, error } = await supabase.rpc("has_role", {
      _user_id: authData.user.id,
      _role: "admin",
    });
    if (error || !isAdmin) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Operations administration | Job Care" },
      { name: "description", content: "Manage Job Care employer accounts, job postings, candidates, applications, and billing." },
      { property: "og:title", content: "Operations administration | Job Care" },
      { property: "og:description", content: "Manage Job Care employer accounts, job postings, candidates, applications, and billing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminDashboard,
});