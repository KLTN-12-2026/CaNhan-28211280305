import api from "@/lib/axios";

export const aiService = {
  async getSmartReplies(conversationId: string) {
    const res = await api.post("/ai/smart-reply", { conversationId });
    return res.data.suggestions;
  },
};
