import type { User } from "./user";

export interface Report {
  _id: string;
  reporterId: User;
  targetType: "user" | "message" | "group";
  targetId: string;
  targetDetails?: {
    displayName?: string;
    username?: string;
    avatarUrl?: string;
    role?: string;
    isBanned?: boolean;
    content?: string;
    imgUrl?: string;
    senderId?: User;
    conversationId?: {
      type?: string;
      group?: { name?: string };
    };
    group?: { name?: string };
    participants?: Array<{ userId: User | null }>;
  } | null;
  chatContext?: Array<{
    conversationId: string;
    type: "direct" | "group";
    name?: string | null;
    participants: Array<{
      userId?: User | null;
    }>;
    messages: Array<{
      _id: string;
      senderId: User | null;
      content?: string | null;
      imgUrl?: string | null;
      createdAt: string;
    }>;
  }>;
  reason: string;
  description?: string;
  status: "PENDING" | "REVIEWED" | "RESOLVED";
  resolutionNote?: string;
  reviewedBy?: User;
  reviewedAt?: string;
  resolvedBy?: User;
  resolvedAt?: string;
  createdAt: string;
}

export interface AdminLog {
  _id: string;
  adminId: User;
  action: string;
  targetId: string;
  targetDetails?: {
    displayName?: string;
    username?: string;
    email?: string;
    role?: string;
    isBanned?: boolean;
  } | null;
  reportId?: {
    _id: string;
    reporterId?: User | null;
    targetType: "user" | "message" | "group";
    targetId: string;
    targetDetails?: {
      displayName?: string;
      username?: string;
      role?: string;
      isBanned?: boolean;
      content?: string;
      senderId?: User | null;
      group?: { name?: string };
    } | null;
    reason: string;
    description?: string;
    status: "PENDING" | "REVIEWED" | "RESOLVED";
    resolutionNote?: string;
    createdAt: string;
  } | null;
  createdAt: string;
}

export interface DashboardStats {
  overview: {
    totalUsers: number;
    newUsersToday: number;
    newUsersMonth: number;
    activeUsers7d: number;
    blockedUsers: number;
    totalMessages: number;
    totalReports: number;
    pendingReports: number;
  };
  userAnalytics: {
    registrationTrend: { date: string; count: number }[];
    userStatusDistribution: { name: string; value: number }[];
    topActiveUsers: {
      _id: string;
      displayName: string;
      email: string;
      avatarUrl: string;
      messageCount: number;
    }[];
  };
  reportAnalytics: {
    distribution: { name: string; value: number }[];
    latestReports: any[];
  };
}
