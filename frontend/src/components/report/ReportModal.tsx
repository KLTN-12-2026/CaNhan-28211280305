import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../ui/dialog";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { useState } from "react";
import { reportService } from "@/services/reportService";
import { toast } from "sonner";
import { Loader2, Flag } from "lucide-react";
import { Label } from "../ui/label";

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: "user" | "message" | "group";
  targetId: string;
}

const reasons = [
  { value: "spam", label: "Spam" },
  { value: "abusive language", label: "Ngôn từ lăng mạ" },
  { value: "scam", label: "Lừa đảo" },
  { value: "fraud", label: "Gian lận" },
  { value: "inappropriate content", label: "Nội dung không phù hợp" },
  { value: "other", label: "Khác" },
];

export function ReportModal({
  isOpen,
  onClose,
  targetType,
  targetId,
}: ReportModalProps) {
  const [reason, setReason] = useState(reasons[0].value);
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await reportService.createReport({
        targetType,
        targetId,
        reason,
        description,
      });
      toast.success("Báo cáo đã được gửi");
      onClose();
      setDescription("");
      setReason(reasons[0].value);
    } catch (error: any) {
        if (error.response?.status === 429) {
             toast.error("Bạn đã báo cáo nội dung này trong vòng 24 giờ qua");
        } else {
             toast.error("Lỗi khi gửi báo cáo");
        }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag className="size-5 text-destructive" />
            Báo cáo vi phạm
          </DialogTitle>
          <DialogDescription>
            Hãy cho chúng tôi biết lý do bạn báo cáo nội dung này.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="reason">Lý do</Label>
            <select
              id="reason"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            >
              {reasons.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="description">Mô tả thêm (tùy chọn)</Label>
            <Textarea
              id="description"
              placeholder="Thêm chi tiết về vi phạm..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Hủy
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Gửi báo cáo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
