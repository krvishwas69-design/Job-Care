export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      application_rate_limit_windows: {
        Row: {
          client_hash: string
          request_count: number
          window_started_at: string
        }
        Insert: {
          client_hash: string
          request_count: number
          window_started_at: string
        }
        Update: {
          client_hash?: string
          request_count?: number
          window_started_at?: string
        }
        Relationships: []
      }
      applications: {
        Row: {
          applied_at: string
          candidate_id: string
          consent_at: string | null
          consent_version: string
          id: string
          job_id: string
          legacy_id: number | null
          status: string
        }
        Insert: {
          applied_at?: string
          candidate_id: string
          consent_at?: string | null
          consent_version?: string
          id?: string
          job_id: string
          legacy_id?: number | null
          status?: string
        }
        Update: {
          applied_at?: string
          candidate_id?: string
          consent_at?: string | null
          consent_version?: string
          id?: string
          job_id?: string
          legacy_id?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "public_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "public_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_unlocks: {
        Row: {
          candidate_id: string
          created_at: string
          employer_id: string
          id: string
          legacy_id: number | null
        }
        Insert: {
          candidate_id: string
          created_at?: string
          employer_id: string
          id?: string
          legacy_id?: number | null
        }
        Update: {
          candidate_id?: string
          created_at?: string
          employer_id?: string
          id?: string
          legacy_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_unlocks_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_unlocks_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "public_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_unlocks_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      candidates: {
        Row: {
          area: string
          available_in_database: boolean
          city: string
          created_at: string
          expected_salary: string
          experience: string
          id: string
          legacy_id: number | null
          name: string
          phone: string
          role: string
          skills: Json
        }
        Insert: {
          area?: string
          available_in_database?: boolean
          city?: string
          created_at?: string
          expected_salary?: string
          experience?: string
          id?: string
          legacy_id?: number | null
          name: string
          phone: string
          role?: string
          skills?: Json
        }
        Update: {
          area?: string
          available_in_database?: boolean
          city?: string
          created_at?: string
          expected_salary?: string
          experience?: string
          id?: string
          legacy_id?: number | null
          name?: string
          phone?: string
          role?: string
          skills?: Json
        }
        Relationships: []
      }
      invoices: {
        Row: {
          amount: number
          created_at: string
          employer_id: string
          id: string
          legacy_id: number | null
          number: string
          payment_order_id: string | null
          plan: string
          status: string
        }
        Insert: {
          amount: number
          created_at?: string
          employer_id: string
          id?: string
          legacy_id?: number | null
          number?: string
          payment_order_id?: string | null
          plan: string
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          employer_id?: string
          id?: string
          legacy_id?: number | null
          number?: string
          payment_order_id?: string | null
          plan?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_payment_order_id_fkey"
            columns: ["payment_order_id"]
            isOneToOne: false
            referencedRelation: "payment_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          activated_at: string | null
          category: string
          company: string
          created_at: string
          description: string
          employer_id: string
          id: string
          job_type: string
          legacy_id: number | null
          location: string
          max_salary: number
          min_salary: number
          openings: number
          plan: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          activated_at?: string | null
          category?: string
          company?: string
          created_at?: string
          description?: string
          employer_id: string
          id?: string
          job_type?: string
          legacy_id?: number | null
          location: string
          max_salary?: number
          min_salary?: number
          openings?: number
          plan?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          category?: string
          company?: string
          created_at?: string
          description?: string
          employer_id?: string
          id?: string
          job_type?: string
          legacy_id?: number | null
          location?: string
          max_salary?: number
          min_salary?: number
          openings?: number
          plan?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_orders: {
        Row: {
          amount_paise: number
          created_at: string
          employer_id: string
          id: string
          legacy_id: number | null
          order_id: string
          paid_at: string | null
          payment_id: string | null
          plan: string
          status: string
        }
        Insert: {
          amount_paise: number
          created_at?: string
          employer_id: string
          id?: string
          legacy_id?: number | null
          order_id: string
          paid_at?: string | null
          payment_id?: string | null
          plan: string
          status?: string
        }
        Update: {
          amount_paise?: number
          created_at?: string
          employer_id?: string
          id?: string
          legacy_id?: number | null
          order_id?: string
          paid_at?: string | null
          payment_id?: string | null
          plan?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_orders_employer_id_fkey"
            columns: ["employer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active_slots: number
          company: string
          created_at: string
          db_credits: number
          email: string
          full_name: string
          id: string
          job_credits: number
          legacy_user_id: number | null
          phone: string
          unlimited_until: string | null
          updated_at: string
        }
        Insert: {
          active_slots?: number
          company?: string
          created_at?: string
          db_credits?: number
          email?: string
          full_name?: string
          id: string
          job_credits?: number
          legacy_user_id?: number | null
          phone?: string
          unlimited_until?: string | null
          updated_at?: string
        }
        Update: {
          active_slots?: number
          company?: string
          created_at?: string
          db_credits?: number
          email?: string
          full_name?: string
          id?: string
          job_credits?: number
          legacy_user_id?: number | null
          phone?: string
          unlimited_until?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_candidates: {
        Row: {
          area: string | null
          city: string | null
          created_at: string | null
          expected_salary: string | null
          experience: string | null
          id: string | null
          name: string | null
          role: string | null
          skills: Json | null
        }
        Insert: {
          area?: string | null
          city?: string | null
          created_at?: string | null
          expected_salary?: string | null
          experience?: string | null
          id?: string | null
          name?: string | null
          role?: string | null
          skills?: Json | null
        }
        Update: {
          area?: string | null
          city?: string | null
          created_at?: string | null
          expected_salary?: string | null
          experience?: string | null
          id?: string | null
          name?: string | null
          role?: string | null
          skills?: Json | null
        }
        Relationships: []
      }
      public_jobs: {
        Row: {
          category: string | null
          company: string | null
          created_at: string | null
          description: string | null
          id: string | null
          job_type: string | null
          location: string | null
          max_salary: number | null
          min_salary: number | null
          openings: number | null
          title: string | null
        }
        Insert: {
          category?: string | null
          company?: string | null
          created_at?: string | null
          description?: string | null
          id?: string | null
          job_type?: string | null
          location?: string | null
          max_salary?: number | null
          min_salary?: number | null
          openings?: number | null
          title?: string | null
        }
        Update: {
          category?: string | null
          company?: string | null
          created_at?: string | null
          description?: string | null
          id?: string | null
          job_type?: string | null
          location?: string | null
          max_salary?: number | null
          min_salary?: number | null
          openings?: number | null
          title?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      activate_my_job: {
        Args: { p_job_id: string; p_plan: string }
        Returns: Json
      }
      admin_set_job_status: {
        Args: { p_job_id: string; p_status: string }
        Returns: boolean
      }
      admin_set_user_role: {
        Args: {
          p_granted: boolean
          p_role: Database["public"]["Enums"]["app_role"]
          p_user_id: string
        }
        Returns: boolean
      }
      admin_update_employer_credits: {
        Args: {
          p_active_slots: number
          p_db_credits: number
          p_job_credits: number
          p_unlimited_until: string
          p_user_id: string
        }
        Returns: boolean
      }
      admin_update_employer_credits_with_expiry: {
        Args: {
          p_active_slots: number
          p_db_credits: number
          p_job_credits: number
          p_unlimited_until: string
          p_user_id: string
        }
        Returns: boolean
      }
      check_public_job_application_limit: {
        Args: { p_client_hash: string; p_max_requests: number }
        Returns: boolean
      }
      close_my_job: { Args: { p_job_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      list_admin_applications: {
        Args: never
        Returns: {
          applied_at: string
          candidate_id: string
          candidate_name: string
          candidate_phone: string
          candidate_role: string
          consent_at: string
          consent_version: string
          id: string
          job_id: string
          job_title: string
          legacy_id: number
          status: string
        }[]
      }
      list_admin_candidates: {
        Args: never
        Returns: {
          area: string
          available_in_database: boolean
          city: string
          created_at: string
          expected_salary: string
          experience: string
          id: string
          legacy_id: number
          name: string
          phone: string
          role: string
          skills: Json
        }[]
      }
      list_my_applications: {
        Args: never
        Returns: {
          applied_at: string
          candidate_name: string
          candidate_phone: string
          candidate_role: string
          id: string
          job_id: string
          job_title: string
          status: string
        }[]
      }
      search_candidate_directory: {
        Args: { p_query?: string }
        Returns: {
          area: string
          city: string
          created_at: string
          expected_salary: string
          experience: string
          id: string
          name: string
          role: string
          skills: Json
        }[]
      }
      submit_job_application: {
        Args: {
          p_area?: string
          p_city?: string
          p_consent?: boolean
          p_experience?: string
          p_job_id: string
          p_name: string
          p_phone: string
          p_role?: string
          p_skills?: string[]
        }
        Returns: Json
      }
      submit_public_job_application: {
        Args: {
          p_area?: string
          p_city?: string
          p_client_hash: string
          p_consent?: boolean
          p_experience?: string
          p_job_id: string
          p_max_requests: number
          p_name: string
          p_phone: string
          p_role?: string
          p_skills?: string[]
        }
        Returns: Json
      }
      unlock_candidate_contact: {
        Args: { p_candidate_id: string }
        Returns: Json
      }
      update_my_application_status: {
        Args: { p_application_id: string; p_status: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
