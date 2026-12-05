import express from "express";
import {
  sendDirectMessage,
  sendGroupMessage,
  deleteMessageForMe,
  downloadMessageAttachment,
  recallMessage,
  toggleMessageReaction,
  uploadDocument as uploadDocumentController,
  uploadImage,
} from "../controllers/messageController.js";
import {
  checkFriendship,
  checkGroupMembership,
} from "../middlewares/friendMiddleware.js";
import { upload, uploadDocument } from "../middlewares/uploadMiddleware.js";

const router = express.Router();
router.post("/direct", checkFriendship, sendDirectMessage);
router.post("/group", checkGroupMembership, sendGroupMessage);
router.get("/:messageId/download", downloadMessageAttachment);
router.patch("/:messageId/recall", recallMessage);
router.delete("/:messageId", deleteMessageForMe);
router.patch("/:messageId/reactions", toggleMessageReaction);
router.post("/upload", upload.single("image"), uploadImage);
router.post("/upload-file", uploadDocument, uploadDocumentController);

export default router;
