import api from "@/lib/axios";

export const reportService = {
  createReport: async (data: {
    targetType: "user" | "message" | "group";
    targetId: string;
    reason: string;
    description?: string;
  }) => {
    const res = await api.post("/reports", data);
    return res.data;
  },
};
