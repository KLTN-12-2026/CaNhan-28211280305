import Friend from "../models/Friend.js";
import User from "../models/User.js";
import FriendRequest from "../models/FriendRequest.js";
import mongoose from "mongoose";

export const sendFriendRequest = async (req, res) => {
  try {
    const { to, message } = req.body;
    const from = req.user._id;
    if (!mongoose.Types.ObjectId.isValid(to)) {
      return res.status(400).json({ message: "Người dùng không hợp lệ" });
    }
    if (from.toString() === to.toString()) {
      return res
        .status(400)
        .json({ message: "Không thể gửi lời mời kết bạn cho chính mình" });
    }

    const userExists = await User.exists({ _id: to });
    if (!userExists) {
      return res.status(404).json({ message: "Người dùng không tồn tại" });
    }

    let userA = from.toString();
    let userB = to.toString();
    if (userA > userB) {
      [userA, userB] = [userB, userA];
    }
    const [alreadyFriends, existingRequest] = await Promise.all([
      Friend.findOne({ userA, userB }),
      FriendRequest.findOne({
        $or: [
          { from, to },
          { from: to, to: from },
        ],
      }),
    ]);

    if (alreadyFriends) {
      return res.status(400).json({ message: "Đã là bạn bè" });
    }
    if (existingRequest) {
      return res
        .status(400)
        .json({ message: "Đã có lời mời kết bạn đang chờ" });
    }

    const request = await FriendRequest.create({
      from,
      to,
      message,
    });

    return res
      .status(200)
      .json({ message: "Gửi lời mời kết bạn thành công", request });
  } catch (error) {
    console.error("Lỗi khi gửi lời mời kết bạn", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const acceptFriendRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const userId = req.user._id;
    const request = await FriendRequest.findById(requestId);
    if (!request) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy lời mời kết bạn" });
    }
    if (request.to.toString() !== userId.toString()) {
      return res
        .status(403)
        .json({ message: "Bạn không có quyền chấp nhận lời mời này" });
    }
    if (request.from.toString() === request.to.toString()) {
      await FriendRequest.findByIdAndDelete(requestId);
      return res.status(400).json({
        message: "Không thể kết bạn với chính mình",
      });
    }

    const friend = await Friend.create({
      userA: request.from,
      userB: request.to,
    });

    await FriendRequest.findByIdAndDelete(requestId);

    const from = await User.findById(request.from)
      .select("_id displayName avatarUrl")
      .lean();

    return res.status(200).json({
      message: "Cháp nhận lời mời thành công",
      newFriend: {
        _id: from?._id,
        displayName: from?.displayName,
        avatarUrl: from?.avatarUrl,
      },
    });
  } catch (error) {
    console.error("Lỗi khi chấp nhận lời mời kết bạn", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const declinedFriendRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const userId = req.user._id;
    const request = await FriendRequest.findById(requestId);
    if (!request) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy lời mời kết bạn" });
    }
    if (request.to.toString() !== userId.toString()) {
      return res
        .status(403)
        .json({ message: "Bạn không có quyền từ chối lời mời này" });
    }
    await FriendRequest.findByIdAndDelete(requestId);
    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi từ chối lời mời kết bạn", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getAllFriends = async (req, res) => {
  try {
    const userId = req.user._id;
    const friendships = await Friend.find({
      $or: [
        {
          userA: userId,
        },
        {
          userB: userId,
        },
      ],
    })
      .populate("userA", "_id displayName avatarUrl username")
      .populate("userB", "_id displayName avatarUrl username")
      .lean();
    if (!friendships.length) {
      return res.status(200).json({ friends: [] });
    }

    const friends = friendships
      .filter((f) => f.userA && f.userB)
      .map((f) =>
        f.userA._id.toString() === userId.toString() ? f.userB : f.userA,
      );
    return res.status(200).json({ friends });
  } catch (error) {
    console.error("Lỗi khi lấy danh sách bạn bè", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getFriendRequests = async (req, res) => {
  try {
    const userId = req.user._id;
    const populateFields = "_id username displayName avatarUrl";
    const [sent, received] = await Promise.all([
      FriendRequest.find({ from: userId }).populate("to", populateFields),
      FriendRequest.find({ to: userId }).populate("from", populateFields),
    ]);
    res.status(200).json({ sent, received });
  } catch (error) {
    console.error("Lỗi khi lấy danh sách yêu cầu kết bạn", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const deleteFriend = async (req, res) => {
  try {
    const { friendId } = req.params;
    const userId = req.user._id.toString();
    const friendIdStr = friendId.toString();

    if (!mongoose.Types.ObjectId.isValid(friendId)) {
      return res.status(400).json({ message: "Người dùng không hợp lệ" });
    }
    if (userId === friendIdStr) {
      return res.status(400).json({ message: "Không thể xóa chính mình" });
    }

    // Kiểm tra user có tồn tại không
    const friend = await User.findById(friendId);
    if (!friend) {
      return res.status(404).json({ message: "Người dùng không tồn tại" });
    }

    // Sắp xếp ID để tìm friendship
    let userA = userId;
    let userB = friendIdStr;
    if (userA > userB) {
      [userA, userB] = [userB, userA];
    }

    // Kiểm tra có phải bạn không
    const friendship = await Friend.findOne({ userA, userB });
    if (!friendship) {
      return res
        .status(404)
        .json({ message: "Bạn chưa kết bạn với người này" });
    }

    // Xóa bạn
    await Friend.findByIdAndDelete(friendship._id);

    return res.status(200).json({
      message: "Đã xóa bạn thành công",
      friendId,
    });
  } catch (error) {
    console.error("Lỗi khi xóa bạn:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
