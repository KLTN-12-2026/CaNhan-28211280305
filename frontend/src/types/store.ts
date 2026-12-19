import type { Socket } from "socket.io-client";
import type { Conversation, Message, MessageAttachment } from "./chat";
import type { Friend, FriendRequest, User } from "./user";

export interface AuthState {
  accessToken: string | null;
  user: User | null;
  loading: boolean;

  setAccessToken: (accessToken: string) => void;
  setUser: (user: User) => void;
  clearState: () => void;

  signUp: (
    username: string,
    password: string,
    email: string,
    firstName: string,
    lastName: string
  ) => Promise<void>;

  signIn: (
    username: string,
    password: string,
  ) => Promise<
    | boolean
    | { requiresTwoFactor: true; challengeToken: string; email: string }
  >;

  signOut: () => Promise<void>;

  fetchMe: () => Promise<void>;

  refresh: () => Promise<void>;
}

export interface ThemeState {
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (dark: boolean) => void;
}

export interface ChatState {
  conversations: Conversation[];
  messages: Record<
    string,
    {
      items: Message[];
      hasMore: boolean;
      nextCursor?: string | null;
    }
  >;
  activeConversationId: string | null;
  convoLoading: boolean;
  messageLoading: boolean;
  loading: boolean;
  reset: () => void;
  setActiveConversation: (id: string | null) => void;
  fetchConversations: () => Promise<void>;
  fetchMessages: (conversationId?: string) => Promise<void>;
  sendDirectMessage: (
    recipentId: string,
    content: string,
    imgUrl?: string,
    replyToId?: string,
    attachment?: MessageAttachment,
  ) => Promise<void>;
  sendGroupMessage: (
    conversationId: string,
    content: string,
    imgUrl?: string,
    replyToId?: string,
    attachment?: MessageAttachment,
  ) => Promise<void>;
  addMessage: (message: Message) => Promise<void>;
  toggleMessageReaction: (messageId: string, emoji: string) => Promise<void>;
  recallMessage: (messageId: string) => Promise<void>;
  deleteMessageForMe: (messageId: string) => Promise<void>;
  removeMessageForMe: (conversationId: string, messageId: string) => void;
  updateMessage: (message: Message) => void;
  updateConversation: (conversation: Partial<Conversation>) => void;
  markAsSeen: () => Promise<void>;
  addConvo: (convo: Conversation) => void;
  removeConversation: (conversationId: string) => void;
  createConversation: (
    type: "direct" | "group",
    name: string,
    memberIds: string[]
  ) => Promise<void>;
  leaveGroup: (conversationId: string) => Promise<void>;
  deleteConversation: (conversationId: string) => Promise<void>;
  addMembers: (conversationId: string, newMemberIds: string[]) => Promise<void>;
  removeMember: (conversationId: string, memberId: string) => Promise<void>;
  transferOwnership: (
    conversationId: string,
    newOwnerId: string
  ) => Promise<void>;
  isGeneratingReplies: boolean;
  smartReplies: string[];
  generateSmartReplies: (conversationId: string) => Promise<void>;
  clearSmartReplies: () => void;
}

export interface SocketState {
  socket: Socket | null;
  onlineUsers: string[];
  typingUsers: Record<string, Array<{ userId: string; displayName: string }>>;
  connectSocket: () => void;
  disconnectSocket: () => void;
}

export interface FriendState {
  friends: Friend[];
  loading: boolean;
  receivedList: FriendRequest[];
  sentList: FriendRequest[];
  searchByUsername: (username: string) => Promise<User | null>;
  addFriend: (to: string, message?: string) => Promise<string>;
  getAllFriendRequests: () => Promise<void>;
  acceptRequest: (requestId: string) => Promise<void>;
  declineRequest: (requestId: string) => Promise<void>;
  getFriends: () => Promise<void>;
  deleteFriend: (friendId: string) => Promise<void>;
}

export interface UserState {
  updateAvatarUrl: (formData: FormData) => Promise<void>;
}
