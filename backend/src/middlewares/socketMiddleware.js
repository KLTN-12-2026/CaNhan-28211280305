import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Session from "../models/Session.js";
import crypto from "crypto";

export const socketAuthMiddleware = async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error("Unauthorized - Token không tồn tại"));
    }
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    if (!decoded) {
      return next(
        new Error("Unauthorized - Token không hợp lệ hoặc đã hết hạn")
      );
    }
    if (decoded.sessionId) {
      const activeSession = await Session.exists({
        _id: decoded.sessionId,
        userId: decoded.userId,
        expiresAt: { $gt: new Date() },
      });
      if (!activeSession) {
        return next(new Error("SESSION_REVOKED"));
      }
      socket.data.sessionId = decoded.sessionId.toString();
    }
    socket.data.accessTokenHash = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");
    const user = await User.findById(decoded.userId).select("-hashedPassword");
    if (!user) {
      return next(new Error("User không tồn tại"));
    }
    socket.user = user;
    next();
  } catch (error) {
    console.error("Lỗi khi verify JWT trong socketMiddleware", error);
    return next(new Error("Unauthorized"));
  }
};
