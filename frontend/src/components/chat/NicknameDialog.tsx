import { useEffect, useState } from "react";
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
import { Input } from "@/components/ui/input";
import UserAvatar from "./UserAvatar";
import { userService } from "@/services/userService";

interface NicknameDialogProps {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  nickname: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (nickname: string) => void;
}

const NicknameDialog = ({
  userId,
  displayName,
  avatarUrl,
  nickname,
  open,
  onOpenChange,
  onSaved,
}: NicknameDialogProps) => {
  const [value, setValue] = useState(nickname);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) setValue(nickname);
  }, [nickname, open]);

  const handleConfirm = async () => {
    const trimmedNickname = value.trim();
    if (trimmedNickname.length > 40) {
      toast.error("Biệt danh không được vượt quá 40 ký tự");
      return;
    }

    setIsSaving(true);
    try {
      const result = await userService.updateContactNickname(
        userId,
        trimmedNickname,
      );
      onSaved(result.nickname);
      onOpenChange(false);
      toast.success(
        result.nickname ? "Đã cập nhật biệt danh" : "Đã xóa biệt danh",
      );
    } catch (error) {
      console.error("Lỗi khi cập nhật biệt danh:", error);
      toast.error("Không thể cập nhật biệt danh");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Đặt biệt danh</DialogTitle>
          <DialogDescription>
            Biệt danh này chỉ hiển thị với bạn.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3">
          <UserAvatar
            type="chat"
            name={displayName}
            avatarUrl={avatarUrl ?? undefined}
            className="size-12 shrink-0"
          />
          <div className="min-w-0">
            <p className="truncate font-medium">{displayName}</p>
          </div>
        </div>

        <Input
          autoFocus
          maxLength={40}
          placeholder="Nhập biệt danh"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !isSaving) {
              event.preventDefault();
              void handleConfirm();
            }
          }}
        />

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            Hủy
          </Button>
          <Button type="button" onClick={handleConfirm} disabled={isSaving}>
            {isSaving ? "Đang lưu..." : "Xác nhận"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default NicknameDialog;
