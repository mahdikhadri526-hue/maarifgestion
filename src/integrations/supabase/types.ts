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
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      attendance_agents: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          descriptors: NonNullable<Json>
          full_name: string
          hire_date: string | null
          id: string
          matricule: string | null
          multi_pdv: boolean
          notes: string | null
          pdv_id: string
          poste: string | null
          staff_level: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          descriptors?: NonNullable<Json>
          full_name: string
          hire_date?: string | null
          id?: string
          matricule?: string | null
          multi_pdv?: boolean
          notes?: string | null
          pdv_id: string
          poste?: string | null
          staff_level?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          descriptors?: NonNullable<Json>
          full_name?: string
          hire_date?: string | null
          id?: string
          matricule?: string | null
          multi_pdv?: boolean
          notes?: string | null
          pdv_id?: string
          poste?: string | null
          staff_level?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_agents_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_punches: {
        Row: {
          agent_id: string | null
          agent_name: string
          created_at: string
          created_by: string | null
          device_label: string | null
          id: string
          match_score: number | null
          method: string
          original_punched_at: string | null
          pdv_id: string
          punch_date: string
          punch_type: string
          punched_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          agent_name: string
          created_at?: string
          created_by?: string | null
          device_label?: string | null
          id?: string
          match_score?: number | null
          method?: string
          original_punched_at?: string | null
          pdv_id: string
          punch_date?: string
          punch_type: string
          punched_at?: string
          updated_at?: string
        }
        Update: {
          agent_id?: string | null
          agent_name?: string
          created_at?: string
          created_by?: string | null
          device_label?: string | null
          id?: string
          match_score?: number | null
          method?: string
          original_punched_at?: string | null
          pdv_id?: string
          punch_date?: string
          punch_type?: string
          punched_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_punches_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "attendance_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_punches_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      autocontrol_ingredient_units: {
        Row: {
          fiche_type: string
          ingredient_name: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          fiche_type: string
          ingredient_name: string
          unit: string
        }
        Update: {
          fiche_type?: string
          ingredient_name?: string
          unit?: string
        }
        Relationships: []
      }
      autocontrol_shared_shelf_life_settings: {
        Row: {
          control_key: string
          shelf_life_days: number
        }
        ComputedFields: never
        Insert: {
          control_key: string
          shelf_life_days: number
        }
        Update: {
          control_key?: string
          shelf_life_days?: number
        }
        Relationships: []
      }
      autocontrol_shelf_life_settings: {
        Row: {
          control_key: string
          pdv_id: string
          shelf_life_days: number
        }
        ComputedFields: never
        Insert: {
          control_key: string
          pdv_id: string
          shelf_life_days: number
        }
        Update: {
          control_key?: string
          pdv_id?: string
          shelf_life_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "autocontrol_shelf_life_settings_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      autocontrols: {
        Row: {
          article: string
          collaborateur: string
          control_date: string
          created_at: string
          dlc: string | null
          extra_data: Json | null
          fiche_type: string
          id: string
          lot_number: string | null
          notes: string | null
          pdv_id: string
          quantity: number | null
          updated_at: string
          visa_manager: string | null
        }
        ComputedFields: never
        Insert: {
          article: string
          collaborateur: string
          control_date: string
          created_at?: string
          dlc?: string | null
          extra_data?: Json | null
          fiche_type: string
          id?: string
          lot_number?: string | null
          notes?: string | null
          pdv_id?: string
          quantity?: number | null
          updated_at?: string
          visa_manager?: string | null
        }
        Update: {
          article?: string
          collaborateur?: string
          control_date?: string
          created_at?: string
          dlc?: string | null
          extra_data?: Json | null
          fiche_type?: string
          id?: string
          lot_number?: string | null
          notes?: string | null
          pdv_id?: string
          quantity?: number | null
          updated_at?: string
          visa_manager?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "autocontrols_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_access_attempts: {
        Row: {
          attempts: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          attempts: number
          key: string
          window_start?: string
        }
        Update: {
          attempts?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      cash_access_config: {
        Row: {
          id: boolean
          password_hash: string
          password_salt: string
          session_version: number
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          password_hash: string
          password_salt: string
          session_version?: number
        }
        Update: {
          id?: boolean
          password_hash?: string
          password_salt?: string
          session_version?: number
        }
        Relationships: []
      }
      cash_access_sessions: {
        Row: {
          expires_at: string
          pdv_id: string
          session_version: number
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          pdv_id: string
          session_version: number
          token_hash: string
          user_id: string
        }
        Update: {
          expires_at?: string
          pdv_id?: string
          session_version?: number
          token_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_access_sessions_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_count_options: {
        Row: {
          active: boolean
          label: string | null
          number: number
          pdv_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          label?: string | null
          number: number
          pdv_id: string
        }
        Update: {
          active?: boolean
          label?: string | null
          number?: number
          pdv_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_count_options_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_handovers: {
        Row: {
          cash_register: string | null
          count_day: string | null
          count_label: string | null
          count_number: number | null
          count_type: string | null
          created_at: string
          created_by: string
          credits: NonNullable<Json>
          denominations: NonNullable<Json>
          denominations_in_dirhams: boolean
          id: string
          incoming_manager: string
          large_notes_amount: number
          occurred_at: string
          outgoing_manager: string
          pdv_id: string
        }
        ComputedFields: never
        Insert: {
          cash_register?: string | null
          count_day?: never
          count_label?: string | null
          count_number?: number | null
          count_type?: string | null
          created_at?: string
          created_by: string
          credits?: NonNullable<Json>
          denominations?: NonNullable<Json>
          denominations_in_dirhams?: boolean
          id?: string
          incoming_manager: string
          large_notes_amount?: number
          occurred_at: string
          outgoing_manager: string
          pdv_id: string
        }
        Update: {
          cash_register?: string | null
          count_day?: never
          count_label?: string | null
          count_number?: number | null
          count_type?: string | null
          created_at?: string
          created_by?: string
          credits?: NonNullable<Json>
          denominations?: NonNullable<Json>
          denominations_in_dirhams?: boolean
          id?: string
          incoming_manager?: string
          large_notes_amount?: number
          occurred_at?: string
          outgoing_manager?: string
          pdv_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_handovers_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      claim_products: {
        Row: {
          created_at: string
          id: string
          name: string
          pdv_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          pdv_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          pdv_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "claim_products_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      claims_returns: {
        Row: {
          action_corrective: string | null
          claim_type: string | null
          created_at: string
          created_by: string | null
          description: string | null
          entry_date: string
          entry_time: string | null
          id: string
          kind: string
          manager: string | null
          origine: string | null
          pdv_id: string
          produit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_corrective?: string | null
          claim_type?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          entry_date: string
          entry_time?: string | null
          id?: string
          kind: string
          manager?: string | null
          origine?: string | null
          pdv_id: string
          produit?: string | null
          updated_at?: string
        }
        Update: {
          action_corrective?: string | null
          claim_type?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          entry_date?: string
          entry_time?: string | null
          id?: string
          kind?: string
          manager?: string | null
          origine?: string | null
          pdv_id?: string
          produit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "claims_returns_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      cleaning_logs: {
        Row: {
          collaborateur: string
          created_at: string
          id: string
          log_date: string
          notes: string | null
          pdv_id: string
          quality_conformity: string | null
          quality_tasks: NonNullable<Json>
          quality_validator: string | null
          tasks: NonNullable<Json>
          updated_at: string
          visa_manager: string | null
          zone: string
        }
        ComputedFields: never
        Insert: {
          collaborateur: string
          created_at?: string
          id?: string
          log_date: string
          notes?: string | null
          pdv_id?: string
          quality_conformity?: string | null
          quality_tasks?: NonNullable<Json>
          quality_validator?: string | null
          tasks?: NonNullable<Json>
          updated_at?: string
          visa_manager?: string | null
          zone: string
        }
        Update: {
          collaborateur?: string
          created_at?: string
          id?: string
          log_date?: string
          notes?: string | null
          pdv_id?: string
          quality_conformity?: string | null
          quality_tasks?: NonNullable<Json>
          quality_validator?: string | null
          tasks?: NonNullable<Json>
          updated_at?: string
          visa_manager?: string | null
          zone?: string
        }
        Relationships: [
          {
            foreignKeyName: "cleaning_logs_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_order_items: {
        Row: {
          customer_order_id: string
          id: string
          position: number
          product_name: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          customer_order_id: string
          id?: string
          position?: number
          product_name: string
          quantity: number
        }
        Update: {
          customer_order_id?: string
          id?: string
          position?: number
          product_name?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "customer_order_items_customer_order_id_fkey"
            columns: ["customer_order_id"]
            isOneToOne: false
            referencedRelation: "customer_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_orders: {
        Row: {
          created_at: string
          created_by: string
          customer_name: string
          delivered: boolean
          fulfillment_method: string | null
          id: string
          order_kind: string
          paid: boolean
          pdv_id: string
          phone: string
          pickup_date: string
          pickup_time: string | null
          taken_by: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          customer_name: string
          delivered?: boolean
          fulfillment_method?: string | null
          id?: string
          order_kind?: string
          paid?: boolean
          pdv_id: string
          phone: string
          pickup_date: string
          pickup_time?: string | null
          taken_by: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          customer_name?: string
          delivered?: boolean
          fulfillment_method?: string | null
          id?: string
          order_kind?: string
          paid?: boolean
          pdv_id?: string
          phone?: string
          pickup_date?: string
          pickup_time?: string | null
          taken_by?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_orders_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      ecart_entries: {
        Row: {
          categorie: string
          created_at: string
          entrees: number
          entry_date: string
          id: string
          notes: string | null
          pdv_id: string
          performed_by: string | null
          produit: string
          stock_final: number
          stock_initial: number
          updated_at: string
          ventes: number
          zone: string
        }
        ComputedFields: never
        Insert: {
          categorie?: string
          created_at?: string
          entrees?: number
          entry_date: string
          id?: string
          notes?: string | null
          pdv_id: string
          performed_by?: string | null
          produit: string
          stock_final?: number
          stock_initial?: number
          updated_at?: string
          ventes?: number
          zone?: string
        }
        Update: {
          categorie?: string
          created_at?: string
          entrees?: number
          entry_date?: string
          id?: string
          notes?: string | null
          pdv_id?: string
          performed_by?: string | null
          produit?: string
          stock_final?: number
          stock_initial?: number
          updated_at?: string
          ventes?: number
          zone?: string
        }
        Relationships: [
          {
            foreignKeyName: "ecart_entries_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      ecart_lines: {
        Row: {
          created_at: string
          entry_date: string
          id: string
          item: string
          pdv_id: string
          qty: number
          section: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_date: string
          id?: string
          item: string
          pdv_id: string
          qty?: number
          section: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          entry_date?: string
          id?: string
          item?: string
          pdv_id?: string
          qty?: number
          section?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ecart_lines_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      ecart_sale_articles: {
        Row: {
          created_at: string
          dose: number
          id: string
          name: string
          product: string
          sort_order: number
          updated_at: string
          zone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dose?: number
          id?: string
          name: string
          product: string
          sort_order?: number
          updated_at?: string
          zone: string
        }
        Update: {
          created_at?: string
          dose?: number
          id?: string
          name?: string
          product?: string
          sort_order?: number
          updated_at?: string
          zone?: string
        }
        Relationships: []
      }
      finished_products: {
        Row: {
          active: boolean
          category: string | null
          code: string
          created_at: string
          id: string
          name: string
          notes: string | null
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string | null
          code: string
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          unit?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string | null
          code?: string
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      fridge_equipments: {
        Row: {
          active: boolean
          code: string
          created_at: string
          id: string
          name: string
          pdv_id: string
          sort_order: number
          type: string
          updated_at: string
          zone: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          id?: string
          name: string
          pdv_id: string
          sort_order?: number
          type: string
          updated_at?: string
          zone: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          id?: string
          name?: string
          pdv_id?: string
          sort_order?: number
          type?: string
          updated_at?: string
          zone?: string
        }
        Relationships: [
          {
            foreignKeyName: "fridge_equipments_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      fridge_slots: {
        Row: {
          created_at: string
          hour: number
          id: string
          label: string
          minute: number
          pdv_id: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hour: number
          id?: string
          label: string
          minute?: number
          pdv_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          hour?: number
          id?: string
          label?: string
          minute?: number
          pdv_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fridge_slots_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      fridge_temperature_limits: {
        Row: {
          equipment_code: string
          pdv_id: string
          product_temp_max: number | null
          product_temp_min: number | null
          temp_max: number | null
          temp_min: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          equipment_code: string
          pdv_id: string
          product_temp_max?: number | null
          product_temp_min?: number | null
          temp_max?: number | null
          temp_min?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          equipment_code?: string
          pdv_id?: string
          product_temp_max?: number | null
          product_temp_min?: number | null
          temp_max?: number | null
          temp_min?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fridge_temperature_limits_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      fridge_temperatures: {
        Row: {
          action_corrective: string | null
          commentaire: string | null
          conformite: string | null
          control_date: string
          created_at: string
          equipment_code: string
          equipment_name: string
          equipment_type: string
          id: string
          pdv_id: string
          performed_by: string
          product_conformite: string | null
          product_temperature: number | null
          quality_completed_at: string | null
          quality_corrective_action: string | null
          slot: string
          temperature_bas: number | null
          temperature_haut: number | null
          updated_at: string
          visa_manager: string | null
          zone: string
        }
        ComputedFields: never
        Insert: {
          action_corrective?: string | null
          commentaire?: string | null
          conformite?: string | null
          control_date: string
          created_at?: string
          equipment_code: string
          equipment_name: string
          equipment_type: string
          id?: string
          pdv_id?: string
          performed_by: string
          product_conformite?: string | null
          product_temperature?: number | null
          quality_completed_at?: string | null
          quality_corrective_action?: string | null
          slot: string
          temperature_bas?: number | null
          temperature_haut?: number | null
          updated_at?: string
          visa_manager?: string | null
          zone: string
        }
        Update: {
          action_corrective?: string | null
          commentaire?: string | null
          conformite?: string | null
          control_date?: string
          created_at?: string
          equipment_code?: string
          equipment_name?: string
          equipment_type?: string
          id?: string
          pdv_id?: string
          performed_by?: string
          product_conformite?: string | null
          product_temperature?: number | null
          quality_completed_at?: string | null
          quality_corrective_action?: string | null
          slot?: string
          temperature_bas?: number | null
          temperature_haut?: number | null
          updated_at?: string
          visa_manager?: string | null
          zone?: string
        }
        Relationships: [
          {
            foreignKeyName: "fridge_temperatures_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      glace_grammage: {
        Row: {
          article: string
          created_at: string
          grammage_grams: number
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article: string
          created_at?: string
          grammage_grams?: number
          id?: string
          updated_at?: string
        }
        Update: {
          article?: string
          created_at?: string
          grammage_grams?: number
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      glace_storage_capacity: {
        Row: {
          article: string
          capacity: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article: string
          capacity?: number | null
          updated_at?: string
        }
        Update: {
          article?: string
          capacity?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      glace_stuff_controls: {
        Row: {
          action_corrective: string | null
          anomalie: string | null
          collaborateur: string | null
          control_date: string
          created_at: string
          id: string
          line_index: number
          lot_number: string | null
          non_conformite: boolean | null
          notes: string | null
          parfum: string | null
          pdv_id: string
          plastique: boolean | null
          slot: string
          updated_at: string
          visa_manager: string | null
          zone: string
        }
        ComputedFields: never
        Insert: {
          action_corrective?: string | null
          anomalie?: string | null
          collaborateur?: string | null
          control_date: string
          created_at?: string
          id?: string
          line_index?: number
          lot_number?: string | null
          non_conformite?: boolean | null
          notes?: string | null
          parfum?: string | null
          pdv_id?: string
          plastique?: boolean | null
          slot: string
          updated_at?: string
          visa_manager?: string | null
          zone?: string
        }
        Update: {
          action_corrective?: string | null
          anomalie?: string | null
          collaborateur?: string | null
          control_date?: string
          created_at?: string
          id?: string
          line_index?: number
          lot_number?: string | null
          non_conformite?: boolean | null
          notes?: string | null
          parfum?: string | null
          pdv_id?: string
          plastique?: boolean | null
          slot?: string
          updated_at?: string
          visa_manager?: string | null
          zone?: string
        }
        Relationships: []
      }
      hr_balance_entries: {
        Row: {
          agent_id: string
          created_at: string
          created_by: string | null
          days: number
          entry_date: string
          id: string
          kind: string
          pdv_id: string
          reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          created_at?: string
          created_by?: string | null
          days?: number
          entry_date?: string
          id?: string
          kind: string
          pdv_id: string
          reason?: string | null
          updated_at?: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          created_by?: string | null
          days?: number
          entry_date?: string
          id?: string
          kind?: string
          pdv_id?: string
          reason?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_balance_entries_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "attendance_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_balance_entries_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_holidays: {
        Row: {
          created_at: string
          holiday_date: string
          id: string
          label: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          holiday_date: string
          id?: string
          label: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          holiday_date?: string
          id?: string
          label?: string
          updated_at?: string
        }
        Relationships: []
      }
      hr_schedules: {
        Row: {
          agent_id: string
          created_at: string
          created_by: string | null
          day_type: string
          end_time: string | null
          id: string
          notes: string | null
          pdv_id: string
          start_time: string | null
          updated_at: string
          work_date: string
          work_shift: string | null
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          created_at?: string
          created_by?: string | null
          day_type?: string
          end_time?: string | null
          id?: string
          notes?: string | null
          pdv_id: string
          start_time?: string | null
          updated_at?: string
          work_date: string
          work_shift?: string | null
        }
        Update: {
          agent_id?: string
          created_at?: string
          created_by?: string | null
          day_type?: string
          end_time?: string | null
          id?: string
          notes?: string | null
          pdv_id?: string
          start_time?: string | null
          updated_at?: string
          work_date?: string
          work_shift?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_schedules_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "attendance_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_schedules_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      initial_stocks: {
        Row: {
          carton_enabled: boolean
          created_at: string
          dlc_alert_days: number | null
          id: string
          min_quantity: number
          paquet_enabled: boolean
          pdv_id: string
          piece_hidden: boolean
          pieces_per_carton: number
          pieces_per_paquet: number
          product_id: string
          quantity: number
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          carton_enabled?: boolean
          created_at?: string
          dlc_alert_days?: number | null
          id?: string
          min_quantity?: number
          paquet_enabled?: boolean
          pdv_id?: string
          piece_hidden?: boolean
          pieces_per_carton?: number
          pieces_per_paquet?: number
          product_id: string
          quantity?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          carton_enabled?: boolean
          created_at?: string
          dlc_alert_days?: number | null
          id?: string
          min_quantity?: number
          paquet_enabled?: boolean
          pdv_id?: string
          piece_hidden?: boolean
          pieces_per_carton?: number
          pieces_per_paquet?: number
          product_id?: string
          quantity?: number
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "initial_stocks_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_counts: {
        Row: {
          counted_by_user_id: string
          counter_slot: string
          id: string
          line_id: string
          mise_en_place_qty: number | null
          pdv_id: string
          session_id: string
          stock_qty: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          counted_by_user_id: string
          counter_slot: string
          id?: string
          line_id: string
          mise_en_place_qty?: number | null
          pdv_id?: string
          session_id: string
          stock_qty?: number | null
          updated_at?: string
        }
        Update: {
          counted_by_user_id?: string
          counter_slot?: string
          id?: string
          line_id?: string
          mise_en_place_qty?: number | null
          pdv_id?: string
          session_id?: string
          stock_qty?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_counts_line_id_fkey"
            columns: ["line_id"]
            isOneToOne: false
            referencedRelation: "inventory_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_counts_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_counts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "inventory_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_lines: {
        Row: {
          category: string
          created_at: string
          id: string
          lot_id: string | null
          lot_number: string | null
          pdv_id: string
          product_id: string
          product_name: string
          session_id: string
          sort_order: number
          theoretical_qty: number
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          lot_id?: string | null
          lot_number?: string | null
          pdv_id?: string
          product_id: string
          product_name: string
          session_id: string
          sort_order?: number
          theoretical_qty?: number
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          lot_id?: string | null
          lot_number?: string | null
          pdv_id?: string
          product_id?: string
          product_name?: string
          session_id?: string
          sort_order?: number
          theoretical_qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_lines_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_lines_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "inventory_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_resolutions: {
        Row: {
          final_mise_en_place_qty: number | null
          final_stock_qty: number | null
          id: string
          line_id: string
          pdv_id: string
          resolved_at: string
          resolved_by: string | null
          session_id: string
          variance_vs_theoretical: number | null
        }
        ComputedFields: never
        Insert: {
          final_mise_en_place_qty?: number | null
          final_stock_qty?: number | null
          id?: string
          line_id: string
          pdv_id?: string
          resolved_at?: string
          resolved_by?: string | null
          session_id: string
          variance_vs_theoretical?: number | null
        }
        Update: {
          final_mise_en_place_qty?: number | null
          final_stock_qty?: number | null
          id?: string
          line_id?: string
          pdv_id?: string
          resolved_at?: string
          resolved_by?: string | null
          session_id?: string
          variance_vs_theoretical?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_resolutions_line_id_fkey"
            columns: ["line_id"]
            isOneToOne: false
            referencedRelation: "inventory_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_resolutions_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_resolutions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "inventory_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_sessions: {
        Row: {
          closed_at: string | null
          counter_a_done: boolean
          counter_a_user_id: string | null
          counter_b_done: boolean
          counter_b_user_id: string | null
          created_at: string
          created_by: string | null
          id: string
          label: string
          pdv_id: string
          session_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          counter_a_done?: boolean
          counter_a_user_id?: string | null
          counter_b_done?: boolean
          counter_b_user_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          label: string
          pdv_id?: string
          session_date?: string
          status?: string
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          counter_a_done?: boolean
          counter_a_user_id?: string | null
          counter_b_done?: boolean
          counter_b_user_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string
          pdv_id?: string
          session_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_sessions_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      label_categories: {
        Row: {
          id: string
          name: string
          pdv_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          pdv_id: string
        }
        Update: {
          id?: string
          name?: string
          pdv_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "label_categories_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      label_pdv_mirrors: {
        Row: {
          created_at: string
          pdv_id: string
          source_pdv_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          pdv_id: string
          source_pdv_id: string
        }
        Update: {
          created_at?: string
          pdv_id?: string
          source_pdv_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "label_pdv_mirrors_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: true
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "label_pdv_mirrors_source_pdv_id_fkey"
            columns: ["source_pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      label_pdv_print_settings: {
        Row: {
          pdv_id: string
          settings: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          pdv_id: string
          settings?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          pdv_id?: string
          settings?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "label_pdv_print_settings_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: true
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      label_print_settings: {
        Row: {
          settings: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          settings?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          settings?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      label_products: {
        Row: {
          allergens: string
          category: string
          created_at: string
          custom_lines: string
          dlc: string
          id: string
          ingredients: string
          lot: string
          name: string
          pdv_id: string
          photo: string | null
          production_date: string
          shelf_life_days: number | null
          source_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allergens: string
          category?: string
          created_at?: string
          custom_lines?: string
          dlc: string
          id?: string
          ingredients: string
          lot: string
          name: string
          pdv_id: string
          photo?: string | null
          production_date: string
          shelf_life_days?: number | null
          source_id?: string | null
          updated_at?: string
        }
        Update: {
          allergens?: string
          category?: string
          created_at?: string
          custom_lines?: string
          dlc?: string
          id?: string
          ingredients?: string
          lot?: string
          name?: string
          pdv_id?: string
          photo?: string | null
          production_date?: string
          shelf_life_days?: number | null
          source_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "label_products_category_pdv_fk"
            columns: ["pdv_id", "category"]
            isOneToOne: false
            referencedRelation: "label_categories"
            referencedColumns: ["pdv_id", "name"]
          },
          {
            foreignKeyName: "label_products_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "label_products_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "label_products"
            referencedColumns: ["id"]
          },
        ]
      }
      lot_entries: {
        Row: {
          created_at: string
          entry_date: string
          expiry_date: string
          id: string
          lot_number: string
          pdv_id: string
          product_id: string
          quantity: number
          remaining_quantity: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_date: string
          expiry_date: string
          id?: string
          lot_number: string
          pdv_id?: string
          product_id: string
          quantity: number
          remaining_quantity?: number
        }
        Update: {
          created_at?: string
          entry_date?: string
          expiry_date?: string
          id?: string
          lot_number?: string
          pdv_id?: string
          product_id?: string
          quantity?: number
          remaining_quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "lot_entries_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      material_hidden_ingredients: {
        Row: {
          created_at: string
          ingredient_id: string
          pdv_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ingredient_id: string
          pdv_id: string
        }
        Update: {
          created_at?: string
          ingredient_id?: string
          pdv_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_hidden_ingredients_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      mise_en_place_stocks: {
        Row: {
          created_at: string
          entry_date: string
          id: string
          mep_direct_pieces: string | null
          mep_grams: string | null
          pdv_id: string
          product_id: string
          quantity: number
          updated_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_date: string
          id?: string
          mep_direct_pieces?: string | null
          mep_grams?: string | null
          pdv_id: string
          product_id: string
          quantity?: number
          updated_at?: string
          week_start?: string
        }
        Update: {
          created_at?: string
          entry_date?: string
          id?: string
          mep_direct_pieces?: string | null
          mep_grams?: string | null
          pdv_id?: string
          product_id?: string
          quantity?: number
          updated_at?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "mise_en_place_stocks_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      mise_en_place_weekly: {
        Row: {
          created_at: string
          id: string
          pdv_id: string
          product_id: string
          quantity: number
          updated_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          pdv_id: string
          product_id: string
          quantity?: number
          updated_at?: string
          week_start?: string
        }
        Update: {
          created_at?: string
          id?: string
          pdv_id?: string
          product_id?: string
          quantity?: number
          updated_at?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "mise_en_place_weekly_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      order_placed_products: {
        Row: {
          marked_at: string
          marked_by: string | null
          pdv_id: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          marked_at?: string
          marked_by?: string | null
          pdv_id?: string
          product_id: string
        }
        Update: {
          marked_at?: string
          marked_by?: string | null
          pdv_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_placed_products_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_custom_zones: {
        Row: {
          created_at: string
          id: string
          kind: string
          label: string
          pdv_id: string
          tasks: NonNullable<Json>
          updated_at: string
          zone_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          label: string
          pdv_id: string
          tasks?: NonNullable<Json>
          updated_at?: string
          zone_key: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          label?: string
          pdv_id?: string
          tasks?: NonNullable<Json>
          updated_at?: string
          zone_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdv_custom_zones_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_handover_reads: {
        Row: {
          handover_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          handover_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          handover_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdv_handover_reads_handover_id_fkey"
            columns: ["handover_id"]
            isOneToOne: false
            referencedRelation: "pdv_handovers"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_handovers: {
        Row: {
          audio_duration_seconds: number | null
          audio_mime_type: string | null
          audio_path: string | null
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          kind: string
          manager_name: string
          message: string | null
          occurred_at: string
          pdv_id: string
          photo_paths: string[]
        }
        ComputedFields: never
        Insert: {
          audio_duration_seconds?: number | null
          audio_mime_type?: string | null
          audio_path?: string | null
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          kind: string
          manager_name: string
          message?: string | null
          occurred_at?: string
          pdv_id: string
          photo_paths?: string[]
        }
        Update: {
          audio_duration_seconds?: number | null
          audio_mime_type?: string | null
          audio_path?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          kind?: string
          manager_name?: string
          message?: string | null
          occurred_at?: string
          pdv_id?: string
          photo_paths?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "pdv_handovers_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_permissions: {
        Row: {
          allowed: boolean
          created_at: string
          id: string
          pdv_id: string
          permission_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowed?: boolean
          created_at?: string
          id?: string
          pdv_id: string
          permission_key: string
          updated_at?: string
        }
        Update: {
          allowed?: boolean
          created_at?: string
          id?: string
          pdv_id?: string
          permission_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdv_permissions_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      pdv_shift_times: {
        Row: {
          created_at: string
          day_of_week: number
          end_time: string | null
          id: string
          pdv_id: string
          role: string
          shift: string
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          end_time?: string | null
          id?: string
          pdv_id: string
          role?: string
          shift: string
          start_time: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          end_time?: string | null
          id?: string
          pdv_id?: string
          role?: string
          shift?: string
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pdv_shift_times_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      pdvs: {
        Row: {
          access_code: string
          active: boolean
          code: string
          created_at: string
          default_role: Database["public"]["Enums"]["app_role"]
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_code?: string
          active?: boolean
          code: string
          created_at?: string
          default_role?: Database["public"]["Enums"]["app_role"]
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          access_code?: string
          active?: boolean
          code?: string
          created_at?: string
          default_role?: Database["public"]["Enums"]["app_role"]
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      pep_holidays: {
        Row: {
          created_at: string
          holiday_date: string
          id: string
          label: string
          pdv_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          holiday_date: string
          id?: string
          label: string
          pdv_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          holiday_date?: string
          id?: string
          label?: string
          pdv_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pep_holidays_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      pep_occurrences: {
        Row: {
          comment: string | null
          completed_at: string | null
          completed_by: string | null
          completed_by_name: string | null
          created_at: string
          due_date: string
          id: string
          original_due_date: string
          pdv_id: string
          photo_before_url: string | null
          photo_url: string | null
          status: string
          task_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          completed_at?: string | null
          completed_by?: string | null
          completed_by_name?: string | null
          created_at?: string
          due_date: string
          id?: string
          original_due_date: string
          pdv_id: string
          photo_before_url?: string | null
          photo_url?: string | null
          status?: string
          task_id: string
          updated_at?: string
        }
        Update: {
          comment?: string | null
          completed_at?: string | null
          completed_by?: string | null
          completed_by_name?: string | null
          created_at?: string
          due_date?: string
          id?: string
          original_due_date?: string
          pdv_id?: string
          photo_before_url?: string | null
          photo_url?: string | null
          status?: string
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pep_occurrences_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pep_occurrences_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "pep_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      pep_postponements: {
        Row: {
          created_at: string
          from_date: string
          id: string
          occurrence_id: string
          pdv_id: string
          postponed_by: string | null
          postponed_by_name: string | null
          reason: string | null
          task_id: string
          to_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_date: string
          id?: string
          occurrence_id: string
          pdv_id: string
          postponed_by?: string | null
          postponed_by_name?: string | null
          reason?: string | null
          task_id: string
          to_date: string
        }
        Update: {
          created_at?: string
          from_date?: string
          id?: string
          occurrence_id?: string
          pdv_id?: string
          postponed_by?: string | null
          postponed_by_name?: string | null
          reason?: string | null
          task_id?: string
          to_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "pep_postponements_occurrence_id_fkey"
            columns: ["occurrence_id"]
            isOneToOne: false
            referencedRelation: "pep_occurrences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pep_postponements_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pep_postponements_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "pep_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      pep_tasks: {
        Row: {
          active: boolean
          category: string | null
          created_at: string
          equipment: string | null
          frequency: string
          id: string
          name: string
          next_due_date: string | null
          notes: string | null
          pdv_id: string
          requires_photo: boolean
          requires_photo_before_after: boolean
          responsable: string | null
          start_date: string
          updated_at: string
          weekend_allowed: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string | null
          created_at?: string
          equipment?: string | null
          frequency: string
          id?: string
          name: string
          next_due_date?: string | null
          notes?: string | null
          pdv_id: string
          requires_photo?: boolean
          requires_photo_before_after?: boolean
          responsable?: string | null
          start_date?: string
          updated_at?: string
          weekend_allowed?: boolean
        }
        Update: {
          active?: boolean
          category?: string | null
          created_at?: string
          equipment?: string | null
          frequency?: string
          id?: string
          name?: string
          next_due_date?: string | null
          notes?: string | null
          pdv_id?: string
          requires_photo?: boolean
          requires_photo_before_after?: boolean
          responsable?: string | null
          start_date?: string
          updated_at?: string
          weekend_allowed?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pep_tasks_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      planning: {
        Row: {
          active: boolean
          agent_id: string | null
          created_at: string
          full_name: string
          hire_date: string | null
          id: string
          matricule: string | null
          multi_pdv: boolean
          pdv_id: string
          poste: string | null
          staff_level: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          agent_id?: string | null
          created_at?: string
          full_name: string
          hire_date?: string | null
          id?: string
          matricule?: string | null
          multi_pdv?: boolean
          pdv_id: string
          poste?: string | null
          staff_level?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          agent_id?: string | null
          created_at?: string
          full_name?: string
          hire_date?: string | null
          id?: string
          matricule?: string | null
          multi_pdv?: boolean
          pdv_id?: string
          poste?: string | null
          staff_level?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "planning_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "attendance_agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planning_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      product_catalog: {
        Row: {
          active: boolean
          category: string
          conditionnement: string
          created_at: string
          hidden: boolean
          id: string
          name: string
          pdv_id: string | null
          product_id: string
          sort_order: number
          stock_category_key: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          conditionnement?: string
          created_at?: string
          hidden?: boolean
          id?: string
          name: string
          pdv_id?: string | null
          product_id: string
          sort_order?: number
          stock_category_key?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          conditionnement?: string
          created_at?: string
          hidden?: boolean
          id?: string
          name?: string
          pdv_id?: string | null
          product_id?: string
          sort_order?: number
          stock_category_key?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_catalog_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      product_pack_options: {
        Row: {
          created_at: string
          id: string
          label: string
          pdv_id: string
          pieces_per_unit: number
          product_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          pdv_id: string
          pieces_per_unit: number
          product_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          pdv_id?: string
          pieces_per_unit?: number
          product_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_pack_options_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      production_entries: {
        Row: {
          created_at: string
          date: string
          finished_product_id: string
          id: string
          notes: string | null
          pdv_id: string
          performed_by: string
          quantity_produced: number
          recipe_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          finished_product_id: string
          id?: string
          notes?: string | null
          pdv_id?: string
          performed_by: string
          quantity_produced: number
          recipe_id?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          finished_product_id?: string
          id?: string
          notes?: string | null
          pdv_id?: string
          performed_by?: string
          quantity_produced?: number
          recipe_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "production_entries_finished_product_id_fkey"
            columns: ["finished_product_id"]
            isOneToOne: false
            referencedRelation: "finished_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_entries_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_entries_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      recipe_ingredients: {
        Row: {
          category: string
          created_at: string
          id: string
          notes: string | null
          product_id: string
          quantity: number
          recipe_id: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          notes?: string | null
          product_id: string
          quantity: number
          recipe_id: string
          unit?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          notes?: string | null
          product_id?: string
          quantity?: number
          recipe_id?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      recipes: {
        Row: {
          active: boolean
          created_at: string
          finished_product_id: string
          id: string
          notes: string | null
          updated_at: string
          version: number
          yield_quantity: number
          yield_unit: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          finished_product_id: string
          id?: string
          notes?: string | null
          updated_at?: string
          version?: number
          yield_quantity?: number
          yield_unit?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          finished_product_id?: string
          id?: string
          notes?: string | null
          updated_at?: string
          version?: number
          yield_quantity?: number
          yield_unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipes_finished_product_id_fkey"
            columns: ["finished_product_id"]
            isOneToOne: false
            referencedRelation: "finished_products"
            referencedColumns: ["id"]
          },
        ]
      }
      requisitions: {
        Row: {
          created_at: string
          date: string
          id: string
          pdv_id: string
          performed_by: string | null
          product_id: string
          product_name: string
          quantity: number
          type: string
          unit_used: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          id?: string
          pdv_id?: string
          performed_by?: string | null
          product_id: string
          product_name: string
          quantity: number
          type: string
          unit_used?: string
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          pdv_id?: string
          performed_by?: string | null
          product_id?: string
          product_name?: string
          quantity?: number
          type?: string
          unit_used?: string
        }
        Relationships: [
          {
            foreignKeyName: "requisitions_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      roster_names: {
        Row: {
          created_at: string
          id: string
          kind: string
          name: string
          pdv_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          name: string
          pdv_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          name?: string
          pdv_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "roster_names_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_orders: {
        Row: {
          category: string
          created_at: string
          id: string
          items: NonNullable<Json>
          notes: string | null
          order_date: string
          pdv_id: string
          performed_by: string | null
          total_items: number
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          items?: NonNullable<Json>
          notes?: string | null
          order_date: string
          pdv_id?: string
          performed_by?: string | null
          total_items?: number
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          items?: NonNullable<Json>
          notes?: string | null
          order_date?: string
          pdv_id?: string
          performed_by?: string | null
          total_items?: number
        }
        Relationships: [
          {
            foreignKeyName: "saved_orders_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_categories: {
        Row: {
          active: boolean
          base_category: string
          category_key: string
          created_at: string
          id: string
          name: string
          pdv_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          base_category: string
          category_key: string
          created_at?: string
          id?: string
          name: string
          pdv_id: string
        }
        Update: {
          active?: boolean
          base_category?: string
          category_key?: string
          created_at?: string
          id?: string
          name?: string
          pdv_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_categories_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          category: string
          created_at: string
          date: string
          destination: string | null
          id: string
          pdv_id: string
          performed_by: string | null
          product_id: string
          product_name: string
          quantity: number
          source: string | null
          type: string
          unit_used: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          date: string
          destination?: string | null
          id?: string
          pdv_id?: string
          performed_by?: string | null
          product_id: string
          product_name: string
          quantity: number
          source?: string | null
          type: string
          unit_used?: string
        }
        Update: {
          category?: string
          created_at?: string
          date?: string
          destination?: string | null
          id?: string
          pdv_id?: string
          performed_by?: string | null
          product_id?: string
          product_name?: string
          quantity?: number
          source?: string | null
          type?: string
          unit_used?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_product_groups: {
        Row: {
          created_at: string
          exported: boolean
          id: string
          name: string
          pdv_id: string
          source_ids: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exported?: boolean
          id: string
          name: string
          pdv_id: string
          source_ids: string[]
        }
        Update: {
          created_at?: string
          exported?: boolean
          id?: string
          name?: string
          pdv_id?: string
          source_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "stock_product_groups_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_ref_conversions: {
        Row: {
          conversion: string
          mep_direct_pieces: string
          mep_grams: string
          pieces_per_kg: string
          product_id: string
          unit_ref: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conversion?: string
          mep_direct_pieces?: string
          mep_grams?: string
          pieces_per_kg?: string
          product_id: string
          unit_ref?: string
          updated_at?: string
        }
        Update: {
          conversion?: string
          mep_direct_pieces?: string
          mep_grams?: string
          pieces_per_kg?: string
          product_id?: string
          unit_ref?: string
          updated_at?: string
        }
        Relationships: []
      }
      stock_total_openings: {
        Row: {
          category: string
          created_at: string
          created_by: string
          id: string
          opening_date: string
          pdv_id: string
          performed_by: string
          product_id: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          created_by?: string
          id?: string
          opening_date: string
          pdv_id: string
          performed_by: string
          product_id: string
          quantity: number
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string
          id?: string
          opening_date?: string
          pdv_id?: string
          performed_by?: string
          product_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "stock_total_openings_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      stuff_control_slot_settings: {
        Row: {
          pdv_id: string
          slots: string[]
        }
        ComputedFields: never
        Insert: {
          pdv_id: string
          slots?: string[]
        }
        Update: {
          pdv_id?: string
          slots?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "stuff_control_slot_settings_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: true
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_claims: {
        Row: {
          action_prise: string | null
          claim_date: string
          created_at: string
          created_by: string | null
          description: string | null
          fournisseur: string | null
          id: string
          lot_number: string | null
          pdv_id: string
          pieces_jointes: string | null
          produit: string | null
          quantite_nc: string | null
          responsable: string | null
          statut: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_prise?: string | null
          claim_date?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          fournisseur?: string | null
          id?: string
          lot_number?: string | null
          pdv_id: string
          pieces_jointes?: string | null
          produit?: string | null
          quantite_nc?: string | null
          responsable?: string | null
          statut?: string
          updated_at?: string
        }
        Update: {
          action_prise?: string | null
          claim_date?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          fournisseur?: string | null
          id?: string
          lot_number?: string | null
          pdv_id?: string
          pieces_jointes?: string | null
          produit?: string | null
          quantite_nc?: string | null
          responsable?: string | null
          statut?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_claims_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      tech_issue_events: {
        Row: {
          actor_name: string | null
          actor_user: string | null
          created_at: string
          details: Json | null
          event_type: string
          id: string
          issue_id: string
          pdv_id: string
        }
        ComputedFields: never
        Insert: {
          actor_name?: string | null
          actor_user?: string | null
          created_at?: string
          details?: Json | null
          event_type: string
          id?: string
          issue_id: string
          pdv_id: string
        }
        Update: {
          actor_name?: string | null
          actor_user?: string | null
          created_at?: string
          details?: Json | null
          event_type?: string
          id?: string
          issue_id?: string
          pdv_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tech_issue_events_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "tech_issues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tech_issue_events_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      tech_issues: {
        Row: {
          action_done: string | null
          assigned_to: string | null
          closed_at: string | null
          created_at: string
          deadline: string | null
          equipment: string
          handler_name: string | null
          id: string
          location: string | null
          manager_comment: string | null
          manager_validated_at: string | null
          manager_validated_by: string | null
          parts_changed: string | null
          parts_price: number | null
          pdv_id: string
          photo_url: string | null
          priority: string
          problem: string
          processing_mode: string
          repair_photo_url: string | null
          repaired_at: string | null
          reported_at: string
          reported_by: string
          reported_by_user: string | null
          service_price: number | null
          source_occurrence_id: string | null
          source_task_id: string | null
          status: string
          taken_at: string | null
          tech_comment: string | null
          tech_notes: string | null
          tech_validated_at: string | null
          tech_validated_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_done?: string | null
          assigned_to?: string | null
          closed_at?: string | null
          created_at?: string
          deadline?: string | null
          equipment: string
          handler_name?: string | null
          id?: string
          location?: string | null
          manager_comment?: string | null
          manager_validated_at?: string | null
          manager_validated_by?: string | null
          parts_changed?: string | null
          parts_price?: number | null
          pdv_id: string
          photo_url?: string | null
          priority?: string
          problem: string
          processing_mode?: string
          repair_photo_url?: string | null
          repaired_at?: string | null
          reported_at?: string
          reported_by: string
          reported_by_user?: string | null
          service_price?: number | null
          source_occurrence_id?: string | null
          source_task_id?: string | null
          status?: string
          taken_at?: string | null
          tech_comment?: string | null
          tech_notes?: string | null
          tech_validated_at?: string | null
          tech_validated_by?: string | null
          updated_at?: string
        }
        Update: {
          action_done?: string | null
          assigned_to?: string | null
          closed_at?: string | null
          created_at?: string
          deadline?: string | null
          equipment?: string
          handler_name?: string | null
          id?: string
          location?: string | null
          manager_comment?: string | null
          manager_validated_at?: string | null
          manager_validated_by?: string | null
          parts_changed?: string | null
          parts_price?: number | null
          pdv_id?: string
          photo_url?: string | null
          priority?: string
          problem?: string
          processing_mode?: string
          repair_photo_url?: string | null
          repaired_at?: string | null
          reported_at?: string
          reported_by?: string
          reported_by_user?: string | null
          service_price?: number | null
          source_occurrence_id?: string | null
          source_task_id?: string | null
          status?: string
          taken_at?: string | null
          tech_comment?: string | null
          tech_notes?: string | null
          tech_validated_at?: string | null
          tech_validated_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tech_issues_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tech_issues_source_occurrence_id_fkey"
            columns: ["source_occurrence_id"]
            isOneToOne: false
            referencedRelation: "pep_occurrences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tech_issues_source_task_id_fkey"
            columns: ["source_task_id"]
            isOneToOne: false
            referencedRelation: "pep_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      till_cashiers: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          pdv_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          pdv_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          pdv_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "till_cashiers_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      till_count_options: {
        Row: {
          active: boolean
          label: string
          number: number
          pdv_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          label: string
          number: number
          pdv_id: string
        }
        Update: {
          active?: boolean
          label?: string
          number?: number
          pdv_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "till_count_options_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      till_handovers: {
        Row: {
          cashier_id: string
          count_day: string | null
          count_label: string | null
          count_number: number | null
          count_type: string
          created_at: string
          created_by: string
          credits: NonNullable<Json>
          denominations: NonNullable<Json>
          denominations_in_dirhams: boolean
          id: string
          incoming_manager: string
          large_notes_amount: number
          occurred_at: string
          pdv_id: string
          period: string | null
          petit_pot_amount: number
        }
        ComputedFields: never
        Insert: {
          cashier_id: string
          count_day?: never
          count_label?: string | null
          count_number?: number | null
          count_type: string
          created_at?: string
          created_by: string
          credits?: NonNullable<Json>
          denominations: NonNullable<Json>
          denominations_in_dirhams?: boolean
          id?: string
          incoming_manager: string
          large_notes_amount?: number
          occurred_at: string
          pdv_id: string
          period?: string | null
          petit_pot_amount?: number
        }
        Update: {
          cashier_id?: string
          count_day?: never
          count_label?: string | null
          count_number?: number | null
          count_type?: string
          created_at?: string
          created_by?: string
          credits?: NonNullable<Json>
          denominations?: NonNullable<Json>
          denominations_in_dirhams?: boolean
          id?: string
          incoming_manager?: string
          large_notes_amount?: number
          occurred_at?: string
          pdv_id?: string
          period?: string | null
          petit_pot_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "till_handovers_cashier_id_fkey"
            columns: ["cashier_id"]
            isOneToOne: false
            referencedRelation: "till_cashiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "till_handovers_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      transfer_locations: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      user_pdvs: {
        Row: {
          created_at: string
          id: string
          pdv_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          pdv_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          pdv_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_pdvs_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      user_permissions: {
        Row: {
          allowed: boolean
          created_at: string
          id: string
          permission_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allowed?: boolean
          created_at?: string
          id?: string
          permission_key: string
          user_id: string
        }
        Update: {
          allowed?: boolean
          created_at?: string
          id?: string
          permission_key?: string
          user_id?: string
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
        ComputedFields: never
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
      voice_guide_texts: {
        Row: {
          active: boolean
          created_at: string
          module_key: string
          script: string
          section_key: string
          section_title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          module_key: string
          script?: string
          section_key: string
          section_title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          module_key?: string
          script?: string
          section_key?: string
          section_title?: string
          updated_at?: string
        }
        Relationships: []
      }
      voice_guides: {
        Row: {
          audio_path: string
          created_at: string
          created_by: string
          duration_seconds: number | null
          id: string
          mime_type: string
          section_key: string
          section_title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audio_path: string
          created_at?: string
          created_by: string
          duration_seconds?: number | null
          id?: string
          mime_type?: string
          section_key: string
          section_title: string
          updated_at?: string
        }
        Update: {
          audio_path?: string
          created_at?: string
          created_by?: string
          duration_seconds?: number | null
          id?: string
          mime_type?: string
          section_key?: string
          section_title?: string
          updated_at?: string
        }
        Relationships: []
      }
      voice_training_steps: {
        Row: {
          audio_path: string | null
          created_at: string
          id: string
          module_key: string
          position: number
          target_label: string
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audio_path?: string | null
          created_at?: string
          id?: string
          module_key: string
          position?: number
          target_label?: string
          text?: string
          updated_at?: string
        }
        Update: {
          audio_path?: string | null
          created_at?: string
          id?: string
          module_key?: string
          position?: number
          target_label?: string
          text?: string
          updated_at?: string
        }
        Relationships: []
      }
      weekly_article_settings: {
        Row: {
          active: boolean
          article: string
          category: string
          created_at: string
          decoration_enabled: boolean
          id: string
          pdv_id: string
          temperature_enabled: boolean
          temperature_max: number | null
          temperature_min: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          article: string
          category: string
          created_at?: string
          decoration_enabled?: boolean
          id?: string
          pdv_id: string
          temperature_enabled?: boolean
          temperature_max?: number | null
          temperature_min?: number | null
        }
        Update: {
          active?: boolean
          article?: string
          category?: string
          created_at?: string
          decoration_enabled?: boolean
          id?: string
          pdv_id?: string
          temperature_enabled?: boolean
          temperature_max?: number | null
          temperature_min?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "weekly_article_settings_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_followups: {
        Row: {
          active: boolean
          articles: NonNullable<Json>
          created_at: string
          id: string
          name: string
          pdv_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          articles?: NonNullable<Json>
          created_at?: string
          id?: string
          name: string
          pdv_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          articles?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          pdv_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_followups_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_tracking: {
        Row: {
          article: string | null
          couleur: string | null
          created_at: string
          day_of_week: string
          entree_temperature: number | null
          entree_temperature_conformite: string | null
          entree_temperature_max: number | null
          entree_temperature_min: number | null
          entrees: number | null
          fiche_type: string
          id: string
          lot_number: string | null
          odeur: string | null
          pdv_id: string
          quality_completed_at: string | null
          quality_corrective_action: string | null
          quantity: number | null
          row_index: number
          sorties: number | null
          stock_initial: number | null
          stock_initial_base: number | null
          stock_initial_decoration: number | null
          texture: string | null
          updated_at: string
          visa_manager: string | null
          visa_operateur: string | null
          week_start: string
        }
        ComputedFields: never
        Insert: {
          article?: string | null
          couleur?: string | null
          created_at?: string
          day_of_week: string
          entree_temperature?: number | null
          entree_temperature_conformite?: string | null
          entree_temperature_max?: number | null
          entree_temperature_min?: number | null
          entrees?: number | null
          fiche_type: string
          id?: string
          lot_number?: string | null
          odeur?: string | null
          pdv_id?: string
          quality_completed_at?: string | null
          quality_corrective_action?: string | null
          quantity?: number | null
          row_index?: number
          sorties?: number | null
          stock_initial?: number | null
          stock_initial_base?: number | null
          stock_initial_decoration?: number | null
          texture?: string | null
          updated_at?: string
          visa_manager?: string | null
          visa_operateur?: string | null
          week_start: string
        }
        Update: {
          article?: string | null
          couleur?: string | null
          created_at?: string
          day_of_week?: string
          entree_temperature?: number | null
          entree_temperature_conformite?: string | null
          entree_temperature_max?: number | null
          entree_temperature_min?: number | null
          entrees?: number | null
          fiche_type?: string
          id?: string
          lot_number?: string | null
          odeur?: string | null
          pdv_id?: string
          quality_completed_at?: string | null
          quality_corrective_action?: string | null
          quantity?: number | null
          row_index?: number
          sorties?: number | null
          stock_initial?: number | null
          stock_initial_base?: number | null
          stock_initial_decoration?: number | null
          texture?: string | null
          updated_at?: string
          visa_manager?: string | null
          visa_operateur?: string | null
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_tracking_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_transfers: {
        Row: {
          article: string | null
          created_at: string
          direction: string
          fiche_type: string
          id: string
          is_return: boolean
          location: string | null
          lot_number: string | null
          notes: string | null
          pdv_id: string
          performed_by: string | null
          quantity: number | null
          return_of_id: string | null
          transfer_date: string
          updated_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          article?: string | null
          created_at?: string
          direction: string
          fiche_type: string
          id?: string
          is_return?: boolean
          location?: string | null
          lot_number?: string | null
          notes?: string | null
          pdv_id: string
          performed_by?: string | null
          quantity?: number | null
          return_of_id?: string | null
          transfer_date: string
          updated_at?: string
          week_start: string
        }
        Update: {
          article?: string | null
          created_at?: string
          direction?: string
          fiche_type?: string
          id?: string
          is_return?: boolean
          location?: string | null
          lot_number?: string | null
          notes?: string | null
          pdv_id?: string
          performed_by?: string | null
          quantity?: number | null
          return_of_id?: string | null
          transfer_date?: string
          updated_at?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_transfers_pdv_id_fkey"
            columns: ["pdv_id"]
            isOneToOne: false
            referencedRelation: "pdvs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_transfers_return_of_id_fkey"
            columns: ["return_of_id"]
            isOneToOne: false
            referencedRelation: "weekly_transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      welcome_photos: {
        Row: {
          created_at: string
          id: string
          position: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          position?: number
          storage_path: string
        }
        Update: {
          created_at?: string
          id?: string
          position?: number
          storage_path?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_access_pdv: {
        Args: { _pdv_id: string; _user_id: string }
        Returns: boolean
      }
      can_access_tech: {
        Args: { _pdv_id: string; _user_id: string }
        Returns: boolean
      }
      can_manage_customer_orders: {
        Args: { _pdv_id: string }
        Returns: boolean
      }
      can_manage_inventory: { Args: { _user_id: string }; Returns: boolean }
      can_manage_pdv_permission: {
        Args: { _pdv_id: string; _permission_key: string; _user_id: string }
        Returns: boolean
      }
      can_manage_shared_catalog: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_participate_inventory: {
        Args: { _session_id: string; _user_id: string }
        Returns: boolean
      }
      correct_tech_deadline: {
        Args: { _deadline: string; _issue_id: string }
        Returns: undefined
      }
      count_due_customer_orders: { Args: { p_pdv_id: string }; Returns: number }
      count_unread_pdv_handovers: {
        Args: { p_pdv_id: string }
        Returns: number
      }
      customer_order_alert_due: {
        Args: {
          p_date: string
          p_delivered: boolean
          p_now?: string
          p_time: string
        }
        Returns: boolean
      }
      extend_tech_deadline: {
        Args: { _deadline: string; _issue_id: string }
        Returns: undefined
      }
      get_reference_weekly_lots: {
        Args: { _article: string }
        Returns: {
          day_of_week: string
          entrees: number
          id: string
          lot_number: string
          row_index: number
          sorties: number
          stock_initial: number
          week_start: string
        }[]
      }
      has_any_role: { Args: { _user_id: string }; Returns: boolean }
      has_cash_access: { Args: { _pdv_id: string }; Returns: boolean }
      has_pdv_permission: {
        Args: { _pdv_id: string; _permission_key: string; _user_id: string }
        Returns: boolean
      }
      has_permission: {
        Args: { _permission_key: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      inv_mark_counter_done: {
        Args: { _session_id: string; _slot: string }
        Returns: undefined
      }
      inventory_session_status: {
        Args: { _session_id: string }
        Returns: string
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_agent_scheduled_for_user: {
        Args: { _agent_id: string; _user_id: string }
        Returns: boolean
      }
      is_quality_account: { Args: { _user_id: string }; Returns: boolean }
      is_regional_admin: { Args: { _user_id: string }; Returns: boolean }
      quality_temperature_alerts:
        | { Args: { _offset?: number }; Returns: Json }
        | { Args: { _offset: number; _pdv_id: string }; Returns: Json }
      quality_temperature_cases:
        | { Args: { _history?: boolean; _offset?: number }; Returns: Json }
        | {
            Args: { _history: boolean; _offset: number; _pdv_id: string }
            Returns: Json
          }
      return_cash_access_attempt: { Args: { _key: string }; Returns: undefined }
      save_customer_order: {
        Args: { p_input: Json; p_order_id: string; p_pdv_id: string }
        Returns: string
      }
      save_quality_temperature_action: {
        Args: { _action: string; _complete?: boolean; _id: string }
        Returns: undefined
      }
      save_tarte_label_product: {
        Args: {
          p_allergens: string
          p_category: string
          p_custom_lines: string
          p_dlc: string
          p_id: string
          p_ingredients: string
          p_lot: string
          p_name: string
          p_pdv_id: string
          p_photo: string
          p_production_date: string
          p_shelf_life_days: number
        }
        Returns: {
          allergens: string
          category: string
          created_at: string
          custom_lines: string
          dlc: string
          id: string
          ingredients: string
          lot: string
          name: string
          pdv_id: string
          photo: string | null
          production_date: string
          shelf_life_days: number | null
          source_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "label_products"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      search_customer_order_contacts: {
        Args: { p_order_kind: string; p_pdv_id: string; p_search?: string }
        Returns: {
          customer_name: string
          phone: string
        }[]
      }
      set_cash_access_hash: {
        Args: { _hash: string; _salt: string }
        Returns: undefined
      }
      set_cleaning_quality: {
        Args: { _log_id: string; _task: string; _value: string }
        Returns: undefined
      }
      set_pdv_role_permissions: {
        Args: {
          _all_keys: string[]
          _keys: string[]
          _pdv_id: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: undefined
      }
      shares_pdv: {
        Args: { _target: string; _viewer: string }
        Returns: boolean
      }
      stock_movement_aggregates:
        | {
            Args: Record<PropertyKey, never>
            Returns: {
              entrees: number
              entrees_all: number
              product_id: string
              regularisations_net: number
              sorties: number
              sorties_all: number
            }[]
          }
        | {
            Args: { _pdv_id: string }
            Returns: {
              category: string
              entrees: number
              entrees_all: number
              product_id: string
              product_name: string
              regularisations_net: number
              sorties: number
              sorties_all: number
            }[]
          }
      stock_period_aggregates: {
        Args: { _end_date: string; _pdv_id: string; _start_date: string }
        Returns: {
          entrees: number
          product_id: string
          sorties: number
          stock_initial: number
          stock_restant: number
        }[]
      }
      sync_recipe_ingredient_links: {
        Args: { _changes: Json }
        Returns: number
      }
      sync_recipe_ingredient_units: {
        Args: { _changes: Json }
        Returns: number
      }
      take_cash_access_attempt: {
        Args: { _key: string; _limit: number; _window_seconds: number }
        Returns: boolean
      }
      tech_manager_validate: {
        Args: {
          _comment?: string
          _issue_id: string
          _manager_name: string
          _ok?: boolean
        }
        Returns: undefined
      }
      tech_media_chunk: {
        Args: { _issue_id: string; _offset?: number }
        Returns: string
      }
      user_pdv_ids: { Args: { _user_id: string }; Returns: string[] }
      verify_kiosk_pin: { Args: { _pin: string }; Returns: boolean }
      verify_pdv_code: {
        Args: { _code: string; _pdv_id: string }
        Returns: boolean
      }
      weekly_tracking_filtered: {
        Args: {
          _articles?: string[]
          _fiche_type: string
          _from_week?: string
          _pdv_id: string
          _to_week?: string
        }
        Returns: {
          article: string
          day_of_week: string
          entrees: number
          row_index: number
          sorties: number
          stock_initial: number
          week_start: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "manager" | "operator" | "viewer" | "regional_admin"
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
      app_role: ["admin", "manager", "operator", "viewer", "regional_admin"],
    },
  },
} as const
