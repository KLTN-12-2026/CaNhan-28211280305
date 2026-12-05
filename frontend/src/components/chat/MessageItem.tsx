import { cn, formatMessageTime } from "@/lib/utils";
import type { Conversation, Message, Participant } from "@/types/chat";
import UserAvatar from "./UserAvatar";
import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import {
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Download,
  FileText,
  MoreVertical,
  RotateCcw,
  Smile,
  Trash2,
  Video,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { chatService } from "@/services/chatService";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

const reactionEmojis = ["❤️", "😂", "😮", "😢", "😡", "👍"];

const formatAttachmentSize = (size: number) =>
  size >= 1024 * 1024
    ? `${(size / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(size / 1024))} KB`;

interface MessageItemProps {
  message: Message;
  index: number;
  messages: Message[];
  selectedConvo: Conversation;
  lastMessageStatus: "delivered" | "seen";
  onReply: (message: Message) => void;
}

const MessageItem = ({
  message,
  index,
  messages,
  selectedConvo,
  lastMessageStatus,
  onReply,
}: MessageItemProps) => {
  const prev = index + 1 < messages.length ? messages[index + 1] : undefined;
  const isShowTime =
    index === 0 ||
    new Date(message.createdAt).getTime() -
      new Date(prev?.createdAt || 0).getTime() >
      300000;

  const isGroupBreak = isShowTime || message.senderId !== prev?.senderId;

  const participant = selectedConvo.participants.find(
    (p: Participant) => p._id.toString() === message.senderId.toString()
  );
  const callDetails = message.callDetails;
  const callStatus =
    callDetails?.status === "completed"
      ? callDetails.kind === "video"
        ? "Cuộc gọi video"
        : "Cuộc gọi thoại"
      : callDetails?.status === "missed"
        ? "Cuộc gọi nhỡ"
        : callDetails?.status === "rejected"
          ? "Cuộc gọi bị từ chối"
          : "Cuộc gọi đã hủy";
  const callDuration = callDetails
    ? `${Math.floor(callDetails.durationSeconds / 60)}:${String(
        callDetails.durationSeconds % 60,
      ).padStart(2, "0")}`
    : "";
  const currentUserId = useAuthStore((state) => state.user?._id);
  const toggleMessageReaction = useChatStore(
    (state) => state.toggleMessageReaction,
  );
  const recallMessage = useChatStore((state) => state.recallMessage);
  const deleteMessageForMe = useChatStore((state) => state.deleteMessageForMe);
  const [reactionPickerOpen, setReactionPickerOpen] = useState(false);
  const [isReacting, setIsReacting] = useState(false);
  const [recallDialogOpen, setRecallDialogOpen] = useState(false);
  const [isMessageActionPending, setIsMessageActionPending] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const handleReactionClick = async (emoji: string) => {
    if (isReacting) return;
    setIsReacting(true);
    try {
      await toggleMessageReaction(message._id, emoji);
      setReactionPickerOpen(false);
    } catch (error) {
      console.error("Lỗi khi thả cảm xúc tin nhắn:", error);
      toast.error("Không thể cập nhật cảm xúc. Vui lòng thử lại.");
    } finally {
      setIsReacting(false);
    }
  };

  const handleRecall = async () => {
    if (isMessageActionPending) return;
    setIsMessageActionPending(true);
    try {
      await recallMessage(message._id);
      setRecallDialogOpen(false);
      toast.success("Đã thu hồi tin nhắn");
    } catch (error) {
      console.error("Lỗi khi thu hồi tin nhắn:", error);
      toast.error("Không thể thu hồi tin nhắn. Vui lòng thử lại.");
    } finally {
      setIsMessageActionPending(false);
    }
  };

  const handleDeleteForMe = async () => {
    if (isMessageActionPending) return;
    setIsMessageActionPending(true);
    try {
      await deleteMessageForMe(message._id);
      toast.success("Đã xóa tin nhắn khỏi cuộc trò chuyện của bạn");
    } catch (error) {
      console.error("Lỗi khi xóa tin nhắn:", error);
      toast.error("Không thể xóa tin nhắn. Vui lòng thử lại.");
    } finally {
      setIsMessageActionPending(false);
    }
  };

  const handleDownloadAttachment = async () => {
    if (!message.attachment || isDownloading) return;
    setIsDownloading(true);
    try {
      const file = await chatService.downloadAttachment(message._id);
      const objectUrl = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = message.attachment.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      console.error("Lỗi khi tải tệp đính kèm:", error);
      toast.error("Không thể tải tệp. Vui lòng thử lại.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <>
      {/* time */}
      {isShowTime && (
        <div className="flex justify-center w-full text-xs text-muted-foreground px-1">
          {formatMessageTime(new Date(message.createdAt))}
        </div>
      )}
      <div
        id={`message-${message._id}`}
        className={cn(
          "flex gap-2 message-bounce mt-1",
          message.isOwn ? "justify-end" : "justify-start"
        )}
      >
        {/* avatar */}
        {!message.isOwn && (
          <div className="w-8">
            {isGroupBreak && (
              <UserAvatar
                type="chat"
                name={participant?.displayName}
                avatarUrl={participant?.avatarUrl ?? undefined}
              />
            )}
          </div>
        )}
        {/* Tin nhắn */}
        <div
          className={cn(
            "group relative max-w-xs lg:max-w-md space-y-1 flex flex-col",
            message.isOwn ? "items-end" : "items-start"
          )}
        >
          <div
            className={cn(
              "flex items-center gap-1",
              message.isOwn ? "flex-row-reverse" : "flex-row",
            )}
          >
            <Card
              className={cn(
                "p-3 space-y-2",
                message.isRecalled
                  ? "bg-muted text-muted-foreground"
                  : message.isOwn
                    ? "chat-bubble-received border-0"
                    : "bg-chat-bubble-received",
              )}
              onDoubleClick={() => {
                if (!message.isRecalled) onReply(message);
              }}
            >
              {message.replyTo && (
                <button
                  type="button"
                  className="w-full border-l-2 border-primary/60 bg-background/30 px-2 py-1 text-left"
                  title="Đi tới tin nhắn được trả lời"
                  onClick={() =>
                    document
                      .getElementById(`message-${message.replyTo?._id}`)
                      ?.scrollIntoView({ behavior: "smooth", block: "center" })
                  }
                >
                  <span className="block truncate text-xs font-medium">
                    {message.replyTo.senderId?.displayName ?? "Người dùng"}
                  </span>
                  <span className="block truncate text-xs opacity-75">
                    {message.replyTo.isRecalled
                      ? "Tin nhắn đã được thu hồi"
                      : message.replyTo.callDetails
                        ? message.replyTo.callDetails.kind === "video"
                          ? "Cuộc gọi video"
                          : "Cuộc gọi thoại"
                        : message.replyTo.content ||
                          (message.replyTo.imgUrl
                            ? "Hình ảnh"
                            : message.replyTo.attachment?.name
                              ? `Tệp: ${message.replyTo.attachment.name}`
                              : "Tin nhắn")}
                  </span>
                </button>
              )}
              {message.isRecalled ? (
                <p className="text-sm italic">Tin nhắn đã được thu hồi</p>
              ) : callDetails ? (
                <div className="flex min-w-48 items-center gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-background/70">
                    {callDetails.status === "missed" ||
                    callDetails.status === "rejected" ? (
                      <PhoneMissed className="size-5 text-destructive" />
                    ) : callDetails.status === "cancelled" ? (
                      message.isOwn ? (
                        <PhoneOutgoing className="size-5 text-muted-foreground" />
                      ) : (
                        <PhoneIncoming className="size-5 text-muted-foreground" />
                      )
                    ) : callDetails.kind === "video" ? (
                      <Video className="size-5 text-primary" />
                    ) : message.isOwn ? (
                      <PhoneOutgoing className="size-5 text-primary" />
                    ) : (
                      <PhoneIncoming className="size-5 text-primary" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{callStatus}</p>
                    {callDetails.status === "completed" && (
                      <p className="text-xs opacity-75">
                        Thời lượng {callDuration}
                      </p>
                    )}
                  </div>
                  {callDetails.status === "completed" &&
                    (callDetails.kind === "video" ? (
                      <Video className="ml-auto size-4 opacity-70" />
                    ) : (
                      <Phone className="ml-auto size-4 opacity-70" />
                    ))}
                </div>
              ) : message.imgUrl ? (
                <img
                  src={message.imgUrl}
                  alt="Uploaded"
                  className="max-h-60 max-w-full cursor-pointer rounded-lg object-cover transition-opacity hover:opacity-95"
                  onClick={() =>
                    message.imgUrl && window.open(message.imgUrl, "_blank")
                  }
                />
              ) : message.attachment ? (
                <button
                  type="button"
                  disabled={isDownloading}
                  className="flex min-w-48 max-w-full items-center gap-3 rounded-md border border-border/50 bg-background/50 p-3 text-left transition-colors hover:bg-background/80"
                  onClick={() => void handleDownloadAttachment()}
                  onDoubleClick={(event) => event.stopPropagation()}
                  title={`Tải ${message.attachment.name}`}
                >
                  <FileText className="size-8 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {message.attachment.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {message.attachment.mimeType === "application/pdf"
                        ? "PDF"
                        : "Word"}{" "}
                      · {formatAttachmentSize(message.attachment.size)}
                    </span>
                  </span>
                  <Download
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground",
                      isDownloading && "animate-pulse",
                    )}
                  />
                </button>
              ) : null}
              {!callDetails && message.content && (
                <p className="break-words text-sm leading-relaxed">
                  {message.content}
                </p>
              )}
            </Card>
            <div className="flex shrink-0 flex-col items-center gap-1">
              {!message.isRecalled && (
                <Popover
                  open={reactionPickerOpen}
                  onOpenChange={setReactionPickerOpen}
                >
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Thêm cảm xúc"
                      disabled={isReacting}
                      className="size-7 rounded-full opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                    >
                      <Smile className="size-4" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    side="top"
                    align={message.isOwn ? "end" : "start"}
                    className="w-auto p-1"
                  >
                    <div className="flex items-center gap-1">
                      {reactionEmojis.map((emoji) => (
                        <Button
                          key={emoji}
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Thả cảm xúc ${emoji}`}
                          disabled={isReacting}
                          className="size-8 text-lg"
                          onClick={() => handleReactionClick(emoji)}
                        >
                          {emoji}
                        </Button>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Thao tác tin nhắn"
                    disabled={isMessageActionPending}
                    className="size-7 rounded-full opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                  >
                    <MoreVertical className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align={message.isOwn ? "end" : "start"}>
                  {message.isOwn && !message.isRecalled && (
                    <DropdownMenuItem
                      disabled={isMessageActionPending}
                      onSelect={(event) => {
                        event.preventDefault();
                        setRecallDialogOpen(true);
                      }}
                    >
                      <RotateCcw />
                      Thu hồi với mọi người
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={isMessageActionPending}
                    onSelect={() => void handleDeleteForMe()}
                  >
                    <Trash2 />
                    Xóa ở phía tôi
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {!message.isRecalled && (message.reactions?.length ?? 0) > 0 && (
            <div
              className={cn(
                "flex flex-wrap items-center gap-1",
                message.isOwn ? "justify-end" : "justify-start",
              )}
            >
              {message.reactions?.map((reaction) => {
                const isSelected = reaction.userIds.some(
                  (userId) => userId.toString() === currentUserId,
                );
                return (
                  <Button
                    key={reaction.emoji}
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isReacting}
                    aria-label={`Thả cảm xúc ${reaction.emoji}, ${reaction.userIds.length} người`}
                    aria-pressed={isSelected}
                    className={cn(
                      "h-7 gap-1 rounded-full px-2 py-0 text-xs",
                      isSelected && "border-primary bg-primary/10",
                    )}
                    onClick={() => handleReactionClick(reaction.emoji)}
                  >
                    <span>{reaction.emoji}</span>
                    <span>{reaction.userIds.length}</span>
                  </Button>
                );
              })}
            </div>
          )}

          {/* seen/delivered */}
          {!callDetails &&
            message.isOwn &&
            message._id === selectedConvo.lastMessage?._id && (
              <Badge
                variant="outline"
                className={cn(
                  "text-xs px-1.5 py-0.5 h-4 border-0",
                  lastMessageStatus === "seen"
                    ? "bg-primary/20 text-primary"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {lastMessageStatus}
              </Badge>
            )}
        </div>
      </div>
      <Dialog open={recallDialogOpen} onOpenChange={setRecallDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thu hồi tin nhắn?</DialogTitle>
            <DialogDescription>
              Tin nhắn sẽ bị gỡ khỏi cuộc trò chuyện của tất cả thành viên.
              Thao tác này không thể hoàn tác.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isMessageActionPending}
              onClick={() => setRecallDialogOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isMessageActionPending}
              onClick={() => void handleRecall()}
            >
              {isMessageActionPending ? "Đang thu hồi..." : "Thu hồi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default MessageItem;
