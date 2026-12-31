
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "access_permissions": {
                  Row: {
                    "accepted_at": string | null,"access_days": number | null,"asset_id": string,"can_view_history": boolean,"created_at": string,"expires_at": string,"granted_by": string | null,"household_id": string,"id": string,"invite_name": string | null,"invited_email": string | null,"revoked_at": string | null,"technician_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"access_days"?: number | null,"asset_id": string,"can_view_history"?: boolean,"created_at"?: string,"expires_at": string,"granted_by"?: string | null,"household_id": string,"id"?: string,"invite_name"?: string | null,"invited_email"?: string | null,"revoked_at"?: string | null,"technician_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"access_days"?: number | null,"asset_id"?: string,"can_view_history"?: boolean,"created_at"?: string,"expires_at"?: string,"granted_by"?: string | null,"household_id"?: string,"id"?: string,"invite_name"?: string | null,"invited_email"?: string | null,"revoked_at"?: string | null,"technician_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "access_permissions_asset_id_household_id_fkey"
      columns: ["asset_id","household_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "access_permissions_technician_id_fkey"
      columns: ["technician_id"]
isOneToOne: false
      referencedRelation: "technicians"
      referencedColumns: ["id"]
    }
                  ]
                },"asset_categories": {
                  Row: {
                    "created_at": string,"icon": string,"id": string,"name": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"icon": string,"id"?: string,"name": string,"slug": string,"sort_order": number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"icon"?: string,"id"?: string,"name"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"assets": {
                  Row: {
                    "brand": string,"category_id": string,"condition": string | null,"created_at": string,"created_by": string | null,"expected_resale_price": number | null,"household_id": string,"id": string,"image_path": string | null,"model_number": string | null,"name": string,"notes": string | null,"purchase_date": string | null,"purchase_location": string | null,"purchase_price": number | null,"seller_name": string | null,"serial_number": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand": string,"category_id": string,"condition"?: string | null,"created_at"?: string,"created_by"?: string | null,"expected_resale_price"?: number | null,"household_id": string,"id"?: string,"image_path"?: string | null,"model_number"?: string | null,"name": string,"notes"?: string | null,"purchase_date"?: string | null,"purchase_location"?: string | null,"purchase_price"?: number | null,"seller_name"?: string | null,"serial_number"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "brand"?: string,"category_id"?: string,"condition"?: string | null,"created_at"?: string,"created_by"?: string | null,"expected_resale_price"?: number | null,"household_id"?: string,"id"?: string,"image_path"?: string | null,"model_number"?: string | null,"name"?: string,"notes"?: string | null,"purchase_date"?: string | null,"purchase_location"?: string | null,"purchase_price"?: number | null,"seller_name"?: string | null,"serial_number"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assets_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "asset_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"entity_id": string,"entity_type": string,"household_id": string | null,"id": string,"metadata": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"entity_id": string,"entity_type": string,"household_id"?: string | null,"id"?: string,"metadata"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string,"entity_type"?: string,"household_id"?: string | null,"id"?: string,"metadata"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"contact_messages": {
                  Row: {
                    "created_at": string,"email": string,"id": string,"message": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"id"?: string,"message": string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"id"?: string,"message"?: string,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"documents": {
                  Row: {
                    "asset_id": string | null,"created_at": string,"file_name": string,"household_id": string,"id": string,"invoice_number": string | null,"kind": string,"mime_type": string,"service_record_id": string | null,"size_bytes": number,"storage_path": string,"tax_amount": number | null,"updated_at": string,"uploaded_by": string | null,"warranty_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id"?: string | null,"created_at"?: string,"file_name": string,"household_id": string,"id"?: string,"invoice_number"?: string | null,"kind": string,"mime_type": string,"service_record_id"?: string | null,"size_bytes": number,"storage_path": string,"tax_amount"?: number | null,"updated_at"?: string,"uploaded_by"?: string | null,"warranty_id"?: string | null
                  }
                  Update: {
                    "asset_id"?: string | null,"created_at"?: string,"file_name"?: string,"household_id"?: string,"id"?: string,"invoice_number"?: string | null,"kind"?: string,"mime_type"?: string,"service_record_id"?: string | null,"size_bytes"?: number,"storage_path"?: string,"tax_amount"?: number | null,"updated_at"?: string,"uploaded_by"?: string | null,"warranty_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_asset_id_household_id_fkey"
      columns: ["asset_id","household_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "documents_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_service_record_id_household_id_fkey"
      columns: ["service_record_id","household_id"]
isOneToOne: false
      referencedRelation: "service_records"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "documents_warranty_id_household_id_fkey"
      columns: ["warranty_id","household_id"]
isOneToOne: false
      referencedRelation: "warranties"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"household_members": {
                  Row: {
                    "created_at": string,"household_id": string,"id": string,"role": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id": string,"id"?: string,"role"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"role"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "household_members_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"households": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"owner_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name"?: string,"owner_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"owner_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"maintenance_reminders": {
                  Row: {
                    "asset_id": string,"completed_at": string | null,"created_at": string,"created_by": string | null,"due_date": string,"estimated_cost": number | null,"household_id": string,"id": string,"is_service_interval": boolean,"kind": string,"last_done_on": string | null,"notify_days_before": (number)[],"repeat_every": number | null,"repeat_unit": string | null,"title": string,"updated_at": string,"warranty_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id": string,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"due_date": string,"estimated_cost"?: number | null,"household_id": string,"id"?: string,"is_service_interval"?: boolean,"kind"?: string,"last_done_on"?: string | null,"notify_days_before"?: (number)[],"repeat_every"?: number | null,"repeat_unit"?: string | null,"title": string,"updated_at"?: string,"warranty_id"?: string | null
                  }
                  Update: {
                    "asset_id"?: string,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"due_date"?: string,"estimated_cost"?: number | null,"household_id"?: string,"id"?: string,"is_service_interval"?: boolean,"kind"?: string,"last_done_on"?: string | null,"notify_days_before"?: (number)[],"repeat_every"?: number | null,"repeat_unit"?: string | null,"title"?: string,"updated_at"?: string,"warranty_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "maintenance_reminders_asset_id_household_id_fkey"
      columns: ["asset_id","household_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "maintenance_reminders_warranty_id_household_id_fkey"
      columns: ["warranty_id","household_id"]
isOneToOne: false
      referencedRelation: "warranties"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"dedupe_key": string | null,"details": NonNullable<Json>,"emailed_at": string | null,"id": string,"kind": string,"link": string | null,"pushed_at": string | null,"read_at": string | null,"reminder_id": string | null,"title": string,"updated_at": string,"user_id": string,"warranty_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"details"?: NonNullable<Json>,"emailed_at"?: string | null,"id"?: string,"kind": string,"link"?: string | null,"pushed_at"?: string | null,"read_at"?: string | null,"reminder_id"?: string | null,"title": string,"updated_at"?: string,"user_id": string,"warranty_id"?: string | null
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"details"?: NonNullable<Json>,"emailed_at"?: string | null,"id"?: string,"kind"?: string,"link"?: string | null,"pushed_at"?: string | null,"read_at"?: string | null,"reminder_id"?: string | null,"title"?: string,"updated_at"?: string,"user_id"?: string,"warranty_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_reminder_id_fkey"
      columns: ["reminder_id"]
isOneToOne: false
      referencedRelation: "maintenance_reminders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_warranty_id_fkey"
      columns: ["warranty_id"]
isOneToOne: false
      referencedRelation: "warranties"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount_paise": number,"created_at": string,"currency": string,"failure_reason": string | null,"id": string,"paid_at": string | null,"provider": string,"provider_order_id": string | null,"provider_payment_id": string | null,"status": string,"subscription_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"created_at"?: string,"currency"?: string,"failure_reason"?: string | null,"id"?: string,"paid_at"?: string | null,"provider"?: string,"provider_order_id"?: string | null,"provider_payment_id"?: string | null,"status": string,"subscription_id"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "amount_paise"?: number,"created_at"?: string,"currency"?: string,"failure_reason"?: string | null,"id"?: string,"paid_at"?: string | null,"provider"?: string,"provider_order_id"?: string | null,"provider_payment_id"?: string | null,"status"?: string,"subscription_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "city": string | null,"created_at": string,"email_notifications": boolean,"full_name": string | null,"id": string,"locale": string,"onboarded_at": string | null,"phone": string | null,"state": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string | null,"created_at"?: string,"email_notifications"?: boolean,"full_name"?: string | null,"id": string,"locale"?: string,"onboarded_at"?: string | null,"phone"?: string | null,"state"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "city"?: string | null,"created_at"?: string,"email_notifications"?: boolean,"full_name"?: string | null,"id"?: string,"locale"?: string,"onboarded_at"?: string | null,"phone"?: string | null,"state"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_devices": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"p256dh": string,"session_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"p256dh": string,"session_id": string,"user_id": string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"session_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"resale_passports": {
                  Row: {
                    "asset_id": string,"consented_at": string,"created_at": string,"created_by": string | null,"expires_at": string,"household_id": string,"id": string,"include_documents": boolean,"include_purchase_price": boolean,"include_serial_number": boolean,"include_service_costs": boolean,"report": NonNullable<Json>,"revoked_at": string | null,"token_hash": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id": string,"consented_at": string,"created_at"?: string,"created_by"?: string | null,"expires_at": string,"household_id": string,"id"?: string,"include_documents"?: boolean,"include_purchase_price"?: boolean,"include_serial_number"?: boolean,"include_service_costs"?: boolean,"report": NonNullable<Json>,"revoked_at"?: string | null,"token_hash": string,"updated_at"?: string
                  }
                  Update: {
                    "asset_id"?: string,"consented_at"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"household_id"?: string,"id"?: string,"include_documents"?: boolean,"include_purchase_price"?: boolean,"include_serial_number"?: boolean,"include_service_costs"?: boolean,"report"?: NonNullable<Json>,"revoked_at"?: string | null,"token_hash"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resale_passports_asset_id_household_id_fkey"
      columns: ["asset_id","household_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"service_parts": {
                  Row: {
                    "created_at": string,"household_id": string,"id": string,"name": string,"part_number": string | null,"quantity": number,"service_record_id": string,"unit_cost": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id": string,"id"?: string,"name": string,"part_number"?: string | null,"quantity"?: number,"service_record_id": string,"unit_cost"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"name"?: string,"part_number"?: string | null,"quantity"?: number,"service_record_id"?: string,"unit_cost"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_parts_service_record_id_household_id_fkey"
      columns: ["service_record_id","household_id"]
isOneToOne: false
      referencedRelation: "service_records"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"service_records": {
                  Row: {
                    "approval_status": string,"asset_id": string,"created_at": string,"created_by": string | null,"description": string | null,"household_id": string,"id": string,"labour_charges": number,"next_service_date": string | null,"notes": string | null,"other_charges": number,"parts_cost": number,"provider_name": string | null,"provider_phone": string | null,"review_note": string | null,"reviewed_at": string | null,"service_date": string,"service_type": string,"source": string,"technician_id": string | null,"total_amount": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approval_status"?: string,"asset_id": string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"household_id": string,"id"?: string,"labour_charges"?: number,"next_service_date"?: string | null,"notes"?: string | null,"other_charges"?: number,"parts_cost"?: number,"provider_name"?: string | null,"provider_phone"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"service_date": string,"service_type": string,"source"?: string,"technician_id"?: string | null,"total_amount"?: never,"updated_at"?: string
                  }
                  Update: {
                    "approval_status"?: string,"asset_id"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"household_id"?: string,"id"?: string,"labour_charges"?: number,"next_service_date"?: string | null,"notes"?: string | null,"other_charges"?: number,"parts_cost"?: number,"provider_name"?: string | null,"provider_phone"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"service_date"?: string,"service_type"?: string,"source"?: string,"technician_id"?: string | null,"total_amount"?: never,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_records_asset_id_household_id_fkey"
      columns: ["asset_id","household_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "service_records_technician_id_fkey"
      columns: ["technician_id"]
isOneToOne: false
      referencedRelation: "technicians"
      referencedColumns: ["id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean,"created_at": string,"current_period_end": string | null,"current_period_start": string | null,"id": string,"plan": string,"provider": string,"provider_subscription_id": string | null,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean,"created_at"?: string,"current_period_end"?: string | null,"current_period_start"?: string | null,"id"?: string,"plan": string,"provider"?: string,"provider_subscription_id"?: string | null,"status": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean,"created_at"?: string,"current_period_end"?: string | null,"current_period_start"?: string | null,"id"?: string,"plan"?: string,"provider"?: string,"provider_subscription_id"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"technician_services": {
                  Row: {
                    "category_id": string,"created_at": string,"id": string,"technician_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"id"?: string,"technician_id": string,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"id"?: string,"technician_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "technician_services_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "asset_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "technician_services_technician_id_fkey"
      columns: ["technician_id"]
isOneToOne: false
      referencedRelation: "technicians"
      referencedColumns: ["id"]
    }
                  ]
                },"technicians": {
                  Row: {
                    "about": string | null,"business_name": string,"city": string | null,"contact_email": string | null,"contact_phone": string | null,"created_at": string,"id": string,"service_areas": (string)[],"state": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"business_name": string,"city"?: string | null,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"id"?: string,"service_areas"?: (string)[],"state"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "about"?: string | null,"business_name"?: string,"city"?: string | null,"contact_email"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"id"?: string,"service_areas"?: (string)[],"state"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"warranties": {
                  Row: {
                    "asset_id": string,"coverage_notes": string | null,"created_at": string,"end_date": string | null,"household_id": string,"id": string,"notify_days_before": (number)[],"provider": string | null,"source": string,"start_date": string | null,"updated_at": string,"warranty_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id": string,"coverage_notes"?: string | null,"created_at"?: string,"end_date"?: string | null,"household_id": string,"id"?: string,"notify_days_before"?: (number)[],"provider"?: string | null,"source"?: string,"start_date"?: string | null,"updated_at"?: string,"warranty_type"?: string
                  }
                  Update: {
                    "asset_id"?: string,"coverage_notes"?: string | null,"created_at"?: string,"end_date"?: string | null,"household_id"?: string,"id"?: string,"notify_days_before"?: (number)[],"provider"?: string | null,"source"?: string,"start_date"?: string | null,"updated_at"?: string,"warranty_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "warranties_asset_id_household_id_fkey"
      columns: ["asset_id","household_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id","household_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_token": string }; Returns: string
                           },
"claim_ai_scan":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"claim_push_alerts":
{ Args: { "p_limit": number,"p_secret": string }; Returns: {
              "devices": Json,"items": Json,"user_id": string
            }[]
                           },
"claim_reminder_emails":
{ Args: { "p_limit": number,"p_secret": string }; Returns: {
              "email": string,"full_name": string,"items": Json,"user_id": string
            }[]
                           },
"create_resale_passport":
{ Args: { "p_asset_id": string,"p_consent": boolean,"p_costs": boolean,"p_days": number,"p_documents": boolean,"p_fingerprint": string,"p_price": boolean,"p_serial": boolean }; Returns: string
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"email_reminders_ready":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"end_technician_access":
{ Args: { "p_permission_id": string }; Returns: boolean
                           },
"finish_push_alerts":
{ Args: { "p_failed": (string)[],"p_gone": (string)[],"p_secret": string,"p_sent": number,"p_status": string }; Returns: undefined
                           },
"finish_reminder_emails":
{ Args: { "p_failed": (string)[],"p_secret": string,"p_sent": number,"p_status": string }; Returns: undefined
                           },
"household_technicians":
{ Args: Record<PropertyKey, never>; Returns: {
              "accepted_at": string,"asset_id": string,"asset_name": string,"business_name": string,"can_view_history": boolean,"city": string,"contact_email": string,"contact_phone": string,"created_at": string,"expires_at": string,"id": string,"invite_name": string,"revoked_at": string,"state": string
            }[]
                           },
"invite_technician":
{ Args: { "p_access_days": number,"p_asset_id": string,"p_can_view_history": boolean,"p_name": string }; Returns: string
                           },
"preview_invitation":
{ Args: { "p_token": string }; Returns: {
              "access_days": number,"can_view_history": boolean,"category_name": string,"category_slug": string,"customer_name": string,"own_household": boolean
            }[]
                           },
"preview_resale_passport":
{ Args: { "p_asset_id": string,"p_costs": boolean,"p_documents": boolean,"p_price": boolean,"p_serial": boolean }; Returns: {
              "fingerprint": string,"report": Json
            }[]
                           },
"push_keys":
{ Args: { "p_private"?: string,"p_public"?: string,"p_secret": string }; Returns: {
              "private_key": string,"public_key": string
            }[]
                           },
"push_public_key":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"remove_push_device":
{ Args: { "p_endpoint": string }; Returns: undefined
                           },
"review_service_record":
{ Args: { "p_approve": boolean,"p_id": string,"p_note"?: string,"p_reminder"?: Json,"p_version": string }; Returns: string
                           },
"save_push_device":
{ Args: { "p_auth": string,"p_endpoint": string,"p_p256dh": string }; Returns: undefined
                           },
"save_service_record":
{ Args: { "p_asset_id": string,"p_id": string,"p_parts"?: Json,"p_receipt"?: Json,"p_record": Json,"p_reminder"?: Json }; Returns: string
                           },
"save_technician_profile":
{ Args: { "p_category_ids": (string)[],"p_profile": Json }; Returns: string
                           },
"send_service_record":
{ Args: { "p_id": string,"p_parts"?: Json,"p_permission_id": string,"p_record": Json }; Returns: string
                           },
"stop_resale_passport":
{ Args: { "p_id": string }; Returns: boolean
                           },
"submit_contact_message":
{ Args: { "p_email": string,"p_message": string,"p_name": string }; Returns: string
                           },
"technician_asset_history":
{ Args: { "p_permission_id": string }; Returns: {
              "confirmed": boolean,"description": string,"id": string,"parts": (string)[],"service_date": string,"service_type": string
            }[]
                           },
"technician_assets":
{ Args: Record<PropertyKey, never>; Returns: {
              "accepted_at": string,"asset_name": string,"brand": string,"can_view_history": boolean,"category_name": string,"category_slug": string,"customer_name": string,"expires_at": string,"model_number": string,"permission_id": string,"serial_number": string
            }[]
                           },
"technician_records":
{ Args: Record<PropertyKey, never>; Returns: {
              "approval_status": string,"asset_name": string,"category_name": string,"customer_name": string,"description": string,"id": string,"labour_charges": number,"next_service_date": string,"notes": string,"other_charges": number,"parts": Json,"parts_cost": number,"permission_id": string,"review_note": string,"reviewed_at": string,"service_date": string,"service_type": string,"total_amount": number,"updated_at": string
            }[]
                           },
"view_resale_passport":
{ Args: { "p_token": string }; Returns: {
              "created_at": string,"expires_at": string,"report": Json
            }[]
                           },
"withdraw_service_record":
{ Args: { "p_id": string }; Returns: boolean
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
