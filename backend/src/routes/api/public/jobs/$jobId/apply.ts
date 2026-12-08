import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { JOB_CARE_TERMS } from "@/lib/jobcare-constants";

const applicationSchema = z.object({
  name: z.string().trim().min(1).max(200),
  phone: z.string().trim().min(1).max(20),
  role: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().max(100).optional().default(""),
  area: z.string().trim().max(100).optional().default(""),
  experience: z.string().trim().max(50).optional().default(""),
  skills: z.array(z.string().trim().max(50)).max(20).optional().default([]),
  consent: z.literal(true),
});

async function hashClientAddress(address: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(address));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const Route = createFileRoute("/api/public/jobs/$jobId/apply")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const match = new URL(request.url).pathname.match(/^\/api\/public\/jobs\/([^/]+)\/apply\/?$/);
        const jobId = match?.[1];
        if (!jobId || !z.string().uuid().safeParse(jobId).success) {
          return Response.json({ detail: "This job could not be found." }, { status: 404 });
        }

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ detail: "Review the application details and try again." }, { status: 400 });
        }

        const parsed = applicationSchema.safeParse(body);
        if (!parsed.success) {
          return Response.json(
            { detail: "A valid phone number and your consent are required to apply." },
            { status: 400 },
          );
        }

        try {
          const edgeAddress = request.headers.get("cf-connecting-ip")?.trim();
          const address = edgeAddress || (import.meta.env.DEV ? "127.0.0.1" : "");
          if (!address || address.length > 120) {
            return Response.json(
              { detail: "Your application could not be submitted right now." },
              { status: 503 },
            );
          }
          const clientHash = await hashClientAddress(address);
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error: rateLimitError } = await supabaseAdmin.rpc("check_public_job_application_limit", {
            p_client_hash: clientHash,
            p_max_requests: JOB_CARE_TERMS.publicApplicationLimitPerHour,
          });

          if (rateLimitError) {
            const limited = rateLimitError.message === "Application rate limit exceeded.";
            const status = limited ? 429 : rateLimitError.code === "22023" ? 400 : 503;
            const detail = limited
              ? "The application limit has been reached. Please try again later."
              : status === 503
                ? "Your application could not be submitted right now."
                : rateLimitError.message;
            return Response.json(
              { detail },
              limited ? { status, headers: { "Retry-After": "3600" } } : { status },
            );
          }

          const { data, error } = await supabaseAdmin.rpc("submit_job_application", {
            p_job_id: jobId,
            p_name: parsed.data.name,
            p_phone: parsed.data.phone,
            p_role: parsed.data.role,
            p_city: parsed.data.city,
            p_area: parsed.data.area,
            p_experience: parsed.data.experience,
            p_skills: parsed.data.skills,
            p_consent: parsed.data.consent,
          });

          if (error) {
            const limited = error.message === "Application rate limit exceeded.";
            const status = limited ? 429 : error.code === "P0002" ? 404 : error.code === "22023" ? 400 : 503;
            const detail = limited
              ? "The application limit has been reached. Please try again later."
              : status === 503
                ? "Your application could not be submitted right now."
                : error.message;
            return Response.json(
              { detail },
              limited ? { status, headers: { "Retry-After": "3600" } } : { status },
            );
          }
          const created =
            typeof data === "object" && data !== null && !Array.isArray(data) && data["created"] === true;
          return Response.json(data, { status: created ? 201 : 200 });
        } catch {
          return Response.json({ detail: "Your application could not be submitted right now." }, { status: 503 });
        }
      },
    },
  },
});