import { uploadImageFromBuffer } from "../middlewares/uploadMiddleware.js";
import User from "../models/User.js";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import Session from "../models/Session.js";
import OTP from "../models/OTP.js";
import Friend from "../models/Friend.js";
import FriendRequest from "../models/FriendRequest.js";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import SharedNote from "../models/SharedNote.js";
import SharedBoard from "../models/SharedBoard.js";
import Report from "../models/Report.js";
import AdminLog from "../models/AdminLog.js";
import { io } from "../socket/index.js";

const updateBlockedUser = async (req, res, shouldBlock) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Người dùng không hợp lệ" });
    }
    if (userId === currentUserId.toString()) {
      return res.status(400).json({ message: "Bạn không thể chặn chính mình" });
    }

    const targetUser = await User.findById(userId).select("blockedUsers");
    if (!targetUser) {
      return res.status(404).json({ message: "Người dùng không tồn tại" });
    }

    const conversation = await Conversation.findOne({
      type: "direct",
      "participants.userId": { $all: [currentUserId, targetUser._id] },
    }).select("_id");
    const update = shouldBlock
      ? { $addToSet: { blockedUsers: targetUser._id } }
      : { $pull: { blockedUsers: targetUser._id } };
    const updatedUser = await User.findByIdAndUpdate(currentUserId, update, {
      new: true,
    }).select("blockedUsers");

    const isBlocked =
      updatedUser.blockedUsers.some((id) => id.toString() === userId) ||
      targetUser.blockedUsers.some(
        (id) => id.toString() === currentUserId.toString()
      );
    const blockedUsers = updatedUser.blockedUsers.map((id) => id.toString());
    io.to(currentUserId.toString()).emit("blocked-users:updated", {
      blockedUsers,
    });

    if (conversation) {
      const payload = {
        conversationId: conversation._id.toString(),
        isBlocked,
      };
      io.to(currentUserId.toString()).emit(
        "conversation:block-status-updated",
        payload,
      );
      io.to(userId).emit("conversation:block-status-updated", payload);
    }

    return res.status(200).json({
      blockedUsers,
      isBlocked,
    });
  } catch (error) {
    console.error("Lỗi khi cập nhật danh sách chặn:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const blockUser = (req, res) => updateBlockedUser(req, res, true);

export const unblockUser = (req, res) => updateBlockedUser(req, res, false);

export const authMe = async (req, res) => {
  try {
    const user = req.user;
    return res.status(200).json({ user });
  } catch (error) {
    console.error("Lỗi khi gọi authMe", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getBlockedUsers = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("blockedUsers")
      .populate("blockedUsers", "displayName username avatarUrl");

    return res.status(200).json({
      blockedUsers: (user?.blockedUsers || []).filter(Boolean),
    });
  } catch (error) {
    console.error("Lỗi khi lấy danh sách người dùng bị chặn:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getPublicProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Người dùng không hợp lệ" });
    }

    const user = await User.findById(userId).select(
      "displayName username avatarUrl bio createdAt lastSeenAt",
    );
    if (!user) {
      return res.status(404).json({ message: "Người dùng không tồn tại" });
    }

    const profile = user.toObject();
    profile.nickname = req.user.contactNicknames?.get(userId) ?? "";
    return res.status(200).json({ profile });
  } catch (error) {
    console.error("Lỗi khi lấy hồ sơ công khai:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const updateContactNickname = async (req, res) => {
  try {
    const { userId } = req.params;
    const { nickname } = req.body;
    if (
      !mongoose.Types.ObjectId.isValid(userId) ||
      userId === req.user._id.toString()
    ) {
      return res.status(400).json({ message: "Người dùng không hợp lệ" });
    }
    if (typeof nickname !== "string" || nickname.length > 40) {
      return res.status(400).json({
        message: "Biệt danh không được vượt quá 40 ký tự",
      });
    }

    const isConversationParticipant = await Conversation.exists({
      type: "direct",
      "participants.userId": {
        $all: [req.user._id, new mongoose.Types.ObjectId(userId)],
      },
    });
    if (!isConversationParticipant) {
      return res.status(403).json({
        message: "Bạn không có quyền đặt biệt danh cho người dùng này",
      });
    }

    const normalizedNickname = nickname.trim();
    const currentUser = await User.findById(req.user._id).select(
      "contactNicknames",
    );
    if (!currentUser) {
      return res.status(404).json({ message: "Người dùng không tồn tại" });
    }
    if (normalizedNickname) {
      currentUser.contactNicknames.set(userId, normalizedNickname);
    } else {
      currentUser.contactNicknames.delete(userId);
    }
    await currentUser.save();

    return res.status(200).json({ nickname: normalizedNickname });
  } catch (error) {
    console.error("Lỗi khi cập nhật biệt danh:", error);
    return res.status(500).json({ message: "Không thể cập nhật biệt danh" });
  }
};

export const searchUserByUsername = async (req, res) => {
  try {
    const { username } = req.query;
    if (!username || username.trim() === "") {
      return res.status(400).json({ message: "Cần cung cấp username" });
    }

    const user = await User.findOne({ username }).select(
      "_id displayName avatarUrl username"
    );
    if (user && user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        message: "Không thể gửi lời mời kết bạn cho chính mình",
      });
    }
    return res.status(200).json({ user });
  } catch (error) {
    console.error("Lỗi xảy ra khi searchUserByUsername", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const uploadAvatar = async (req, res) => {
  try {
    const file = req.file;
    const userId = req.user._id;
    if (!file) {
      return res.status(400).json({ message: "Không có file được upload" });
    }
    const result = await uploadImageFromBuffer(file.buffer);
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { avatarUrl: result.secure_url, avatarId: result.public_id },
      {
        new: true,
      }
    ).select("avatarUrl");
    if (!updatedUser.avatarUrl) {
      return res.status(400).json({ message: "Avatar trả về null" });
    }
    return res.status(200).json({ avatarUrl: updatedUser.avatarUrl });
  } catch (error) {
    console.error("Lỗi xảy ra khi upload avatar: ", error);
    return res.status(500).json({ message: "Avatar upload thất bại" });
  }
};

export const updateUserInfo = async (req, res) => {
  try {
    const userId = req.user._id;
    const { displayName, username, email, phone, bio } = req.body;

    // Kiểm tra username có bị trùng không
    if (username) {
      const existingUser = await User.findOne({
        username,
        _id: { $ne: userId },
      });
      if (existingUser) {
        return res.status(409).json({ message: "Username đã tồn tại" });
      }
    }

    // Kiểm tra email có bị trùng không
    if (email) {
      const existingEmail = await User.findOne({
        email,
        _id: { $ne: userId },
      });
      if (existingEmail) {
        return res.status(409).json({ message: "Email đã tồn tại" });
      }
    }

    const updateData = {};
    if (displayName !== undefined) updateData.displayName = displayName;
    if (username !== undefined) updateData.username = username;
    if (email !== undefined) updateData.email = email;
    if (phone !== undefined) updateData.phone = phone;
    if (bio !== undefined) updateData.bio = bio;

    const updatedUser = await User.findByIdAndUpdate(userId, updateData, {
      new: true,
    }).select("displayName username email phone bio avatarUrl");

    return res.status(200).json({
      message: "Cập nhật thông tin thành công",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Lỗi khi cập nhật thông tin user:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const changePassword = async (req, res) => {
  try {
    const userId = req.user._id;
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res
        .status(400)
        .json({ message: "Vui lòng cung cấp đầy đủ thông tin" });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: "Mật khẩu xác nhận không khớp" });
    }

    if (newPassword.length < 6) {
      return res
        .status(400)
        .json({ message: "Mật khẩu phải có ít nhất 6 ký tự" });
    }

    const user = await User.findById(userId);
    const passwordMatch = await bcrypt.compare(
      currentPassword,
      user.hashedPassword
    );

    if (!passwordMatch) {
      return res.status(401).json({ message: "Mật khẩu hiện tại không đúng" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await User.findByIdAndUpdate(userId, { hashedPassword });

    return res.status(200).json({ message: "Đổi mật khẩu thành công" });
  } catch (error) {
    console.error("Lỗi khi đổi mật khẩu:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const deleteAccount = async (req, res) => {
  try {
    const { password, confirmation } = req.body;
    const userId = req.user._id;

    if (confirmation !== "XOA TAI KHOAN") {
      return res.status(400).json({
        message: "Cụm xác nhận xóa tài khoản không chính xác",
      });
    }
    if (!password) {
      return res.status(400).json({
        message: "Vui lòng nhập mật khẩu hiện tại",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "Người dùng không tồn tại" });
    }
    const passwordMatch = await bcrypt.compare(password, user.hashedPassword);
    if (!passwordMatch) {
      return res.status(401).json({ message: "Mật khẩu hiện tại không đúng" });
    }

    const conversations = await Conversation.find({
      "participants.userId": userId,
    }).select("_id");
    const conversationIds = conversations.map((conversation) => conversation._id);

    await Promise.all([
      Session.deleteMany({ userId }),
      OTP.deleteMany({ email: user.email }),
      FriendRequest.deleteMany({
        $or: [{ from: userId }, { to: userId }],
      }),
      Friend.deleteMany({
        $or: [{ userA: userId }, { userB: userId }],
      }),
      Message.deleteMany({
        $or: [
          { senderId: userId },
          { conversationId: { $in: conversationIds } },
        ],
      }),
      SharedNote.deleteMany({ conversationId: { $in: conversationIds } }),
      SharedBoard.deleteMany({ conversationId: { $in: conversationIds } }),
      Conversation.deleteMany({ _id: { $in: conversationIds } }),
      Report.deleteMany({
        $or: [
          { reporterId: userId },
          { reviewedBy: userId },
          { resolvedBy: userId },
          { targetType: "user", targetId: userId },
        ],
      }),
      AdminLog.deleteMany({
        $or: [{ adminId: userId }, { targetId: userId }],
      }),
    ]);

    await Conversation.updateMany(
      {},
      {
        $pull: {
          participants: { userId },
          seenBy: userId,
        },
        $unset: {
          [`unreadCounts.${userId}`]: 1,
        },
      },
    );

    await User.updateMany(
      { blockedUsers: userId },
      { $pull: { blockedUsers: userId } },
    );
    await User.findByIdAndDelete(userId);

    res.clearCookie("refreshToken");
    return res.status(200).json({
      message: "Tài khoản đã được xóa",
    });
  } catch (error) {
    console.error("Lỗi khi xóa tài khoản:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const updatePreferences = async (req, res) => {
  try {
    const userId = req.user._id;
    const { isDarkMode, showOnlineStatus } = req.body;

    const updateData = {};
    if (isDarkMode !== undefined) updateData.isDarkMode = isDarkMode;
    if (showOnlineStatus !== undefined)
      updateData.showOnlineStatus = showOnlineStatus;

    const updatedUser = await User.findByIdAndUpdate(userId, updateData, {
      new: true,
    }).select("isDarkMode showOnlineStatus");

    return res.status(200).json({
      message: "Cập nhật tuỳ chỉnh thành công",
      preferences: updatedUser,
    });
  } catch (error) {
    console.error("Lỗi khi cập nhật tuỳ chỉnh:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
