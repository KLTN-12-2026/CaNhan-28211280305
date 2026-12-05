import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import {
  AlertCircle,
  Check,
  Eraser,
  LoaderCircle,
  Palette,
  Plus,
  RefreshCw,
  Save,
  StickyNote,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  SharedBoard as SharedBoardData,
  WhiteboardElement,
  WhiteboardNote,
  WhiteboardStroke,
} from "@/services/chatService";
import { chatService } from "@/services/chatService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useSocketStore } from "@/stores/useSocketStore";

const colors = ["#1f2937", "#dc2626", "#2563eb", "#16a34a", "#9333ea"];
const widths = [2, 4, 7];
const maxElements = 50;
const maxPointsPerStroke = 50;

const SharedWhiteboard = ({
  conversationId,
  onDirtyChange,
}: {
  conversationId: string;
  onDirtyChange?: (isDirty: boolean) => void;
}) => {
  const { user } = useAuthStore();
  const { socket } = useSocketStore();
  const [elements, setElements] = useState<WhiteboardElement[]>([]);
  const [savedElements, setSavedElements] = useState<WhiteboardElement[]>([]);
  const [color, setColor] = useState(colors[0] ?? "#1f2937");
  const [width, setWidth] = useState(widths[0] ?? 2);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [clearConfirmationOpen, setClearConfirmationOpen] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [conflictingBoard, setConflictingBoard] =
    useState<SharedBoardData | null>(null);
  const [draftStroke, setDraftStroke] = useState<WhiteboardStroke | null>(null);
  const versionRef = useRef(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const draftRef = useRef<WhiteboardStroke | null>(null);
  const elementsRef = useRef(elements);
  const savedElementsRef = useRef(savedElements);

  elementsRef.current = elements;
  savedElementsRef.current = savedElements;

  useEffect(() => {
    onDirtyChange?.(
      draftStroke !== null ||
        JSON.stringify(elements) !== JSON.stringify(savedElements),
    );
  }, [draftStroke, elements, onDirtyChange, savedElements]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    setElements([]);
    setSavedElements([]);
    setSaveError(false);
    setConflictingBoard(null);
    versionRef.current = 0;

    chatService
      .fetchWhiteboard(conversationId)
      .then((board) => {
        if (cancelled || board.version < versionRef.current) return;
        versionRef.current = board.version;
        setElements(board.elements);
        setSavedElements(board.elements);
      })
      .catch((error) => {
        console.error("Lỗi khi tải Whiteboard nhóm:", error);
        if (!cancelled) {
          setLoadError(true);
          toast.error("Không thể tải Whiteboard của nhóm");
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
    const handleBoardUpdated = (board: SharedBoardData) => {
      if (
        board.conversationId !== conversationId ||
        board.updatedBy === user?._id ||
        board.version <= versionRef.current
      ) {
        return;
      }

      if (
        JSON.stringify(elementsRef.current) ===
        JSON.stringify(savedElementsRef.current)
      ) {
        versionRef.current = board.version;
        setElements(board.elements);
        setSavedElements(board.elements);
      } else {
        setConflictingBoard(board);
      }
    };

    socket.on("whiteboard:updated", handleBoardUpdated);
    return () => {
      socket.off("whiteboard:updated", handleBoardUpdated);
    };
  }, [conversationId, socket, user?._id]);

  const getPoint = (event: React.PointerEvent<SVGSVGElement>) => {
    const bounds = svgRef.current?.getBoundingClientRect();
    if (!bounds) return null;
    return {
      x: Math.round(((event.clientX - bounds.left) / bounds.width) * 1000) / 10,
      y: Math.round(((event.clientY - bounds.top) / bounds.height) * 1000) / 10,
    };
  };

  const startDrawing = (event: React.PointerEvent<SVGSVGElement>) => {
    if (
      loading ||
      loadError ||
      conflictingBoard ||
      elements.length >= maxElements
    ) {
      if (elements.length >= maxElements) {
        toast.error("Whiteboard đã đạt giới hạn 50 đối tượng. Hãy xóa bảng.");
      }
      return;
    }
    const point = getPoint(event);
    if (!point) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    draftRef.current = {
      id: crypto.randomUUID(),
      type: "stroke",
      color,
      width,
      points: [point],
    };
    setDraftStroke(draftRef.current);
  };

  const continueDrawing = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!draftRef.current) return;
    const point = getPoint(event);
    if (!point) return;
    const points = draftRef.current.points;
    const previous = points[points.length - 1];
    if (
      points.length >= maxPointsPerStroke ||
      Math.hypot(point.x - previous.x, point.y - previous.y) < 0.5
    ) {
      return;
    }
    draftRef.current = {
      ...draftRef.current,
      points: [...points, point],
    };
    setDraftStroke(draftRef.current);
  };

  const finishDrawing = () => {
    if (!draftRef.current) return;
    const draft = draftRef.current;
    draftRef.current = null;
    setDraftStroke(null);
    if (elementsRef.current.length >= maxElements) {
      toast.error("Whiteboard đã đạt giới hạn 50 đối tượng. Hãy xóa bảng.");
      return;
    }
    const stroke =
      draft.points.length === 1
        ? { ...draft, points: [draft.points[0], draft.points[0]] }
        : draft;
    setElements((current) => [...current, stroke]);
  };

  const addNote = () => {
    if (loading || loadError || conflictingBoard) return;
    if (elements.length >= maxElements) {
      toast.error("Whiteboard đã đạt giới hạn 50 đối tượng. Hãy xóa bảng.");
      return;
    }
    const text = window.prompt("Nội dung ghi chú (tối đa 300 ký tự):");
    if (!text?.trim()) return;
    if (text.length > 300) {
      toast.error("Ghi chú không được vượt quá 300 ký tự.");
      return;
    }
    const note: WhiteboardNote = {
      id: crypto.randomUUID(),
      type: "note",
      text: text.trim(),
      x: 5 + Math.random() * 55,
      y: 5 + Math.random() * 55,
    };
    setElements((current) => [...current, note]);
  };

  const removeNote = (noteId: string) => {
    if (loading || loadError || conflictingBoard) return;
    setElements((current) =>
      current.filter((element) => element.id !== noteId),
    );
  };

  const clearBoard = () => {
    if (
      loading ||
      loadError ||
      conflictingBoard ||
      elements.length === 0
    ) {
      return;
    }
    setClearConfirmationOpen(true);
  };

  const confirmClearBoard = () => {
    setElements([]);
    setClearConfirmationOpen(false);
  };

  const saveBoard = async () => {
    if (
      loading ||
      loadError ||
      saving ||
      conflictingBoard ||
      JSON.stringify(elements) === JSON.stringify(savedElements)
    ) {
      return;
    }

    const submittedElements = elements;
    setSaving(true);
    setSaveError(false);
    try {
      const board = await chatService.updateWhiteboard(
        conversationId,
        submittedElements,
        versionRef.current,
      );
      versionRef.current = board.version;
      setSavedElements(submittedElements);
      toast.success("Đã lưu Whiteboard");
    } catch (error) {
      console.error("Lỗi khi lưu Whiteboard nhóm:", error);
      if (isAxiosError(error) && error.response?.status === 409) {
        setConflictingBoard(error.response.data.board as SharedBoardData);
      } else {
        setSaveError(true);
      }
    } finally {
      setSaving(false);
    }
  };

  const useLatestBoard = () => {
    if (!conflictingBoard) return;
    versionRef.current = conflictingBoard.version;
    setElements(conflictingBoard.elements);
    setSavedElements(conflictingBoard.elements);
    setConflictingBoard(null);
    setSaveError(false);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1" aria-label="Màu nét vẽ">
            <Palette className="mr-1 size-4 text-muted-foreground" />
            {colors.map((option) => (
              <button
                key={option}
                type="button"
                aria-label={`Chọn màu ${option}`}
                aria-pressed={color === option}
                className="size-6 rounded-full border-2 aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2"
                style={{ backgroundColor: option }}
                disabled={loading || loadError || Boolean(conflictingBoard)}
                onClick={() => setColor(option)}
              />
            ))}
          </div>
          <select
            aria-label="Độ dày nét vẽ"
            className="h-8 rounded-md border bg-background px-2 text-sm"
            value={width}
            disabled={loading || loadError || Boolean(conflictingBoard)}
            onChange={(event) => setWidth(Number(event.target.value))}
          >
            {widths.map((option) => (
              <option key={option} value={option}>
                Nét {option}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            size="sm"
            disabled={
              loading ||
              loadError ||
              Boolean(conflictingBoard) ||
              elements.length >= maxElements
            }
            onClick={addNote}
          >
            <Plus className="size-4" />
            <StickyNote className="size-4" />
            Ghi chú
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={
              loading ||
              loadError ||
              Boolean(conflictingBoard) ||
              elements.length === 0
            }
            onClick={clearBoard}
          >
            <Eraser className="size-4" />
            Xóa bảng
          </Button>
          <Button
            size="sm"
            disabled={
              loading ||
              loadError ||
              saving ||
              Boolean(conflictingBoard) ||
              JSON.stringify(elements) === JSON.stringify(savedElements)
            }
            onClick={saveBoard}
          >
            {saving ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            {saving ? "Đang lưu" : "Lưu thay đổi"}
          </Button>
        </div>

        <div
          className="flex items-center gap-1 text-xs text-muted-foreground"
          aria-live="polite"
        >
          {loading || saving ? (
            <>
              <LoaderCircle className="size-3 animate-spin" />
              {loading ? "Đang tải" : "Đang lưu"}
            </>
          ) : loadError || saveError ? (
            <>
              <AlertCircle className="size-3 text-destructive" />
              Chưa lưu
            </>
          ) : conflictingBoard ? (
            <>
              <AlertCircle className="size-3 text-amber-600" />
              Có cập nhật mới
            </>
          ) : JSON.stringify(elements) !== JSON.stringify(savedElements) ? (
            <>
              <AlertCircle className="size-3 text-amber-600" />
              Có thay đổi chưa lưu
            </>
          ) : (
            <>
              <Check className="size-3 text-green-600" />
              Đã lưu
            </>
          )}
        </div>
      </div>

      {conflictingBoard && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
        >
          <span>
            Thành viên khác vừa cập nhật bảng. Bản đang sửa của bạn vẫn được giữ.
          </span>
          <Button variant="outline" size="sm" onClick={useLatestBoard}>
            <RefreshCw className="size-4" />
            Tải bản mới
          </Button>
        </div>
      )}

      {(loadError || saveError) && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm"
        >
          <span>
            {loadError
              ? "Không thể tải Whiteboard. Kiểm tra kết nối rồi thử lại."
              : "Không thể lưu Whiteboard. Kiểm tra kết nối rồi thử lại."}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (loadError) setReloadCount((count) => count + 1);
              else void saveBoard();
            }}
            disabled={saving || Boolean(conflictingBoard)}
          >
            {loadError ? "Thử lại" : "Lưu lại"}
          </Button>
        </div>
      )}

      <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border bg-white">
        {loading ? (
          <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
            Đang tải Whiteboard...
          </div>
        ) : loadError ? (
          <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
            Không thể hiển thị bảng.
          </div>
        ) : (
          <>
            <svg
              ref={svgRef}
              viewBox="0 0 100 60"
              preserveAspectRatio="none"
              className={`absolute inset-0 size-full touch-none ${
                conflictingBoard ? "cursor-not-allowed" : "cursor-crosshair"
              }`}
              onPointerDown={startDrawing}
              onPointerMove={continueDrawing}
              onPointerUp={finishDrawing}
              onPointerCancel={finishDrawing}
            >
              {elements.map((element) =>
                element.type === "stroke" ? (
                  <polyline
                    key={element.id}
                    points={element.points
                      .map((point) => `${point.x},${point.y * 0.6}`)
                      .join(" ")}
                    fill="none"
                    stroke={element.color}
                    strokeWidth={element.width}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                ) : null,
              )}
              {draftStroke && (
                <polyline
                  points={draftStroke.points
                    .map((point) => `${point.x},${point.y * 0.6}`)
                    .join(" ")}
                  fill="none"
                  stroke={draftStroke.color}
                  strokeWidth={draftStroke.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>
            {elements.map((element) =>
              element.type === "note" ? (
                <div
                  key={element.id}
                  className="pointer-events-none absolute w-[min(11rem,35%)] rounded-sm bg-yellow-100 p-2 text-xs text-slate-800 shadow-md"
                  style={{ left: `${element.x}%`, top: `${element.y}%` }}
                >
                  <button
                    type="button"
                    aria-label="Xóa ghi chú"
                    className="pointer-events-auto absolute -right-2 -top-2 flex size-5 items-center justify-center rounded-full border bg-white text-sm leading-none"
                    disabled={Boolean(conflictingBoard)}
                    onClick={() => removeNote(element.id)}
                  >
                    ×
                  </button>
                  <p className="whitespace-pre-wrap break-words">{element.text}</p>
                </div>
              ) : null,
            )}
            {!elements.length && !draftStroke && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
                Vẽ trực tiếp trên bảng hoặc thêm ghi chú
              </div>
            )}
          </>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Nhấn “Lưu thay đổi” để đồng bộ nội dung với thành viên nhóm. Tối đa{" "}
        {maxElements} nét vẽ và ghi chú; xóa bảng để bắt đầu lại.
      </p>
      <Dialog
        open={clearConfirmationOpen}
        onOpenChange={setClearConfirmationOpen}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Xóa toàn bộ Whiteboard?</DialogTitle>
            <DialogDescription>
              Tất cả nét vẽ và ghi chú hiện tại sẽ bị xóa khỏi bản nháp. Nhấn
              “Lưu thay đổi” để đồng bộ việc xóa với nhóm.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setClearConfirmationOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmClearBoard}
            >
              <Eraser className="size-4" />
              Xóa bảng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SharedWhiteboard;
