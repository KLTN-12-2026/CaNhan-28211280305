import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import {
  AlertCircle,
  Check,
  LoaderCircle,
  RefreshCw,
  StickyNote,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  chatService,
  type SharedNote as SharedNoteData,
} from "@/services/chatService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useSocketStore } from "@/stores/useSocketStore";

const SharedNotes = ({ conversationId }: { conversationId: string }) => {
  const { user } = useAuthStore();
  const { socket } = useSocketStore();
  const [content, setContent] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [conflictingNote, setConflictingNote] =
    useState<SharedNoteData | null>(null);
  const versionRef = useRef(0);
  const contentRef = useRef(content);
  const savedContentRef = useRef(savedContent);

  contentRef.current = content;
  savedContentRef.current = savedContent;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    setContent("");
    setSavedContent("");
    setSaveError(false);
    setConflictingNote(null);
    versionRef.current = 0;

    chatService
      .fetchSharedNote(conversationId)
      .then((note) => {
        if (cancelled || note.version < versionRef.current) return;
        versionRef.current = note.version;
        setContent(note.content);
        setSavedContent(note.content);
      })
      .catch((error) => {
        console.error("Lỗi khi tải ghi chú nhóm:", error);
        if (!cancelled) {
          setLoadError(true);
          toast.error("Không thể tải ghi chú chung của nhóm");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [conversationId, reloadCount]);

  useEffect(() => {
    if (!socket) return;
    const handleNoteUpdated = (note: SharedNoteData) => {
      if (
        note.conversationId !== conversationId ||
        note.updatedBy === user?._id
      ) {
        return;
      }

      if (contentRef.current === savedContentRef.current) {
        versionRef.current = note.version;
        setContent(note.content);
        setSavedContent(note.content);
      } else {
        setConflictingNote(note);
      }
    };

    socket.on("shared-notes:updated", handleNoteUpdated);
    return () => {
      socket.off("shared-notes:updated", handleNoteUpdated);
    };
  }, [conversationId, socket, user?._id]);

  useEffect(() => {
    if (
      loading ||
      loadError ||
      saving ||
      saveError ||
      conflictingNote ||
      content === savedContent
    ) {
      return;
    }

    const timer = window.setTimeout(async () => {
      const submittedContent = content;
      setSaving(true);
      try {
        const note = await chatService.updateSharedNote(
          conversationId,
          submittedContent,
          versionRef.current,
        );
        versionRef.current = note.version;
        setSavedContent(submittedContent);
      } catch (error) {
        console.error("Lỗi khi lưu ghi chú nhóm:", error);
        if (isAxiosError(error) && error.response?.status === 409) {
          setConflictingNote(error.response.data.note as SharedNoteData);
        } else {
          setSaveError(true);
        }
      } finally {
        setSaving(false);
      }
    }, 700);

    return () => window.clearTimeout(timer);
  }, [
    content,
    conflictingNote,
    conversationId,
    loadError,
    loading,
    savedContent,
    saveError,
    saving,
  ]);

  const useLatestNote = () => {
    if (!conflictingNote) return;
    versionRef.current = conflictingNote.version;
    setContent(conflictingNote.content);
    setSavedContent(conflictingNote.content);
    setConflictingNote(null);
    setSaveError(false);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <StickyNote className="size-4" />
          <span>Ghi chú được chia sẻ với thành viên nhóm</span>
        </div>
        <div
          className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"
          aria-live="polite"
        >
          {loading || saving ? (
            <>
              <LoaderCircle className="size-3 animate-spin" />
              {loading ? "Đang tải" : "Đang lưu"}
            </>
          ) : loadError ? (
            <>
              <AlertCircle className="size-3 text-destructive" />
              Chưa tải được
            </>
          ) : conflictingNote ? (
            <>
              <AlertCircle className="size-3 text-amber-600" />
              Có cập nhật mới
            </>
          ) : saveError ? (
            <>
              <AlertCircle className="size-3 text-destructive" />
              Chưa lưu
            </>
          ) : (
            <>
              <Check className="size-3 text-green-600" />
              Đã lưu
            </>
          )}
        </div>
      </div>

      {conflictingNote && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
        >
          <p>
            Thành viên khác vừa cập nhật ghi chú. Bản đang sửa của bạn chưa bị
            ghi đè.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={useLatestNote}
          >
            <RefreshCw className="size-4" />
            Tải bản mới nhất
          </Button>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm"
        >
          <span>Không thể tải ghi chú. Kiểm tra kết nối rồi thử lại.</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReloadCount((count) => count + 1)}
          >
            Thử lại
          </Button>
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm"
        >
          <span>Không thể lưu ghi chú. Kiểm tra kết nối rồi thử lại.</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSaveError(false)}
          >
            Thử lại
          </Button>
        </div>
      )}

      <Textarea
        aria-label="Ghi chú chung của nhóm"
        className="min-h-0 flex-1 resize-none"
        maxLength={20000}
        placeholder="Viết ghi chú chung cho nhóm..."
        value={content}
        disabled={loading || loadError || Boolean(conflictingNote)}
        onChange={(event) => {
          setContent(event.target.value);
          setSaveError(false);
        }}
      />
      <p className="text-right text-xs text-muted-foreground">
        {content.length.toLocaleString()} / 20.000 ký tự
      </p>
    </div>
  );
};

export default SharedNotes;
