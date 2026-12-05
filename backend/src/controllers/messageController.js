import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import {
  emitNewMessage,
  serializeMessage,
  updateConversationAfterCreateMessage,
} from "../utils/messageHelper.js";
import { io } from "../socket/index.js";
import { uploadImageFromBuffer } from "../middlewares/uploadMiddleware.js";
import User from "../models/User.js";

const allowedReactionEmojis = new Set(["❤️", "😂", "😮", "😢", "😡", "👍"]);
const allowedAttachmentTypes = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const validateAttachment = (attachment) => {
  if (attachment == null) return true;
  if (
    typeof attachment !== "object" ||
    typeof attachment.url !== "string" ||
    typeof attachment.name !== "string" ||
    attachment.url.length > 2048 ||
    !allowedAttachmentTypes.has(attachment.mimeType) ||
    !Number.isInteger(attachment.size) ||
    attachment.size < 1 ||
    attachment.size > 10 * 1024 * 1024
  ) {
    return false;
  }
  try {
    const url = new URL(attachment.url);
    return (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      attachment.name.trim().length > 0 &&
      attachment.name.length <= 255
    );
  } catch {
    return false;
  }
};

const findMessageAndConversation = async (messageId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(messageId)) {
    return { error: { status: 400, message: "Tin nhắn không hợp lệ" } };
  }
  const message = await Message.findOne({
    _id: messageId,
    deletedFor: { $ne: userId },
  });
  if (!message) {
    return { error: { status: 404, message: "Không tìm thấy tin nhắn" } };
  }
  const conversation = await Conversation.findOne({
    _id: message.conversationId,
    "participants.userId": userId,
  });
  if (!conversation) {
    return {
      error: {
        status: 403,
        message: "Bạn không có quyền thao tác với tin nhắn này",
      },
    };
  }
  return { message, conversation };
};

const emitToConversationMembers = (conversation, event, payload) => {
  conversation.participants.forEach(({ userId }) => {
    io.to(userId.toString()).emit(event, payload);
  });
};

const getReplyToMessage = async (replyToId, conversationId, userId) => {
  if (!replyToId) return { message: null };
  if (
    typeof replyToId !== "string" ||
    !mongoose.Types.ObjectId.isValid(replyToId)
  ) {
    return { error: { status: 400, message: "Tin nhắn trả lời không hợp lệ" } };
  }

  const message = await Message.findOne({
    _id: replyToId,
    conversationId,
    isRecalled: { $ne: true },
    deletedFor: { $ne: userId },
  });
  if (!message) {
    return {
      error: { status: 404, message: "Không tìm thấy tin nhắn được trả lời" },
    };
  }
  return { message };
};

const populateReplyTo = async (message) => {
  await message.populate({
    path: "replyTo",
    select: "content imgUrl attachment senderId callDetails isRecalled",
    populate: { path: "senderId", select: "displayName" },
  });
  return message;
};

export const toggleMessageReaction = async (req, res) => {
  try {
    const { messageId } = req.params;
    const emoji = req.body?.emoji;
    if (typeof emoji !== "string" || !allowedReactionEmojis.has(emoji)) {
      return res.status(400).json({ message: "Cảm xúc không hợp lệ" });
    }

    const result = await findMessageAndConversation(messageId, req.user._id);
    if (result.error) {
      return res
        .status(result.error.status)
        .json({ message: result.error.message });
    }
    const { message, conversation } = result;
    if (message.isRecalled) {
      return res.status(409).json({ message: "Tin nhắn đã được thu hồi" });
    }

    const userId = req.user._id.toString();
    const selectedReaction = message.reactions.find(
      (reaction) => reaction.emoji === emoji,
    );
    const alreadySelected = selectedReaction?.userIds.some(
      (id) => id.toString() === userId,
    );

    message.reactions = message.reactions
      .map((reaction) => {
        reaction.userIds = reaction.userIds.filter(
          (id) => id.toString() !== userId,
        );
        return reaction;
      })
      .filter((reaction) => reaction.userIds.length > 0);

    if (!alreadySelected) {
      const reaction = message.reactions.find(
        (item) => item.emoji === emoji,
      );
      if (reaction) {
        reaction.userIds.push(req.user._id);
      } else {
        message.reactions.push({ emoji, userIds: [req.user._id] });
      }
    }

    await message.save();
    const serializedMessage = serializeMessage(message);
    emitToConversationMembers(
      conversation,
      "message:reaction-updated",
      serializedMessage,
    );
    return res.status(200).json({ message: serializedMessage });
  } catch (error) {
    console.error("Lỗi khi cập nhật cảm xúc tin nhắn:", error);
    return res.status(500).json({ message: "Không thể cập nhật cảm xúc" });
  }
};

export const downloadMessageAttachment = async (req, res) => {
  try {
    const result = await findMessageAndConversation(
      req.params.messageId,
      req.user._id,
    );
    if (result.error) {
      return res
        .status(result.error.status)
        .json({ message: result.error.message });
    }

    const { attachment } = result.message;
    if (!attachment || result.message.isRecalled) {
      return res.status(404).json({ message: "Không tìm thấy tệp đính kèm" });
    }

    const fileUrl = new URL(attachment.url);
    if (
      fileUrl.protocol !== "https:" ||
      fileUrl.hostname !== "res.cloudinary.com"
    ) {
      return res.status(400).json({ message: "Đường dẫn tệp không hợp lệ" });
    }

    const fileResponse = await fetch(fileUrl, { redirect: "error" });
    if (!fileResponse.ok) {
      console.error(
        "Cloudinary không trả được tệp đính kèm:",
        fileResponse.status,
      );
      return res.status(502).json({ message: "Không thể tải tệp đính kèm" });
    }

    const fileBuffer = Buffer.from(await fileResponse.arrayBuffer());
    if (fileBuffer.length > 10 * 1024 * 1024) {
      return res.status(502).json({ message: "Tệp đính kèm vượt quá giới hạn" });
    }

    const fileName =
      attachment.name.split(/[\\/]/).pop()?.replace(/[\r\n"]/g, "_") ||
      "document";
    const asciiFileName = fileName.replace(/[^\x20-\x7E]/g, "_");
    const encodedFileName = encodeURIComponent(fileName).replace(
      /['()*]/g,
      (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    res.setHeader("Content-Type", attachment.mimeType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${asciiFileName}"; filename*=UTF-8''${encodedFileName}`,
    );
    res.setHeader("Content-Length", fileBuffer.length);
    return res.status(200).send(fileBuffer);
  } catch (error) {
    console.error("Lỗi khi tải tệp đính kèm:", error);
    return res.status(502).json({ message: "Không thể tải tệp đính kèm" });
  }
};

export const recallMessage = async (req, res) => {
  try {
    const result = await findMessageAndConversation(
      req.params.messageId,
      req.user._id,
    );
    if (result.error) {
      return res
        .status(result.error.status)
        .json({ message: result.error.message });
    }
    const { message, conversation } = result;
    if (message.senderId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "Bạn chỉ có thể thu hồi tin nhắn do mình gửi",
      });
    }
    if (!message.isRecalled) {
      message.content = "";
      message.imgUrl = undefined;
      message.attachment = null;
      message.replyTo = null;
      message.callDetails = null;
      message.reactions = [];
      message.isRecalled = true;
      await message.save();
    }

    if (conversation.lastMessage?._id?.toString() === message._id.toString()) {
      conversation.lastMessage.content = "";
      conversation.lastMessage.imgUrl = null;
      conversation.lastMessage.attachment = null;
      conversation.lastMessage.isRecalled = true;
      await conversation.save();
    }

    emitToConversationMembers(conversation, "message:recalled", {
      message: serializeMessage(message),
    });
    return res.status(200).json({ message: serializeMessage(message) });
  } catch (error) {
    console.error("Lỗi khi thu hồi tin nhắn:", error);
    return res.status(500).json({ message: "Không thể thu hồi tin nhắn" });
  }
};

export const deleteMessageForMe = async (req, res) => {
  try {
    const result = await findMessageAndConversation(
      req.params.messageId,
      req.user._id,
    );
    if (result.error) {
      return res
        .status(result.error.status)
        .json({ message: result.error.message });
    }
    const { message } = result;
    await Message.updateOne(
      { _id: message._id },
      { $addToSet: { deletedFor: req.user._id } },
    );

    const payload = {
      conversationId: message.conversationId.toString(),
      messageId: message._id.toString(),
    };
    io.to(req.user._id.toString()).emit("message:deleted-for-user", payload);
    return res.status(200).json(payload);
  } catch (error) {
    console.error("Lỗi khi xóa tin nhắn cho người dùng:", error);
    return res.status(500).json({ message: "Không thể xóa tin nhắn" });
  }
};

export const uploadImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Không có file được upload" });
    }

    const result = await uploadImageFromBuffer(req.file.buffer, {
      folder: "gossip_chat/messages",
      transformation: [],
    });

    return res.status(200).json({ imgUrl: result.secure_url });
  } catch (error) {
    console.error("Lỗi khi upload ảnh tin nhắn:", error);
    return res.status(500).json({ message: "Lỗi upload ảnh" });
  }
};

export const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Vui lòng chọn tệp" });
    }
    const fileName =
      req.file.originalname.split(/[\\/]/).pop()?.slice(0, 255) || "document";
    const result = await uploadImageFromBuffer(req.file.buffer, {
      folder: "gossip_chat/files",
      resource_type: "raw",
      transformation: [],
      use_filename: true,
      unique_filename: true,
    });
    return res.status(200).json({
      attachment: {
        url: result.secure_url,
        name: fileName,
        mimeType: req.file.mimetype,
        size: req.file.size,
      },
    });
  } catch (error) {
    console.error("Lỗi khi tải tệp đính kèm lên:", error);
    return res.status(500).json({ message: "Không thể tải tệp lên" });
  }
};

export const sendDirectMessage = async (req, res) => {
  try {
    const {
      recipientId,
      content,
      conversationId,
      imgUrl,
      attachment,
      replyToId,
    } = req.body;
    const senderId = req.user._id;
    let conversation;
    if (!content?.trim() && !imgUrl && !attachment) {
      return res.status(400).json({ message: "Tin nhắn không được để trống" });
    }
    if (!validateAttachment(attachment)) {
      return res.status(400).json({ message: "Tệp đính kèm không hợp lệ" });
    }
    if (
      replyToId &&
      (typeof conversationId !== "string" ||
        !mongoose.Types.ObjectId.isValid(conversationId))
    ) {
      return res.status(400).json({
        message: "Cuộc trò chuyện của tin nhắn được trả lời không hợp lệ",
      });
    }
    const recipient = await User.findById(recipientId).select("blockedUsers");
    if (!recipient) {
      return res.status(404).json({ message: "Người nhận không tồn tại" });
    }
    const isBlocked =
      recipient.blockedUsers.some(
        (id) => id.toString() === senderId.toString(),
      ) ||
      req.user.blockedUsers.some(
        (id) => id.toString() === recipientId.toString(),
      );
    if (isBlocked) {
      return res.status(403).json({
        code: "USER_BLOCKED",
        message: "Bạn không thể gửi tin nhắn",
      });
    }
    if (conversationId) {
      conversation = await Conversation.findById(conversationId);
    }
    if (replyToId && !conversation) {
      return res.status(404).json({
        message: "Không tìm thấy cuộc trò chuyện của tin nhắn được trả lời",
      });
    }
    if (!conversation) {
      conversation = await Conversation.create({
        type: "direct",
        participants: [
          { userId: senderId, joinedAt: new Date() },
          { userId: recipientId, joinedAt: new Date() },
        ],
        lastMessageAt: new Date(),
        unreadCounts: new Map(),
      });
    }
    if (replyToId) {
      const participantIds = conversation.participants.map((participant) =>
        participant.userId.toString(),
      );
      if (
        conversation.type !== "direct" ||
        !participantIds.includes(senderId.toString()) ||
        !participantIds.includes(recipientId.toString())
      ) {
        return res.status(403).json({
          message: "Bạn không thể trả lời tin nhắn trong cuộc trò chuyện này",
        });
      }
    }
    const replyResult = await getReplyToMessage(
      replyToId,
      conversation._id,
      senderId,
    );
    if (replyResult.error) {
      return res
        .status(replyResult.error.status)
        .json({ message: replyResult.error.message });
    }
    const message = await Message.create({
      conversationId: conversation._id,
      senderId,
      content: content || "",
      imgUrl,
      attachment: attachment ?? null,
      replyTo: replyResult.message?._id ?? null,
    });
    await populateReplyTo(message);
    updateConversationAfterCreateMessage(conversation, message, senderId);
    await conversation.save();
    emitNewMessage(io, conversation, message);
    return res.status(201).json({ message: serializeMessage(message) });
  } catch (error) {
    console.error("Lỗi khi gửi tin nhắn trực tiếp:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const sendGroupMessage = async (req, res) => {
  try {
    const { conversationId, content, imgUrl, attachment, replyToId } = req.body;
    const senderId = req.user._id;
    const conversation = req.conversation;
    if (!content?.trim() && !imgUrl && !attachment) {
      return res.status(400).json({ message: "Tin nhắn không được để trống" });
    }
    if (!validateAttachment(attachment)) {
      return res.status(400).json({ message: "Tệp đính kèm không hợp lệ" });
    }
    const replyResult = await getReplyToMessage(
      replyToId,
      conversationId,
      senderId,
    );
    if (replyResult.error) {
      return res
        .status(replyResult.error.status)
        .json({ message: replyResult.error.message });
    }
    const message = await Message.create({
      conversationId,
      senderId,
      content: content || "",
      imgUrl,
      attachment: attachment ?? null,
      replyTo: replyResult.message?._id ?? null,
    });
    await populateReplyTo(message);
    updateConversationAfterCreateMessage(conversation, message, senderId);
    await conversation.save();
    emitNewMessage(io, conversation, message);
    return res.status(201).json({ message: serializeMessage(message) });
  } catch (error) {
    console.error("Lỗi khi gửi tin nhắn nhóm:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
