import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type ProfileRow = Pick<
  Database["public"]["Tables"]["profiles"]["Row"],
  | "id"
  | "full_name"
  | "company"
  | "phone"
  | "job_credits"
  | "db_credits"
  | "active_slots"
  | "unlimited_until"
  | "created_at"
  | "updated_at"
>;
export type JobRow = Pick<
  Database["public"]["Tables"]["jobs"]["Row"],
  | "id"
  | "employer_id"
  | "title"
  | "category"
  | "job_type"
  | "location"
  | "min_salary"
  | "max_salary"
  | "openings"
  | "description"
  | "company"
  | "status"
  | "plan"
  | "activated_at"
  | "created_at"
  | "updated_at"
>;
export type ApplicationRow =
  Database["public"]["Functions"]["list_my_applications"]["Returns"][number];
export type CandidateRow =
  Database["public"]["Functions"]["search_candidate_directory"]["Returns"][number];
export type InvoiceRow = Pick<
  Database["public"]["Tables"]["invoices"]["Row"],
  "id" | "employer_id" | "payment_order_id" | "number" | "plan" | "amount" | "status" | "created_at"
>;
export type PublicJobRow = Database["public"]["Views"]["public_jobs"]["Row"];

export const profileQueryOptions = () =>
  queryOptions({
    queryKey: ["jobcare", "profile"],
    queryFn: async (): Promise<ProfileRow> => {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) throw new Error("Please sign in to continue.");

      const { data, error } = await supabase
        .from("profiles")
        .select(
          "id, full_name, company, phone, job_credits, db_credits, active_slots, unlimited_until, created_at, updated_at",
        )
        .eq("id", authData.user.id)
        .single();
      if (error) throw error;
      return data;
    },
  });

export const jobsQueryOptions = () =>
  queryOptions({
    queryKey: ["jobcare", "jobs"],
    queryFn: async (): Promise<JobRow[]> => {
      const { data, error } = await supabase
        .from("jobs")
        .select(
          "id, employer_id, title, category, job_type, location, min_salary, max_salary, openings, description, company, status, plan, activated_at, created_at, updated_at",
        )
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export const publicJobsQueryOptions = () =>
  queryOptions({
    queryKey: ["jobcare", "public-jobs"],
    queryFn: async (): Promise<PublicJobRow[]> => {
      const { data, error } = await supabase
        .from("public_jobs")
        .select("id, title, category, job_type, location, min_salary, max_salary, openings, description, company, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

export const applicationsQueryOptions = () =>
  queryOptions({
    queryKey: ["jobcare", "applications"],
    queryFn: async (): Promise<ApplicationRow[]> => {
      const { data, error } = await supabase.rpc("list_my_applications");
      if (error) throw error;
      return data;
    },
  });

export const applicationCountsQueryOptions = () =>
  queryOptions({
    queryKey: ["jobcare", "application-counts"],
    queryFn: async (): Promise<Record<string, number>> => {
      const { data, error } = await supabase.from("applications").select("job_id");
      if (error) throw error;
      return data.reduce<Record<string, number>>((counts, application) => {
        counts[application.job_id] = (counts[application.job_id] ?? 0) + 1;
        return counts;
      }, {});
    },
  });

export const candidateQueryOptions = (query: string) =>
  queryOptions({
    queryKey: ["jobcare", "candidates", query],
    queryFn: async (): Promise<CandidateRow[]> => {
      const { data, error } = await supabase.rpc("search_candidate_directory", {
        p_query: query,
      });
      if (error) throw error;
      return data;
    },
  });

export const invoicesQueryOptions = () =>
  queryOptions({
    queryKey: ["jobcare", "invoices"],
    queryFn: async (): Promise<InvoiceRow[]> => {
      const { data, error } = await supabase
        .from("invoices")
        .select("id, employer_id, payment_order_id, number, plan, amount, status, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export const unlocksQueryOptions = () =>
  queryOptions({
    queryKey: ["jobcare", "candidate-unlocks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("candidate_unlocks")
        .select("id, employer_id, candidate_id, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = error.message;
    if (typeof message === "string") return message;
  }
  return "Something went wrong. Please try again.";
}