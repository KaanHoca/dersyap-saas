/**
 * Supabase şemasından otomatik üretilmiştir. ELLE DÜZENLEMEYİN.
 * Yeniden üretmek: pnpm db:types (CLI) ya da Supabase MCP generate_typescript_types.
 */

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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          audience: string
          body: string
          channel: string
          class_group_id: string | null
          created_at: string
          created_by: string | null
          id: string
          recipient_count: number
          tenant_id: string
          title: string
        }
        Insert: {
          audience?: string
          body: string
          channel: string
          class_group_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          recipient_count?: number
          tenant_id: string
          title: string
        }
        Update: {
          audience?: string
          body?: string
          channel?: string
          class_group_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          recipient_count?: number
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_class_group_id_fkey"
            columns: ["class_group_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "class_groups"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "announcements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          assigned_date: string
          branch_id: string | null
          class_group_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          due_date: string | null
          id: string
          subject_id: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_date?: string
          branch_id?: string | null
          class_group_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          subject_id?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_date?: string
          branch_id?: string | null
          class_group_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          subject_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "assignments_class_group_id_fkey"
            columns: ["class_group_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "class_groups"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "assignments_subject_id_fkey"
            columns: ["subject_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          arrived_at: string | null
          id: string
          minutes_late: number | null
          note: string | null
          recorded_at: string
          recorded_by: string | null
          session_id: string
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          arrived_at?: string | null
          id?: string
          minutes_late?: number | null
          note?: string | null
          recorded_at?: string
          recorded_by?: string | null
          session_id: string
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          arrived_at?: string | null
          id?: string
          minutes_late?: number | null
          note?: string | null
          recorded_at?: string
          recorded_by?: string | null
          session_id?: string
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_session_id_fkey"
            columns: ["session_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "attendance_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          changes: Json | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: unknown
          tenant_id: string | null
          user_agent: string | null
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          changes?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: unknown
          tenant_id?: string | null
          user_agent?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          changes?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: unknown
          tenant_id?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      branches: {
        Row: {
          address: string | null
          city: string | null
          code: string | null
          created_at: string
          deleted_at: string | null
          district: string | null
          id: string
          is_active: boolean
          name: string
          phone: string | null
          settings: Json
          tenant_id: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          city?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          district?: string | null
          id?: string
          is_active?: boolean
          name: string
          phone?: string | null
          settings?: Json
          tenant_id: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          city?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          district?: string | null
          id?: string
          is_active?: boolean
          name?: string
          phone?: string | null
          settings?: Json
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "branches_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      class_group_teachers: {
        Row: {
          class_group_id: string
          created_at: string
          role: string
          staff_id: string
          tenant_id: string
        }
        Insert: {
          class_group_id: string
          created_at?: string
          role?: string
          staff_id: string
          tenant_id: string
        }
        Update: {
          class_group_id?: string
          created_at?: string
          role?: string
          staff_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_group_teachers_class_group_id_fkey"
            columns: ["class_group_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "class_groups"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "class_group_teachers_staff_id_fkey"
            columns: ["staff_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "class_group_teachers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      class_groups: {
        Row: {
          branch_id: string | null
          capacity: number | null
          classroom_id: string | null
          code: string | null
          course_id: string
          created_at: string
          custom_fields: Json
          deleted_at: string | null
          end_date: string | null
          group_type: string
          id: string
          lesson_fee: number | null
          name: string
          notes: string | null
          primary_teacher_id: string | null
          start_date: string | null
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          capacity?: number | null
          classroom_id?: string | null
          code?: string | null
          course_id: string
          created_at?: string
          custom_fields?: Json
          deleted_at?: string | null
          end_date?: string | null
          group_type?: string
          id?: string
          lesson_fee?: number | null
          name: string
          notes?: string | null
          primary_teacher_id?: string | null
          start_date?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          capacity?: number | null
          classroom_id?: string | null
          code?: string | null
          course_id?: string
          created_at?: string
          custom_fields?: Json
          deleted_at?: string | null
          end_date?: string | null
          group_type?: string
          id?: string
          lesson_fee?: number | null
          name?: string
          notes?: string | null
          primary_teacher_id?: string | null
          start_date?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_groups_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "class_groups_classroom_id_fkey"
            columns: ["classroom_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "class_groups_course_id_fkey"
            columns: ["course_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "class_groups_primary_teacher_id_fkey"
            columns: ["primary_teacher_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "class_groups_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      classrooms: {
        Row: {
          branch_id: string | null
          capacity: number | null
          created_at: string
          equipment: Json
          id: string
          is_active: boolean
          name: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          capacity?: number | null
          created_at?: string
          equipment?: Json
          id?: string
          is_active?: boolean
          name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          capacity?: number | null
          created_at?: string
          equipment?: Json
          id?: string
          is_active?: boolean
          name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classrooms_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "classrooms_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          code: string | null
          created_at: string
          custom_fields: Json
          default_fee: number | null
          description: string | null
          duration_weeks: number | null
          id: string
          is_active: boolean
          level: string | null
          name: string
          session_minutes: number
          subject_id: string | null
          tenant_id: string
          total_sessions: number | null
          updated_at: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          custom_fields?: Json
          default_fee?: number | null
          description?: string | null
          duration_weeks?: number | null
          id?: string
          is_active?: boolean
          level?: string | null
          name: string
          session_minutes?: number
          subject_id?: string | null
          tenant_id: string
          total_sessions?: number | null
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          custom_fields?: Json
          default_fee?: number | null
          description?: string | null
          duration_weeks?: number | null
          id?: string
          is_active?: boolean
          level?: string | null
          name?: string
          session_minutes?: number
          subject_id?: string | null
          tenant_id?: string
          total_sessions?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_subject_id_fkey"
            columns: ["subject_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "courses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_field_definitions: {
        Row: {
          created_at: string
          entity_type: string
          field_key: string
          field_type: string
          help_text: string | null
          id: string
          is_active: boolean
          is_required: boolean
          label: string
          options: Json
          sort_order: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          entity_type: string
          field_key: string
          field_type?: string
          help_text?: string | null
          id?: string
          is_active?: boolean
          is_required?: boolean
          label: string
          options?: Json
          sort_order?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          entity_type?: string
          field_key?: string
          field_type?: string
          help_text?: string | null
          id?: string
          is_active?: boolean
          is_required?: boolean
          label?: string
          options?: Json
          sort_order?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_field_definitions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          class_group_id: string
          created_at: string
          created_by: string | null
          enrolled_at: string
          frozen_from: string | null
          frozen_until: string | null
          id: string
          leave_reason: string | null
          left_at: string | null
          notes: string | null
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          class_group_id: string
          created_at?: string
          created_by?: string | null
          enrolled_at?: string
          frozen_from?: string | null
          frozen_until?: string | null
          id?: string
          leave_reason?: string | null
          left_at?: string | null
          notes?: string | null
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          class_group_id?: string
          created_at?: string
          created_by?: string | null
          enrolled_at?: string
          frozen_from?: string | null
          frozen_until?: string | null
          id?: string
          leave_reason?: string | null
          left_at?: string | null
          notes?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_class_group_id_fkey"
            columns: ["class_group_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "class_groups"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "enrollments_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "enrollments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      event_performers: {
        Row: {
          accompanist: string | null
          created_at: string
          event_id: string
          id: string
          notes: string | null
          piece_id: string | null
          piece_title: string | null
          sort_order: number
          student_id: string
          tenant_id: string
        }
        Insert: {
          accompanist?: string | null
          created_at?: string
          event_id: string
          id?: string
          notes?: string | null
          piece_id?: string | null
          piece_title?: string | null
          sort_order?: number
          student_id: string
          tenant_id: string
        }
        Update: {
          accompanist?: string | null
          created_at?: string
          event_id?: string
          id?: string
          notes?: string | null
          piece_id?: string | null
          piece_title?: string | null
          sort_order?: number
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_performers_event_id_fkey"
            columns: ["event_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "event_performers_piece_id_fkey"
            columns: ["piece_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "repertoire_pieces"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "event_performers_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "event_performers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          branch_id: string | null
          classroom_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          ends_at: string | null
          event_type: string
          id: string
          location: string | null
          starts_at: string
          status: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          classroom_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          ends_at?: string | null
          event_type?: string
          id?: string
          location?: string | null
          starts_at: string
          status?: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          classroom_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          ends_at?: string | null
          event_type?: string
          id?: string
          location?: string | null
          starts_at?: string
          status?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "events_classroom_id_fkey"
            columns: ["classroom_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_results: {
        Row: {
          blank: number
          correct: number
          created_at: string
          exam_id: string
          id: string
          net: number
          notes: string | null
          score: number | null
          student_id: string
          tenant_id: string
          updated_at: string
          wrong: number
        }
        Insert: {
          blank?: number
          correct?: number
          created_at?: string
          exam_id: string
          id?: string
          net?: number
          notes?: string | null
          score?: number | null
          student_id: string
          tenant_id: string
          updated_at?: string
          wrong?: number
        }
        Update: {
          blank?: number
          correct?: number
          created_at?: string
          exam_id?: string
          id?: string
          net?: number
          notes?: string | null
          score?: number | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
          wrong?: number
        }
        Relationships: [
          {
            foreignKeyName: "exam_results_exam_id_fkey"
            columns: ["exam_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "exam_results_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "exam_results_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          branch_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          exam_date: string
          exam_type: string
          id: string
          name: string
          tenant_id: string
          total_questions: number | null
          updated_at: string
          wrong_penalty: number
        }
        Insert: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          exam_date?: string
          exam_type?: string
          id?: string
          name: string
          tenant_id: string
          total_questions?: number | null
          updated_at?: string
          wrong_penalty?: number
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          exam_date?: string
          exam_type?: string
          id?: string
          name?: string
          tenant_id?: string
          total_questions?: number | null
          updated_at?: string
          wrong_penalty?: number
        }
        Relationships: [
          {
            foreignKeyName: "exams_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "exams_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          branch_id: string | null
          category: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          spent_at: string
          tenant_id: string
        }
        Insert: {
          amount: number
          branch_id?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          spent_at?: string
          tenant_id: string
        }
        Update: {
          amount?: number
          branch_id?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          spent_at?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "expenses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_contracts: {
        Row: {
          class_group_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          discount_amount: number
          gross_amount: number
          guardian_id: string | null
          id: string
          installment_count: number
          net_amount: number
          notes: string | null
          status: string
          student_id: string
          tenant_id: string
          title: string | null
          updated_at: string
        }
        Insert: {
          class_group_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          discount_amount?: number
          gross_amount: number
          guardian_id?: string | null
          id?: string
          installment_count?: number
          net_amount: number
          notes?: string | null
          status?: string
          student_id: string
          tenant_id: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          class_group_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          discount_amount?: number
          gross_amount?: number
          guardian_id?: string | null
          id?: string
          installment_count?: number
          net_amount?: number
          notes?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_contracts_class_group_id_fkey"
            columns: ["class_group_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "class_groups"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "fee_contracts_guardian_id_fkey"
            columns: ["guardian_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "fee_contracts_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "fee_contracts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      guardians: {
        Row: {
          address: string | null
          billing_title: string | null
          city: string | null
          created_at: string
          custom_fields: Json
          deleted_at: string | null
          district: string | null
          email: string | null
          first_name: string
          full_name: string | null
          id: string
          last_name: string
          national_id: string | null
          notes: string | null
          occupation: string | null
          phone: string | null
          phone_alt: string | null
          portal_user_id: string | null
          tax_number: string | null
          tax_office: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          billing_title?: string | null
          city?: string | null
          created_at?: string
          custom_fields?: Json
          deleted_at?: string | null
          district?: string | null
          email?: string | null
          first_name: string
          full_name?: string | null
          id?: string
          last_name: string
          national_id?: string | null
          notes?: string | null
          occupation?: string | null
          phone?: string | null
          phone_alt?: string | null
          portal_user_id?: string | null
          tax_number?: string | null
          tax_office?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          billing_title?: string | null
          city?: string | null
          created_at?: string
          custom_fields?: Json
          deleted_at?: string | null
          district?: string | null
          email?: string | null
          first_name?: string
          full_name?: string | null
          id?: string
          last_name?: string
          national_id?: string | null
          notes?: string | null
          occupation?: string | null
          phone?: string | null
          phone_alt?: string | null
          portal_user_id?: string | null
          tax_number?: string | null
          tax_office?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guardians_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      guidance_sessions: {
        Row: {
          branch_id: string | null
          counselor_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          notes: string | null
          session_date: string
          session_type: string
          student_id: string
          tenant_id: string
          topic: string | null
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          counselor_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          notes?: string | null
          session_date?: string
          session_type?: string
          student_id: string
          tenant_id: string
          topic?: string | null
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          counselor_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          notes?: string | null
          session_date?: string
          session_type?: string
          student_id?: string
          tenant_id?: string
          topic?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guidance_sessions_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "guidance_sessions_counselor_id_fkey"
            columns: ["counselor_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "guidance_sessions_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "guidance_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      holiday_opt_outs: {
        Row: {
          created_at: string
          holiday_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          holiday_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          holiday_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "holiday_opt_outs_holiday_id_fkey"
            columns: ["holiday_id"]
            isOneToOne: false
            referencedRelation: "holidays"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "holiday_opt_outs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      holidays: {
        Row: {
          blocks_sessions: boolean
          created_at: string
          holiday_date: string
          id: string
          is_recurring: boolean
          name: string
          tenant_id: string | null
        }
        Insert: {
          blocks_sessions?: boolean
          created_at?: string
          holiday_date: string
          id?: string
          is_recurring?: boolean
          name: string
          tenant_id?: string | null
        }
        Update: {
          blocks_sessions?: boolean
          created_at?: string
          holiday_date?: string
          id?: string
          is_recurring?: boolean
          name?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "holidays_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      installments: {
        Row: {
          amount: number
          contract_id: string
          created_at: string
          due_date: string
          id: string
          paid_amount: number
          sequence: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          contract_id: string
          created_at?: string
          due_date: string
          id?: string
          paid_amount?: number
          sequence: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          contract_id?: string
          created_at?: string
          due_date?: string
          id?: string
          paid_amount?: number
          sequence?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "installments_contract_id_fkey"
            columns: ["contract_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "fee_contracts"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "installments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      instrument_rentals: {
        Row: {
          contract_id: string | null
          created_at: string
          created_by: string | null
          deposit_amount: number | null
          deposit_returned: boolean
          due_on: string | null
          id: string
          instrument_id: string
          monthly_fee: number | null
          notes: string | null
          returned_on: string | null
          starts_on: string
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          deposit_amount?: number | null
          deposit_returned?: boolean
          due_on?: string | null
          id?: string
          instrument_id: string
          monthly_fee?: number | null
          notes?: string | null
          returned_on?: string | null
          starts_on?: string
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          deposit_amount?: number | null
          deposit_returned?: boolean
          due_on?: string | null
          id?: string
          instrument_id?: string
          monthly_fee?: number | null
          notes?: string | null
          returned_on?: string | null
          starts_on?: string
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "instrument_rentals_contract_id_fkey"
            columns: ["contract_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "fee_contracts"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "instrument_rentals_instrument_id_fkey"
            columns: ["instrument_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "instruments"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "instrument_rentals_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "instrument_rentals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      instruments: {
        Row: {
          branch_id: string | null
          brand: string | null
          condition: string
          created_at: string
          deposit_amount: number | null
          id: string
          is_active: boolean
          monthly_fee: number | null
          name: string
          notes: string | null
          serial_no: string | null
          subject_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          brand?: string | null
          condition?: string
          created_at?: string
          deposit_amount?: number | null
          id?: string
          is_active?: boolean
          monthly_fee?: number | null
          name: string
          notes?: string | null
          serial_no?: string | null
          subject_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          brand?: string | null
          condition?: string
          created_at?: string
          deposit_amount?: number | null
          id?: string
          is_active?: boolean
          monthly_fee?: number | null
          name?: string
          notes?: string | null
          serial_no?: string | null
          subject_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "instruments_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "instruments_subject_id_fkey"
            columns: ["subject_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "instruments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          branch_id: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          revoked_at: string | null
          role_ids: string[]
          tenant_id: string
          staff_id: string | null
          token_hash: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          branch_id?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invited_by?: string | null
          revoked_at?: string | null
          role_ids?: string[]
          tenant_id: string
          staff_id?: string | null
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          branch_id?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          revoked_at?: string | null
          role_ids?: string[]
          tenant_id?: string
          staff_id?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          assigned_to: string | null
          branch_id: string | null
          converted_student_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          email: string | null
          full_name: string
          id: string
          interested_program: string | null
          next_action_at: string | null
          notes: string | null
          phone: string | null
          source: string | null
          status: string
          tenant_id: string
          trial_session_id: string | null
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          branch_id?: string | null
          converted_student_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string | null
          full_name: string
          id?: string
          interested_program?: string | null
          next_action_at?: string | null
          notes?: string | null
          phone?: string | null
          source?: string | null
          status?: string
          tenant_id: string
          trial_session_id?: string | null
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          branch_id?: string | null
          converted_student_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string | null
          full_name?: string
          id?: string
          interested_program?: string | null
          next_action_at?: string | null
          notes?: string | null
          phone?: string | null
          source?: string | null
          status?: string
          tenant_id?: string
          trial_session_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_assigned_to_fkey"
            columns: ["assigned_to", "tenant_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "leads_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "leads_converted_student_id_fkey"
            columns: ["converted_student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "leads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_trial_session_id_fkey"
            columns: ["trial_session_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      lesson_charges: {
        Row: {
          amount: number | null
          class_group_id: string
          contract_id: string | null
          created_at: string
          id: string
          reason: string
          session_id: string
          student_id: string
          tenant_id: string
        }
        Insert: {
          amount?: number | null
          class_group_id: string
          contract_id?: string | null
          created_at?: string
          id?: string
          reason: string
          session_id: string
          student_id: string
          tenant_id: string
        }
        Update: {
          amount?: number | null
          class_group_id?: string
          contract_id?: string | null
          created_at?: string
          id?: string
          reason?: string
          session_id?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_charges_class_group_id_same_tenant_fk"
            columns: ["class_group_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "class_groups"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "lesson_charges_contract_id_fkey"
            columns: ["contract_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "fee_contracts"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "lesson_charges_session_id_fkey"
            columns: ["session_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "lesson_charges_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "lesson_charges_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      library_books: {
        Row: {
          author: string | null
          branch_id: string | null
          category: string | null
          created_at: string
          deleted_at: string | null
          id: string
          isbn: string | null
          notes: string | null
          tenant_id: string
          title: string
          total_copies: number
          updated_at: string
        }
        Insert: {
          author?: string | null
          branch_id?: string | null
          category?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          isbn?: string | null
          notes?: string | null
          tenant_id: string
          title: string
          total_copies?: number
          updated_at?: string
        }
        Update: {
          author?: string | null
          branch_id?: string | null
          category?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          isbn?: string | null
          notes?: string | null
          tenant_id?: string
          title?: string
          total_copies?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_books_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "library_books_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      library_loans: {
        Row: {
          book_id: string
          created_at: string
          due_at: string | null
          id: string
          loaned_at: string
          notes: string | null
          returned_at: string | null
          status: string
          student_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          book_id: string
          created_at?: string
          due_at?: string | null
          id?: string
          loaned_at?: string
          notes?: string | null
          returned_at?: string | null
          status?: string
          student_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          book_id?: string
          created_at?: string
          due_at?: string | null
          id?: string
          loaned_at?: string
          notes?: string | null
          returned_at?: string | null
          status?: string
          student_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_loans_book_id_fkey"
            columns: ["book_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "library_loans_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "library_loans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_roles: {
        Row: {
          created_at: string
          membership_id: string
          role_id: string
        }
        Insert: {
          created_at?: string
          membership_id: string
          role_id: string
        }
        Update: {
          created_at?: string
          membership_id?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_roles_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_roles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          branch_id: string | null
          created_at: string
          id: string
          joined_at: string
          member_type: string
          status: string
          tenant_id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          branch_id?: string | null
          created_at?: string
          id?: string
          joined_at?: string
          member_type?: string
          status?: string
          tenant_id: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          id?: string
          joined_at?: string
          member_type?: string
          status?: string
          tenant_id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "memberships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          body: string
          created_at: string
          event_code: string | null
          id: string
          is_active: boolean
          name: string
          subject: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          body: string
          created_at?: string
          event_code?: string | null
          id?: string
          is_active?: boolean
          name: string
          subject?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          event_code?: string | null
          id?: string
          is_active?: boolean
          name?: string
          subject?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          announcement_id: string | null
          attempts: number
          body: string
          channel: string
          created_at: string
          created_by: string | null
          dedupe_key: string | null
          event_code: string | null
          guardian_id: string | null
          id: string
          last_error: string | null
          provider_ref: string | null
          recipient_email: string | null
          recipient_name: string | null
          recipient_phone: string | null
          send_after: string
          sent_at: string | null
          session_id: string | null
          status: string
          student_id: string | null
          subject: string | null
          tenant_id: string
        }
        Insert: {
          announcement_id?: string | null
          attempts?: number
          body: string
          channel: string
          created_at?: string
          created_by?: string | null
          dedupe_key?: string | null
          event_code?: string | null
          guardian_id?: string | null
          id?: string
          last_error?: string | null
          provider_ref?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          send_after?: string
          sent_at?: string | null
          session_id?: string | null
          status?: string
          student_id?: string | null
          subject?: string | null
          tenant_id: string
        }
        Update: {
          announcement_id?: string | null
          attempts?: number
          body?: string
          channel?: string
          created_at?: string
          created_by?: string | null
          dedupe_key?: string | null
          event_code?: string | null
          guardian_id?: string | null
          id?: string
          last_error?: string | null
          provider_ref?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          send_after?: string
          sent_at?: string | null
          session_id?: string | null
          status?: string
          student_id?: string | null
          subject?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_announcement_id_fkey"
            columns: ["announcement_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "messages_guardian_id_fkey"
            columns: ["guardian_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "messages_session_id_fkey"
            columns: ["session_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "messages_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mock_exam_results: {
        Row: {
          blank: number
          correct: number
          created_at: string
          id: string
          mock_exam_id: string
          net: number
          notes: string | null
          score: number | null
          student_id: string
          subject_nets: Json | null
          tenant_id: string
          updated_at: string
          wrong: number
        }
        Insert: {
          blank?: number
          correct?: number
          created_at?: string
          id?: string
          mock_exam_id: string
          net?: number
          notes?: string | null
          score?: number | null
          student_id: string
          subject_nets?: Json | null
          tenant_id: string
          updated_at?: string
          wrong?: number
        }
        Update: {
          blank?: number
          correct?: number
          created_at?: string
          id?: string
          mock_exam_id?: string
          net?: number
          notes?: string | null
          score?: number | null
          student_id?: string
          subject_nets?: Json | null
          tenant_id?: string
          updated_at?: string
          wrong?: number
        }
        Relationships: [
          {
            foreignKeyName: "mock_exam_results_mock_exam_id_fkey"
            columns: ["mock_exam_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "mock_exams"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "mock_exam_results_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "mock_exam_results_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mock_exams: {
        Row: {
          branch_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          exam_date: string
          exam_type: string
          id: string
          name: string
          tenant_id: string
          total_questions: number | null
          updated_at: string
          wrong_penalty: number
        }
        Insert: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          exam_date?: string
          exam_type?: string
          id?: string
          name: string
          tenant_id: string
          total_questions?: number | null
          updated_at?: string
          wrong_penalty?: number
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          exam_date?: string
          exam_type?: string
          id?: string
          name?: string
          tenant_id?: string
          total_questions?: number | null
          updated_at?: string
          wrong_penalty?: number
        }
        Relationships: [
          {
            foreignKeyName: "mock_exams_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "mock_exams_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      module_features: {
        Row: {
          default_enabled: boolean
          depends_on: string[]
          description: string | null
          is_active: boolean
          key: string
          min_plan: string | null
          module_code: string
          name: string
          requires_modules: string[]
          sort_order: number
        }
        Insert: {
          default_enabled?: boolean
          depends_on?: string[]
          description?: string | null
          is_active?: boolean
          key: string
          min_plan?: string | null
          module_code: string
          name: string
          requires_modules?: string[]
          sort_order?: number
        }
        Update: {
          default_enabled?: boolean
          depends_on?: string[]
          description?: string | null
          is_active?: boolean
          key?: string
          min_plan?: string | null
          module_code?: string
          name?: string
          requires_modules?: string[]
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "module_features_min_plan_fkey"
            columns: ["min_plan"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "module_features_module_code_fkey"
            columns: ["module_code"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["code"]
          },
        ]
      }
      modules: {
        Row: {
          base_route: string | null
          category: string
          code: string
          created_at: string
          depends_on: string[]
          description: string | null
          icon: string | null
          is_active: boolean
          is_addon: boolean
          is_core: boolean
          monthly_price: number
          name: string
          sort_order: number
        }
        Insert: {
          base_route?: string | null
          category?: string
          code: string
          created_at?: string
          depends_on?: string[]
          description?: string | null
          icon?: string | null
          is_active?: boolean
          is_addon?: boolean
          is_core?: boolean
          monthly_price?: number
          name: string
          sort_order?: number
        }
        Update: {
          base_route?: string | null
          category?: string
          code?: string
          created_at?: string
          depends_on?: string[]
          description?: string | null
          icon?: string | null
          is_active?: boolean
          is_addon?: boolean
          is_core?: boolean
          monthly_price?: number
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      music_exam_candidates: {
        Row: {
          created_at: string
          exam_id: string
          id: string
          note: string | null
          result: string
          section_scores: Json
          student_id: string
          tenant_id: string
          total_score: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          exam_id: string
          id?: string
          note?: string | null
          result?: string
          section_scores?: Json
          student_id: string
          tenant_id: string
          total_score?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          exam_id?: string
          id?: string
          note?: string | null
          result?: string
          section_scores?: Json
          student_id?: string
          tenant_id?: string
          total_score?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_exam_candidates_exam_id_fkey"
            columns: ["exam_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "music_exams"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "music_exam_candidates_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "music_exam_candidates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      music_exams: {
        Row: {
          created_at: string
          deleted_at: string | null
          exam_board: string
          exam_date: string
          id: string
          level_id: string | null
          location: string | null
          max_score: number
          name: string
          notes: string | null
          sections: Json
          subject_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          exam_board?: string
          exam_date?: string
          id?: string
          level_id?: string | null
          location?: string | null
          max_score?: number
          name: string
          notes?: string | null
          sections?: Json
          subject_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          exam_board?: string
          exam_date?: string
          id?: string
          level_id?: string | null
          location?: string | null
          max_score?: number
          name?: string
          notes?: string | null
          sections?: Json
          subject_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_exams_level_id_fkey"
            columns: ["level_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "music_levels"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "music_exams_subject_id_fkey"
            columns: ["subject_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "music_exams_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      music_levels: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          scale_name: string
          sort_order: number
          subject_id: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          scale_name?: string
          sort_order?: number
          subject_id?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          scale_name?: string
          sort_order?: number
          subject_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "music_levels_subject_id_fkey"
            columns: ["subject_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "music_levels_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          code: string | null
          id: string
          kind: string
          line_total: number
          name: string
          order_id: string
          quantity: number
          tenant_id: string
          unit_price: number
        }
        Insert: {
          code?: string | null
          id?: string
          kind: string
          line_total?: number
          name: string
          order_id: string
          quantity?: number
          tenant_id: string
          unit_price?: number
        }
        Update: {
          code?: string | null
          id?: string
          kind?: string
          line_total?: number
          name?: string
          order_id?: string
          quantity?: number
          tenant_id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "order_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          billing: Json
          billing_cycle: string
          created_at: string
          created_by: string | null
          currency: string
          id: string
          order_no: string
          paid_at: string | null
          plan_code: string | null
          status: string
          subtotal: number
          tax_amount: number
          tax_rate: number
          tenant_id: string
          total: number
        }
        Insert: {
          billing?: Json
          billing_cycle?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          order_no: string
          paid_at?: string | null
          plan_code?: string | null
          status?: string
          subtotal?: number
          tax_amount?: number
          tax_rate?: number
          tenant_id: string
          total?: number
        }
        Update: {
          billing?: Json
          billing_cycle?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          order_no?: string
          paid_at?: string | null
          plan_code?: string | null
          status?: string
          subtotal?: number
          tax_amount?: number
          tax_rate?: number
          tenant_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "orders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      package_templates: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          lesson_count: number
          name: string
          price: number
          session_minutes: number | null
          subject_id: string | null
          tenant_id: string
          updated_at: string
          validity_days: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          lesson_count: number
          name: string
          price?: number
          session_minutes?: number | null
          subject_id?: string | null
          tenant_id: string
          updated_at?: string
          validity_days?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          lesson_count?: number
          name?: string
          price?: number
          session_minutes?: number | null
          subject_id?: string | null
          tenant_id?: string
          updated_at?: string
          validity_days?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "package_templates_subject_id_fkey"
            columns: ["subject_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "package_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      package_usages: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          quantity: number
          reason: string
          session_id: string | null
          student_id: string
          student_package_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          quantity?: number
          reason: string
          session_id?: string | null
          student_id: string
          student_package_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          quantity?: number
          reason?: string
          session_id?: string | null
          student_id?: string
          student_package_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "package_usages_session_id_fkey"
            columns: ["session_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "package_usages_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "package_usages_student_package_id_fkey"
            columns: ["student_package_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "student_packages"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "package_usages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          class_group_id: string | null
          contract_id: string | null
          created_at: string
          created_by: string | null
          id: string
          installment_id: string | null
          lesson_count: number | null
          method: string
          notes: string | null
          paid_at: string
          reference: string | null
          student_id: string | null
          tenant_id: string
        }
        Insert: {
          amount: number
          class_group_id?: string | null
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          installment_id?: string | null
          lesson_count?: number | null
          method?: string
          notes?: string | null
          paid_at?: string
          reference?: string | null
          student_id?: string | null
          tenant_id: string
        }
        Update: {
          amount?: number
          class_group_id?: string | null
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          installment_id?: string | null
          lesson_count?: number | null
          method?: string
          notes?: string | null
          paid_at?: string
          reference?: string | null
          student_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_class_group_id_same_tenant_fk"
            columns: ["class_group_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "class_groups"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "payments_contract_id_fkey"
            columns: ["contract_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "fee_contracts"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "payments_installment_id_fkey"
            columns: ["installment_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "installments"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_rates: {
        Row: {
          amount: number
          created_at: string
          effective_from: string
          id: string
          notes: string | null
          rate_type: string
          session_minutes: number | null
          staff_id: string
          subject_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          amount?: number
          created_at?: string
          effective_from?: string
          id?: string
          notes?: string | null
          rate_type?: string
          session_minutes?: number | null
          staff_id: string
          subject_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          effective_from?: string
          id?: string
          notes?: string | null
          rate_type?: string
          session_minutes?: number | null
          staff_id?: string
          subject_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_rates_staff_id_fkey"
            columns: ["staff_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "payroll_rates_subject_id_fkey"
            columns: ["subject_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "payroll_rates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          code: string
          created_at: string
          description: string | null
          module_code: string
          name: string
          sort_order: number
        }
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          module_code: string
          name: string
          sort_order?: number
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          module_code?: string
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "permissions_module_code_fkey"
            columns: ["module_code"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["code"]
          },
        ]
      }
      plan_modules: {
        Row: {
          module_code: string
          plan_code: string
        }
        Insert: {
          module_code: string
          plan_code: string
        }
        Update: {
          module_code?: string
          plan_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_modules_module_code_fkey"
            columns: ["module_code"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "plan_modules_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["code"]
          },
        ]
      }
      plans: {
        Row: {
          code: string
          created_at: string
          description: string | null
          is_active: boolean
          is_public: boolean
          max_branches: number | null
          max_staff: number | null
          max_students: number | null
          monthly_price: number
          name: string
          sort_order: number
          yearly_price: number | null
        }
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          is_active?: boolean
          is_public?: boolean
          max_branches?: number | null
          max_staff?: number | null
          max_students?: number | null
          monthly_price?: number
          name: string
          sort_order?: number
          yearly_price?: number | null
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          is_active?: boolean
          is_public?: boolean
          max_branches?: number | null
          max_staff?: number | null
          max_students?: number | null
          monthly_price?: number
          name?: string
          sort_order?: number
          yearly_price?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          first_name: string
          full_name: string | null
          id: string
          last_name: string
          last_tenant_id: string | null
          locale: string
          phone: string | null
          timezone: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          first_name?: string
          full_name?: string | null
          id: string
          last_name?: string
          last_tenant_id?: string | null
          locale?: string
          phone?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          first_name?: string
          full_name?: string | null
          id?: string
          last_name?: string
          last_tenant_id?: string | null
          locale?: string
          phone?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_last_tenant_id_fkey"
            columns: ["last_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      repertoire_pieces: {
        Row: {
          composer: string | null
          created_at: string
          id: string
          is_active: boolean
          level_id: string | null
          notes: string | null
          subject_id: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          composer?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          level_id?: string | null
          notes?: string | null
          subject_id?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          composer?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          level_id?: string | null
          notes?: string | null
          subject_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "repertoire_pieces_level_id_fkey"
            columns: ["level_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "music_levels"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "repertoire_pieces_subject_id_fkey"
            columns: ["subject_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "repertoire_pieces_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          created_at: string
          permission_code: string
          role_id: string
        }
        Insert: {
          created_at?: string
          permission_code: string
          role_id: string
        }
        Update: {
          created_at?: string
          permission_code?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_code_fkey"
            columns: ["permission_code"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          code: string
          created_at: string
          description: string | null
          grants_all: boolean
          id: string
          is_system: boolean
          name: string
          sort_order: number
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          grants_all?: boolean
          id?: string
          is_system?: boolean
          name: string
          sort_order?: number
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          grants_all?: boolean
          id?: string
          is_system?: boolean
          name?: string
          sort_order?: number
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "roles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      session_series: {
        Row: {
          class_group_id: string
          classroom_id: string | null
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          is_active: boolean
          start_time: string
          teacher_id: string | null
          tenant_id: string
          updated_at: string
          valid_from: string
          valid_until: string | null
        }
        Insert: {
          class_group_id: string
          classroom_id?: string | null
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          is_active?: boolean
          start_time: string
          teacher_id?: string | null
          tenant_id: string
          updated_at?: string
          valid_from: string
          valid_until?: string | null
        }
        Update: {
          class_group_id?: string
          classroom_id?: string | null
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          is_active?: boolean
          start_time?: string
          teacher_id?: string | null
          tenant_id?: string
          updated_at?: string
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "session_series_class_group_id_fkey"
            columns: ["class_group_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "class_groups"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "session_series_classroom_id_fkey"
            columns: ["classroom_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "session_series_teacher_id_fkey"
            columns: ["teacher_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "session_series_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          attendance_taken_at: string | null
          branch_id: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cancelled_by_party: string | null
          class_group_id: string
          classroom_id: string | null
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          is_late_cancel: boolean
          is_makeup: boolean
          makeup_of_session_id: string | null
          notes: string | null
          series_id: string | null
          starts_at: string
          status: string
          teacher_id: string | null
          tenant_id: string
          topic: string | null
          updated_at: string
        }
        Insert: {
          attendance_taken_at?: string | null
          branch_id?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_by_party?: string | null
          class_group_id: string
          classroom_id?: string | null
          created_at?: string
          created_by?: string | null
          ends_at: string
          id?: string
          is_late_cancel?: boolean
          is_makeup?: boolean
          makeup_of_session_id?: string | null
          notes?: string | null
          series_id?: string | null
          starts_at: string
          status?: string
          teacher_id?: string | null
          tenant_id: string
          topic?: string | null
          updated_at?: string
        }
        Update: {
          attendance_taken_at?: string | null
          branch_id?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_by_party?: string | null
          class_group_id?: string
          classroom_id?: string | null
          created_at?: string
          created_by?: string | null
          ends_at?: string
          id?: string
          is_late_cancel?: boolean
          is_makeup?: boolean
          makeup_of_session_id?: string | null
          notes?: string | null
          series_id?: string | null
          starts_at?: string
          status?: string
          teacher_id?: string | null
          tenant_id?: string
          topic?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "sessions_class_group_id_fkey"
            columns: ["class_group_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "class_groups"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "sessions_classroom_id_fkey"
            columns: ["classroom_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "sessions_makeup_of_session_id_fkey"
            columns: ["makeup_of_session_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "sessions_series_id_fkey"
            columns: ["series_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "session_series"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "sessions_teacher_id_fkey"
            columns: ["teacher_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff: {
        Row: {
          birth_date: string | null
          branch_id: string | null
          created_at: string
          custom_fields: Json
          deleted_at: string | null
          email: string | null
          employment_type: string
          end_date: string | null
          first_name: string
          full_name: string | null
          hire_date: string | null
          id: string
          last_name: string
          membership_id: string | null
          national_id: string | null
          notes: string | null
          off_days: number[]
          phone: string | null
          photo_url: string | null
          staff_type: string
          status: string
          tenant_id: string
          title: string | null
          updated_at: string
        }
        Insert: {
          birth_date?: string | null
          branch_id?: string | null
          created_at?: string
          custom_fields?: Json
          deleted_at?: string | null
          email?: string | null
          employment_type?: string
          end_date?: string | null
          first_name: string
          full_name?: string | null
          hire_date?: string | null
          id?: string
          last_name: string
          membership_id?: string | null
          national_id?: string | null
          notes?: string | null
          off_days?: number[]
          phone?: string | null
          photo_url?: string | null
          staff_type?: string
          status?: string
          tenant_id: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          birth_date?: string | null
          branch_id?: string | null
          created_at?: string
          custom_fields?: Json
          deleted_at?: string | null
          email?: string | null
          employment_type?: string
          end_date?: string | null
          first_name?: string
          full_name?: string | null
          hire_date?: string | null
          id?: string
          last_name?: string
          membership_id?: string | null
          national_id?: string | null
          notes?: string | null
          off_days?: number[]
          phone?: string | null
          photo_url?: string | null
          staff_type?: string
          status?: string
          tenant_id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "staff_membership_id_fkey"
            columns: ["membership_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "staff_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_availability: {
        Row: {
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          staff_id: string
          start_time: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          staff_id: string
          start_time: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          staff_id?: string
          start_time?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_availability_staff_id_fkey"
            columns: ["staff_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "staff_availability_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_documents: {
        Row: {
          created_at: string
          deleted_at: string | null
          document_type: string
          file_size: number | null
          id: string
          mime_type: string | null
          storage_path: string
          student_id: string
          tenant_id: string
          title: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          document_type?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          storage_path: string
          student_id: string
          tenant_id: string
          title: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          document_type?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          storage_path?: string
          student_id?: string
          tenant_id?: string
          title?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_documents_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_guardians: {
        Row: {
          can_pickup: boolean
          created_at: string
          guardian_id: string
          is_financially_responsible: boolean
          is_primary: boolean
          portal_access: boolean
          relationship: string
          student_id: string
          tenant_id: string
        }
        Insert: {
          can_pickup?: boolean
          created_at?: string
          guardian_id: string
          is_financially_responsible?: boolean
          is_primary?: boolean
          portal_access?: boolean
          relationship?: string
          student_id: string
          tenant_id: string
        }
        Update: {
          can_pickup?: boolean
          created_at?: string
          guardian_id?: string
          is_financially_responsible?: boolean
          is_primary?: boolean
          portal_access?: boolean
          relationship?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_guardians_guardian_id_fkey"
            columns: ["guardian_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_guardians_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_guardians_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_levels: {
        Row: {
          achieved_on: string
          assessed_by: string | null
          created_at: string
          created_by: string | null
          exam_candidate_id: string | null
          id: string
          level_id: string
          note: string | null
          student_id: string
          subject_id: string | null
          tenant_id: string
        }
        Insert: {
          achieved_on?: string
          assessed_by?: string | null
          created_at?: string
          created_by?: string | null
          exam_candidate_id?: string | null
          id?: string
          level_id: string
          note?: string | null
          student_id: string
          subject_id?: string | null
          tenant_id: string
        }
        Update: {
          achieved_on?: string
          assessed_by?: string | null
          created_at?: string
          created_by?: string | null
          exam_candidate_id?: string | null
          id?: string
          level_id?: string
          note?: string | null
          student_id?: string
          subject_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_levels_assessed_by_fkey"
            columns: ["assessed_by", "tenant_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_levels_exam_candidate_fk"
            columns: ["exam_candidate_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "music_exam_candidates"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_levels_level_id_fkey"
            columns: ["level_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "music_levels"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_levels_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_levels_subject_id_fkey"
            columns: ["subject_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_levels_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_packages: {
        Row: {
          class_group_id: string | null
          contract_id: string | null
          created_at: string
          created_by: string | null
          expires_on: string | null
          id: string
          lesson_count: number
          name: string
          notes: string | null
          price: number
          starts_on: string
          status: string
          student_id: string
          template_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          class_group_id?: string | null
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          expires_on?: string | null
          id?: string
          lesson_count: number
          name: string
          notes?: string | null
          price?: number
          starts_on?: string
          status?: string
          student_id: string
          template_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          class_group_id?: string | null
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          expires_on?: string | null
          id?: string
          lesson_count?: number
          name?: string
          notes?: string | null
          price?: number
          starts_on?: string
          status?: string
          student_id?: string
          template_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_packages_class_group_id_fkey"
            columns: ["class_group_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "class_groups"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_packages_contract_id_fkey"
            columns: ["contract_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "fee_contracts"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_packages_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_packages_template_id_fkey"
            columns: ["template_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "package_templates"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_packages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_repertoire: {
        Row: {
          completed_on: string | null
          created_at: string
          id: string
          notes: string | null
          piece_id: string
          started_on: string
          status: string
          student_id: string
          teacher_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          completed_on?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          piece_id: string
          started_on?: string
          status?: string
          student_id: string
          teacher_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          completed_on?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          piece_id?: string
          started_on?: string
          status?: string
          student_id?: string
          teacher_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_repertoire_piece_id_fkey"
            columns: ["piece_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "repertoire_pieces"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_repertoire_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_repertoire_teacher_id_fkey"
            columns: ["teacher_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "student_repertoire_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          address: string | null
          birth_date: string | null
          branch_id: string | null
          city: string | null
          created_at: string
          created_by: string | null
          custom_fields: Json
          deleted_at: string | null
          district: string | null
          email: string | null
          enrolled_at: string
          first_name: string
          full_name: string | null
          gender: string | null
          grade_level: string | null
          id: string
          last_name: string
          left_at: string | null
          national_id: string | null
          notes: string | null
          phone: string | null
          photo_url: string | null
          portal_user_id: string | null
          school_name: string | null
          source: string | null
          status: string
          student_no: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          birth_date?: string | null
          branch_id?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          custom_fields?: Json
          deleted_at?: string | null
          district?: string | null
          email?: string | null
          enrolled_at?: string
          first_name: string
          full_name?: string | null
          gender?: string | null
          grade_level?: string | null
          id?: string
          last_name: string
          left_at?: string | null
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          portal_user_id?: string | null
          school_name?: string | null
          source?: string | null
          status?: string
          student_no?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          birth_date?: string | null
          branch_id?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          custom_fields?: Json
          deleted_at?: string | null
          district?: string | null
          email?: string | null
          enrolled_at?: string
          first_name?: string
          full_name?: string | null
          gender?: string | null
          grade_level?: string | null
          id?: string
          last_name?: string
          left_at?: string | null
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          photo_url?: string | null
          portal_user_id?: string | null
          school_name?: string | null
          source?: string | null
          status?: string
          student_no?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "students_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          code: string | null
          color: string | null
          created_at: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          code?: string | null
          color?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          color?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subjects_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_addons: {
        Row: {
          added_at: string
          is_gift: boolean
          module_code: string
          tenant_id: string
        }
        Insert: {
          added_at?: string
          is_gift?: boolean
          module_code: string
          tenant_id: string
        }
        Update: {
          added_at?: string
          is_gift?: boolean
          module_code?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_addons_module_code_fkey"
            columns: ["module_code"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "tenant_addons_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_modules: {
        Row: {
          enabled_at: string
          features: Json
          is_enabled: boolean
          module_code: string
          settings: Json
          tenant_id: string
          updated_at: string
        }
        Insert: {
          enabled_at?: string
          features?: Json
          is_enabled?: boolean
          module_code: string
          settings?: Json
          tenant_id: string
          updated_at?: string
        }
        Update: {
          enabled_at?: string
          features?: Json
          is_enabled?: boolean
          module_code?: string
          settings?: Json
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_modules_module_code_fkey"
            columns: ["module_code"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "tenant_modules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_types: {
        Row: {
          code: string
          created_at: string
          default_features: Json
          default_modules: string[]
          default_settings: Json
          description: string | null
          icon: string | null
          is_active: boolean
          name: string
          sort_order: number
          terminology: Json
        }
        Insert: {
          code: string
          created_at?: string
          default_features?: Json
          default_modules?: string[]
          default_settings?: Json
          description?: string | null
          icon?: string | null
          is_active?: boolean
          name: string
          sort_order?: number
          terminology?: Json
        }
        Update: {
          code?: string
          created_at?: string
          default_features?: Json
          default_modules?: string[]
          default_settings?: Json
          description?: string | null
          icon?: string | null
          is_active?: boolean
          name?: string
          sort_order?: number
          terminology?: Json
        }
        Relationships: []
      }
      tenants: {
        Row: {
          address: string | null
          city: string | null
          created_at: string
          currency: string
          deleted_at: string | null
          district: string | null
          email: string | null
          id: string
          legal_name: string | null
          locale: string
          logo_url: string | null
          name: string
          onboarding: Json
          phone: string | null
          plan_code: string | null
          postal_code: string | null
          settings: Json
          slug: string
          status: string
          tax_number: string | null
          tax_office: string | null
          theme: string
          tenant_type: string
          timezone: string
          trial_ends_at: string | null
          updated_at: string
          website: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          district?: string | null
          email?: string | null
          id?: string
          legal_name?: string | null
          locale?: string
          logo_url?: string | null
          name: string
          onboarding?: Json
          phone?: string | null
          plan_code?: string | null
          postal_code?: string | null
          settings?: Json
          slug: string
          status?: string
          tax_number?: string | null
          tax_office?: string | null
          theme?: string
          tenant_type: string
          timezone?: string
          trial_ends_at?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          district?: string | null
          email?: string | null
          id?: string
          legal_name?: string | null
          locale?: string
          logo_url?: string | null
          name?: string
          onboarding?: Json
          phone?: string | null
          plan_code?: string | null
          postal_code?: string | null
          settings?: Json
          slug?: string
          status?: string
          tax_number?: string | null
          tax_office?: string | null
          theme?: string
          tenant_type?: string
          timezone?: string
          trial_ends_at?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenants_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "tenants_tenant_type_fkey"
            columns: ["tenant_type"]
            isOneToOne: false
            referencedRelation: "tenant_types"
            referencedColumns: ["code"]
          },
        ]
      }
      transport_route_students: {
        Row: {
          created_at: string
          id: string
          pickup_time: string | null
          route_id: string
          stop_name: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          pickup_time?: string | null
          route_id: string
          stop_name?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          pickup_time?: string | null
          route_id?: string
          stop_name?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_route_students_route_id_fkey"
            columns: ["route_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "transport_routes"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "transport_route_students_student_id_fkey"
            columns: ["student_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "transport_route_students_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_routes: {
        Row: {
          branch_id: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          direction: string
          id: string
          name: string
          tenant_id: string
          updated_at: string
          vehicle_id: string | null
        }
        Insert: {
          branch_id?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          direction?: string
          id?: string
          name: string
          tenant_id: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          direction?: string
          id?: string
          name?: string
          tenant_id?: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_routes_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "transport_routes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_routes_vehicle_id_fkey"
            columns: ["vehicle_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "transport_vehicles"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      transport_vehicles: {
        Row: {
          branch_id: string | null
          capacity: number | null
          created_at: string
          deleted_at: string | null
          driver_name: string | null
          driver_phone: string | null
          id: string
          notes: string | null
          plate: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          capacity?: number | null
          created_at?: string
          deleted_at?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          id?: string
          notes?: string | null
          plate: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          capacity?: number | null
          created_at?: string
          deleted_at?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          id?: string
          notes?: string | null
          plate?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_vehicles_branch_id_fkey"
            columns: ["branch_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "transport_vehicles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invitation: {
        Args: { p_token: string }
        Returns: {
          branch_id: string | null
          created_at: string
          id: string
          joined_at: string
          member_type: string
          status: string
          tenant_id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "memberships"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_platform_summary: { Args: never; Returns: Json }
      admin_set_module_price: {
        Args: { p_code: string; p_monthly: number }
        Returns: undefined
      }
      admin_set_tenant_plan: {
        Args: { p_plan_code: string; p_tenant_id: string }
        Returns: undefined
      }
      admin_set_tenant_status: {
        Args: { p_status: string; p_tenant_id: string }
        Returns: undefined
      }
      admin_tenants: {
        Args: never
        Returns: {
          addon_count: number
          created_at: string
          id: string
          name: string
          plan_code: string
          plan_name: string
          slug: string
          staff_count: number
          status: string
          student_count: number
        }[]
      }
      admin_update_plan: {
        Args: {
          p_code: string
          p_max_branches: number
          p_max_staff: number
          p_max_students: number
          p_monthly: number
          p_yearly: number
        }
        Returns: undefined
      }
      account_deletion_preview: {
        Args: never
        Returns: {
          member_count: number
          student_count: number
          tenant_id: string
          tenant_name: string
        }[]
      }
      am_i_platform_admin: { Args: never; Returns: boolean }
      cancel_session: {
        Args: { p_party: string; p_reason?: string; p_session_id: string }
        Returns: {
          attendance_taken_at: string | null
          branch_id: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cancelled_by_party: string | null
          class_group_id: string
          classroom_id: string | null
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          is_late_cancel: boolean
          is_makeup: boolean
          makeup_of_session_id: string | null
          notes: string | null
          series_id: string | null
          starts_at: string
          status: string
          teacher_id: string | null
          tenant_id: string
          topic: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      check_session_conflicts: {
        Args: {
          p_class_group_id?: string
          p_classroom_id?: string
          p_ends_at: string
          p_exclude_session_id?: string
          p_starts_at: string
          p_student_ids?: string[]
          p_teacher_id?: string
          p_tenant_id: string
        }
        Returns: {
          detail: string
          kind: string
        }[]
      }
      check_slot_conflicts: {
        Args: {
          p_classroom_id?: string
          p_day_of_week: number
          p_end_time: string
          p_from: string
          p_start_time: string
          p_student_ids?: string[]
          p_teacher_id?: string
          p_tenant_id: string
          p_to: string
        }
        Returns: {
          detail: string
          kind: string
          on_date: string
        }[]
      }
      checkout_complete: {
        Args: {
          p_addons: string[]
          p_billing: Json
          p_cycle: string
          p_plan_code: string
          p_tenant_id: string
        }
        Returns: Json
      }
      claim_queued_messages: {
        Args: { p_channels?: string[]; p_limit?: number; p_tenant_id?: string }
        Returns: {
          announcement_id: string | null
          attempts: number
          body: string
          channel: string
          created_at: string
          created_by: string | null
          dedupe_key: string | null
          event_code: string | null
          guardian_id: string | null
          id: string
          last_error: string | null
          provider_ref: string | null
          recipient_email: string | null
          recipient_name: string | null
          recipient_phone: string | null
          send_after: string
          sent_at: string | null
          session_id: string | null
          status: string
          student_id: string | null
          subject: string | null
          tenant_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "messages"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      complete_message: {
        Args: {
          p_error?: string
          p_message_id: string
          p_provider_ref?: string
          p_success: boolean
        }
        Returns: undefined
      }
      create_fee_contract: {
        Args: {
          p_class_group_id?: string
          p_discount_amount: number
          p_first_due_date: string
          p_gross_amount: number
          p_guardian_id?: string
          p_installment_count: number
          p_student_id: string
          p_title?: string
        }
        Returns: {
          class_group_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          discount_amount: number
          gross_amount: number
          guardian_id: string | null
          id: string
          installment_count: number
          net_amount: number
          notes: string | null
          status: string
          student_id: string
          tenant_id: string
          title: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "fee_contracts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_makeup_session: {
        Args: {
          p_classroom_id?: string
          p_ends_at: string
          p_session_id: string
          p_starts_at: string
          p_teacher_id?: string
        }
        Returns: {
          attendance_taken_at: string | null
          branch_id: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cancelled_by_party: string | null
          class_group_id: string
          classroom_id: string | null
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          is_late_cancel: boolean
          is_makeup: boolean
          makeup_of_session_id: string | null
          notes: string | null
          series_id: string | null
          starts_at: string
          status: string
          teacher_id: string | null
          tenant_id: string
          topic: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_my_account: { Args: { p_email: string }; Returns: undefined }
      create_private_lesson: {
        Args: {
          p_classroom_id?: string
          p_course_id?: string
          p_day_of_week: number
          p_end_date?: string
          p_end_time: string
          p_lesson_fee?: number
          p_name?: string
          p_start_date: string
          p_start_time: string
          p_student_id: string
          p_subject_id: string
          p_teacher_id: string
        }
        Returns: string
      }
      create_tenant: {
        Args: {
          p_branch_name?: string
          p_name: string
          p_slug?: string
          p_tenant_type: string
        }
        Returns: {
          address: string | null
          city: string | null
          created_at: string
          currency: string
          deleted_at: string | null
          district: string | null
          email: string | null
          id: string
          legal_name: string | null
          locale: string
          logo_url: string | null
          name: string
          phone: string | null
          plan_code: string | null
          postal_code: string | null
          settings: Json
          slug: string
          status: string
          tax_number: string | null
          tax_office: string | null
          tenant_type: string
          timezone: string
          trial_ends_at: string | null
          updated_at: string
          website: string | null
        }
        SetofOptions: {
          from: "*"
          to: "tenants"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_trial_lesson: {
        Args: {
          p_classroom_id?: string
          p_ends_at: string
          p_lead_id: string
          p_starts_at: string
          p_subject_id: string
          p_teacher_id: string
        }
        Returns: string
      }
      end_enrollment: {
        Args: { p_enrollment_id: string; p_left_at?: string; p_reason?: string }
        Returns: undefined
      }
      end_session_series: {
        Args: { p_from?: string; p_series_id: string }
        Returns: number
      }
      freeze_enrollment: {
        Args: { p_enrollment_id: string; p_from: string; p_until: string }
        Returns: number
      }
      generate_sessions_for_group: {
        Args: { p_class_group_id: string; p_from?: string; p_to?: string }
        Returns: {
          conflict_dates: string[]
          conflicts: number
          created: number
          holidays: number
        }[]
      }
      get_finance_summary: { Args: { p_tenant_id: string }; Returns: Json }
      get_lesson_report: {
        Args: { p_from: string; p_tenant_id: string; p_to: string }
        Returns: Json
      }
      get_my_tenants: { Args: never; Returns: Json }
      get_reports_summary: { Args: { p_tenant_id: string }; Returns: Json }
      get_tenant_context: { Args: { p_slug: string }; Returns: Json }
      initialize_attendance: { Args: { p_session_id: string }; Returns: number }
      is_holiday: {
        Args: { p_date: string; p_tenant_id: string }
        Returns: boolean
      }
      normalize_search_text: { Args: { input: string }; Returns: string }
      lesson_account_detail: {
        Args: { p_class_group_id: string; p_student_id: string }
        Returns: Json
      }
      lesson_accounts: {
        Args: { p_student_id?: string; p_tenant_id: string }
        Returns: {
          class_group_id: string
          fee: number
          group_name: string
          group_type: string
          last_lesson_at: string
          last_paid_at: string
          lessons_done: number
          lessons_paid: number
          paid_total: number
          prepaid_count: number
          student_id: string
          student_name: string
          unpaid_amount: number
          unpaid_count: number
          unpriced_count: number
        }[]
      }
      package_balances: {
        Args: {
          p_class_group_id?: string
          p_student_id?: string
          p_tenant_id: string
        }
        Returns: {
          class_group_id: string
          contract_id: string
          days_left: number
          effective_status: string
          expires_on: string
          group_name: string
          id: string
          lesson_count: number
          name: string
          price: number
          remaining: number
          starts_on: string
          status: string
          student_id: string
          student_name: string
          used: number
        }[]
      }
      payroll_earnings: {
        Args: {
          p_end: string
          p_include_scheduled?: boolean
          p_start: string
          p_tenant_id: string
        }
        Returns: {
          amount: number
          earning: number
          rate_type: string
          session_count: number
          staff_id: string
          staff_name: string
          total_hours: number
        }[]
      }
      payroll_session_details: {
        Args: {
          p_end: string
          p_include_scheduled?: boolean
          p_staff_id: string
          p_start: string
          p_tenant_id: string
        }
        Returns: {
          group_name: string
          kind: string
          line_amount: number
          minutes: number
          rate_amount: number
          rate_type: string
          session_id: string
          starts_at: string
        }[]
      }
      pending_makeups: {
        Args: { p_tenant_id: string }
        Returns: {
          cancel_reason: string
          cancelled_by_party: string
          class_group_id: string
          ends_at: string
          group_name: string
          group_type: string
          makeup_deadline: string
          session_id: string
          starts_at: string
          teacher_id: string
        }[]
      }
      postpone_session: {
        Args: {
          p_classroom_id?: string
          p_ends_at: string
          p_party: string
          p_reason?: string
          p_session_id: string
          p_starts_at: string
          p_teacher_id?: string
        }
        Returns: {
          attendance_taken_at: string | null
          branch_id: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cancelled_by_party: string | null
          class_group_id: string
          classroom_id: string | null
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          is_late_cancel: boolean
          is_makeup: boolean
          makeup_of_session_id: string | null
          notes: string | null
          series_id: string | null
          starts_at: string
          status: string
          teacher_id: string | null
          tenant_id: string
          topic: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pay_lessons: {
        Args: {
          p_amount?: number
          p_class_group_id: string
          p_lesson_count: number
          p_method?: string
          p_notes?: string
          p_paid_at?: string
          p_reference?: string
          p_student_id: string
        }
        Returns: string
      }
      reconcile_tenant_modules: {
        Args: { p_tenant_id: string }
        Returns: undefined
      }
      remove_tenant_addon: {
        Args: { p_module: string; p_tenant_id: string }
        Returns: undefined
      }
      rent_instrument: {
        Args: {
          p_create_contract?: boolean
          p_deposit_amount?: number
          p_instrument_id: string
          p_monthly_fee?: number
          p_months?: number
          p_notes?: string
          p_starts_on: string
          p_student_id: string
        }
        Returns: string
      }
      replace_session_series: {
        Args: {
          p_classroom_id?: string
          p_day_of_week: number
          p_end_time: string
          p_from: string
          p_series_id: string
          p_start_time: string
          p_teacher_id?: string
        }
        Returns: {
          conflict_dates: string[]
          conflicts: number
          created: number
        }[]
      }
      restore_session: {
        Args: { p_session_id: string }
        Returns: {
          attendance_taken_at: string | null
          branch_id: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cancelled_by_party: string | null
          class_group_id: string
          classroom_id: string | null
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          is_late_cancel: boolean
          is_makeup: boolean
          makeup_of_session_id: string | null
          notes: string | null
          series_id: string | null
          starts_at: string
          status: string
          teacher_id: string | null
          tenant_id: string
          topic: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      search_guardians: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_query?: string
          p_tenant_id: string
        }
        Returns: {
          email: string
          first_name: string
          full_name: string
          id: string
          last_name: string
          occupation: string
          phone: string
          student_count: number
          student_names: string
          total_count: number
        }[]
      }
      search_students: {
        Args: {
          p_branch_id?: string
          p_limit?: number
          p_offset?: number
          p_query?: string
          p_status?: string
          p_tenant_id: string
        }
        Returns: {
          branch_id: string
          branch_name: string
          email: string
          enrolled_at: string
          first_name: string
          full_name: string
          grade_level: string
          group_count: number
          guardian_name: string
          guardian_phone: string
          id: string
          last_name: string
          phone: string
          photo_url: string
          school_name: string
          status: string
          student_no: string
          total_count: number
        }[]
      }
      sell_package: {
        Args: {
          p_class_group_id?: string
          p_create_contract?: boolean
          p_discount_amount?: number
          p_expires_on?: string
          p_first_due_date?: string
          p_guardian_id?: string
          p_installment_count?: number
          p_lesson_count: number
          p_name: string
          p_notes?: string
          p_price: number
          p_starts_on: string
          p_student_id: string
          p_template_id?: string
        }
        Returns: string
      }
      send_announcement: {
        Args: {
          p_audience: string
          p_body: string
          p_channel: string
          p_class_group_id?: string
          p_tenant_id: string
          p_title: string
        }
        Returns: string
      }
      set_module_config: {
        Args: {
          p_features?: Json
          p_module: string
          p_settings?: Json
          p_tenant_id: string
        }
        Returns: undefined
      }
      set_module_enabled: {
        Args: { p_enabled: boolean; p_module: string; p_tenant_id: string }
        Returns: undefined
      }
      invite_staff: {
        Args: { p_email: string; p_role_code?: string; p_staff_id: string }
        Returns: string
      }
      invitation_preview: { Args: { p_token: string }; Returns: Json }
      my_pending_invitations: {
        Args: never
        Returns: { role_name: string | null; tenant_name: string }[]
      }
      revoke_staff_invite: { Args: { p_staff_id: string }; Returns: undefined }
      upcoming_official_holiday: {
        Args: { p_days?: number; p_tenant_id: string }
        Returns: {
          days_left: number
          holiday_date: string
          holiday_id: string
          is_open: boolean
          name: string
        }[]
      }
      save_onboarding: {
        Args: {
          p_answers?: Json
          p_complete?: boolean
          p_step?: string
          p_tenant_id: string
        }
        Returns: Json
      }
      slugify: { Args: { input: string }; Returns: string }
      student_current_levels: {
        Args: { p_student_id?: string; p_tenant_id: string }
        Returns: {
          achieved_on: string
          level_id: string
          level_name: string
          scale_name: string
          student_id: string
          subject_id: string
          subject_name: string
        }[]
      }
      unfreeze_enrollment: {
        Args: { p_enrollment_id: string }
        Returns: undefined
      }
      uuid_generate_v7: { Args: never; Returns: string }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
