import { useChatStore } from "@/stores/useChatStore";
import type { Conversation } from "@/types/chat";
import { useAuthStore } from "@/stores/useAuthStore";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import { Button } from "../ui/button";
import {
  Users,
  LogOut,
  Trash2,
  UserPlus,
  Shield,
  Crown,
  Search,
  X,
  StickyNote,
  Pencil,
  Expand,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import UserAvatar from "./UserAvatar";
import { toast } from "sonner";
import { useState } from "react";
import { useFriendStore } from "@/stores/useFriendStore";
import { Input } from "../ui/input";
import SharedNotes from "./SharedNotes";
import SharedWhiteboard from "./SharedWhiteboard";

type GroupConfirmation =
  | { type: "leave" | "delete" | "close-whiteboard" }
  | { type: "remove-member" | "transfer-ownership"; memberId: string };

const GroupInfo = ({ chat }: { chat: Conversation }) => {
  const { user } = useAuthStore();
  const {
    leaveGroup,
    deleteConversation,
    removeMember,
    transferOwnership,
    addMembers,
  } = useChatStore();
  const { friends } = useFriendStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isWhiteboardOpen, setIsWhiteboardOpen] = useState(false);
  const [isWhiteboardDirty, setIsWhiteboardDirty] = useState(false);
  const [confirmation, setConfirmation] = useState<GroupConfirmation | null>(
    null,
  );

  const isCreator = chat.group?.createBy === user?._id;

  const handleConfirmAction = async () => {
    if (!confirmation) return;
    try {
      switch (confirmation.type) {
        case "leave":
          await leaveGroup(chat._id);
          setIsOpen(false);
          toast.success("Rời khỏi nhóm thành công");
          break;
        case "delete":
          await deleteConversation(chat._id);
          setIsOpen(false);
          toast.success("Nhóm đã được giải tán");
          break;
        case "remove-member":
          await removeMember(chat._id, confirmation.memberId);
          toast.success("Đã xóa thành viên khỏi nhóm");
          break;
        case "transfer-ownership":
          await transferOwnership(chat._id, confirmation.memberId);
          toast.success("Quyền trưởng nhóm đã được chuyển");
          break;
        case "close-whiteboard":
          setIsWhiteboardOpen(false);
          setIsWhiteboardDirty(false);
          break;
      }
      setConfirmation(null);
    } catch (error) {
      console.error("Lỗi khi thực hiện thao tác nhóm:", error);
      switch (confirmation.type) {
        case "leave":
          toast.error("Không thể rời nhóm");
          break;
        case "delete":
          toast.error("Xóa nhóm thất bại");
          break;
        case "remove-member":
          toast.error("Không thể xóa thành viên");
          break;
        case "transfer-ownership":
          toast.error("Không thể chuyển quyền trưởng nhóm");
          break;
        case "close-whiteboard":
          toast.error("Không thể đóng Whiteboard");
          break;
      }
    }
  };

  const confirmationDetails = (() => {
    if (!confirmation) return null;
    switch (confirmation.type) {
      case "leave":
        return {
          title: "Rời khỏi nhóm?",
          description: "Bạn có chắc chắn muốn rời khỏi nhóm này không?",
          action: "Rời khỏi nhóm",
        };
      case "delete":
        return {
          title: "Giải tán nhóm?",
          description:
            "Bạn có chắc chắn muốn xóa nhóm này không? Hành động này không thể hoàn tác.",
          action: "Giải tán nhóm",
        };
      case "remove-member": {
        const member = chat.participants.find(
          (participant) => participant._id === confirmation.memberId,
        );
        return {
          title: "Xóa thành viên?",
          description: `Bạn có chắc muốn xóa ${member?.displayName ?? "thành viên này"} khỏi nhóm không?`,
          action: "Xóa thành viên",
        };
      }
      case "transfer-ownership": {
        const member = chat.participants.find(
          (participant) => participant._id === confirmation.memberId,
        );
        return {
          title: "Chuyển quyền trưởng nhóm?",
          description: `Bạn có chắc muốn chuyển quyền trưởng nhóm cho ${member?.displayName ?? "thành viên này"} không?`,
          action: "Chuyển quyền",
        };
      }
      case "close-whiteboard":
        return {
          title: "Đóng Whiteboard?",
          description:
            "Whiteboard có thay đổi chưa lưu. Nếu đóng, các thay đổi này sẽ bị mất.",
          action: "Đóng và bỏ thay đổi",
        };
    }
  })();

  const handleAddMembers = async () => {
    if (selectedFriends.length === 0) return;
    try {
      await addMembers(chat._id, selectedFriends);
      toast.success("Đã thêm thành viên vào nhóm");
      setSelectedFriends([]);
      setSearchQuery("");
    } catch (error) {
      toast.error("Không thể thêm thành viên");
    }
  };

  const handleLeaveGroupClick = () => {
    if (isCreator) {
      toast.warning("Chuyển quyền trưởng nhóm trước khi rời nhóm");
      return;
    }
    setConfirmation({ type: "leave" });
  };

  const toggleFriendSelection = (friendId: string) => {
    setSelectedFriends((prev) =>
      prev.includes(friendId)
        ? prev.filter((id) => id !== friendId)
        : [...prev, friendId],
    );
  };

  const availableFriends = friends.filter(
    (f) => !chat.participants.some((p) => p._id === f._id),
  );

  const filteredFriends = availableFriends.filter((f) =>
    f.displayName.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="icon" title="Group Info">
            <Users className="size-5" />
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[85vh] flex h-[600px] max-w-2xl flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="size-5" />
              {chat.group?.name}
            </DialogTitle>
            <p className="text-sm text-muted-foreground">
              {chat.participants.length} thành viên
            </p>
          </DialogHeader>

          <Tabs
            defaultValue="members"
            className="flex-1 flex flex-col h-full overflow-hidden"
          >
            <TabsList className="grid h-auto w-full grid-cols-4">
              <TabsTrigger value="members">Thành viên</TabsTrigger>
              <TabsTrigger value="add">Thêm thành viên</TabsTrigger>
              <TabsTrigger value="notes">
                <StickyNote className="size-4" />
                Ghi chú
              </TabsTrigger>
              <TabsTrigger value="whiteboard">
                <Pencil className="size-4" />
                Whiteboard
              </TabsTrigger>
            </TabsList>

            <TabsContent
              value="members"
              className="flex-1 overflow-hidden flex flex-col mt-2 h-full"
            >
              <div className="flex-1 overflow-y-auto pr-2">
                <div className="space-y-3">
                  {chat.participants.map((p) => (
                    <div
                      key={p._id}
                      className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          type="chat"
                          name={p.displayName}
                          avatarUrl={p.avatarUrl || undefined}
                          className="size-8"
                        />
                        <div className="flex flex-col">
                          <span className="text-sm font-medium flex items-center gap-1">
                            {p.displayName}
                            {p._id === user?._id && " (Bạn)"}
                            {p._id === chat.group?.createBy && (
                              <Crown className="size-3 text-yellow-500 fill-yellow-500" />
                            )}
                          </span>
                        </div>
                      </div>

                      {isCreator && p._id !== user?._id && (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-yellow-600"
                            onClick={() =>
                              setConfirmation({
                                type: "transfer-ownership",
                                memberId: p._id,
                              })
                            }
                            title="Chuyển quyền trưởng nhóm"
                          >
                            <Shield className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-red-600"
                            onClick={() =>
                              setConfirmation({
                                type: "remove-member",
                                memberId: p._id,
                              })
                            }
                            title="Xóa thành viên"
                          >
                            <X className="size-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent
              value="whiteboard"
              className="mt-2 flex h-full flex-1 flex-col items-center justify-center gap-3"
            >
              <Pencil className="size-10 text-muted-foreground" />
              <p className="text-center text-sm text-muted-foreground">
                Mở Whiteboard trong cửa sổ riêng để có không gian vẽ rộng hơn.
              </p>
              <Button
                onClick={() => {
                  setIsOpen(false);
                  setIsWhiteboardDirty(false);
                  setIsWhiteboardOpen(true);
                }}
              >
                <Expand className="size-4" />
                Mở Whiteboard
              </Button>
            </TabsContent>

            <TabsContent
              value="notes"
              className="mt-2 flex h-full flex-1 flex-col overflow-hidden"
            >
              <SharedNotes key={chat._id} conversationId={chat._id} />
            </TabsContent>

            <TabsContent
              value="add"
              className="flex-1 overflow-hidden flex flex-col mt-2 h-full"
            >
              <div className="relative mb-3">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Tìm kiếm bạn bè để thêm vào..."
                  className="pl-9"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="flex-1 overflow-y-auto pr-2">
                {filteredFriends.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground text-sm">
                    {searchQuery
                      ? "Không tìm thấy bạn bè nào"
                      : "Chưa có bạn bè nào để thêm vào nhóm"}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredFriends.map((friend) => (
                      <div
                        key={friend._id}
                        className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                        onClick={() => toggleFriendSelection(friend._id)}
                      >
                        <input
                          type="checkbox"
                          checked={selectedFriends.includes(friend._id)}
                          onChange={() => toggleFriendSelection(friend._id)}
                          className="size-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                        />
                        <UserAvatar
                          type="chat"
                          name={friend.displayName}
                          avatarUrl={friend.avatarUrl}
                          className="size-8"
                        />
                        <label className="text-sm font-medium leading-none flex-1 cursor-pointer">
                          {friend.displayName}
                        </label>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 mt-auto">
                <Button
                  onClick={handleAddMembers}
                  className="w-full"
                  disabled={selectedFriends.length === 0}
                >
                  <UserPlus className="mr-2 h-4 w-4" />
                  Thêm thành viên ({selectedFriends.length})
                </Button>
              </div>
            </TabsContent>
          </Tabs>

          <div className="pt-4 border-t mt-auto flex flex-col gap-2">
            {isCreator && (
              <Button
                variant="destructive"
                className="w-full cursor-pointer"
                onClick={() => setConfirmation({ type: "delete" })}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Giải tán nhóm
              </Button>
            )}

            <Button
              variant="destructive"
              className="w-full cursor-pointer"
              onClick={handleLeaveGroupClick}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Rời khỏi nhóm
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={isWhiteboardOpen}
        onOpenChange={(open) => {
          if (!open && isWhiteboardDirty) {
            setConfirmation({ type: "close-whiteboard" });
            return;
          }
          setIsWhiteboardOpen(open);
          if (!open) setIsWhiteboardDirty(false);
        }}
      >
        <DialogContent className="flex h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] max-h-none max-w-none flex-col gap-3 overflow-hidden p-4 sm:max-w-none">
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="size-5" />
              Whiteboard · {chat.group?.name}
            </DialogTitle>
            <p className="text-sm text-muted-foreground">
              Bảng vẽ chung của nhóm
            </p>
          </DialogHeader>
          <div className="min-h-0 flex-1">
            <SharedWhiteboard
              key={chat._id}
              conversationId={chat._id}
              onDirtyChange={setIsWhiteboardDirty}
            />
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={confirmation !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmation(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{confirmationDetails?.title}</DialogTitle>
            <DialogDescription>
              {confirmationDetails?.description}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmation(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmAction}
            >
              {confirmationDetails?.action}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default GroupInfo;
