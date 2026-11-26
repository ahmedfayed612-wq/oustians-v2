/**
 * Supabase Database types — Phase 1 schema.
 */

export type Database = {
  public: {
    Tables: {
      campuses: {
        Row: { id: string; name: string; code: string; country: string; city: string; created_at: string; updated_at: string };
        Insert: { id?: string; name: string; code: string; country: string; city: string; created_at?: string; updated_at?: string };
        Update: { id?: string; name?: string; code?: string; country?: string; city?: string; created_at?: string; updated_at?: string };
        Relationships: [];
      };
      campus_faculties: {
        Row: { id: string; campus_id: string; name: string; code: string; created_at: string; updated_at: string };
        Insert: { id?: string; campus_id: string; name: string; code: string; created_at?: string; updated_at?: string };
        Update: { id?: string; campus_id?: string; name?: string; code?: string; created_at?: string; updated_at?: string };
        Relationships: [{ foreignKeyName: "campus_faculties_campus_id_fkey"; columns: ["campus_id"]; isOneToOne: false; referencedRelation: "campuses"; referencedColumns: ["id"] }];
      };
      profiles: {
        Row: { id: string; auth_user_id: string; username: string | null; full_name: string | null; account_type: string; status: string; faculty_id: string | null; graduation_year: number | null; bio: string | null; avatar_url: string | null; cover_url: string | null; is_verified: boolean; verified_badge: string | null; language: string; profile_public: boolean; show_email: boolean; created_at: string; updated_at: string };
        Insert: { id?: string; auth_user_id: string; username?: string | null; full_name?: string | null; account_type?: string; status?: string; faculty_id?: string | null; graduation_year?: number | null; bio?: string | null; avatar_url?: string | null; cover_url?: string | null; is_verified?: boolean; verified_badge?: string | null; language?: string; profile_public?: boolean; show_email?: boolean; created_at?: string; updated_at?: string };
        Update: { id?: string; auth_user_id?: string; username?: string | null; full_name?: string | null; account_type?: string; status?: string; faculty_id?: string | null; graduation_year?: number | null; bio?: string | null; avatar_url?: string | null; cover_url?: string | null; is_verified?: boolean; verified_badge?: string | null; language?: string; profile_public?: boolean; show_email?: boolean; created_at?: string; updated_at?: string };
        Relationships: [{ foreignKeyName: "profiles_faculty_id_fkey"; columns: ["faculty_id"]; isOneToOne: false; referencedRelation: "campus_faculties"; referencedColumns: ["id"] }];
      };
      invite_codes: {
        Row: { id: string; code: string; created_by: string | null; max_uses: number | null; used_count: number; expires_at: string | null; is_active: boolean; created_at: string; updated_at: string };
        Insert: { id?: string; code: string; created_by?: string | null; max_uses?: number | null; used_count?: number; expires_at?: string | null; is_active?: boolean; created_at?: string; updated_at?: string };
        Update: { id?: string; code?: string; created_by?: string | null; max_uses?: number | null; used_count?: number; expires_at?: string | null; is_active?: boolean; created_at?: string; updated_at?: string };
        Relationships: [{ foreignKeyName: "invite_codes_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }];
      };
      invite_redemptions: {
        Row: { id: string; invite_code_id: string; auth_user_id: string; redeemed_at: string };
        Insert: { id?: string; invite_code_id: string; auth_user_id: string; redeemed_at?: string };
        Update: { id?: string; invite_code_id?: string; auth_user_id?: string; redeemed_at?: string };
        Relationships: [{ foreignKeyName: "invite_redemptions_invite_code_id_fkey"; columns: ["invite_code_id"]; isOneToOne: false; referencedRelation: "invite_codes"; referencedColumns: ["id"] }];
      };
      approval_events: {
        Row: { id: string; profile_id: string; actor_id: string | null; previous_status: string; new_status: string; reason: string | null; created_at: string };
        Insert: { id?: string; profile_id: string; actor_id?: string | null; previous_status: string; new_status: string; reason?: string | null; created_at?: string };
        Update: { id?: string; profile_id?: string; actor_id?: string | null; previous_status?: string; new_status?: string; reason?: string | null; created_at?: string };
        Relationships: [{ foreignKeyName: "approval_events_profile_id_fkey"; columns: ["profile_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }, { foreignKeyName: "approval_events_actor_id_fkey"; columns: ["actor_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }];
      };
      role_badges: {
        Row: { id: string; name: string; slug: string; description: string | null; category: string; created_at: string };
        Insert: { id?: string; name: string; slug: string; description?: string | null; category?: string; created_at?: string };
        Update: { id?: string; name?: string; slug?: string; description?: string | null; category?: string; created_at?: string };
        Relationships: [];
      };
      profile_badges: {
        Row: { id: string; profile_id: string; badge_id: string; assigned_by: string | null; assigned_at: string };
        Insert: { id?: string; profile_id: string; badge_id: string; assigned_by?: string | null; assigned_at?: string };
        Update: { id?: string; profile_id?: string; badge_id?: string; assigned_by?: string | null; assigned_at?: string };
        Relationships: [{ foreignKeyName: "profile_badges_profile_id_fkey"; columns: ["profile_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }, { foreignKeyName: "profile_badges_badge_id_fkey"; columns: ["badge_id"]; isOneToOne: false; referencedRelation: "role_badges"; referencedColumns: ["id"] }, { foreignKeyName: "profile_badges_assigned_by_fkey"; columns: ["assigned_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }];
      };
      admin_memberships: {
        Row: { id: string; profile_id: string; role: string; granted_by: string | null; granted_at: string; is_active: boolean };
        Insert: { id?: string; profile_id: string; role?: string; granted_by?: string | null; granted_at?: string; is_active?: boolean };
        Update: { id?: string; profile_id?: string; role?: string; granted_by?: string | null; granted_at?: string; is_active?: boolean };
        Relationships: [{ foreignKeyName: "admin_memberships_profile_id_fkey"; columns: ["profile_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }, { foreignKeyName: "admin_memberships_granted_by_fkey"; columns: ["granted_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }];
      };
      audit_log: {
        Row: { id: string; actor_id: string | null; action: string; target_type: string | null; target_id: string | null; metadata: Json | null; created_at: string };
        Insert: { id?: string; actor_id?: string | null; action: string; target_type?: string | null; target_id?: string | null; metadata?: Json | null; created_at?: string };
        Update: { id?: string; actor_id?: string | null; action?: string; target_type?: string | null; target_id?: string | null; metadata?: Json | null; created_at?: string };
        Relationships: [{ foreignKeyName: "audit_log_actor_id_fkey"; columns: ["actor_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Json =
  | string | number | boolean | null
  | { [key: string]: Json | undefined }
  | Json[];
