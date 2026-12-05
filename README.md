**Đề tài:** Xây dựng nền tảng giao tiếp thời gian thực WebConnect RT ứng dụng Socket.IO

## Thông tin khóa luận

- **Sinh viên:** Đỗ Huỳnh Tài
- **Mã sinh viên:** 28211280305
- **Lớp:** K28TPM17
- **Giảng viên hướng dẫn:** ThS. Lương Thị Thu Phương
- **Đơn vị:** Khoa Công nghệ Thông tin

## Giới thiệu

WebConnect RT là ứng dụng giao tiếp thời gian thực trên nền tảng Web. Người dùng có thể nhắn tin cá nhân hoặc theo nhóm, quản lý bạn bè, thực hiện cuộc gọi audio/video và cùng làm việc trên ghi chú hoặc bảng trắng. Hệ thống cũng có các chức năng bảo mật tài khoản, gợi ý phản hồi bằng AI và quản trị nội dung/người dùng.

## Chức năng

- **Tài khoản và bảo mật:** Đăng ký, xác minh email bằng OTP, đăng nhập, cập nhật hồ sơ, đổi mật khẩu, quản lý phiên đăng nhập, xác thực hai bước qua email và xóa tài khoản.
- **Nhắn tin:** Trò chuyện cá nhân và nhóm; gửi văn bản, ảnh, PDF, DOC và DOCX; trả lời tin nhắn; thả cảm xúc; thu hồi tin đã gửi hoặc xóa tin ở phía mình.
- **Trạng thái và đọc tin:** Hiển thị người dùng online, trạng thái đang nhập và trạng thái đã đọc.
- **Bạn bè:** Tìm kiếm người dùng, gửi/nhận lời mời, kết bạn, hủy kết bạn và chặn/bỏ chặn.
- **Gọi audio/video:** Cuộc gọi WebRTC 1–1, chia sẻ màn hình trong cuộc gọi video và lưu lịch sử cuộc gọi.
- **Cộng tác nhóm:** Shared Notes được lưu và đồng bộ khi cập nhật; Shared Whiteboard hỗ trợ nét vẽ và ghi chú, người dùng lưu thay đổi để đồng bộ cho thành viên.
- **AI Smart Reply:** Tạo gợi ý trả lời dựa trên nội dung hội thoại, sử dụng Google Gemini API.
- **Quản trị:** Dashboard thống kê, quản lý tài khoản và vai trò, xử lý báo cáo, xem ngữ cảnh hội thoại liên quan và theo dõi nhật ký quản trị.
- **Giao diện:** Chế độ sáng/tối, giao diện thích ứng với kích thước màn hình.

### Vai trò quản trị

Hệ thống có ba vai trò: `user`, `admin` và `superadmin`. Admin có thể quản lý tài khoản người dùng thường và xử lý báo cáo. Chỉ Super Admin được thay đổi vai trò. Các API quản trị bảo vệ tài khoản Super Admin khỏi bị khóa, xóa hoặc hạ quyền.

## Công nghệ

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui, Zustand.
- **Backend:** Node.js, Express 5, Mongoose.
- **Cơ sở dữ liệu:** MongoDB.
- **Realtime:** Socket.IO.
- **Cuộc gọi:** WebRTC, dùng Socket.IO để trao đổi tín hiệu.
- **Ảnh và tệp:** Cloudinary.
- **Email:** Nodemailer với dịch vụ Gmail.
- **AI:** Google Gemini API.
- **Xác thực:** JWT, OTP, refresh token qua cookie bảo mật.

## Cấu trúc repository

```text
.
├── backend/
│   ├── src/
│   │   ├── controllers/     # Xử lý nghiệp vụ và API
│   │   ├── libs/            # Kết nối MongoDB, email
│   │   ├── middlewares/     # Xác thực, phân quyền, upload
│   │   ├── models/          # Mongoose schemas
│   │   ├── routes/          # Các tuyến API
│   │   ├── socket/          # Socket.IO và sự kiện realtime
│   │   ├── utils/           # Hàm dùng chung
│   │   └── server.js        # Khởi tạo Express và HTTP server
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      # Thành phần giao diện
│   │   ├── lib/             # Axios và tiện ích
│   │   ├── pages/           # Các trang
│   │   ├── services/        # Gọi API
│   │   ├── stores/          # Trạng thái Zustand
│   │   └── types/           # Kiểu TypeScript
│   └── package.json
└── README.md
```

## Yêu cầu

- Node.js và npm.
- MongoDB cục bộ hoặc MongoDB Atlas.
- Tài khoản Cloudinary để tải ảnh và tài liệu.
- Tài khoản Gmail cùng App Password để gửi OTP.
- Google Gemini API key để sử dụng Smart Reply.
- Trình duyệt. Micro, camera và chia sẻ màn hình cần được cấp quyền; trình duyệt thường yêu cầu HTTPS khi chạy ngoài `localhost`.

## Cài đặt và chạy local

### 1. Lấy mã nguồn

```bash
git clone <repository-url>
cd CaNhan-28211280305
```

Thay `<repository-url>` bằng URL repository của dự án.

### 2. Cấu hình backend

Tạo file `backend/.env` và điền các giá trị phù hợp:

```dotenv
PORT=5001
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/webconnect-rt
ACCESS_TOKEN_SECRET=<secret-ngau-nhien-va-du-dai>

CLOUDINARY_CLOUD_NAME=<cloudinary-cloud-name>
CLOUDINARY_API_KEY=<cloudinary-api-key>
CLOUDINARY_API_SECRET=<cloudinary-api-secret>

EMAIL_USER=<gmail-dung-de-gui-otp>
EMAIL_PASSWORD=<gmail-app-password>

GEMINI_API_KEY=<google-gemini-api-key>

# Tùy chọn: username của tài khoản đã đăng ký sẽ làm Super Admin
SUPER_ADMIN_USERNAME=<username-super-admin>
```

Cài dependencies và chạy backend:

```bash
cd backend
npm install
npm run dev
```

Backend mặc định lắng nghe tại `http://localhost:5001`; có thể đổi cổng bằng `PORT`.
Giữ terminal này chạy backend. Mở terminal thứ hai tại thư mục gốc repository để chạy frontend.

### 3. Cấu hình và chạy frontend

Tạo file `frontend/.env`:

```dotenv
VITE_API_URL=http://localhost:5001/api
VITE_SOCKET_URL=http://localhost:5001
```

Cài dependencies và khởi động Vite:

```bash
cd frontend
npm install
npm run dev
```

## Lệnh thường dùng

Chạy từ thư mục tương ứng:

| Thư mục     | Lệnh              | Mục đích                                |
| ----------- | ----------------- | --------------------------------------- |
| `backend/`  | `npm run dev`     | Chạy backend với nodemon                |
| `backend/`  | `npm start`       | Chạy backend                            |
| `frontend/` | `npm run dev`     | Chạy Vite ở chế độ phát triển           |
| `frontend/` | `npm run build`   | Kiểm tra TypeScript và build production |
| `frontend/` | `npm run lint`    | Chạy ESLint                             |
| `frontend/` | `npm run preview` | Xem thử bản build production            |

Backend hiện chưa khai báo script kiểm thử trong `backend/package.json`.

## API và realtime

| API                  | Chức năng                                                         |
| -------------------- | ----------------------------------------------------------------- |
| `/api/auth`          | Đăng ký, OTP, đăng nhập, refresh token, đăng xuất và xác minh 2FA |
| `/api/users`         | Hồ sơ, cài đặt bảo mật, phiên đăng nhập, chặn người dùng          |
| `/api/friends`       | Danh sách bạn bè và lời mời kết bạn                               |
| `/api/conversations` | Hội thoại, thành viên nhóm, tin nhắn, Shared Notes và Whiteboard  |
| `/api/messages`      | Gửi tin, upload ảnh/tài liệu, cảm xúc, thu hồi/xóa và tải tệp     |
| `/api/ai`            | Gợi ý Smart Reply                                                 |
| `/api/reports`       | Tạo báo cáo                                                       |
| `/api/admin`         | Thống kê, người dùng, báo cáo và nhật ký quản trị                 |

Socket.IO xử lý sự kiện nhắn tin, trạng thái online/đang nhập, cập nhật phản ứng và tín hiệu cuộc gọi. Frontend kết nối Socket.IO tại `VITE_SOCKET_URL`.

## Lưu ý vận hành

- Để gọi WebRTC, cần cấp quyền micro; gọi video cần thêm camera. Chia sẻ màn hình chỉ dùng được trong cuộc gọi video.
- Upload ảnh giới hạn 5 MB; PDF/DOC/DOCX giới hạn 10 MB.
- Tài liệu gửi qua chat hiện hỗ trợ PDF, DOC và DOCX. Chỉ tải xuống tệp từ người gửi đáng tin cậy.
- Các tính năng gửi email, upload Cloudinary và Smart Reply cần cấu hình dịch vụ tương ứng trong backend.

## Trạng thái dự án

WebConnect RT được phát triển trong khuôn khổ khóa luận tốt nghiệp, với thời gian thực hiện dự kiến từ ngày 28/09/2026 đến ngày 22/12/2026. README mô tả các chức năng hiện có và cách thiết lập môi trường phát triển; phạm vi có thể tiếp tục thay đổi trong quá trình hoàn thiện và kiểm thử.
