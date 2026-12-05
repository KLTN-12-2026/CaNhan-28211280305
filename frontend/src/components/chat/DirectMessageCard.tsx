import type { Conversation } from "@/types/chat";
import ChatCard from "./ChatCard";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { cn } from "@/lib/utils";
import UserAvatar from "./UserAvatar";
import StatusBadge from "./StatusBadge";
import UnreadCountBadge from "./UnreadCountBadge";
import { useSocketStore } from "@/stores/useSocketStore";

const DirectMessageCard = ({ convo }: { convo: Conversation }) => {
  const { user } = useAuthStore();
  const {
    activeConversationId,
    setActiveConversation,
    messages,
    fetchMessages,
  } = useChatStore();
  const { onlineUsers } = useSocketStore();
  if (!user) return null;
  const otherUser = convo.participants.find((p) => p._id !== user._id);
  if (!otherUser) return null;
  const unreadCount = convo.unreadCounts[user._id];
  const cachedMessages = messages[convo._id]?.items ?? [];
  const cachedLastMessage = cachedMessages[cachedMessages.length - 1];
  const cachedMessageMatchesPreview =
    !convo.lastMessage || cachedLastMessage?._id === convo.lastMessage._id;
  const lastMessageContent =
    convo.lastMessage?.content ||
    (cachedMessageMatchesPreview ? cachedLastMessage?.content : "");
  const lastMessageImage =
    convo.lastMessage?.imgUrl ||
    (cachedMessageMatchesPreview ? cachedLastMessage?.imgUrl : null);
  const lastMessageAttachment =
    convo.lastMessage?.attachment ||
    (cachedMessageMatchesPreview ? cachedLastMessage?.attachment : null);
  const lastMessage = convo.lastMessage?.isRecalled
    ? "Tin nhắn đã được thu hồi"
    : convo.lastMessage?.isDeletedForMe
      ? "Tin nhắn đã xóa"
      : lastMessageContent ||
        (lastMessageImage
          ? "Đã gửi một ảnh"
          : lastMessageAttachment
            ? "Đã gửi một tệp"
            : "");
  const handleSelectConversation = async (id: string) => {
    setActiveConversation(id);
    if (!messages[id]) {
      await fetchMessages();
    }
  };
  return (
    <ChatCard
      convoId={convo._id}
      name={otherUser.displayName ?? ""}
      timestamp={
        convo.lastMessage?.createdAt
          ? new Date(convo.lastMessage.createdAt)
          : undefined
      }
      isActive={activeConversationId === convo._id}
      onSelect={handleSelectConversation}
      unreadCount={unreadCount}
      leftSection={
        <>
          <UserAvatar
            type="sidebar"
            name={otherUser.displayName ?? ""}
            avatarUrl={otherUser.avatarUrl ?? undefined}
          />
          <StatusBadge
            status={
              onlineUsers.includes(otherUser?._id ?? "") ? "online" : "offline"
            }
          />
          {unreadCount > 0 && <UnreadCountBadge unreadCount={unreadCount} />}
        </>
      }
      subtitle={
        <p
          className={cn(
            "text-sm truncate",
            unreadCount > 0
              ? "font-medium text-foreground"
              : "text-muted-foreground"
          )}
        >
          {lastMessage}
        </p>
      }
    />
  );
};

export default DirectMessageCard;
