import api from "@/lib/axios.js";
import type { User } from "@/types/user";
import type { Report, AdminLog, DashboardStats } from "@/types/admin";

export const adminService = {
  getStats: async (): Promise<DashboardStats> => {
    const res = await api.get("/admin/stats", {
      withCredentials: true,
    });
    return res.data;
  },

  getUsers: async (keyword?: string): Promise<User[]> => {
    const res = await api.get("/admin/users", {
      params: { keyword },
      withCredentials: true,
    });
    return res.data;
  },

  toggleBanUser: async (id: string, isBanned: boolean) => {
    const res = await api.patch(
      `/admin/users/${id}/ban`,
      { isBanned },
      { withCredentials: true }
    );
    return res.data;
  },

  updateUserRole: async (id: string, role: string) => {
    const res = await api.patch(
      `/admin/users/${id}/role`,
      { role },
      { withCredentials: true }
    );
    return res.data;
  },

  deleteUser: async (id: string) => {
    const res = await api.delete(`/admin/users/${id}`, {
      withCredentials: true,
    });
    return res.data;
  },

  getReports: async (status?: string): Promise<Report[]> => {
    const res = await api.get("/admin/reports", {
      params: { status },
      withCredentials: true,
    });
    return res.data;
  },

  resolveReport: async (
    id: string,
    status: "REVIEWED" | "RESOLVED",
    actionTaken: string,
  ): Promise<{ message: string; report: Report }> => {
    const res = await api.patch(
      `/admin/reports/${id}/resolve`,
      { status, actionTaken },
      { withCredentials: true }
    );
    return res.data;
  },

  getLogs: async (): Promise<AdminLog[]> => {
    const res = await api.get("/admin/logs", {
      withCredentials: true,
    });
    return res.data;
  },
};
