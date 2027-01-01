export type Identifier = string | number;
export type ISODateString = string;
export type Priority = "normal" | "high" | "urgent";
export type TeamType = "delivery" | "field_service";
export type OperationalStatus = "open" | "waiting" | "answered" | "done";

export interface RegionalScope { regional_ids: string[]; is_super_admin: boolean; }
export interface AuthenticatedUser extends RegionalScope { id: Identifier; email: string; display_name: string; permissions: string[]; }
export interface Regional { id: Identifier; name: string; active: boolean; city_count?: number; responsible_count?: number; }
export interface City { id: Identifier; name: string; state_code?: string | null; regional_id?: Identifier | null; }
export interface OperationalTeam { id?: Identifier; name: string; team_type: TeamType; active?: boolean; }
export interface RegionalResponsible { id: Identifier; regional_id: Identifier; name: string; email?: string | null; phone?: string | null; role?: string | null; team_type: TeamType; cities: string[]; active: boolean; }
export interface Attachment { id?: Identifier; entity_type: "protocol" | "request" | "communication"; entity_id: Identifier; original_name: string; mime_type: string; size_bytes: number; created_at?: ISODateString; }
export interface PageInfo { page: number; limit: number; total: number; total_pages: number; }
export interface ApiResponse<T> { data: T; page?: PageInfo; }
export interface ApiError { error: string; details?: unknown; }
export interface RequestDto { title: string; request_type: string; requester?: string; regional_id?: Identifier | null; city?: string | null; responsible_id?: Identifier | null; team_name?: string | null; priority: Priority; due_at?: ISODateString | null; description: string; protocol_id?: Identifier | null; service_order_id?: Identifier | null; }
export interface CommunicationDto { subject: string; body: string; status: OperationalStatus; priority: Priority; regional_id?: Identifier | null; recipient_id?: Identifier | null; responsible_id?: Identifier | null; team_name?: string | null; protocol_id?: Identifier | null; service_order_id?: Identifier | null; due_at?: ISODateString | null; }
