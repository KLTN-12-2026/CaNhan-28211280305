import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type LegalDocument = "terms" | "privacy";

interface LegalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: LegalDocument;
}

const legalContent = {
  terms: {
    title: "Điều khoản dịch vụ",
    description:
      "Điều khoản áp dụng khi bạn sử dụng nền tảng WebConnect RT.",
    sections: [
      {
        title: "1. Sử dụng tài khoản",
        content:
          "Bạn chịu trách nhiệm bảo mật thông tin đăng nhập và thông tin do tài khoản của mình thực hiện. Không sử dụng tài khoản của người khác hoặc cung cấp thông tin giả mạo.",
      },
      {
        title: "2. Quy tắc cộng đồng",
        content:
          "Không gửi nội dung lừa đảo, đe dọa, quấy rối, spam hoặc vi phạm pháp luật. Các báo cáo vi phạm có thể được quản trị viên xem xét.",
      },
      {
        title: "3. Nội dung và quyền sở hữu",
        content:
          "Bạn vẫn chịu trách nhiệm về nội dung đã gửi. Không đăng tải tài liệu, hình ảnh hoặc thông tin mà bạn không có quyền sử dụng.",
      },
      {
        title: "4. Quản lý và chấm dứt tài khoản",
        content:
          "Quản trị viên có thể khóa, hạ quyền hoặc xóa tài khoản khi phát hiện vi phạm. Chúng tôi có thể tạm ngừng tính năng hoặc dịch vụ để bảo trì hoặc bảo vệ người dùng.",
      },
    ],
  },
  privacy: {
    title: "Chính sách bảo mật",
    description:
      "Thông tin này mô tả cách WebConnect RT xử lý dữ liệu người dùng.",
    sections: [
      {
        title: "1. Dữ liệu thu thập",
        content:
          "Hệ thống có thể lưu tài khoản, email, tên hiển thị, ảnh đại diện, bạn bè, danh sách chặn, tin nhắn, lịch sử cuộc gọi, nhật ký quản trị và dữ liệu phiên đăng nhập.",
      },
      {
        title: "2. Mục đích sử dụng",
        content:
          "Dữ liệu được dùng để xác thực tài khoản, cung cấp chat thời gian thực, quản lý quyền truy cập, gửi thông báo, xử lý báo cáo và duy trì hoạt động của hệ thống.",
      },
      {
        title: "3. Lưu trữ và bảo mật",
        content:
          "Mật khẩu được mã hóa trước khi lưu. Refresh token, mã OTP và dữ liệu phiên có thời hạn và có thể bị xóa khi hết hạn hoặc đăng xuất.",
      },
      {
        title: "4. Quyền của người dùng",
        content:
          "Bạn có thể cập nhật thông tin cá nhân, khóa tài khoản người dùng khác, và yêu cầu xóa hoặc xử lý dữ liệu theo quy trình quản trị hiện hành.",
      },
    ],
  },
};

const LegalDialog = ({ open, onOpenChange, document }: LegalDialogProps) => {
  const content = legalContent[document];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{content.title}</DialogTitle>
          <DialogDescription>{content.description}</DialogDescription>
        </DialogHeader>
        <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-2">
          {content.sections.map((section) => (
            <section key={section.title} className="space-y-1">
              <h3 className="text-sm font-semibold">{section.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {section.content}
              </p>
            </section>
          ))}
          <p className="text-xs text-muted-foreground">
            Cập nhật gần nhất: 22/11/2026
          </p>
        </div>
        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Đã hiểu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LegalDialog;
