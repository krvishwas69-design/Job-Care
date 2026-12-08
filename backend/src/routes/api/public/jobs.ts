import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/jobs")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { createPublicApiClient } = await import("@/lib/public-api.server");
          const client = createPublicApiClient();
          const { data, error } = await client
            .from("public_jobs")
            .select(
              "id, title, category, job_type, location, min_salary, max_salary, openings, description, company, created_at",
            )
            .order("created_at", { ascending: false })
            .limit(100);

          if (error) {
            return Response.json({ detail: "Job listings are temporarily unavailable." }, { status: 503 });
          }

          const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 120).toLowerCase();
          const jobs = query
            ? data.filter((job) =>
                [job.title, job.location, job.category, job.company]
                  .filter((value) => typeof value === "string")
                  .some((value) => value.toLowerCase().includes(query)),
              )
            : data;

          return Response.json(jobs, {
            headers: { "Cache-Control": "no-store" },
          });
        } catch {
          return Response.json({ detail: "Job listings are temporarily unavailable." }, { status: 503 });
        }
      },
    },
  },
});