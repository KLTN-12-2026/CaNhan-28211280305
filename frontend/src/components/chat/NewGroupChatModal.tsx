import { useFriendStore } from "@/stores/useFriendStore";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import { Button } from "../ui/button";
import { Check, Search, UserPlus, Users } from "lucide-react";
import { Label } from "../ui/label";
import { Input } from "../ui/input";
import type { Friend } from "@/types/user";
import SelectedUsersList from "../newGroupChat/SelectedUsersList";
import { toast } from "sonner";
import { useChatStore } from "@/stores/useChatStore";
import UserAvatar from "./UserAvatar";

const NewGroupChatModal = () => {
  const [groupName, setGroupName] = useState("");
  const [search, setSearch] = useState("");
  const { friends, loading: friendsLoading, getFriends } = useFriendStore();
  const [invitedUsers, setInvitedUsers] = useState<Friend[]>([]);
  const { loading, createConversation } = useChatStore();

  const handlGetFriends = async () => {
    await getFriends();
  };

  const filteredFriends = friends.filter((friend) =>
    `${friend.displayName} ${friend.username}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  const handleSelectFriend = (friend: Friend) => {
    setInvitedUsers((selected) =>
      selected.some((user) => user._id === friend._id)
        ? selected.filter((user) => user._id !== friend._id)
        : [...selected, friend],
    );
  };

  const handleRemoveFriend = (friend: Friend) => {
    setInvitedUsers((selected) =>
      selected.filter((user) => user._id !== friend._id),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    try {
      e.preventDefault();
      if (invitedUsers.length === 0) {
        toast.warning("Bạn phải mời ít nhất 2 thành viên vào nhóm");
        return;
      }
      await createConversation(
        "group",
        groupName,
        invitedUsers.map((u) => u._id)
      );
      setSearch("");
      setInvitedUsers([]);
    } catch (error) {
      console.error("Lỗi xảy ra khi handleSubmit: ", error);
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          onClick={handlGetFriends}
          className="flex z-10 justify-center items-center size-5 rounded-full hover:bg-sidebar-accent transition cursor-pointer"
        >
          <Users className="size-4" />
          <span className="sr-only">Tạo nhóm</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px] border-none">
        <DialogHeader>
          <DialogTitle className="capitalize">Tạo nhóm chat mới</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* tên nhóm */}
          <div className="space-y-2">
            <Label htmlFor="groupName" className="text-sm font-semibold">
              Tên nhóm
            </Label>
            <Input
              id="groupName"
              className="glass border-border/50 focus:border-primary/50 transition-smooth"
              placeholder="Nhập tên nhóm vào đây"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              required
            />
          </div>
          {/* mời thành viên */}
          <div className="space-y-2">
            <Label htmlFor="invite" className="text-sm font-semibold">
              Chọn bạn bè để mời
            </Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="invite"
                placeholder="Lọc danh sách bạn bè..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="max-h-52 space-y-1 overflow-y-auto rounded-lg border p-1">
              {friendsLoading && friends.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                  Đang tải danh sách bạn bè...
                </p>
              ) : filteredFriends.length > 0 ? (
                filteredFriends.map((friend) => {
                  const isSelected = invitedUsers.some(
                    (user) => user._id === friend._id,
                  );

                  return (
                    <button
                      key={friend._id}
                      type="button"
                      onClick={() => handleSelectFriend(friend)}
                      aria-pressed={isSelected}
                      className="flex w-full items-center gap-3 rounded-md p-2 text-left transition hover:bg-muted"
                    >
                      <UserAvatar
                        type="chat"
                        name={friend.displayName}
                        avatarUrl={friend.avatarUrl}
                        className="size-9"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {friend.displayName}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          @{friend.username}
                        </span>
                      </span>
                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-full ${
                          isSelected
                            ? "bg-primary text-primary-foreground"
                            : "border text-muted-foreground"
                        }`}
                      >
                        {isSelected ? (
                          <Check className="size-4" />
                        ) : (
                          <UserPlus className="size-4" />
                        )}
                      </span>
                    </button>
                  );
                })
              ) : (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                  {friends.length === 0
                    ? "Bạn chưa có bạn bè để mời."
                    : "Không tìm thấy bạn bè phù hợp."}
                </p>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Đã chọn {invitedUsers.length} bạn bè
            </p>

            {/* Danh sách đã chọn */}
            <SelectedUsersList
              invitedUsers={invitedUsers}
              onRemove={handleRemoveFriend}
            />
          </div>
          <DialogFooter>
            <Button
              type="submit"
              disabled={loading}
              className="flex-1 bg-gradient-chat text-white hover:opacity-90 transition-smooth"
            >
              {loading ? (
                <span>Đang tạo...</span>
              ) : (
                <>
                  <UserPlus className="size-4 mr-2" />
                  Tạo nhóm
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default NewGroupChatModal;
