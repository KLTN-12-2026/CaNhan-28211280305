import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import UserAvatar from "./UserAvatar";
import { useSocketStore } from "@/stores/useSocketStore";
import { userService } from "@/services/userService";
import type { PublicUserProfile } from "@/types/user";

interface FriendProfileDialogProps {
  userId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const FriendProfileDialog = ({
  userId,
  open,
  onOpenChange,
}: FriendProfileDialogProps) => {
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const { onlineUsers } = useSocketStore();
  const isOnline = onlineUsers.includes(userId);

  useEffect(() => {
    if (!open) return;

    let isCurrentRequest = true;
    setIsLoading(true);
    setHasError(false);
    setProfile(null);

    userService
      .getPublicProfile(userId)
      .then((result) => {
        if (isCurrentRequest) setProfile(result);
      })
      .catch((error) => {
        console.error("Lỗi khi tải hồ sơ bạn bè:", error);
        if (isCurrentRequest) setHasError(true);
      })
      .finally(() => {
        if (isCurrentRequest) setIsLoading(false);
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [open, userId]);

  const joinedDate = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString("vi-VN", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Thông tin cá nhân</DialogTitle>
          <DialogDescription>
            Hồ sơ công khai của bạn bè trong cuộc trò chuyện.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Đang tải thông tin...
          </p>
        ) : hasError ? (
          <p className="py-8 text-center text-sm text-destructive">
            Không thể tải thông tin cá nhân. Vui lòng thử lại.
          </p>
        ) : profile ? (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <UserAvatar
                type="profile"
                name={profile.displayName}
                avatarUrl={profile.avatarUrl}
                className="size-16 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-lg font-semibold">
                  {profile.displayName}
                </h3>
                <p className="truncate text-sm text-muted-foreground">
                  @{profile.username}
                </p>
                <Badge
                  variant="secondary"
                  className={
                    isOnline
                      ? "mt-2 bg-green-500/10 text-green-700 dark:text-green-400"
                      : "mt-2"
                  }
                >
                  {isOnline ? "Đang hoạt động" : "Ngoại tuyến"}
                </Badge>
              </div>
            </div>

            <div className="space-y-3 rounded-lg border p-4">
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  Giới thiệu
                </p>
                <p className="whitespace-pre-wrap break-words text-sm">
                  {profile.bio?.trim() || "Chưa có thông tin giới thiệu."}
                </p>
              </div>
              {joinedDate && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CalendarDays className="size-4" />
                  <span>Tham gia từ {joinedDate}</span>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
};

export default FriendProfileDialog;
