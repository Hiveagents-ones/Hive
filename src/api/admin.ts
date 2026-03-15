/**
 * Admin API - Types and functions for the admin panel.
 */

import adminClient from './adminClient';

// ============ Types ============

export interface AdminUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  is_staff: boolean;
  date_joined: string;
  last_login: string | null;
  tenant_name: string | null;
  tenant_role: string | null;
}

export interface AdminMe {
  id: number;
  username: string;
  email: string;
  is_staff: boolean;
  is_active: boolean;
  must_change_password: boolean;
}

export interface DashboardStats {
  total_users: number;
  total_tenants: number;
  total_projects: number;
  total_agents: number;
  total_executions: number;
  new_users_today: number;
  new_projects_today: number;
  executions_today: number;
  running_executions: number;
  failed_executions: number;
  active_projects: number;
  total_cost_usd: string;
  cost_today_usd: string;
  // Enhanced fields
  user_growth_7d: TrendPoint[];
  execution_trend_7d: TrendPoint[];
  cost_trend_7d: TrendPoint[];
  active_users_today: number;
  active_users_week: number;
}

export interface TrendPoint {
  date: string;
  value: number;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface AdminProject {
  id: number;
  name: string;
  description: string;
  status: string;
  phase: string;
  artifact_type: string;
  member_count: number;
  progress: number;
  total_cost: string;
  credits_usage: string;
  latest_execution_round_id: string | null;
  tenant_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminTenant {
  id: string;
  name: string;
  tier: string;
  wallet_balance: string;
}

export interface UserDetailData {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  is_staff: boolean;
  date_joined: string;
  last_login: string | null;
  tenant: AdminTenant | null;
  projects: Array<{
    id: number;
    name: string;
    status: string;
    phase: string;
    created_at: string;
  }>;
  consumption: {
    wallet_balance: string;
    total_deposit: string;
    total_deduction: string;
  } | null;
  recent_executions: Array<{
    id: string;
    project_name: string | null;
    status: string;
    total_cost_usd: string;
    created_at: string;
  }>;
  recent_conversations: Array<{
    id: number;
    title: string;
    created_at: string;
  }>;
  ticket_stats: Record<string, number>;
}

export interface ProjectDetailData {
  id: number;
  name: string;
  description: string;
  status: string;
  phase: string;
  artifact_type: string;
  progress: number;
  total_cost: string;
  tenant: AdminTenant | null;
  created_at: string;
  updated_at: string;
  main_conversation: { id: number; title: string } | null;
  requirements: Array<{
    id: number;
    content: string;
    type: string;
    status: string;
    role: string;
    delivery_standards_count: number;
  }>;
  team_members: Array<{
    id: number;
    agent_name: string | null;
    agent_no: string | null;
    role: string;
    status: string;
    cost: string;
  }>;
  execution_rounds: Array<{
    id: string;
    round_number: number;
    status: string;
    total_cost_usd: string;
    total_tokens: number;
    started_at: string | null;
    completed_at: string | null;
    error_message: string;
  }>;
  file_count: number;
  artifact_count: number;
  cost_by_model: Array<{
    model_name: string;
    total_cost: string;
    total_tokens: number;
    call_count: number;
  }>;
}

export interface ExecutionDetailData {
  id: string;
  round_number: number;
  status: string;
  execution_phase: string;
  started_at: string | null;
  completed_at: string | null;
  total_tokens: number;
  total_cost_usd: string;
  total_llm_calls: number;
  error_message: string;
  summary: string;
  project_name: string | null;
  tenant_name: string | null;
  agent_selections: Array<{
    id: number;
    agent_name: string;
    s_base_score: string | null;
    requirement_fit_score: string | null;
    total_score: string | null;
    is_selected: boolean;
    role_assigned: string;
    selection_order: number;
  }>;
  logs: Array<{
    id: number;
    level: string;
    message: string;
    agent_name: string | null;
    source: string;
    timestamp: string;
  }>;
  artifacts: Array<{
    id: number;
    artifact_type: string;
    file_path: string;
    file_name: string;
    language: string;
    size_bytes: number;
    agent_name: string | null;
  }>;
  progress: {
    current_phase: string;
    current_agent: string;
    current_task: string;
    progress_percent: number;
    completed_tasks: number;
    total_tasks: number;
  } | null;
  preview_session: {
    id: string;
    status: string;
    preview_type: string;
    preview_url: string | null;
  } | null;
}

export interface OperationsOverview {
  running_executions: Array<{
    id: string;
    project_name: string | null;
    tenant_name: string | null;
    started_at: string | null;
    execution_phase: string;
    total_cost_usd: string;
  }>;
  recent_failures: Array<{
    id: string;
    project_name: string | null;
    error_message: string;
    completed_at: string | null;
    total_cost_usd: string;
  }>;
  success_trend_7d: Array<{
    date: string;
    success_rate: number;
    total: number;
    completed: number;
    failed: number;
  }>;
}

export interface FinanceOverview {
  balance_by_tier: Array<{
    tier: string;
    count: number;
    total_balance: string;
    avg_balance: string;
  }>;
  low_balance_warnings: Array<{
    id: string;
    name: string;
    tier: string;
    wallet_balance: string;
  }>;
  finance_trend_30d: Array<{
    date: string;
    deposits: string;
    deductions: string;
  }>;
  cost_by_model: Array<{
    model_name: string;
    total_cost: string;
    call_count: number;
  }>;
  top_consumers: Array<{
    id: string;
    name: string;
    tier: string;
    total_spend: string;
    wallet_balance: string;
  }>;
}

export interface AdminAgent {
  id: number;
  name: string;
  agent_no: string;
  duty: string;
  source_type: string;
  avatar: string;
  cost_per_min: string;
  tags: string[];
  domains: string[];
  tenant_name: string;
  created_at: string;
  updated_at: string;
}

export interface AdminTicket {
  id: number;
  username: string;
  description_preview: string;
  status: string;
  file_url: string;
  created_at: string;
}

export interface AdminExecutionRound {
  id: string;
  round_number: number;
  status: string;
  execution_phase: string;
  started_at: string | null;
  completed_at: string | null;
  total_tokens: number;
  total_cost_usd: string;
  total_llm_calls: number;
  project_name: string | null;
  tenant_name: string | null;
  error_message: string;
  created_at: string;
}

// ============ API Functions ============

export async function getAdminMe(): Promise<AdminMe> {
  const res = await adminClient.get('/me/');
  return res.data;
}

export async function getDashboard(): Promise<DashboardStats> {
  const res = await adminClient.get('/dashboard/');
  return res.data;
}

export async function getUsers(params?: Record<string, unknown>): Promise<PaginatedResponse<AdminUser>> {
  const res = await adminClient.get('/users/', { params });
  return res.data;
}

export async function getUserDetail(id: number): Promise<UserDetailData> {
  const res = await adminClient.get(`/users/${id}/detail/`);
  return res.data;
}

export async function getProjects(params?: Record<string, unknown>): Promise<PaginatedResponse<AdminProject>> {
  const res = await adminClient.get('/projects/', { params });
  return res.data;
}

export async function getProjectDetail(id: number): Promise<ProjectDetailData> {
  const res = await adminClient.get(`/projects/${id}/detail/`);
  return res.data;
}

export async function getExecutions(params?: Record<string, unknown>): Promise<PaginatedResponse<AdminExecutionRound>> {
  const res = await adminClient.get('/executions/', { params });
  return res.data;
}

export async function getExecutionDetail(id: string): Promise<ExecutionDetailData> {
  const res = await adminClient.get(`/executions/${id}/detail/`);
  return res.data;
}

export async function getOperationsOverview(): Promise<OperationsOverview> {
  const res = await adminClient.get('/operations/overview/');
  return res.data;
}

export async function getFinanceOverview(): Promise<FinanceOverview> {
  const res = await adminClient.get('/finance/overview/');
  return res.data;
}

export async function getAgents(params?: Record<string, unknown>): Promise<PaginatedResponse<AdminAgent>> {
  const res = await adminClient.get('/agents/', { params });
  return res.data;
}

export async function getTickets(params?: Record<string, unknown>): Promise<PaginatedResponse<AdminTicket>> {
  const res = await adminClient.get('/tickets/', { params });
  return res.data;
}

export async function updateTicketStatus(id: number, status: string): Promise<AdminTicket> {
  const res = await adminClient.patch(`/tickets/${id}/`, { status });
  return res.data;
}
