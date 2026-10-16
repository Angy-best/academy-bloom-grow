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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      academy_job_config: {
        Row: {
          callback_secret: string
          callback_url: string
          id: number
        }
        Insert: {
          callback_secret: string
          callback_url: string
          id: number
        }
        Update: {
          callback_secret?: string
          callback_url?: string
          id?: number
        }
        Relationships: []
      }
      admin_login_attempts: {
        Row: {
          attempted_at: string
          id: number
        }
        Insert: {
          attempted_at?: string
          id?: never
        }
        Update: {
          attempted_at?: string
          id?: never
        }
        Relationships: []
      }
      assessment_sessions: {
        Row: {
          attempt_id: string | null
          certificate_row_id: string | null
          clock_updated_at: string
          deadline: string | null
          id: string
          interruption_count: number
          paused: boolean
          payment_id: string | null
          questions: Json
          quiz_id: string
          remaining_seconds: number | null
          saved_answers: number[]
          saved_texts: string[]
          started_at: string
          user_id: string
        }
        Insert: {
          attempt_id?: string | null
          certificate_row_id?: string | null
          clock_updated_at?: string
          deadline?: string | null
          id?: string
          interruption_count?: number
          paused?: boolean
          payment_id?: string | null
          questions: Json
          quiz_id: string
          remaining_seconds?: number | null
          saved_answers?: number[]
          saved_texts?: string[]
          started_at?: string
          user_id: string
        }
        Update: {
          attempt_id?: string | null
          certificate_row_id?: string | null
          clock_updated_at?: string
          deadline?: string | null
          id?: string
          interruption_count?: number
          paused?: boolean
          payment_id?: string | null
          questions?: Json
          quiz_id?: string
          remaining_seconds?: number | null
          saved_answers?: number[]
          saved_texts?: string[]
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_sessions_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "quiz_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_sessions_certificate_row_id_fkey"
            columns: ["certificate_row_id"]
            isOneToOne: false
            referencedRelation: "certificates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_sessions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      certificates: {
        Row: {
          available_at: string
          certificate_id: string
          certification: string
          exam_score: number | null
          holder_name: string
          id: string
          image_url: string | null
          issued_at: string
          legacy_certificate_id: string | null
          program_id: string
          status: string
          user_id: string
        }
        Insert: {
          available_at?: string
          certificate_id: string
          certification: string
          exam_score?: number | null
          holder_name: string
          id?: string
          image_url?: string | null
          issued_at?: string
          legacy_certificate_id?: string | null
          program_id: string
          status?: string
          user_id: string
        }
        Update: {
          available_at?: string
          certificate_id?: string
          certification?: string
          exam_score?: number | null
          holder_name?: string
          id?: string
          image_url?: string | null
          issued_at?: string
          legacy_certificate_id?: string | null
          program_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      course_lessons: {
        Row: {
          body: string | null
          content_type: string
          created_at: string
          file_name: string | null
          file_path: string | null
          id: string
          module_id: string
          sort_order: number
          title: string
        }
        Insert: {
          body?: string | null
          content_type?: string
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          id?: string
          module_id: string
          sort_order?: number
          title: string
        }
        Update: {
          body?: string | null
          content_type?: string
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          id?: string
          module_id?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      course_modules: {
        Row: {
          created_at: string
          id: string
          introduction: string | null
          program_id: string
          sort_order: number
          source_references: Json
          title: string
        }
        Insert: {
          created_at?: string
          id?: string
          introduction?: string | null
          program_id: string
          sort_order?: number
          source_references?: Json
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          introduction?: string | null
          program_id?: string
          sort_order?: number
          source_references?: Json
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_modules_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_jobs: {
        Row: {
          error_message: string | null
          id: string
          lease_until: string | null
          outline: Json | null
          program_id: string
          status: string
          step: number
          updated_at: string
        }
        Insert: {
          error_message?: string | null
          id?: string
          lease_until?: string | null
          outline?: Json | null
          program_id: string
          status?: string
          step?: number
          updated_at?: string
        }
        Update: {
          error_message?: string | null
          id?: string
          lease_until?: string | null
          outline?: Json | null
          program_id?: string
          status?: string
          step?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_jobs_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: true
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          enrolled_at: string
          id: string
          program_id: string
          progress: number
          status: string
          user_id: string
        }
        Insert: {
          enrolled_at?: string
          id?: string
          program_id: string
          progress?: number
          status?: string
          user_id: string
        }
        Update: {
          enrolled_at?: string
          id?: string
          program_id?: string
          progress?: number
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed_at: string
          lesson_id: string
          user_id: string
        }
        Insert: {
          completed_at?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      module_quiz_progress: {
        Row: {
          completed_at: string
          quiz_id: string
          score: number | null
          user_id: string
        }
        Insert: {
          completed_at?: string
          quiz_id: string
          score?: number | null
          user_id: string
        }
        Update: {
          completed_at?: string
          quiz_id?: string
          score?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "module_quiz_progress_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_quiz_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_settings: {
        Row: {
          id: boolean
          mode: string
          updated_at: string
        }
        Insert: {
          id?: boolean
          mode?: string
          updated_at?: string
        }
        Update: {
          id?: boolean
          mode?: string
          updated_at?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_ngn: number
          created_at: string
          currency: string
          id: string
          mode: string
          paid_at: string
          program_id: string
          provider: string
          provider_transaction_id: string | null
          status: string
          tx_ref: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          amount_ngn: number
          created_at?: string
          currency?: string
          id?: string
          mode?: string
          paid_at?: string
          program_id: string
          provider?: string
          provider_transaction_id?: string | null
          status?: string
          tx_ref?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_ngn?: number
          created_at?: string
          currency?: string
          id?: string
          mode?: string
          paid_at?: string
          program_id?: string
          provider?: string
          provider_transaction_id?: string | null
          status?: string
          tx_ref?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          country: string | null
          created_at: string
          email: string
          first_name: string
          id: string
          last_name: string
          phone: string | null
        }
        Insert: {
          country?: string | null
          created_at?: string
          email: string
          first_name: string
          id: string
          last_name: string
          phone?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          email?: string
          first_name?: string
          id?: string
          last_name?: string
          phone?: string | null
        }
        Relationships: []
      }
      programs: {
        Row: {
          catalog_section: string
          category: string
          certification_type: string
          deleted_at: string | null
          description: string
          designed_for: string | null
          distinction_deadline: string | null
          distinction_rewards: string[]
          distinction_score: number | null
          duration: string
          eligible_countries: string[]
          fee_ngn: number
          id: string
          lessons: number | null
          level: string
          modules: number | null
          participant_count: number
          participant_label: string
          pass_score: number | null
          payments_required: boolean
          published: boolean
          rating: number
          sort_order: number
          star_fill: number
          title: string
        }
        Insert: {
          catalog_section?: string
          category: string
          certification_type: string
          deleted_at?: string | null
          description: string
          designed_for?: string | null
          distinction_deadline?: string | null
          distinction_rewards?: string[]
          distinction_score?: number | null
          duration: string
          eligible_countries?: string[]
          fee_ngn?: number
          id?: string
          lessons?: number | null
          level?: string
          modules?: number | null
          participant_count?: number
          participant_label?: string
          pass_score?: number | null
          payments_required?: boolean
          published?: boolean
          rating?: number
          sort_order?: number
          star_fill?: number
          title: string
        }
        Update: {
          catalog_section?: string
          category?: string
          certification_type?: string
          deleted_at?: string | null
          description?: string
          designed_for?: string | null
          distinction_deadline?: string | null
          distinction_rewards?: string[]
          distinction_score?: number | null
          duration?: string
          eligible_countries?: string[]
          fee_ngn?: number
          id?: string
          lessons?: number | null
          level?: string
          modules?: number | null
          participant_count?: number
          participant_label?: string
          pass_score?: number | null
          payments_required?: boolean
          published?: boolean
          rating?: number
          sort_order?: number
          star_fill?: number
          title?: string
        }
        Relationships: []
      }
      quiz_attempts: {
        Row: {
          assessment_category: string | null
          attempt_number: number
          completed_at: string
          id: string
          passed: boolean
          payment_id: string | null
          professional_serial: number | null
          quiz_id: string
          result_available_at: string
          retry_at: string | null
          score: number
          score_exact: number | null
          user_id: string
        }
        Insert: {
          assessment_category?: string | null
          attempt_number?: number
          completed_at?: string
          id?: string
          passed: boolean
          payment_id?: string | null
          professional_serial?: number | null
          quiz_id: string
          result_available_at?: string
          retry_at?: string | null
          score: number
          score_exact?: number | null
          user_id: string
        }
        Update: {
          assessment_category?: string | null
          attempt_number?: number
          completed_at?: string
          id?: string
          passed?: boolean
          payment_id?: string | null
          professional_serial?: number | null
          quiz_id?: string
          result_available_at?: string
          retry_at?: string | null
          score?: number
          score_exact?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          accepted_answers: string[]
          correct_index: number
          correct_mask: number
          id: string
          options: string[]
          prompt: string
          qtype: string
          quiz_id: string
          sort_order: number
        }
        Insert: {
          accepted_answers?: string[]
          correct_index: number
          correct_mask?: number
          id?: string
          options: string[]
          prompt: string
          qtype?: string
          quiz_id: string
          sort_order?: number
        }
        Update: {
          accepted_answers?: string[]
          correct_index?: number
          correct_mask?: number
          id?: string
          options?: string[]
          prompt?: string
          qtype?: string
          quiz_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          created_at: string
          id: string
          kind: string
          module_id: string | null
          pass_mark: number
          program_id: string
          time_limit_minutes: number | null
          title: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          module_id?: string | null
          pass_mark?: number
          program_id: string
          time_limit_minutes?: number | null
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          module_id?: string | null
          pass_mark?: number
          program_id?: string
          time_limit_minutes?: number | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      academy_attempt_history: { Args: never; Returns: Json }
      academy_catalog_exam_details: {
        Args: never
        Returns: {
          program_id: string
          time_limit_minutes: number
        }[]
      }
      admin_set_attempt_score: {
        Args: { new_score: number; target_attempt: string }
        Returns: undefined
      }
      claim_curriculum_job: {
        Args: { target_program?: string }
        Returns: {
          error_message: string | null
          id: string
          lease_until: string | null
          outline: Json | null
          program_id: string
          status: string
          step: number
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "curriculum_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      complete_academy_lesson: {
        Args: { target_lesson: string }
        Returns: undefined
      }
      current_payment_mode: { Args: never; Returns: string }
      delete_learner_program_progress: {
        Args: { target_program: string }
        Returns: undefined
      }
      delete_unpublished_academy_course: {
        Args: { course_id: string }
        Returns: undefined
      }
      finalize_academy_assessment: {
        Args: {
          answer_texts: string[]
          answers: number[]
          target_session: string
          target_user: string
        }
        Returns: Json
      }
      new_free_certificate_id: { Args: never; Returns: string }
      normalize_answer: { Args: { t: string }; Returns: string }
      paper_layout_47: { Args: { questions: Json }; Returns: boolean }
      professional_certificate_acronym: {
        Args: { section: string; title: string }
        Returns: string
      }
      professional_certificate_id_for_attempt: {
        Args: { target_attempt: string }
        Returns: string
      }
      restart_free_course: {
        Args: { target_program: string }
        Returns: undefined
      }
      run_academy_curriculum_callback: { Args: never; Returns: undefined }
      save_academy_answers: {
        Args: {
          answer_values: number[]
          pause_session?: boolean
          report_interruption?: boolean
          target_session: string
          text_values?: string[]
        }
        Returns: Json
      }
      scaled_47_score: {
        Args: { earned: number; manual_raw?: number }
        Returns: number
      }
      schedule_academy_curriculum: {
        Args: { callback_secret: string }
        Returns: undefined
      }
      score_47_snapshot: {
        Args: {
          answers: number[]
          manual_raw?: number
          questions: Json
          texts: string[]
        }
        Returns: number
      }
      settle_flutterwave_payment: {
        Args: {
          outcome: string
          target_tx_ref: string
          transaction_id: string
          verified_amount: number
          verified_currency: string
        }
        Returns: string
      }
      start_academy_assessment: { Args: { target_quiz: string }; Returns: Json }
      store_curriculum_step: {
        Args: { expected_step: number; job_id: string; payload: Json }
        Returns: undefined
      }
      submit_academy_assessment: {
        Args: {
          answer_texts?: string[]
          answers: number[]
          target_session: string
        }
        Returns: Json
      }
      submit_expired_assessments_for: {
        Args: { target_user: string }
        Returns: number
      }
      sweep_expired_assessments: { Args: never; Returns: number }
      verify_academy_certificate: {
        Args: { lookup_id: string }
        Returns: {
          certificate_id: string
          certification: string
          holder_name: string
          image_url: string
          issued_at: string
          status: string
        }[]
      }
      verify_academy_certificate_details: {
        Args: { lookup_id: string }
        Returns: {
          certificate_id: string
          certification: string
          exam_score: number
          holder_name: string
          image_url: string
          issued_at: string
          status: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
