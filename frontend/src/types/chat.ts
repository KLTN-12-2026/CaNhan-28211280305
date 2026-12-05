export interface Participant {
  _id: string;
  displayName: string;
  avatarUrl?: string | null;
  joinedAt: string;
}

export interface SeenUser {
  _id: string;
  displayName?: string;
  avatarUrl?: string | null;
}

export interface Group {
  name: string;
  createBy: string;
}

export interface MessageAttachment {
  url: string;
  name: string;
  mimeType: string;
  size: number;
}

export interface LastMessage {
  _id: string;
  content: string;
  imgUrl?: string | null;
  attachment?: MessageAttachment | null;
  isRecalled?: boolean;
  isDeletedForMe?: boolean;
  createdAt: string;
  sender: {
    _id: string;
    displayName: string;
    avatarUrl?: string | null;
  };
}

export interface Conversation {
  _id: string;
  type: "direct" | "group";
  group: Group;
  participants: Participant[];
  isBlocked?: boolean;
  lastMessageAt: string;
  seenBy: SeenUser[];
  lastMessage: LastMessage | null;
  unreadCounts: Record<string, number>;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationResponse {
  conversations: Conversation[];
}

export interface CallDetails {
  kind: "audio" | "video";
  status: "completed" | "missed" | "rejected" | "cancelled";
  callerId: string;
  calleeId: string;
  durationSeconds: number;
  endedAt: string;
}

export interface MessageReaction {
  emoji: string;
  userIds: string[];
}

export interface ReplyReference {
  _id: string;
  senderId: {
    _id: string;
    displayName: string;
  } | null;
  content: string | null;
  imgUrl?: string | null;
  attachment?: MessageAttachment | null;
  callDetails?: CallDetails | null;
  isRecalled?: boolean;
}

export interface Message {
  _id: string;
  conversationId: string;
  senderId: string;
  content: string | null;
  imgUrl?: string | null;
  attachment?: MessageAttachment | null;
  replyTo?: ReplyReference | null;
  callDetails?: CallDetails | null;
  reactions?: MessageReaction[];
  isRecalled?: boolean;
  updatedAt?: string | null;
  createdAt: string;
  isOwn?: boolean;
}
