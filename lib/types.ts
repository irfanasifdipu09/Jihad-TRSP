export type Role = 'Admin' | 'Agent';

export interface AgentRecord {
  id: number;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  hasPin: boolean;
  createdAt: string;
}

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  role: Role;
  isAdmin: boolean;
  isMapped: boolean; // false on brand-new auto-registration so welcome banner displays
}

export interface IssueRecord {
  id: number;
  date: string; // YYYY-MM-DD
  orderId: string;
  contact: string;
  issueType: string;
  purchase: string;
  bookName: string;
  comments: string;
  source: string;
  action: string;
  agent: string;
  validity: string;
  callStatus: string;
  issueStatus: string;
  remark: string;
  month: string;
  media: string; // newline-separated URLs or compressed image data URLs
  lastUpdatedAt: string;
  lastUpdatedBy: string;
  lastUpdatedByEmail: string;
  createdBy: string;
  createdByEmail: string;
  solvedBy: string;
  solvedAt: string;
}

export interface ActivityEvent {
  id: number;
  ts: string;
  date: string;
  user: string;
  email: string;
  orderId: string;
  issueId: number | null;
  action: string;
  details: string;
}

export interface DashboardStats {
  total: number;
  today: number;
  solved: number;
  pending: number;
  processing: number;
  unsolved: number;
  followUp: number;
  notPick: number;
  mine: number;
  solveRate: number;
  open: number;
}

export interface TrackerOptions {
  issueType: string[];
  purchase: string[];
  source: string[];
  action: string[];
  validity: string[];
  callStatus: string[];
  issueStatus: string[];
}
