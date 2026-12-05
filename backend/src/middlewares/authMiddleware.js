import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Session from "../models/Session.js";

export const protectedRoute = async (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({ message: "Không tìm thấy access token" });
    }

    const decodedUser = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    if (decodedUser.sessionId) {
      const activeSession = await Session.exists({
        _id: decodedUser.sessionId,
        userId: decodedUser.userId,
        expiresAt: { $gt: new Date() },
      });
      if (!activeSession) {
        return res.status(403).json({ message: "Phiên đăng nhập đã bị thu hồi" });
      }
    }

    const user = await User.findById(decodedUser.userId).select(
      "-hashedPassword"
    );
    if (!user) {
      return res.status(404).json({ message: "Người dùng không tồn tại" });
    }

    if (user.isBanned) {
      return res.status(403).json({ message: "Tài khoản của bạn đã bị khóa" });
    }
    req.user = user;
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res
        .status(403)
        .json({ message: "Access token hết hạn hoặc không đúng" });
    }
    console.error("Lỗi khi xác minh jwt trong authMiddleware", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
