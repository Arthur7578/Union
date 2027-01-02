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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          action_data: Json
          action_key: string
          action_text: string
          actor_kind: string
          actor_label: string
          created_at: string
          id: string
          wedding_id: string
        }
        Insert: {
          action_data?: Json
          action_key?: string
          action_text: string
          actor_kind: string
          actor_label: string
          created_at?: string
          id?: string
          wedding_id: string
        }
        Update: {
          action_data?: Json
          action_key?: string
          action_text?: string
          actor_kind?: string
          actor_label?: string
          created_at?: string
          id?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_categories: {
        Row: {
          complete: boolean
          created_at: string
          name: string
          planned_amount: number | null
          wedding_id: string
        }
        Insert: {
          complete?: boolean
          created_at?: string
          name: string
          planned_amount?: number | null
          wedding_id: string
        }
        Update: {
          complete?: boolean
          created_at?: string
          name?: string
          planned_amount?: number | null
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_categories_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_line_moments: {
        Row: {
          line_id: string
          moment_id: string
          wedding_id: string
        }
        Insert: {
          line_id: string
          moment_id: string
          wedding_id: string
        }
        Update: {
          line_id?: string
          moment_id?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_line_moments_line_id_wedding_id_fkey"
            columns: ["line_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "budget_lines"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "budget_line_moments_moment_id_wedding_id_fkey"
            columns: ["moment_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "guest_page_moments"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "budget_line_moments_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_lines: {
        Row: {
          category: string | null
          created_at: string
          handled_by: string | null
          id: string
          name: string
          planned_amount: number | null
          quantity: number
          service: string | null
          wedding_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          handled_by?: string | null
          id?: string
          name: string
          planned_amount?: number | null
          quantity?: number
          service?: string | null
          wedding_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          handled_by?: string | null
          id?: string
          name?: string
          planned_amount?: number | null
          quantity?: number
          service?: string | null
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_lines_category_fkey"
            columns: ["wedding_id", "category"]
            isOneToOne: false
            referencedRelation: "budget_categories"
            referencedColumns: ["wedding_id", "name"]
          },
          {
            foreignKeyName: "budget_lines_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_payments: {
        Row: {
          amount: number
          created_at: string
          due_on: string | null
          id: string
          label: string
          line_id: string | null
          note: string | null
          paid_on: string | null
          payer_name: string | null
          quote_id: string | null
          status: string
          supplier_id: string | null
          wedding_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          due_on?: string | null
          id?: string
          label: string
          line_id?: string | null
          note?: string | null
          paid_on?: string | null
          payer_name?: string | null
          quote_id?: string | null
          status?: string
          supplier_id?: string | null
          wedding_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          due_on?: string | null
          id?: string
          label?: string
          line_id?: string | null
          note?: string | null
          paid_on?: string | null
          payer_name?: string | null
          quote_id?: string | null
          status?: string
          supplier_id?: string | null
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_payments_line_id_wedding_id_fkey"
            columns: ["line_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "budget_lines"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "budget_payments_quote_fkey"
            columns: ["quote_id", "supplier_id"]
            isOneToOne: false
            referencedRelation: "budget_quotes"
            referencedColumns: ["id", "supplier_id"]
          },
          {
            foreignKeyName: "budget_payments_supplier_id_wedding_id_fkey"
            columns: ["supplier_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "budget_suppliers"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "budget_payments_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_quote_lines: {
        Row: {
          line_id: string
          quote_id: string
          supply_status: string
          wedding_id: string
        }
        Insert: {
          line_id: string
          quote_id: string
          supply_status?: string
          wedding_id: string
        }
        Update: {
          line_id?: string
          quote_id?: string
          supply_status?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_quote_lines_line_id_wedding_id_fkey"
            columns: ["line_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "budget_lines"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "budget_quote_lines_quote_fkey"
            columns: ["quote_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "budget_quotes"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "budget_quote_lines_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_quotes: {
        Row: {
          chosen_at: string | null
          created_at: string
          home_made: boolean
          id: string
          included: string[]
          is_flat: boolean
          made_by: string | null
          name: string | null
          note: string | null
          options: string[]
          price_excl_tax: number | null
          progress: string
          signed_at: string | null
          sourcing: string | null
          supplier_id: string | null
          tax_rate: number | null
          to_confirm: boolean
          unit_price: number | null
          wedding_id: string
        }
        Insert: {
          chosen_at?: string | null
          created_at?: string
          home_made?: boolean
          id?: string
          included?: string[]
          is_flat?: boolean
          made_by?: string | null
          name?: string | null
          note?: string | null
          options?: string[]
          price_excl_tax?: number | null
          progress?: string
          signed_at?: string | null
          sourcing?: string | null
          supplier_id?: string | null
          tax_rate?: number | null
          to_confirm?: boolean
          unit_price?: number | null
          wedding_id: string
        }
        Update: {
          chosen_at?: string | null
          created_at?: string
          home_made?: boolean
          id?: string
          included?: string[]
          is_flat?: boolean
          made_by?: string | null
          name?: string | null
          note?: string | null
          options?: string[]
          price_excl_tax?: number | null
          progress?: string
          signed_at?: string | null
          sourcing?: string | null
          supplier_id?: string | null
          tax_rate?: number | null
          to_confirm?: boolean
          unit_price?: number | null
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_quotes_supplier_id_wedding_id_fkey"
            columns: ["supplier_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "budget_suppliers"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "budget_quotes_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_supplier_contacts: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string | null
          phone: string | null
          role: string | null
          supplier_id: string
          wedding_id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string | null
          phone?: string | null
          role?: string | null
          supplier_id: string
          wedding_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string | null
          phone?: string | null
          role?: string | null
          supplier_id?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_supplier_contacts_supplier_id_wedding_id_fkey"
            columns: ["supplier_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "budget_suppliers"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "budget_supplier_contacts_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_suppliers: {
        Row: {
          created_at: string
          delivery_fee: number | null
          id: string
          name: string
          note: string | null
          place: string | null
          services: string[]
          website: string | null
          wedding_id: string
        }
        Insert: {
          created_at?: string
          delivery_fee?: number | null
          id?: string
          name: string
          note?: string | null
          place?: string | null
          services?: string[]
          website?: string | null
          wedding_id: string
        }
        Update: {
          created_at?: string
          delivery_fee?: number | null
          id?: string
          name?: string
          note?: string | null
          place?: string | null
          services?: string[]
          website?: string | null
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_suppliers_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_targets: {
        Row: {
          amount: number | null
          updated_at: string
          wedding_id: string
        }
        Insert: {
          amount?: number | null
          updated_at?: string
          wedding_id: string
        }
        Update: {
          amount?: number | null
          updated_at?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_targets_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: true
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      couple_seats: {
        Row: {
          partner: number
          seat_index: number
          seat_locked: boolean
          seating_table_id: string
          wedding_id: string
        }
        Insert: {
          partner: number
          seat_index: number
          seat_locked?: boolean
          seating_table_id: string
          wedding_id: string
        }
        Update: {
          partner?: number
          seat_index?: number
          seat_locked?: boolean
          seating_table_id?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "couple_seats_seating_table_id_fkey"
            columns: ["seating_table_id"]
            isOneToOne: false
            referencedRelation: "seating_tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "couple_seats_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      couple_stays: {
        Row: {
          id: string
          own_lodging: boolean
          partner: number
          room_block_id: string | null
          stay_bed_id: string | null
          stay_room_id: string | null
          wedding_id: string
        }
        Insert: {
          id?: string
          own_lodging?: boolean
          partner: number
          room_block_id?: string | null
          stay_bed_id?: string | null
          stay_room_id?: string | null
          wedding_id: string
        }
        Update: {
          id?: string
          own_lodging?: boolean
          partner?: number
          room_block_id?: string | null
          stay_bed_id?: string | null
          stay_room_id?: string | null
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "couple_stays_bed_fkey"
            columns: ["stay_bed_id", "stay_room_id"]
            isOneToOne: false
            referencedRelation: "stay_beds"
            referencedColumns: ["id", "room_id"]
          },
          {
            foreignKeyName: "couple_stays_place_fkey"
            columns: ["room_block_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "room_blocks"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "couple_stays_room_fkey"
            columns: ["stay_room_id", "room_block_id"]
            isOneToOne: false
            referencedRelation: "stay_rooms"
            referencedColumns: ["id", "room_block_id"]
          },
          {
            foreignKeyName: "couple_stays_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      form_responses: {
        Row: {
          answers: Json
          form_id: string
          guest_id: string
          id: string
          submitted_at: string
        }
        Insert: {
          answers?: Json
          form_id: string
          guest_id: string
          id?: string
          submitted_at?: string
        }
        Update: {
          answers?: Json
          form_id?: string
          guest_id?: string
          id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_responses_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "forms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_responses_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
        ]
      }
      forms: {
        Row: {
          closes_at: string | null
          created_at: string
          guest_copy: Json
          id: string
          kind: string
          opens_at: string | null
          per_person: boolean
          published: boolean
          purpose: string
          questions: Json
          rsvp_copy: Json
          rsvp_fields: Json
          sort_order: number
          title: string
          wedding_id: string
        }
        Insert: {
          closes_at?: string | null
          created_at?: string
          guest_copy?: Json
          id?: string
          kind?: string
          opens_at?: string | null
          per_person?: boolean
          published?: boolean
          purpose?: string
          questions?: Json
          rsvp_copy?: Json
          rsvp_fields?: Json
          sort_order?: number
          title: string
          wedding_id: string
        }
        Update: {
          closes_at?: string | null
          created_at?: string
          guest_copy?: Json
          id?: string
          kind?: string
          opens_at?: string | null
          per_person?: boolean
          published?: boolean
          purpose?: string
          questions?: Json
          rsvp_copy?: Json
          rsvp_fields?: Json
          sort_order?: number
          title?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "forms_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_group_members: {
        Row: {
          created_at: string
          group_id: string
          guest_id: string
        }
        Insert: {
          created_at?: string
          group_id: string
          guest_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          guest_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "guest_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_group_members_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_groups: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          sort_order: number
          wedding_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          sort_order?: number
          wedding_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_groups_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_page_faq: {
        Row: {
          answer: Json
          created_at: string
          id: string
          question: Json
          sort_order: number
          wedding_id: string
        }
        Insert: {
          answer: Json
          created_at?: string
          id?: string
          question: Json
          sort_order?: number
          wedding_id: string
        }
        Update: {
          answer?: Json
          created_at?: string
          id?: string
          question?: Json
          sort_order?: number
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_page_faq_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_page_moments: {
        Row: {
          created_at: string
          day: string
          day_part: string | null
          duration_minutes: number | null
          icon: string | null
          id: string
          is_step: boolean | null
          note: Json | null
          place: Json | null
          responsible: string | null
          starts_at: string | null
          supplier_id: string | null
          team_note: string | null
          title: Json
          visibility: string
          wedding_id: string
        }
        Insert: {
          created_at?: string
          day: string
          day_part?: string | null
          duration_minutes?: number | null
          icon?: string | null
          id?: string
          is_step?: boolean | null
          note?: Json | null
          place?: Json | null
          responsible?: string | null
          starts_at?: string | null
          supplier_id?: string | null
          team_note?: string | null
          title: Json
          visibility?: string
          wedding_id: string
        }
        Update: {
          created_at?: string
          day?: string
          day_part?: string | null
          duration_minutes?: number | null
          icon?: string | null
          id?: string
          is_step?: boolean | null
          note?: Json | null
          place?: Json | null
          responsible?: string | null
          starts_at?: string | null
          supplier_id?: string | null
          team_note?: string | null
          title?: Json
          visibility?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_page_moments_supplier_fkey"
            columns: ["supplier_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "budget_suppliers"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "guest_page_moments_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_pages: {
        Row: {
          bespoke_template: string | null
          cover_photo: string | null
          dress_code: Json | null
          dress_looks: Json
          dress_more: Json | null
          dress_note: Json | null
          dress_text: Json | null
          look_words: Json
          palette: Json
          shuttle: Json | null
          stays_intro: Json | null
          template: string
          travel_car: Json | null
          travel_plane: Json | null
          travel_train: Json | null
          updated_at: string
          venue_facts: Json
          venue_intro: Json | null
          venue_photo: string | null
          wedding_id: string
          welcome: Json | null
        }
        Insert: {
          bespoke_template?: string | null
          cover_photo?: string | null
          dress_code?: Json | null
          dress_looks?: Json
          dress_more?: Json | null
          dress_note?: Json | null
          dress_text?: Json | null
          look_words?: Json
          palette?: Json
          shuttle?: Json | null
          stays_intro?: Json | null
          template?: string
          travel_car?: Json | null
          travel_plane?: Json | null
          travel_train?: Json | null
          updated_at?: string
          venue_facts?: Json
          venue_intro?: Json | null
          venue_photo?: string | null
          wedding_id: string
          welcome?: Json | null
        }
        Update: {
          bespoke_template?: string | null
          cover_photo?: string | null
          dress_code?: Json | null
          dress_looks?: Json
          dress_more?: Json | null
          dress_note?: Json | null
          dress_text?: Json | null
          look_words?: Json
          palette?: Json
          shuttle?: Json | null
          stays_intro?: Json | null
          template?: string
          travel_car?: Json | null
          travel_plane?: Json | null
          travel_train?: Json | null
          updated_at?: string
          venue_facts?: Json
          venue_intro?: Json | null
          venue_photo?: string | null
          wedding_id?: string
          welcome?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "guest_pages_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: true
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_relationships: {
        Row: {
          created_at: string
          from_guest: string
          kind: Database["public"]["Enums"]["guest_relationship_kind"]
          to_guest: string
          wedding_id: string
        }
        Insert: {
          created_at?: string
          from_guest: string
          kind: Database["public"]["Enums"]["guest_relationship_kind"]
          to_guest: string
          wedding_id: string
        }
        Update: {
          created_at?: string
          from_guest?: string
          kind?: Database["public"]["Enums"]["guest_relationship_kind"]
          to_guest?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_relationships_from_guest_fkey"
            columns: ["from_guest"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_relationships_to_guest_fkey"
            columns: ["to_guest"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_relationships_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      guests: {
        Row: {
          seat_index: number | null
          seat_locked: boolean
          added_by_guest_id: string | null
          age_years: number | null
          can_add_kids: boolean | null
          can_add_partner: boolean | null
          ceremony_row: number | null
          ceremony_side: string | null
          chosen_locale: string | null
          welcome_seen_at: string | null
          couple_tie: string | null
          couple_tie_to: string | null
          created_at: string
          email: string | null
          email_source: string | null
          email_confirmed_at: string | null
          first_name: string
          guest_group: string | null
          id: string
          invite_token: string
          last_name: string | null
          locale: string | null
          notes: string | null
          own_lodging: boolean
          phone: string | null
          phone_e164: string | null
          profile_id: string | null
          role: string | null
          room_block_id: string | null
          rsvp_reminder_sent_at: string | null
          seating_table_id: string | null
          stay_bed_id: string | null
          stay_room_id: string | null
          wedding_id: string
        }
        Insert: {
          seat_index?: number | null
          seat_locked?: boolean
          added_by_guest_id?: string | null
          age_years?: number | null
          can_add_kids?: boolean | null
          can_add_partner?: boolean | null
          ceremony_row?: number | null
          ceremony_side?: string | null
          chosen_locale?: string | null
          welcome_seen_at?: string | null
          couple_tie?: string | null
          couple_tie_to?: string | null
          created_at?: string
          email?: string | null
          email_source?: string | null
          email_confirmed_at?: string | null
          first_name: string
          guest_group?: string | null
          id?: string
          invite_token?: string
          last_name?: string | null
          locale?: string | null
          notes?: string | null
          own_lodging?: boolean
          phone?: string | null
          phone_e164?: never
          profile_id?: string | null
          role?: string | null
          room_block_id?: string | null
          rsvp_reminder_sent_at?: string | null
          seating_table_id?: string | null
          stay_bed_id?: string | null
          stay_room_id?: string | null
          wedding_id: string
        }
        Update: {
          seat_index?: number | null
          seat_locked?: boolean
          added_by_guest_id?: string | null
          age_years?: number | null
          can_add_kids?: boolean | null
          can_add_partner?: boolean | null
          ceremony_row?: number | null
          ceremony_side?: string | null
          chosen_locale?: string | null
          welcome_seen_at?: string | null
          couple_tie?: string | null
          couple_tie_to?: string | null
          created_at?: string
          email?: string | null
          email_source?: string | null
          email_confirmed_at?: string | null
          first_name?: string
          guest_group?: string | null
          id?: string
          invite_token?: string
          last_name?: string | null
          locale?: string | null
          notes?: string | null
          own_lodging?: boolean
          phone?: string | null
          phone_e164?: never
          profile_id?: string | null
          role?: string | null
          room_block_id?: string | null
          rsvp_reminder_sent_at?: string | null
          seating_table_id?: string | null
          stay_bed_id?: string | null
          stay_room_id?: string | null
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guests_stay_bed_fkey"
            columns: ["stay_bed_id", "stay_room_id"]
            isOneToOne: false
            referencedRelation: "stay_beds"
            referencedColumns: ["id", "room_id"]
          },
          {
            foreignKeyName: "guests_stay_room_fkey"
            columns: ["stay_room_id", "room_block_id"]
            isOneToOne: false
            referencedRelation: "stay_rooms"
            referencedColumns: ["id", "room_block_id"]
          },
          {
            foreignKeyName: "guests_added_by_guest_id_fkey"
            columns: ["added_by_guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guests_room_block_id_fkey"
            columns: ["room_block_id"]
            isOneToOne: false
            referencedRelation: "room_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guests_seating_table_id_fkey"
            columns: ["seating_table_id"]
            isOneToOne: false
            referencedRelation: "seating_tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guests_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      hidden_merge_clusters: {
        Row: {
          cluster_key: string
          hidden_at: string
          wedding_id: string
        }
        Insert: {
          cluster_key: string
          hidden_at?: string
          wedding_id: string
        }
        Update: {
          cluster_key?: string
          hidden_at?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hidden_merge_clusters_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      keepalive: {
        Row: {
          id: number
          ping_count: number
          pinged_at: string
        }
        Insert: {
          id?: number
          ping_count?: number
          pinged_at?: string
        }
        Update: {
          id?: number
          ping_count?: number
          pinged_at?: string
        }
        Relationships: []
      }
      moment_steps: {
        Row: {
          moment_id: string
          step_id: string
          to_review: boolean
          wedding_id: string
        }
        Insert: {
          moment_id: string
          step_id: string
          to_review?: boolean
          wedding_id: string
        }
        Update: {
          moment_id?: string
          step_id?: string
          to_review?: boolean
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moment_steps_moment_id_wedding_id_fkey"
            columns: ["moment_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "guest_page_moments"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "moment_steps_step_id_wedding_id_fkey"
            columns: ["step_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "guest_page_moments"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "moment_steps_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
        }
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
        }
        Relationships: []
      }
      room_blocks: {
        Row: {
          booked_rooms: number
          capacity_people: number | null
          capacity_rooms: number
          created_at: string
          guest_name: Json | null
          guest_price: number | null
          guest_price_visibility: string
          guest_text: Json | null
          id: string
          name: string
          note: string | null
          price_note: string | null
          sort_order: number
          status: string | null
          tone: string
          wedding_id: string
        }
        Insert: {
          booked_rooms?: number
          capacity_people?: number | null
          capacity_rooms?: number
          created_at?: string
          guest_name?: Json | null
          guest_price?: number | null
          guest_price_visibility?: string
          guest_text?: Json | null
          id?: string
          name: string
          note?: string | null
          price_note?: string | null
          sort_order?: number
          status?: string | null
          tone?: string
          wedding_id: string
        }
        Update: {
          booked_rooms?: number
          capacity_people?: number | null
          capacity_rooms?: number
          created_at?: string
          guest_name?: Json | null
          guest_price?: number | null
          guest_price_visibility?: string
          guest_text?: Json | null
          id?: string
          name?: string
          note?: string | null
          price_note?: string | null
          sort_order?: number
          status?: string | null
          tone?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_blocks_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      rsvps: {
        Row: {
          dietary_notes: string | null
          guest_id: string
          id: string
          message: string | null
          responded_at: string | null
          status: Database["public"]["Enums"]["rsvp_status"]
        }
        Insert: {
          dietary_notes?: string | null
          guest_id: string
          id?: string
          message?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["rsvp_status"]
        }
        Update: {
          dietary_notes?: string | null
          guest_id?: string
          id?: string
          message?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["rsvp_status"]
        }
        Relationships: [
          {
            foreignKeyName: "rsvps_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: true
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
        ]
      }
      seating_elements: {
        Row: {
          id: string
          kind: string
          rotation: number
          wedding_id: string
          x_pct: number
          y_pct: number
        }
        Insert: {
          id?: string
          kind: string
          rotation?: number
          wedding_id: string
          x_pct?: number
          y_pct?: number
        }
        Update: {
          id?: string
          kind?: string
          rotation?: number
          wedding_id?: string
          x_pct?: number
          y_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "seating_elements_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      seating_plans: {
        Row: {
          count_maybe: boolean
          count_pending: boolean
          max_per_table: number
          revision: number
          updated_at: string
          wedding_id: string
        }
        Insert: {
          count_maybe?: boolean
          count_pending?: boolean
          max_per_table?: number
          revision?: number
          updated_at?: string
          wedding_id: string
        }
        Update: {
          count_maybe?: boolean
          count_pending?: boolean
          max_per_table?: number
          revision?: number
          updated_at?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seating_plans_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: true
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      seating_tables: {
        Row: {
          ends: boolean
          note: string | null
          one_side: boolean
          rotation: number
          capacity: number
          created_at: string
          id: string
          is_head: boolean
          name: string
          shape: string
          sort_order: number
          tone: string
          wedding_id: string
          x_pct: number
          y_pct: number
        }
        Insert: {
          ends?: boolean
          note?: string | null
          one_side?: boolean
          rotation?: number
          capacity?: number
          created_at?: string
          id?: string
          is_head?: boolean
          name: string
          shape?: string
          sort_order?: number
          tone?: string
          wedding_id: string
          x_pct?: number
          y_pct?: number
        }
        Update: {
          ends?: boolean
          note?: string | null
          one_side?: boolean
          rotation?: number
          capacity?: number
          created_at?: string
          id?: string
          is_head?: boolean
          name?: string
          shape?: string
          sort_order?: number
          tone?: string
          wedding_id?: string
          x_pct?: number
          y_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "seating_tables_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      seating_wishes: {
        Row: {
          created_at: string
          guest_a: string
          guest_b: string
          kind: string
          wedding_id: string
        }
        Insert: {
          created_at?: string
          guest_a: string
          guest_b: string
          kind: string
          wedding_id: string
        }
        Update: {
          created_at?: string
          guest_a?: string
          guest_b?: string
          kind?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seating_wishes_guest_a_fkey"
            columns: ["guest_a"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seating_wishes_guest_b_fkey"
            columns: ["guest_b"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seating_wishes_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      stay_beds: {
        Row: {
          created_at: string
          id: string
          kind: string
          room_id: string
          sleeps: number
          sort_order: number
          wedding_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          room_id: string
          sleeps: number
          sort_order?: number
          wedding_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          room_id?: string
          sleeps?: number
          sort_order?: number
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stay_beds_room_id_wedding_id_fkey"
            columns: ["room_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "stay_rooms"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "stay_beds_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      stay_rooms: {
        Row: {
          created_at: string
          id: string
          name: string
          note: string | null
          room_block_id: string
          sort_order: number
          wedding_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          note?: string | null
          room_block_id: string
          sort_order?: number
          wedding_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          note?: string | null
          room_block_id?: string
          sort_order?: number
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stay_rooms_room_block_id_wedding_id_fkey"
            columns: ["room_block_id", "wedding_id"]
            isOneToOne: false
            referencedRelation: "room_blocks"
            referencedColumns: ["id", "wedding_id"]
          },
          {
            foreignKeyName: "stay_rooms_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      task_idea_answers: {
        Row: {
          answer: string
          created_at: string
          idea: string
          wedding_id: string
        }
        Insert: {
          answer: string
          created_at?: string
          idea: string
          wedding_id: string
        }
        Update: {
          answer?: string
          created_at?: string
          idea?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_idea_answers_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          category: string | null
          created_at: string
          due_on: string | null
          id: string
          note: string | null
          owner_name: string | null
          priority: string
          status: string
          title: string
          wedding_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          due_on?: string | null
          id?: string
          note?: string | null
          owner_name?: string | null
          priority?: string
          status?: string
          title: string
          wedding_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          due_on?: string | null
          id?: string
          note?: string | null
          owner_name?: string | null
          priority?: string
          status?: string
          title?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      wedding_collaborators: {
        Row: {
          email: string
          id: string
          invited_at: string
          joined_at: string | null
          status: string
          user_id: string | null
          wedding_id: string
        }
        Insert: {
          email: string
          id?: string
          invited_at?: string
          joined_at?: string | null
          status?: string
          user_id?: string | null
          wedding_id: string
        }
        Update: {
          email?: string
          id?: string
          invited_at?: string
          joined_at?: string | null
          status?: string
          user_id?: string | null
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wedding_collaborators_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wedding_collaborators_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      weddings: {
        Row: {
          ceremony_chairs_per_side: number
          address_area: string | null
          address_city: string | null
          address_country: string | null
          address_line: string | null
          address_postal_code: string | null
          address_visibility: Database["public"]["Enums"]["address_visibility"]
          allow_guests_add_children: boolean
          allow_guests_add_partner: boolean
          allow_rsvp_maybe: boolean
          autonomy: string
          ceremony_reserved_rows: number
          ceremony_rows: number
          created_at: string
          default_locale: string
          faire_part_copy: Json
          guest_count_target: number | null
          guest_join_auth_mode: string
          guest_modules: Json
          id: string
          join_code: string
          max_children_per_guest: number | null
          owner_id: string
          owner_partner: number
          partner_collaborator_id: string | null
          partner_one: string | null
          partner_two: string | null
          rsvp_form_questions: Json | null
          sms_brevo_api_key: string | null
          sms_sender: string | null
          sms_template: string | null
          style_vibe: string | null
          venue_address: string | null
          venue_name: string | null
        }
        Insert: {
          ceremony_chairs_per_side?: number
          address_area?: string | null
          address_city?: string | null
          address_country?: string | null
          address_line?: string | null
          address_postal_code?: string | null
          address_visibility?: Database["public"]["Enums"]["address_visibility"]
          allow_guests_add_children?: boolean
          allow_guests_add_partner?: boolean
          allow_rsvp_maybe?: boolean
          autonomy?: string
          ceremony_reserved_rows?: number
          ceremony_rows?: number
          created_at?: string
          default_locale?: string
          faire_part_copy?: Json
          guest_count_target?: number | null
          guest_join_auth_mode?: string
          guest_modules?: Json
          id?: string
          join_code?: string
          max_children_per_guest?: number | null
          owner_id: string
          owner_partner?: number
          partner_collaborator_id?: string | null
          partner_one?: string | null
          partner_two?: string | null
          rsvp_form_questions?: Json | null
          sms_brevo_api_key?: string | null
          sms_sender?: string | null
          sms_template?: string | null
          style_vibe?: string | null
          venue_address?: string | null
          venue_name?: string | null
        }
        Update: {
          ceremony_chairs_per_side?: number
          address_area?: string | null
          address_city?: string | null
          address_country?: string | null
          address_line?: string | null
          address_postal_code?: string | null
          address_visibility?: Database["public"]["Enums"]["address_visibility"]
          allow_guests_add_children?: boolean
          allow_guests_add_partner?: boolean
          allow_rsvp_maybe?: boolean
          autonomy?: string
          ceremony_reserved_rows?: number
          ceremony_rows?: number
          created_at?: string
          default_locale?: string
          faire_part_copy?: Json
          guest_count_target?: number | null
          guest_join_auth_mode?: string
          guest_modules?: Json
          id?: string
          join_code?: string
          max_children_per_guest?: number | null
          owner_id?: string
          owner_partner?: number
          partner_collaborator_id?: string | null
          partner_one?: string | null
          partner_two?: string | null
          rsvp_form_questions?: Json | null
          sms_brevo_api_key?: string | null
          sms_sender?: string | null
          sms_template?: string | null
          style_vibe?: string | null
          venue_address?: string | null
          venue_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "weddings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assistant_add_offer: {
        Args: {
          p_line_ids: string[]
          p_offer: Json
          p_supplier_id: string
          p_supplier_name: string
          p_wedding_id: string
        }
        Returns: string
      }
      assistant_changes: {
        Args: { p_wedding_id: string }
        Returns: {
          action: string
          activity_id: string
          batch: string
          became: Json | null
          kind: string
          made_at: string
          name: string
          row_id: string
          via: string
          was: Json | null
        }[]
      }
      assistant_remove: {
        Args: {
          p_ids: string[]
          p_kind: string
          p_mode?: string
          p_wedding_id: string
        }
        Returns: {
          cautions: string[]
          details: Json | null
          id: string
          refused: string | null
        }[]
      }
      assistant_set_stay: {
        Args: {
          p_bed_id?: string
          p_guest_ids: string[]
          p_own_lodging?: boolean
          p_partners: number[]
          p_place_id?: string
          p_room_id?: string
          p_wedding_id: string
        }
        Returns: string[]
      }
      assistant_update_offer: {
        Args: {
          p_chosen?: boolean
          p_line_ids?: string[]
          p_offer: Json
          p_offer_id: string
          p_wedding_id: string
        }
        Returns: undefined
      }
      undo_assistant_changes: {
        Args: { p_activity_ids: string[]; p_wedding_id: string }
        Returns: {
          activity_id: string
          reason: string | null
        }[]
      }
      assistant_weddings: {
        Args: Record<PropertyKey, never>
        Returns: {
          allow_rsvp_maybe: boolean
          city: string | null
          default_locale: string
          first_day: string | null
          guest_count_target: number | null
          id: string
          last_day: string | null
          partner_one: string | null
          partner_two: string | null
          venue_name: string | null
        }[]
      }
      wedding_assistants: {
        Args: { p_wedding_id: string }
        Returns: {
          assistant: string | null
          client_id: string | null
          granted_at: string
          is_me: boolean
          organiser: string
        }[]
      }
      accept_pending_invites: { Args: Record<PropertyKey, never>; Returns: undefined }
      consume_translation_quota: { Args: { p_form_id: string }; Returns: string }
      first_day: {
        Args: { w: Database["public"]["Tables"]["weddings"]["Row"] }
        Returns: string | null
      }
      last_day: {
        Args: { w: Database["public"]["Tables"]["weddings"]["Row"] }
        Returns: string | null
      }
      consume_wedding_translation_quota: {
        Args: { p_wedding_id: string }
        Returns: string
      }
      invitation_recipient_exists: {
        Args: { p_email: string; p_wedding_id: string }
        Returns: boolean
      }
      list_collaborators: {
        Args: { p_wedding_id: string }
        Returns: {
          email: string
          id: string
          invited_at: string
          joined_at: string | null
          profile_full_name: string | null
          status: string
          user_id: string | null
          wedding_id: string
        }[]
      }
      _cluster_key: { Args: { p_ids: string[] }; Returns: string }
      _guest_matches: {
        Args: {
          a_age: number
          a_first: string
          a_last: string
          b_age: number
          b_first: string
          b_last: string
        }
        Returns: boolean
      }
      _guest_page_content: {
        Args: { p_attending: boolean; p_wedding_id: string }
        Returns: Json
      }
      _merge_guests: {
        Args: { p_source_id: string; p_target_id: string }
        Returns: string
      }
      create_guest_with_links: {
        Args: {
          p_age_years?: number
          p_email?: string
          p_first_name: string
          p_group_ids?: string[]
          p_last_name?: string
          p_new_children?: Json[]
          p_new_partner?: Json
          p_notes?: string
          p_parent_ids?: string[]
          p_partner_id?: string
          p_phone?: string
          p_primary_group?: string
          p_role?: string
          p_wedding_id: string
        }
        Returns: {
          added_by_guest_id: string | null
          age_years: number | null
          can_add_kids: boolean | null
          can_add_partner: boolean | null
          ceremony_row: number | null
          ceremony_side: string | null
          created_at: string
          email: string | null
          first_name: string
          guest_group: string | null
          id: string
          invite_token: string
          last_name: string | null
          notes: string | null
          phone: string | null
          profile_id: string | null
          role: string | null
          room_block_id: string | null
          rsvp_reminder_sent_at: string | null
          seating_table_id: string | null
          wedding_id: string
        }
        SetofOptions: {
          from: "*"
          to: "guests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      find_duplicate_groups: { Args: { p_wedding_id: string }; Returns: Json }
      find_guest_for_join: {
        Args: {
          p_first_name: string
          p_join_code: string
          p_last_name?: string | null
        }
        Returns: Json
      }
      check_join_email: {
        Args: { p_email: string; p_guest_id: string; p_join_code: string }
        Returns: Json
      }
      secure_guest_invitation: {
        Args: { p_guest_id: string; p_join_code: string }
        Returns: Json
      }
      set_guest_email: { Args: { p_email: string; p_token: string }; Returns: Json }
      reset_guest_access: { Args: { p_guest_id: string }; Returns: Json }
      claim_guest_access: { Args: { p_guest_id: string }; Returns: Json }
      get_guest_access_options: {
        Args: { p_first_name?: string | null; p_join_code?: string | null }
        Returns: Json
      }
      get_guest_email_status: { Args: { p_token: string }; Returns: Json }
      get_guest_page: { Args: { p_token: string }; Returns: Json }
      get_invitation: { Args: { p_token: string }; Returns: Json }
      get_invitation_rsvp_forms: { Args: { p_token: string }; Returns: Json }
      get_wedding_by_join_code: { Args: { p_join_code: string }; Returns: Json }
      get_wedding_page_by_join_code: { Args: { p_join_code: string }; Returns: Json }
      get_wedding_owner: {
        Args: { p_wedding_id: string }
        Returns: {
          email: string
          full_name: string
        }[]
      }
      hide_duplicate_cluster: {
        Args: { p_guest_ids: string[]; p_wedding_id: string }
        Returns: undefined
      }
      keepalive_ping: {
        Args: Record<PropertyKey, never>
        Returns: { ping_count: number; pinged_at: string }[]
      }
      list_hidden_merge_clusters: {
        Args: { p_wedding_id: string }
        Returns: Json
      }
      owner_merge_guests: {
        Args: {
          p_source_guest_id: string
          p_target_guest_id: string
          p_target_overrides?: Json
        }
        Returns: Json
      }
      rsvp_merge_into: {
        Args: { p_target_guest_id: string; p_token: string }
        Returns: Json
      }
      rsvp_register_companion: {
        Args: {
          p_first_name: string
          p_kind: string
          p_last_name?: string
          p_resolve?: string
          p_token: string
        }
        Returns: Json
      }
      choose_budget_quote: { Args: { p_quote_id: string }; Returns: undefined }
      save_budget_category: {
        Args: {
          p_complete: boolean
          p_name: string | null
          p_new_name: string
          p_planned_amount: number | null
          p_wedding_id: string
        }
        Returns: undefined
      }
      save_budget_quote: {
        Args: { p_line_ids: string[]; p_quote: Json; p_wedding_id: string }
        Returns: undefined
      }
      save_seating_plan: {
        Args: { p_change: Json; p_revision: number; p_wedding_id: string }
        Returns: number
      }
      save_stay_rooms: {
        Args: { p_room_block_id: string; p_rooms: Json }
        Returns: undefined
      }
      submit_companion_rsvp: {
        Args: {
          p_companion_guest_id: string
          p_dietary_notes?: string
          p_status: string
          p_token: string
        }
        Returns: Json
      }
      mark_welcome_seen: {
        Args: { p_token: string }
        Returns: Json
      }
      set_guest_locale: {
        Args: { p_locale: string | null; p_token: string }
        Returns: Json
      }
      submit_form_response: {
        Args: {
          p_answers: Json
          p_for_guest_id?: string
          p_form_id: string
          p_token: string
        }
        Returns: Json
      }
      submit_rsvp: {
        Args: {
          p_dietary_notes?: string
          p_message?: string
          p_status: string
          p_token: string
        }
        Returns: undefined
      }
      submit_rsvp_response: {
        Args: {
          p_answers?: Json
          p_companions?: Json
          p_form_id: string | null
          p_status: string
          p_token: string
        }
        Returns: Json
      }
      swap_partners: {
        Args: { p_wedding_id: string }
        Returns: { owner_partner: number; partner_one: string | null; partner_two: string | null }[]
      }
      unhide_duplicate_cluster: {
        Args: { p_guest_ids: string[]; p_wedding_id: string }
        Returns: undefined
      }
    }
    Enums: {
      address_visibility: "hidden" | "area" | "partial" | "venue" | "full"
      guest_relationship_kind: "parent_of" | "partner_of"
      rsvp_status: "pending" | "attending" | "maybe" | "declined"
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
    Enums: {
      address_visibility: ["hidden", "area", "partial", "venue", "full"],
      guest_relationship_kind: ["parent_of", "partner_of"],
      rsvp_status: ["pending", "attending", "maybe", "declined"],
    },
  },
} as const
