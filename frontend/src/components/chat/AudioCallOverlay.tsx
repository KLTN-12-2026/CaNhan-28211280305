import { useEffect, useRef, useState } from "react";
import {
  LoaderCircle,
  Maximize2,
  Mic,
  MicOff,
  MonitorStop,
  Minimize2,
  Phone,
  PhoneOff,
  ScreenShare,
  Video,
  VideoOff,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAudioCallStore } from "@/stores/useAudioCallStore";
import { useSocketStore } from "@/stores/useSocketStore";
import { getCallMediaErrorMessage } from "@/lib/callMedia";

const AudioCallOverlay = () => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const screenShareBusyRef = useRef(false);
  const [isScreenShareLoading, setIsScreenShareLoading] = useState(false);
  const [windowMode, setWindowMode] = useState<
    "normal" | "maximized" | "minimized"
  >("normal");
  const call = useAudioCallStore((state) => state.call);
  const { socket } = useSocketStore();
  const {
    acceptCall,
    rejectCall,
    endCall,
    startScreenShare,
    stopScreenShare,
    toggleMute,
    toggleCamera,
  } = useAudioCallStore();

  useEffect(() => {
    setWindowMode("normal");
  }, [call?.callId]);

  useEffect(() => {
    const remoteAudio = audioRef.current;
    const localVideo = localVideoRef.current;
    const remoteVideo = remoteVideoRef.current;
    if (remoteAudio) remoteAudio.srcObject = call?.remoteStream ?? null;
    if (localVideo) {
      localVideo.srcObject = call?.screenStream ?? call?.localStream ?? null;
    }
    if (remoteVideo) remoteVideo.srcObject = call?.remoteStream ?? null;
    const mediaElement = call?.kind === "video" ? remoteVideo : remoteAudio;
    if (call?.remoteStream && mediaElement) {
      mediaElement.play().catch((error) => {
        console.error("Không thể phát âm thanh cuộc gọi:", error);
        toast.error("Không thể phát âm thanh cuộc gọi");
      });
    }
  }, [call?.kind, call?.localStream, call?.remoteStream, call?.screenStream]);

  if (!call) return null;

  const callType = call.kind === "video" ? "video" : "thoại";
  const statusText = {
    incoming: "Cuộc gọi đến",
    calling: "Đang gọi...",
    connecting: "Đang kết nối...",
    active: "Đang trong cuộc gọi",
  }[call.status];

  const handleAccept = async () => {
    if (!socket) return;
    try {
      await acceptCall(socket);
    } catch (error) {
      console.error("Không thể truy cập thiết bị cuộc gọi:", error);
      toast.error(getCallMediaErrorMessage(error, call.kind));
    }
  };

  const handleScreenShare = async () => {
    if (screenShareBusyRef.current) return;
    screenShareBusyRef.current = true;
    setIsScreenShareLoading(true);
    try {
      if (call.screenStream) {
        await stopScreenShare();
      } else {
        await startScreenShare();
      }
    } catch (error) {
      console.error("Không thể chia sẻ màn hình:", error);
      toast.error(
        call.screenStream
          ? "Không thể dừng chia sẻ màn hình và khôi phục camera"
          : "Không thể chia sẻ màn hình. Hãy kiểm tra quyền của trình duyệt.",
      );
    } finally {
      screenShareBusyRef.current = false;
      setIsScreenShareLoading(false);
    }
  };

  const panelClass =
    call.kind !== "video"
      ? "fixed left-1/2 top-1/2 z-50 max-h-[calc(100vh-2rem)] w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-xl border bg-background shadow-2xl"
      : windowMode === "minimized"
        ? "fixed bottom-4 right-4 z-50 max-h-[calc(100vh-2rem)] w-[min(22rem,calc(100vw-2rem))] overflow-auto rounded-xl border bg-background shadow-2xl"
        : windowMode === "maximized"
          ? "fixed inset-2 z-50 flex flex-col overflow-hidden rounded-xl border bg-background shadow-2xl"
          : "fixed left-1/2 top-1/2 z-50 max-h-[calc(100vh-2rem)] w-[min(48rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-xl border bg-background shadow-2xl";

  return (
    <section aria-label={`Cuộc gọi ${callType}`} className={panelClass}>
      {call.kind === "audio" && <audio ref={audioRef} autoPlay />}
      {call.kind === "video" && (
        <div
          className={`relative bg-black ${
            windowMode === "maximized" ? "min-h-0 flex-1" : "aspect-video"
          }`}
        >
          {call.remoteStream ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="size-full object-cover"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-white">
              {statusText}
            </div>
          )}
          {call.localStream && (
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className={`absolute bottom-3 right-3 aspect-video w-44 max-w-[30vw] rounded-lg border border-white/60 bg-black shadow-lg sm:w-52 ${
                call.screenStream ? "object-contain" : "object-cover"
              }`}
            />
          )}
        </div>
      )}
      <div
        className={
          call.kind === "video"
            ? windowMode === "minimized"
              ? "px-3 py-1"
              : "px-4 py-2"
            : "p-4"
        }
      >
        <p
          className={`text-muted-foreground ${
            call.kind === "video" ? "text-xs" : "text-sm"
          }`}
        >
          {statusText} · Gọi {callType}
        </p>
        <p
          className={`truncate font-semibold ${
            call.kind === "video" ? "text-sm" : "text-lg"
          }`}
        >
          {call.peer.displayName}
        </p>

        {call.status === "incoming" ? (
          <div className="mt-4 flex gap-2">
            <Button
              className="flex-1 bg-green-600 text-white hover:bg-green-700"
              onClick={handleAccept}
            >
              {call.kind === "video" ? (
                <Video className="size-4" />
              ) : (
                <Phone className="size-4" />
              )}
              {call.kind === "video" ? "Trả lời" : "Nghe máy"}
            </Button>
            <Button
              className="flex-1"
              variant="destructive"
              onClick={() => socket && rejectCall(socket)}
            >
              <PhoneOff className="size-4" />
              Từ chối
            </Button>
          </div>
        ) : (
          <div
            className={`mt-2 flex justify-end gap-1.5 ${
              call.kind === "video" && windowMode === "minimized" ? "mt-1" : ""
            }`}
          >
            {call.kind === "video" && (
              <Button
                variant="outline"
                size="icon"
                aria-label={
                  windowMode === "minimized"
                    ? "Khôi phục cửa sổ cuộc gọi"
                    : windowMode === "maximized"
                      ? "Thu về kích thước thường"
                      : "Phóng to cửa sổ cuộc gọi"
                }
                title={
                  windowMode === "minimized"
                    ? "Khôi phục"
                    : windowMode === "maximized"
                      ? "Thu về kích thước thường"
                      : "Phóng to"
                }
                onClick={() =>
                  setWindowMode((current) =>
                    current === "minimized" || current === "maximized"
                      ? "normal"
                      : "maximized",
                  )
                }
              >
                {windowMode === "maximized" ? (
                  <Minimize2 className="size-4" />
                ) : (
                  <Maximize2 className="size-4" />
                )}
              </Button>
            )}
            {call.kind === "video" && windowMode !== "minimized" && (
              <Button
                variant="outline"
                size="icon"
                aria-label="Thu nhỏ cửa sổ cuộc gọi"
                title="Thu nhỏ"
                onClick={() => setWindowMode("minimized")}
              >
                <Minimize2 className="size-4" />
              </Button>
            )}
            {call.localStream && (
              <Button
                variant="outline"
                size="icon"
                aria-label={call.isMuted ? "Bật micro" : "Tắt micro"}
                title={call.isMuted ? "Bật micro" : "Tắt micro"}
                onClick={toggleMute}
              >
                {call.isMuted ? (
                  <MicOff className="size-4" />
                ) : (
                  <Mic className="size-4" />
                )}
              </Button>
            )}
            {call.kind === "video" && call.localStream && (
              <Button
                variant="outline"
                size="icon"
                aria-label={call.isCameraEnabled ? "Tắt camera" : "Bật camera"}
                title={call.isCameraEnabled ? "Tắt camera" : "Bật camera"}
                onClick={toggleCamera}
              >
                {call.isCameraEnabled ? (
                  <Video className="size-4" />
                ) : (
                  <VideoOff className="size-4" />
                )}
              </Button>
            )}
            {call.kind === "video" && call.status === "active" && (
              <Button
                variant={call.screenStream ? "default" : "outline"}
                size="icon"
                aria-label={
                  call.screenStream
                    ? "Dừng chia sẻ màn hình"
                    : "Chia sẻ màn hình"
                }
                title={
                  call.screenStream
                    ? "Dừng chia sẻ màn hình"
                    : "Chia sẻ màn hình"
                }
                disabled={isScreenShareLoading}
                onClick={handleScreenShare}
              >
                {isScreenShareLoading ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : call.screenStream ? (
                  <MonitorStop className="size-4" />
                ) : (
                  <ScreenShare className="size-4" />
                )}
              </Button>
            )}
            <Button
              variant="destructive"
              onClick={() => socket && endCall(socket)}
            >
              <PhoneOff className="size-4" />
              Kết thúc
            </Button>
          </div>
        )}
      </div>
    </section>
  );
};

export default AudioCallOverlay;
