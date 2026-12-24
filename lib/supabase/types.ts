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
      advisory_signals: {
        Row: {
          confidence: number | null
          created_at: string | null
          id: number
          macro_analysis: string | null
          polymarket_sentiment: string | null
          reasoning: string | null
          signal: string
          symbol: string
          technical_analysis: string | null
        }
        Insert: {
          confidence?: number | null
          created_at?: string | null
          id?: number
          macro_analysis?: string | null
          polymarket_sentiment?: string | null
          reasoning?: string | null
          signal: string
          symbol: string
          technical_analysis?: string | null
        }
        Update: {
          confidence?: number | null
          created_at?: string | null
          id?: number
          macro_analysis?: string | null
          polymarket_sentiment?: string | null
          reasoning?: string | null
          signal?: string
          symbol?: string
          technical_analysis?: string | null
        }
        Relationships: []
      }
      agent_states: {
        Row: {
          created_at: string | null
          id: number
          state_json: Json | null
          thread_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: number
          state_json?: Json | null
          thread_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: number
          state_json?: Json | null
          thread_id?: string | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          color_key: string | null
          created_at: string
          display_name: string | null
          icon: string | null
          image_url: string | null
          id: string
          in_carousel: boolean
          is_visible: boolean
          name: string
          name_ar: string | null
          parent_id: string | null
          slug: string
          sort_order: number
        }
        Insert: {
          color_key?: string | null
          created_at?: string
          display_name?: string | null
          icon?: string | null
          image_url?: string | null
          id?: string
          in_carousel?: boolean
          is_visible?: boolean
          name: string
          name_ar?: string | null
          parent_id?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          color_key?: string | null
          created_at?: string
          display_name?: string | null
          icon?: string | null
          image_url?: string | null
          id?: string
          in_carousel?: boolean
          is_visible?: boolean
          name?: string
          name_ar?: string | null
          parent_id?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          created_at: string
          email: string
          id: number
          locale: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: never
          locale: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: never
          locale?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          price: number
          product_id: string | null
          product_name: string
          qty: number
          sku_code: string | null
          variant_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          price: number
          product_id?: string | null
          product_name: string
          qty: number
          sku_code?: string | null
          variant_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          price?: number
          product_id?: string | null
          product_name?: string
          qty?: number
          sku_code?: string | null
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variants"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address: string
          city: string
          created_at: string
          customer_name: string
          email: string | null
          governorate: string | null
          id: string
          notes: string | null
          order_number: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          phone: string
          postal_code: string | null
          shipping: number
          status: Database["public"]["Enums"]["order_status"]
          stock_taken: boolean | null
          subtotal: number
          total: number
          updated_at: string
          user_id: string | null
          vat: number
        }
        Insert: {
          address: string
          city: string
          created_at?: string
          customer_name: string
          email?: string | null
          governorate?: string | null
          id?: string
          notes?: string | null
          order_number: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          phone: string
          postal_code?: string | null
          shipping?: number
          status?: Database["public"]["Enums"]["order_status"]
          stock_taken?: boolean | null
          subtotal: number
          total: number
          updated_at?: string
          user_id?: string | null
          vat: number
        }
        Update: {
          address?: string
          city?: string
          created_at?: string
          customer_name?: string
          email?: string | null
          governorate?: string | null
          id?: string
          notes?: string | null
          order_number?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          phone?: string
          postal_code?: string | null
          shipping?: number
          status?: Database["public"]["Enums"]["order_status"]
          stock_taken?: boolean | null
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string | null
          vat?: number
        }
        Relationships: []
      }
      pending_approvals: {
        Row: {
          created_at: string | null
          id: string
          resume_url: string
          serial: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          resume_url: string
          serial?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          resume_url?: string
          serial?: string | null
        }
        Relationships: []
      }
      price_data: {
        Row: {
          ask: number | null
          bid: number | null
          id: number
          price: number
          symbol: string
          timestamp: string | null
        }
        Insert: {
          ask?: number | null
          bid?: number | null
          id?: number
          price: number
          symbol: string
          timestamp?: string | null
        }
        Update: {
          ask?: number | null
          bid?: number | null
          id?: number
          price?: number
          symbol?: string
          timestamp?: string | null
        }
        Relationships: []
      }
      product_category: {
        Row: {
          category_id: string
          product_id: string
        }
        Insert: {
          category_id: string
          product_id: string
        }
        Update: {
          category_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_category_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          id: string
          image_url: string
          is_main: boolean | null
          product_id: string
        }
        Insert: {
          id?: string
          image_url: string
          is_main?: boolean | null
          product_id: string
        }
        Update: {
          id?: string
          image_url?: string
          is_main?: boolean | null
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_translations: {
        Row: {
          ai_metadata: Json | null
          created_at: string | null
          description: string | null
          features: Json | null
          id: string
          lang: string
          product_id: string
          specs: Json | null
          title: string | null
          updated_at: string | null
        }
        Insert: {
          ai_metadata?: Json | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          lang: string
          product_id: string
          specs?: Json | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          ai_metadata?: Json | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          lang?: string
          product_id?: string
          specs?: Json | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_translations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          ai_metadata: Json
          brand: string | null
          category_id: string | null
          created_at: string | null
          description: string | null
          id: string
          images: Json
          is_active: boolean
          is_serialized: boolean
          name: string
          slug: string | null
          specs: Json
          updated_at: string
          /** migration 0011 — absent until it is applied */
          warranty_months?: number | null
        }
        Insert: {
          ai_metadata?: Json
          brand?: string | null
          category_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          images?: Json
          is_active?: boolean
          is_serialized?: boolean
          name: string
          slug?: string | null
          specs?: Json
          updated_at?: string
          warranty_months?: number | null
        }
        Update: {
          ai_metadata?: Json
          brand?: string | null
          category_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          images?: Json
          is_active?: boolean
          is_serialized?: boolean
          name?: string
          slug?: string | null
          specs?: Json
          updated_at?: string
          warranty_months?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          id: string
          role: string
          updated_at: string
        }
        Insert: {
          id: string
          role?: string
          updated_at?: string
        }
        Update: {
          id?: string
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      serial_items: {
        Row: {
          created_at: string
          id: string
          serial_number: string
          sold_at: string | null
          variant_id: string
          warranty_status: string
        }
        Insert: {
          created_at?: string
          id?: string
          serial_number: string
          sold_at?: string | null
          variant_id: string
          warranty_status?: string
        }
        Update: {
          created_at?: string
          id?: string
          serial_number?: string
          sold_at?: string | null
          variant_id?: string
          warranty_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "serial_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variants"
            referencedColumns: ["id"]
          },
        ]
      }
      store_configuration: {
        Row: {
          delivery: Json
          id: number
          layout: Json
          theme: Json
          updated_at: string
          /** migration 0011 — absent until it is applied */
          warranty_months?: number | null
        }
        Insert: {
          delivery?: Json
          id?: number
          layout?: Json
          theme?: Json
          updated_at?: string
          warranty_months?: number | null
        }
        Update: {
          delivery?: Json
          id?: number
          layout?: Json
          theme?: Json
          updated_at?: string
          warranty_months?: number | null
        }
        Relationships: []
      }
      variants: {
        Row: {
          attributes: Json
          condition: Database["public"]["Enums"]["product_condition"]
          created_at: string
          discount_badge: string | null
          id: string
          price: number
          product_id: string
          sale_price: number | null
          sku_code: string
          stock_quantity: number
          updated_at: string
        }
        Insert: {
          attributes?: Json
          condition?: Database["public"]["Enums"]["product_condition"]
          created_at?: string
          discount_badge?: string | null
          id?: string
          price: number
          product_id: string
          sale_price?: number | null
          sku_code: string
          stock_quantity?: number
          updated_at?: string
        }
        Update: {
          attributes?: Json
          condition?: Database["public"]["Enums"]["product_condition"]
          created_at?: string
          discount_badge?: string | null
          id?: string
          price?: number
          product_id?: string
          sale_price?: number | null
          sku_code?: string
          stock_quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      category_subtree: {
        Args: { _lang?: string; _parent: string }
        Returns: Json
      }
      create_cod_order: {
        Args: {
          p_address: string
          p_city: string
          p_customer_name: string
          p_email?: string
          p_governorate?: string
          p_items?: Json
          p_notes?: string
          p_phone: string
          p_postal_code?: string
        }
        Returns: string
      }
      get_category_flat: {
        Args: { _lang?: string }
        Returns: {
          depth: number
          id: string
          name: string
          parent_id: string
          path: string
          slug: string
        }[]
      }
      get_category_tree: { Args: { _lang?: string }; Returns: Json }
      is_admin: { Args: never; Returns: boolean }
      place_cod_order: {
        Args: {
          p_address: string
          p_city: string
          p_client_key: string
          p_customer_name: string
          p_email?: string
          p_governorate?: string
          p_items?: Json
          p_notes?: string
          p_phone: string
          p_postal_code?: string
          p_server_secret: string
        }
        Returns: string
      }
      subscribe_newsletter: {
        Args: { p_email: string; p_locale: string; p_server_secret: string }
        Returns: undefined
      }
    }
    Enums: {
      order_status:
        | "pending"
        | "confirmed"
        | "shipped"
        | "delivered"
        | "cancelled"
      payment_method: "cod" | "paymob"
      product_condition: "Premium" | "Excellent" | "Good" | "Fair"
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
      order_status: [
        "pending",
        "confirmed",
        "shipped",
        "delivered",
        "cancelled",
      ],
      payment_method: ["cod", "paymob"],
      product_condition: ["Premium", "Excellent", "Good", "Fair"],
    },
  },
} as const
