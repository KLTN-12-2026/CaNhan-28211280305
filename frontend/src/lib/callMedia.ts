export type CallMediaKind = "audio" | "video";

export const getCallMediaErrorMessage = (
  error: unknown,
  kind: CallMediaKind,
): string => {
  const videoCall = kind === "video";
  const devices = videoCall ? "micro hoặc camera" : "micro";

  if (!navigator.mediaDevices?.getUserMedia) {
    return window.isSecureContext
      ? "Trình duyệt hiện tại không hỗ trợ truy cập thiết bị media."
      : "Trình duyệt chỉ cho phép dùng micro/camera trên localhost hoặc HTTPS.";
  }

  const errorName =
    error instanceof DOMException
      ? error.name
      : error instanceof Error
        ? error.name
        : "";

  switch (errorName) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return `Bạn chưa cấp quyền truy cập ${devices}. Hãy cho phép quyền trong cài đặt trang web rồi thử lại.`;
    case "NotFoundError":
    case "DevicesNotFoundError":
      return videoCall
        ? "Không tìm thấy micro hoặc camera. Hãy kết nối thiết bị rồi thử lại."
        : "Không tìm thấy micro. Hãy kết nối thiết bị rồi thử lại.";
    case "NotReadableError":
    case "TrackStartError":
      return `Không thể sử dụng ${devices}. Thiết bị có thể đang bị ứng dụng khác chiếm dụng.`;
    case "OverconstrainedError":
      return "Thiết bị không đáp ứng được yêu cầu media của cuộc gọi.";
    case "AbortError":
      return "Trình duyệt đã dừng truy cập thiết bị. Hãy thử lại.";
    default:
      return `Không thể truy cập ${devices}. Hãy kiểm tra quyền trình duyệt và thiết bị đã kết nối.`;
  }
};
