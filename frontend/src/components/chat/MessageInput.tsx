import { useChatStore } from "@/stores/useChatStore";
import { useAuthStore } from "@/stores/useAuthStore";
import type {
  Conversation,
  Message,
  MessageAttachment,
} from "@/types/chat";
import { useState, useRef, useEffect } from "react";
import { Button } from "../ui/button";
import {
  FileText,
  Loader2,
  Paperclip,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { Input } from "../ui/input";
import EmojiPicker from "./EmojiPicker";
import { toast } from "sonner";
import SmartReplySuggestions from "./SmartReplySuggestions";
import { chatService } from "@/services/chatService";
import { isAxiosError } from "axios";
import { useSocketStore } from "@/stores/useSocketStore";

const MessageInput = ({
  selectedConvo,
  replyTo,
  onClearReply,
}: {
  selectedConvo: Conversation;
  replyTo: Message | null;
  onClearReply: () => void;
}) => {
  const { user } = useAuthStore();
  const {
    sendDirectMessage,
    sendGroupMessage,
    generateSmartReplies,
    isGeneratingReplies,
  } = useChatStore();
  const [value, setValue] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [selectedAttachment, setSelectedAttachment] =
    useState<MessageAttachment | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const isTypingRef = useRef(false);
  const lastTypingSentAtRef = useRef(0);
  const { socket } = useSocketStore();

  const stopTyping = () => {
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (isTypingRef.current) {
      socket?.emit("typing:stop", { conversationId: selectedConvo._id });
      isTypingRef.current = false;
    }
  };

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current !== null) {
        window.clearTimeout(typingTimeoutRef.current);
      }
      if (isTypingRef.current) {
        socket?.emit("typing:stop", { conversationId: selectedConvo._id });
        isTypingRef.current = false;
      }
    };
  }, [selectedConvo._id, socket]);

  if (!user) return null;

  if (selectedConvo.type === "direct" && selectedConvo.isBlocked) {
    return (
      <div className="border-t border-border/40 bg-background p-4 text-center font-medium text-red-600">
        Bạn không thể gửi tin nhắn
      </div>
    );
  }

  const handleSendMessage = async () => {
    if (!value.trim() && !imagePreview && !selectedAttachment) return;
    const currValue = value;
    const currImage = imagePreview;
    const currAttachment = selectedAttachment;
    stopTyping();
    setValue("");
    setImagePreview(null);
    setSelectedAttachment(null);

    try {
      if (selectedConvo.type === "direct") {
        const otherUser = selectedConvo.participants.find(
          (p) => p._id !== user._id,
        );
        if (otherUser) {
          await sendDirectMessage(
            otherUser._id,
            currValue,
            currImage || undefined,
            replyTo?._id,
            currAttachment ?? undefined,
          );
        }
      } else {
        await sendGroupMessage(
          selectedConvo._id,
          currValue,
          currImage || undefined,
          replyTo?._id,
          currAttachment ?? undefined,
        );
      }
      onClearReply();
    } catch (error) {
      if (
        selectedConvo.type === "direct" &&
        isAxiosError(error) &&
        error.response?.data?.code === "USER_BLOCKED"
      ) {
        useChatStore.getState().updateConversation({
          ...selectedConvo,
          isBlocked: true,
        });
        return;
      }
      console.error(error);
      toast.error("Lỗi xảy ra khi gửi tin nhắn. Hãy thử lại!");
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleInputChange = (nextValue: string) => {
    setValue(nextValue);
    if (!socket) return;

    if (nextValue.trim()) {
      const now = Date.now();
      if (!isTypingRef.current || now - lastTypingSentAtRef.current >= 1500) {
        socket.emit("typing:start", { conversationId: selectedConvo._id });
        isTypingRef.current = true;
        lastTypingSentAtRef.current = now;
      }
      if (typingTimeoutRef.current !== null) {
        window.clearTimeout(typingTimeoutRef.current);
      }
      typingTimeoutRef.current = window.setTimeout(stopTyping, 2500);
    } else {
      stopTyping();
    }
  };

  const handleSmartReply = () => {
    generateSmartReplies(selectedConvo._id);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      if (file.type.startsWith("image/")) {
        if (file.size > 5 * 1024 * 1024) {
          toast.error("Kích thước ảnh không được vượt quá 5MB");
          return;
        }
        const imageUrl = await chatService.uploadImage(file);
        setImagePreview(imageUrl);
        setSelectedAttachment(null);
      } else {
        const extension = file.name
          .slice(file.name.lastIndexOf("."))
          .toLowerCase();
        const supportedDocuments: Record<string, string> = {
          ".pdf": "application/pdf",
          ".doc": "application/msword",
          ".docx":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        };
        if (supportedDocuments[extension] !== file.type) {
          toast.error("Chỉ hỗ trợ ảnh, PDF, DOC hoặc DOCX");
          return;
        }
        if (file.size > 10 * 1024 * 1024) {
          toast.error("Kích thước tệp không được vượt quá 10MB");
          return;
        }
        const attachment = await chatService.uploadDocument(file);
        setSelectedAttachment(attachment);
        setImagePreview(null);
      }
    } catch (error) {
      console.error("Lỗi khi tải tệp lên:", error);
      toast.error("Không thể tải tệp lên");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemoveImage = () => {
    setImagePreview(null);
  };

  const handleTriggerImageInput = () => {
    fileInputRef.current?.click();
  };

  const replySenderName = replyTo?.isOwn
    ? "chính mình"
    : selectedConvo.participants.find(
        (participant) => participant._id === replyTo?.senderId,
      )?.displayName ?? "tin nhắn";

  return (
    <div className="flex flex-col bg-background">
      <SmartReplySuggestions onSelect={setValue} />

      {replyTo && (
        <div className="flex items-center justify-between gap-3 border-t border-border/40 bg-muted/40 px-4 py-2">
          <div className="min-w-0 border-l-2 border-primary pl-2">
            <p className="text-xs font-medium">
              Đang trả lời {replySenderName}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {replyTo.isRecalled
                ? "Tin nhắn đã được thu hồi"
                : replyTo.callDetails
                  ? replyTo.callDetails.kind === "video"
                    ? "Cuộc gọi video"
                    : "Cuộc gọi thoại"
                  : replyTo.content ||
                    (replyTo.imgUrl
                      ? "Hình ảnh"
                      : replyTo.attachment?.name
                        ? `Tệp: ${replyTo.attachment.name}`
                        : "Tin nhắn")}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Hủy trả lời"
            title="Hủy trả lời"
            onClick={onClearReply}
          >
            <X className="size-4" />
          </Button>
        </div>
      )}

      {/* Attachment Preview */}
      {imagePreview && (
        <div className="px-3 pt-2 pb-0 flex items-center">
          <div className="relative group">
            <img
              src={imagePreview}
              alt="Preview"
              className="h-20 w-auto rounded-lg border border-border/50 object-cover"
            />
            <Button
              className="absolute -top-2 -right-2 size-6 rounded-full p-0 opacity-0 group-hover:opacity-100 transition-opacity bg-destructive hover:bg-destructive/90 text-white"
              onClick={handleRemoveImage}
              size="icon"
            >
              <X className="size-3" />
            </Button>
          </div>
        </div>
      )}
      {selectedAttachment && (
        <div className="flex items-center gap-2 px-3 pt-2">
          <div className="flex min-w-0 items-center gap-2 rounded-md border border-border/50 bg-muted/40 px-3 py-2">
            <FileText className="size-5 shrink-0 text-primary" />
            <span className="max-w-64 truncate text-sm">
              {selectedAttachment.name}
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Gỡ tệp đính kèm"
            onClick={() => setSelectedAttachment(null)}
          >
            <X className="size-4" />
          </Button>
        </div>
      )}

      <div className="flex items-center gap-2 p-3 min-h-[56px] bg-background border-t border-border/40">
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept="image/*,.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(event) => void handleFileSelect(event)}
        />

        <Button
          variant="ghost"
          size="icon"
          onClick={handleTriggerImageInput}
          disabled={isUploading}
          className="hover:bg-primary/10 transition-smooth"
          title="Gửi ảnh hoặc tệp PDF/Word"
        >
          {isUploading ? (
            <Loader2 className="size-4 animate-spin text-primary" />
          ) : (
            <Paperclip className="size-4" />
          )}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleSmartReply}
          disabled={isGeneratingReplies}
          className="hover:bg-purple-100 dark:hover:bg-purple-900/40 transition-smooth text-purple-500"
          title="Generate Smart Replies"
        >
          <Sparkles
            className={`size-4 ${isGeneratingReplies ? "animate-pulse" : ""}`}
          />
        </Button>
        <div className="flex-1 relative">
          <Input
            onKeyDown={handleKeyPress}
            value={value}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="Soạn tin nhắn"
            className="pr-10 h-9 bg-white border-border/50 focus:border-primary/50 transition-smooth resize-none"
          ></Input>
          <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center gap-1">
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="size-8 hover:bg-primary/10 transition-smooth"
            >
              <div>
                <EmojiPicker
                  onChange={(emoji: string) => setValue(`${value}${emoji}`)}
                />
              </div>
            </Button>
          </div>
        </div>
        <Button
          onClick={handleSendMessage}
          className="bg-gradient-chat hover:shadow-glow transition-smooth hover:scale-105"
          disabled={
            (!value.trim() && !imagePreview && !selectedAttachment) ||
            isUploading
          }
        >
          <Send className="size-4 text-white" />
        </Button>
      </div>
    </div>
  );
};

export default MessageInput;
