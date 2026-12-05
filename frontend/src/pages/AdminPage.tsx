import { useEffect, useState } from "react";
import { adminService } from "@/services/adminService";
import type { User } from "@/types/user";
import type { Report, AdminLog, DashboardStats } from "@/types/admin";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  MoreVertical,
  Search,
  Trash2,
  Shield,
  Ban,
  CheckCircle,
  UserCheck,
  UserX,
  Users,
  MessageSquare,
  ShieldAlert,
  Activity,
  Eye,
  Clock3,
  CheckCheck,
  FileText,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthStore } from "@/stores/useAuthStore";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

export default function AdminPage() {
  const currentUser = useAuthStore((state) => state.user);
  const isSuperAdmin = currentUser?.role === "superadmin";
  const [users, setUsers] = useState<User[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userKeyword, setUserKeyword] = useState("");
  const [roleChangeTarget, setRoleChangeTarget] = useState<User | null>(null);
  const [roleUpdating, setRoleUpdating] = useState(false);

  const [reports, setReports] = useState<Report[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [reportActionNote, setReportActionNote] = useState("");
  const [reportUpdating, setReportUpdating] = useState(false);

  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [selectedLog, setSelectedLog] = useState<AdminLog | null>(null);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const fetchStats = async () => {
    try {
      setStatsLoading(true);
      const data = await adminService.getStats();
      setStats(data);
    } catch (error) {
      console.error(error);
      toast.error("Không thể tải thống kê");
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchUsers = async () => {
    try {
      setUsersLoading(true);
      const data = await adminService.getUsers(userKeyword);
      setUsers(data);
    } catch (error) {
      // toast.error("Failed to fetch users");
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 500);
    return () => clearTimeout(timer);
  }, [userKeyword]);

  const fetchReports = async () => {
    try {
      setReportsLoading(true);
      const data = await adminService.getReports();
      setReports(data);
    } catch (error) {
      console.error(error);
    } finally {
      setReportsLoading(false);
    }
  };

  const fetchLogs = async () => {
    try {
      setLogsLoading(true);
      const data = await adminService.getLogs();
      setLogs(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLogsLoading(false);
    }
  };

  const handleTabChange = (value: string) => {
    if (value === "reports" && reports.length === 0) fetchReports();
    if (value === "logs" && logs.length === 0) fetchLogs();
    if (value === "overview" && !stats) fetchStats();
  };

  const handleBan = async (user: User) => {
    try {
      await adminService.toggleBanUser(user._id, !user.isBanned);
      toast.success(
        user.isBanned ? "Đã mở khóa tài khoản" : "Đã khóa tài khoản",
      );
      setUsers(
        users.map((u) =>
          u._id === user._id ? { ...u, isBanned: !user.isBanned } : u,
        ),
      );
    } catch (error) {
      toast.error("Lỗi cập nhật trạng thái");
    }
  };

  const handleDelete = async (userId: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa người dùng này?")) return;
    try {
      await adminService.deleteUser(userId);
      toast.success("Đã xóa người dùng");
      setUsers(users.filter((u) => u._id !== userId));
    } catch (error) {
      toast.error("Lỗi xóa người dùng");
    }
  };

  const handleRoleChange = (user: User) => {
    setRoleChangeTarget(user);
  };

  const confirmRoleChange = async () => {
    if (!roleChangeTarget || roleUpdating) return;
    const target = roleChangeTarget;
    const newRole = target.role === "admin" ? "user" : "admin";
    try {
      setRoleUpdating(true);
      await adminService.updateUserRole(target._id, newRole);
      toast.success("Đã cập nhật vai trò");
      setUsers((current) =>
        current.map((user) =>
          user._id === target._id ? { ...user, role: newRole } : user,
        ),
      );
      setRoleChangeTarget(null);
    } catch (error) {
      console.error("Lỗi cập nhật vai trò:", error);
      toast.error("Lỗi cập nhật vai trò");
    } finally {
      setRoleUpdating(false);
    }
  };

  const openReportDetails = (report: Report) => {
    setSelectedReport(report);
    setReportActionNote(report.resolutionNote ?? "");
  };

  const handleReportStatusChange = async (
    status: "REVIEWED" | "RESOLVED",
  ) => {
    if (!selectedReport || reportUpdating) return;
    const actionTaken = reportActionNote.trim();
    if (status === "RESOLVED" && !actionTaken) {
      toast.error("Vui lòng nhập ghi chú xử lý trước khi giải quyết báo cáo");
      return;
    }

    try {
      setReportUpdating(true);
      const { report } = await adminService.resolveReport(
        selectedReport._id,
        status,
        actionTaken,
      );
      const updatedReport = {
        ...report,
        targetDetails: selectedReport.targetDetails,
        chatContext: selectedReport.chatContext,
      };
      setReports((current) =>
        current.map((item) =>
          item._id === updatedReport._id ? updatedReport : item,
        ),
      );
      setSelectedReport(updatedReport);
      setReportActionNote(updatedReport.resolutionNote ?? "");
      toast.success(
        status === "REVIEWED"
          ? "Báo cáo đã chuyển sang đang xem xét"
          : "Đã giải quyết báo cáo",
      );
    } catch (error) {
      console.error("Lỗi cập nhật báo cáo:", error);
      toast.error("Không thể cập nhật báo cáo");
    } finally {
      setReportUpdating(false);
    }
  };

  const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#8884d8"];

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-7xl space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-blue-600 dark:from-purple-400 dark:to-blue-400">
            Admin Dashboard
          </h1>
          <p className="text-muted-foreground mt-1">
            Quản lý hệ thống, báo cáo và nhật ký hoạt động.
          </p>
        </div>

        <Tabs
          defaultValue="overview"
          className="w-full"
          onValueChange={handleTabChange}
        >
          <TabsList className="grid w-full grid-cols-4 lg:w-[500px]">
            <TabsTrigger value="overview">Thống kê</TabsTrigger>
            <TabsTrigger value="users">Người dùng</TabsTrigger>
            <TabsTrigger value="reports">Báo cáo</TabsTrigger>
            <TabsTrigger value="logs">Nhật ký</TabsTrigger>
          </TabsList>

          {/* OVERVIEW TAB */}
          <TabsContent value="overview" className="space-y-6">
            {statsLoading || !stats ? (
              <div className="text-center py-10">Đang tải thống kê...</div>
            ) : (
              <>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">
                        Tổng người dùng
                      </CardTitle>
                      <Users className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {stats.overview.totalUsers}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        +{stats.overview.newUsersToday} hôm nay
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">
                        Hoạt động (7 ngày)
                      </CardTitle>
                      <Activity className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {stats.overview.activeUsers7d}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        người dùng hoạt động
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">
                        Tổng tin nhắn
                      </CardTitle>
                      <MessageSquare className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {stats.overview.totalMessages}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        trên toàn hệ thống
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">
                        Báo cáo chờ xử lý
                      </CardTitle>
                      <ShieldAlert className="h-4 w-4 text-orange-500" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-orange-600">
                        {stats.overview.pendingReports}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        trên tổng số {stats.overview.totalReports} báo cáo
                      </p>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
                  <Card className="col-span-4">
                    <CardHeader>
                      <CardTitle>Người dùng mới (30 ngày)</CardTitle>
                    </CardHeader>
                    <CardContent className="pl-2">
                      <ResponsiveContainer width="100%" height={350}>
                        <LineChart data={stats.userAnalytics.registrationTrend}>
                          <XAxis
                            dataKey="date"
                            stroke="#888888"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(value) =>
                              value.split("-").slice(1).join("/")
                            }
                          />
                          <YAxis
                            stroke="#888888"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(value) => `${value}`}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "hsl(var(--card))",
                              borderColor: "hsl(var(--border))",
                            }}
                            labelStyle={{ color: "hsl(var(--foreground))" }}
                          />
                          <Line
                            type="monotone"
                            dataKey="count"
                            stroke="#8884d8"
                            strokeWidth={2}
                            dot={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                  <Card className="col-span-3">
                    <CardHeader>
                      <CardTitle>Phân loại báo cáo</CardTitle>
                      <CardDescription>Theo lý do báo cáo</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={350}>
                        <PieChart>
                          <Pie
                            data={stats.reportAnalytics.distribution}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {stats.reportAnalytics.distribution.map(
                              (_, index) => (
                                <Cell
                                  key={`cell-${index}`}
                                  fill={COLORS[index % COLORS.length]}
                                />
                              ),
                            )}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
                  <Card className="col-span-3">
                    <CardHeader>
                      <CardTitle>Trạng thái người dùng</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={300}>
                        <PieChart>
                          <Pie
                            data={stats.userAnalytics.userStatusDistribution}
                            cx="50%"
                            cy="50%"
                            outerRadius={80}
                            fill="#8884d8"
                            dataKey="value"
                            label
                          >
                            {stats.userAnalytics.userStatusDistribution.map(
                              (entry, index) => (
                                <Cell
                                  key={`cell-${index}`}
                                  fill={
                                    entry.name === "Blocked"
                                      ? "#ef4444"
                                      : entry.name === "Active (7d)"
                                        ? "#22c55e"
                                        : "#94a3b8"
                                  }
                                />
                              ),
                            )}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  <Card className="col-span-4">
                    <CardHeader>
                      <CardTitle>Top người dùng tích cực</CardTitle>
                      <CardDescription>
                        Dựa trên số lượng tin nhắn trong 30 ngày qua
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-8">
                        {stats.userAnalytics.topActiveUsers.map((user) => (
                          <div key={user._id} className="flex items-center">
                            <Avatar className="h-9 w-9">
                              <AvatarImage
                                src={user.avatarUrl}
                                alt={user.displayName}
                              />
                              <AvatarFallback>
                                {user.displayName.slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="ml-4 space-y-1">
                              <p className="text-sm font-medium leading-none">
                                {user.displayName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {user.email}
                              </p>
                            </div>
                            <div className="ml-auto font-medium">
                              +{user.messageCount} tin nhắn
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="users" className="space-y-4">
            <div className="flex justify-end">
              <div className="relative w-full md:w-72">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Tìm kiếm người dùng..."
                  className="pl-8 bg-card"
                  value={userKeyword}
                  onChange={(e) => setUserKeyword(e.target.value)}
                />
              </div>
            </div>

            <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50 transition-colors hover:bg-muted/60">
                      <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                        Người dùng
                      </th>
                      <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                        Vai trò
                      </th>
                      <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground">
                        Trạng thái
                      </th>
                      <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground">
                        Tài khoản
                      </th>
                      <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">
                        Hành động
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {usersLoading ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="h-24 text-center text-muted-foreground"
                        >
                          Đang tải...
                        </td>
                      </tr>
                    ) : users.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="h-24 text-center text-muted-foreground"
                        >
                          Không tìm thấy người dùng.
                        </td>
                      </tr>
                    ) : (
                      users.map((user) => (
                        <tr
                          key={user._id}
                          className="transition-colors hover:bg-muted/30"
                        >
                          <td className="p-4 align-middle">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-9 w-9 border">
                                <AvatarImage
                                  src={user.avatarUrl}
                                  alt={user.username}
                                />
                                <AvatarFallback className="font-medium">
                                  {user.displayName
                                    ?.slice(0, 2)
                                    .toUpperCase() || "U"}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex flex-col">
                                <span className="font-medium leading-none">
                                  {user.displayName}
                                </span>
                                <span className="text-xs text-muted-foreground mt-1">
                                  {user.email}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="p-4 align-middle">
                            <Badge
                              variant={
                                user.role === "superadmin" ||
                                user.role === "admin"
                                  ? "default"
                                  : "secondary"
                              }
                              className="capitalize"
                            >
                              {user.role === "superadmin"
                                ? "Super Admin"
                                : user.role || "user"}
                            </Badge>
                          </td>
                          <td className="p-4 align-middle text-center">
                            <div
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 ${
                                user.isOnline
                                  ? "bg-green-500/15 text-green-700 dark:text-green-400"
                                  : "bg-gray-500/15 text-gray-700 dark:text-gray-400"
                              }`}
                            >
                              <span
                                className={`mr-1.5 h-2 w-2 rounded-full ${
                                  user.isOnline ? "bg-green-500" : "bg-gray-400"
                                }`}
                              />
                              {user.isOnline ? "Online" : "Offline"}
                            </div>
                          </td>
                          <td className="p-4 align-middle text-center">
                            {user.isBanned ? (
                              <Badge variant="destructive" className="gap-1">
                                <Ban className="h-3 w-3" /> Banned
                              </Badge>
                            ) : (
                              <div className="flex items-center justify-center text-green-600 gap-1 text-xs font-medium">
                                <CheckCircle className="h-3 w-3" /> Active
                              </div>
                            )}
                          </td>
                          <td className="p-4 align-middle text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  className="h-8 w-8 p-0 hover:bg-muted"
                                >
                                  <span className="sr-only">Open menu</span>
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="w-[160px]"
                              >
                                {isSuperAdmin &&
                                  user.role !== "superadmin" &&
                                  user._id !== currentUser?._id && (
                                    <DropdownMenuItem
                                      onClick={() => handleRoleChange(user)}
                                    >
                                      <Shield className="mr-2 h-4 w-4" />
                                      {user.role === "admin"
                                        ? "Hạ xuống User"
                                        : "Thăng lên Admin"}
                                    </DropdownMenuItem>
                                  )}
                                {user.role !== "superadmin" &&
                                  user._id !== currentUser?._id &&
                                  (isSuperAdmin || user.role !== "admin") && (
                                    <>
                                      <DropdownMenuItem
                                        onClick={() => handleBan(user)}
                                        className={
                                          user.isBanned
                                            ? "text-green-600 focus:text-green-600"
                                            : "text-orange-600 focus:text-orange-600"
                                        }
                                      >
                                        {user.isBanned ? (
                                          <>
                                            <UserCheck className="mr-2 h-4 w-4" />
                                            Mở khóa
                                          </>
                                        ) : (
                                          <>
                                            <UserX className="mr-2 h-4 w-4" />
                                            Khóa tài khoản
                                          </>
                                        )}
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => handleDelete(user._id)}
                                        className="text-red-600 focus:text-red-600"
                                      >
                                        <Trash2 className="mr-2 h-4 w-4" />
                                        Xóa
                                      </DropdownMenuItem>
                                    </>
                                  )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="reports" className="space-y-4">
            <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50 transition-colors hover:bg-muted/60">
                      <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                        Người báo cáo
                      </th>
                      <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                        Đối tượng
                      </th>
                      <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                        Lý do
                      </th>
                      <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground">
                        Trạng thái
                      </th>
                      <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">
                        Ngày tạo
                      </th>
                      <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">
                        Hành động
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {reportsLoading ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="h-24 text-center text-muted-foreground"
                        >
                          Đang tải báo cáo...
                        </td>
                      </tr>
                    ) : reports.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="h-24 text-center text-muted-foreground"
                        >
                          Không có báo cáo nào.
                        </td>
                      </tr>
                    ) : (
                      reports.map((report) => (
                        <tr
                          key={report._id}
                          className="transition-colors hover:bg-muted/30"
                        >
                          <td className="p-4 align-middle">
                            <div className="flex items-center gap-2">
                              <Avatar className="h-6 w-6">
                                <AvatarImage
                                  src={
                                    report.reporterId?.avatarUrl || undefined
                                  }
                                />
                                <AvatarFallback>U</AvatarFallback>
                              </Avatar>
                              <span>
                                {report.reporterId?.displayName || "N/A"}
                              </span>
                            </div>
                          </td>
                          <td className="p-4 align-middle capitalize">
                            {report.targetType === "user"
                              ? "Tài khoản"
                              : report.targetType === "message"
                                ? "Tin nhắn"
                                : "Nhóm"}
                            <span className="text-xs text-muted-foreground block truncate max-w-[150px]">
                              {report.targetDetails?.displayName ||
                                report.targetDetails?.content ||
                                report.targetDetails?.group?.name ||
                                `ID: ${report.targetId}`}
                            </span>
                          </td>
                          <td className="p-4 align-middle">
                            <div className="font-medium capitalize">
                              {report.reason}
                            </div>
                            {report.description && (
                              <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                                {report.description}
                              </p>
                            )}
                          </td>
                          <td className="p-4 align-middle text-center">
                            <Badge
                              variant={
                                report.status === "RESOLVED"
                                  ? "secondary"
                                  : report.status === "PENDING"
                                    ? "destructive"
                                    : "outline"
                              }
                            >
                              {report.status === "PENDING"
                                ? "Chờ xử lý"
                                : report.status === "REVIEWED"
                                  ? "Đang xem xét"
                                  : "Đã giải quyết"}
                            </Badge>
                          </td>
                          <td className="p-4 align-middle text-right text-xs text-muted-foreground">
                            {new Date(report.createdAt).toLocaleString("vi-VN")}
                          </td>
                          <td className="p-4 align-middle text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openReportDetails(report)}
                            >
                              <Eye className="mr-2 h-3 w-3" />
                              Chi tiết
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="logs" className="space-y-4">
            <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50 transition-colors hover:bg-muted/60">
                      <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                        Admin
                      </th>
                      <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                        Hành động
                      </th>
                      <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                        Chi tiết
                      </th>
                      <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">
                        Thời gian
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {logsLoading ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="h-24 text-center text-muted-foreground"
                        >
                          Đang tải nhật ký...
                        </td>
                      </tr>
                    ) : logs.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="h-24 text-center text-muted-foreground"
                        >
                          Chưa có nhật ký hoạt động.
                        </td>
                      </tr>
                    ) : (
                      logs.map((log) => (
                        <tr
                          key={log._id}
                          className="transition-colors hover:bg-muted/30"
                        >
                          <td className="p-4 align-middle">
                            <div className="flex items-center gap-2">
                              <Avatar className="h-6 w-6">
                                <AvatarImage
                                  src={log.adminId?.avatarUrl || undefined}
                                />
                                <AvatarFallback>A</AvatarFallback>
                              </Avatar>
                              <span>{log.adminId?.displayName || "Admin"}</span>
                            </div>
                          </td>
                          <td className="p-4 align-middle font-mono text-xs">
                            <Badge variant="outline">{log.action}</Badge>
                          </td>
                          <td className="p-4 align-middle text-xs text-muted-foreground">
                            <div className="flex flex-wrap items-center gap-3">
                              <span>Target: {log.targetId}</span>
                              {log.reportId && (
                                <span>Report: {log.reportId._id}</span>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedLog(log)}
                              >
                                <Eye className="mr-2 size-3" />
                                Chi tiết
                              </Button>
                            </div>
                          </td>
                          <td className="p-4 align-middle text-right text-xs text-muted-foreground">
                            {new Date(log.createdAt).toLocaleString("vi-VN")}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog
        open={roleChangeTarget !== null}
        onOpenChange={(open) => {
          if (!open && !roleUpdating) setRoleChangeTarget(null);
        }}
      >
        {roleChangeTarget && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Xác nhận thay đổi vai trò</DialogTitle>
              <DialogDescription>
                Bạn có chắc muốn đổi vai trò của{" "}
                <span className="font-medium text-foreground">
                  {roleChangeTarget.displayName || roleChangeTarget.username}
                </span>{" "}
                từ{" "}
                <span className="font-medium text-foreground">
                  {roleChangeTarget.role === "admin" ? "Quản trị viên" : "Người dùng"}
                </span>{" "}
                thành{" "}
                <span className="font-medium text-foreground">
                  {roleChangeTarget.role === "admin" ? "Người dùng" : "Quản trị viên"}
                </span>
                ?
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={roleUpdating}
                onClick={() => setRoleChangeTarget(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                disabled={roleUpdating}
                onClick={() => void confirmRoleChange()}
              >
                {roleUpdating ? "Đang cập nhật..." : "Xác nhận"}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      <Dialog
        open={selectedReport !== null}
        onOpenChange={(open) => {
          if (!open && !reportUpdating) setSelectedReport(null);
        }}
      >
        {selectedReport && (
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldAlert className="size-5 text-destructive" />
                Chi tiết báo cáo
              </DialogTitle>
              <DialogDescription>
                Xem nội dung được báo cáo và cập nhật trạng thái xử lý.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-4">
                <div>
                  <p className="text-sm text-muted-foreground">Trạng thái</p>
                  <Badge
                    className="mt-1"
                    variant={
                      selectedReport.status === "RESOLVED"
                        ? "secondary"
                        : selectedReport.status === "PENDING"
                          ? "destructive"
                          : "outline"
                    }
                  >
                    {selectedReport.status === "PENDING"
                      ? "Chờ xử lý"
                      : selectedReport.status === "REVIEWED"
                        ? "Đang xem xét"
                        : "Đã giải quyết"}
                  </Badge>
                </div>
                <div className="text-sm text-muted-foreground">
                  <Clock3 className="mr-1 inline size-4" />
                  {new Date(selectedReport.createdAt).toLocaleString("vi-VN")}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-sm font-medium">Người báo cáo</p>
                  <p className="text-sm text-muted-foreground">
                    {selectedReport.reporterId?.displayName || "Không xác định"}
                  </p>
                  {selectedReport.reporterId?.email && (
                    <p className="text-xs text-muted-foreground">
                      {selectedReport.reporterId.email}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Lý do</p>
                  <p className="text-sm capitalize text-muted-foreground">
                    {selectedReport.reason}
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-lg border p-4">
                <p className="text-sm font-semibold">
                  Đối tượng được báo cáo ·{" "}
                  {selectedReport.targetType === "user"
                    ? "Tài khoản"
                    : selectedReport.targetType === "message"
                      ? "Tin nhắn"
                      : "Nhóm"}
                </p>
                {selectedReport.targetType === "user" &&
                  selectedReport.targetDetails && (
                    <div className="text-sm text-muted-foreground">
                      <p>
                        {selectedReport.targetDetails.displayName}{" "}
                        {selectedReport.targetDetails.username &&
                          `(@${selectedReport.targetDetails.username})`}
                      </p>
                      <p>
                        Vai trò: {selectedReport.targetDetails.role || "user"} ·
                        Trạng thái:{" "}
                        {selectedReport.targetDetails.isBanned
                          ? "Đã khóa"
                          : "Đang hoạt động"}
                      </p>
                    </div>
                  )}
                {selectedReport.targetType === "message" &&
                  selectedReport.targetDetails && (
                    <div className="space-y-2 text-sm text-muted-foreground">
                      <p>
                        Người gửi:{" "}
                        {selectedReport.targetDetails.senderId?.displayName ||
                          "Không xác định"}
                        {selectedReport.targetDetails.senderId?.username &&
                          ` (@${selectedReport.targetDetails.senderId.username})`}
                      </p>
                      <p>
                        Hội thoại:{" "}
                        {selectedReport.targetDetails.conversationId?.group
                          ?.name ||
                          (selectedReport.targetDetails.conversationId?.type ===
                          "direct"
                            ? "Trò chuyện cá nhân"
                            : "Nhóm")}
                      </p>
                      <div className="whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-foreground">
                        {selectedReport.targetDetails.content ||
                          (selectedReport.targetDetails.imgUrl
                            ? "Tin nhắn có hình ảnh"
                            : "Tin nhắn không còn nội dung")}
                      </div>
                      {selectedReport.targetDetails.imgUrl && (
                        <img
                          src={selectedReport.targetDetails.imgUrl}
                          alt="Hình ảnh trong tin nhắn bị báo cáo"
                          className="max-h-64 max-w-full rounded-md border object-contain"
                        />
                      )}
                    </div>
                  )}
                {selectedReport.targetType === "group" &&
                  selectedReport.targetDetails && (
                    <div className="space-y-2 text-sm text-muted-foreground">
                      <p>
                        Tên nhóm:{" "}
                        {selectedReport.targetDetails.group?.name ||
                          "Nhóm không tên"}
                      </p>
                      <p>
                        Thành viên (
                        {selectedReport.targetDetails.participants?.length ||
                          0}
                        ):
                      </p>
                      <ul className="list-inside list-disc">
                        {selectedReport.targetDetails.participants?.map(
                          (participant, index) => {
                            if (!participant.userId) return null;
                            return (
                              <li
                                key={participant.userId._id || index}
                              >
                                {participant.userId.displayName} (
                                @{participant.userId.username})
                              </li>
                            );
                          },
                        )}
                      </ul>
                    </div>
                  )}
                {!selectedReport.targetDetails && (
                  <p className="text-sm text-muted-foreground">
                    Đối tượng không còn tồn tại hoặc không thể tải chi tiết.
                    ID: {selectedReport.targetId}
                  </p>
                )}
              </div>

              {selectedReport.description && (
                <div className="space-y-2">
                  <Label htmlFor="report-description">Mô tả từ người báo cáo</Label>
                  <div
                    id="report-description"
                    className="whitespace-pre-wrap break-words rounded-md border bg-muted/30 p-3 text-sm"
                  >
                    {selectedReport.description}
                  </div>
                </div>
              )}

              {selectedReport.chatContext &&
                selectedReport.chatContext.length > 0 && (
                  <div className="space-y-3 rounded-lg border p-4">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="size-4 text-primary" />
                      <p className="text-sm font-semibold">
                        Đoạn chat liên quan
                      </p>
                    </div>
                    {selectedReport.chatContext.map((context) => (
                      <div key={context.conversationId} className="space-y-2">
                        <p className="text-xs text-muted-foreground">
                          {context.type === "group"
                            ? `Nhóm: ${context.name || "Không tên"}`
                            : "Cuộc trò chuyện trực tiếp"}
                        </p>
                        {context.messages.length === 0 ? (
                          <p className="rounded-md bg-muted/30 p-3 text-sm text-muted-foreground">
                            Không có tin nhắn trong hội thoại.
                          </p>
                        ) : (
                          <div className="max-h-72 space-y-2 overflow-y-auto rounded-md border bg-muted/20 p-3">
                            {context.messages.map((chatMessage) => {
                              const senderId = chatMessage.senderId?._id;
                              const isReporter =
                                senderId === selectedReport.reporterId?._id;
                              const isReportedTarget =
                                selectedReport.targetType === "message"
                                  ? chatMessage._id === selectedReport.targetId
                                  : selectedReport.targetType === "user"
                                    ? senderId === selectedReport.targetId
                                    : false;
                              return (
                                <div
                                  key={chatMessage._id}
                                  className={`flex ${
                                    isReporter
                                      ? "justify-start"
                                      : "justify-end"
                                  }`}
                                >
                                  <div
                                    className={`max-w-[82%] rounded-lg px-3 py-2 text-sm ${
                                      isReportedTarget
                                        ? "border border-destructive/50 bg-destructive/10"
                                        : isReporter
                                          ? "bg-background border"
                                          : "bg-primary/10"
                                    }`}
                                  >
                                    <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                                      {chatMessage.senderId?.displayName ||
                                        "Người dùng"}
                                      {isReportedTarget && (
                                        <span className="ml-1 text-destructive">
                                          · Nội dung được báo cáo
                                        </span>
                                      )}
                                    </p>
                                    {chatMessage.imgUrl && (
                                      <img
                                        src={chatMessage.imgUrl}
                                        alt="Hình ảnh trong đoạn chat"
                                        className="mb-2 max-h-48 max-w-full rounded-md border object-contain"
                                      />
                                    )}
                                    {chatMessage.content && (
                                      <p className="whitespace-pre-wrap break-words">
                                        {chatMessage.content}
                                      </p>
                                    )}
                                    <p className="mt-1 text-right text-[10px] text-muted-foreground">
                                      {new Date(
                                        chatMessage.createdAt,
                                      ).toLocaleString("vi-VN")}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

              {selectedReport.resolutionNote && (
                <div className="space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <FileText className="size-4" />
                    Ghi chú xử lý đã lưu
                  </p>
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {selectedReport.resolutionNote}
                  </p>
                  {selectedReport.reviewedBy && (
                    <p className="text-xs text-muted-foreground">
                      Xem xét bởi {selectedReport.reviewedBy.displayName}
                    </p>
                  )}
                  {selectedReport.resolvedBy && (
                    <p className="text-xs text-muted-foreground">
                      Giải quyết bởi {selectedReport.resolvedBy.displayName}
                    </p>
                  )}
                </div>
              )}

              {selectedReport.status !== "RESOLVED" && (
                <div className="space-y-2">
                  <Label htmlFor="report-action-note">
                    Ghi chú xử lý (bắt buộc để giải quyết)
                  </Label>
                  <Textarea
                    id="report-action-note"
                    maxLength={500}
                    placeholder="Ghi lại kết quả kiểm tra hoặc hành động đã thực hiện..."
                    value={reportActionNote}
                    onChange={(event) => setReportActionNote(event.target.value)}
                  />
                  <p className="text-right text-xs text-muted-foreground">
                    {reportActionNote.length}/500
                  </p>
                </div>
              )}
            </div>

            <DialogFooter>
              {selectedReport.status === "PENDING" && (
                <Button
                  variant="outline"
                  onClick={() => void handleReportStatusChange("REVIEWED")}
                  disabled={reportUpdating}
                >
                  <Eye className="size-4" />
                  Đang xem xét
                </Button>
              )}
              {selectedReport.status !== "RESOLVED" && (
                <Button
                  onClick={() => void handleReportStatusChange("RESOLVED")}
                  disabled={reportUpdating || !reportActionNote.trim()}
                >
                  <CheckCheck className="size-4" />
                  {reportUpdating ? "Đang lưu..." : "Đánh dấu đã giải quyết"}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
      <Dialog
        open={selectedLog !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedLog(null);
        }}
      >
        {selectedLog && (
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Chi tiết nhật ký hoạt động</DialogTitle>
              <DialogDescription>
                Thông tin đầy đủ về hành động được ghi nhận.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-1">
                <p className="text-sm font-medium">Admin thực hiện</p>
                <p className="text-sm text-muted-foreground">
                  {selectedLog.adminId?.displayName || "Admin không còn tồn tại"}
                  {selectedLog.adminId?.email &&
                    ` · ${selectedLog.adminId.email}`}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">Hành động</p>
                <Badge variant="outline">{selectedLog.action}</Badge>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">Đối tượng</p>
                {selectedLog.reportId ? (
                  <>
                    <p className="text-sm text-muted-foreground">
                      Báo cáo {selectedLog.reportId._id} ·{" "}
                      {selectedLog.reportId.targetType}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Lý do: {selectedLog.reportId.reason} · Trạng thái:{" "}
                      {selectedLog.reportId.status}
                    </p>
                    {selectedLog.reportId.reporterId && (
                      <p className="text-sm text-muted-foreground">
                        Người báo cáo:{" "}
                        {selectedLog.reportId.reporterId.displayName}
                      </p>
                    )}
                    {selectedLog.reportId.targetDetails?.displayName && (
                      <p className="text-sm text-muted-foreground">
                        Tài khoản:{" "}
                        {selectedLog.reportId.targetDetails.displayName}
                        {selectedLog.reportId.targetDetails.username &&
                          ` (@${selectedLog.reportId.targetDetails.username})`}
                      </p>
                    )}
                    {selectedLog.reportId.targetDetails?.group?.name && (
                      <p className="text-sm text-muted-foreground">
                        Nhóm: {selectedLog.reportId.targetDetails.group.name}
                      </p>
                    )}
                    {selectedLog.reportId.targetDetails?.content && (
                      <p className="whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-sm">
                        {selectedLog.reportId.targetDetails.content}
                      </p>
                    )}
                    {selectedLog.reportId.description && (
                      <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                        Mô tả báo cáo: {selectedLog.reportId.description}
                      </p>
                    )}
                    {selectedLog.reportId.resolutionNote && (
                      <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                        Ghi chú xử lý: {selectedLog.reportId.resolutionNote}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-sm text-muted-foreground">
                      {selectedLog.targetDetails?.displayName ||
                        "Đối tượng không còn tồn tại"}
                      {selectedLog.targetDetails?.username &&
                        ` (@${selectedLog.targetDetails.username})`}
                    </p>
                    {selectedLog.targetDetails && (
                      <p className="text-sm text-muted-foreground">
                        Vai trò: {selectedLog.targetDetails.role || "user"} ·
                        Trạng thái:{" "}
                        {selectedLog.targetDetails.isBanned
                          ? "Đã khóa"
                          : "Đang hoạt động"}
                      </p>
                    )}
                  </>
                )}
                <p className="break-all text-xs text-muted-foreground">
                  ID đối tượng: {selectedLog.targetId}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">Thời gian</p>
                <p className="text-sm text-muted-foreground">
                  {new Date(selectedLog.createdAt).toLocaleString("vi-VN")}
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSelectedLog(null)}>
                Đóng
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
