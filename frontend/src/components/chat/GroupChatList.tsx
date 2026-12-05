import { useChatStore } from "@/stores/useChatStore";
import GroupChatCard from "./GroupChatCard";

const GroupChatList = () => {
  const { conversations } = useChatStore();
  if (!conversations) return;
  const groupchats = conversations.filter((convo) => convo.type === "group");
  return (
    <div className="flex-1 overflow-y-auto p-2 space-y-2">
      {groupchats.length > 0 ? (
        groupchats.map((convo) => (
          <GroupChatCard convo={convo} key={convo._id} />
        ))
      ) : (
        <p className="px-3 py-6 text-center text-sm text-muted-foreground">
          Bạn chưa tham gia nhóm chat nào. Hãy tham gia một nhóm để bắt đầu trò
          chuyện.
        </p>
      )}
    </div>
  );
};

export default GroupChatList;
