import {usePrefersDark} from "@/hooks/usePrefersDark.ts";
import { useUIStore } from "@/stores/uiStore.ts";
import { Plus, Edit3, ChevronLeft, Trash2 } from "lucide-react";
import { useChatStore } from "@/stores/chatStore";
import { useState } from "react";
import { Modal } from "antd";
import { useSystemStore } from "@/stores/systemStore.ts";  // 引入切换主题的方法

export default function Sidebar() {
    const { sessions, activeId, newSession, switchSession, renameSession, removeSession } = useChatStore();
    const [editingId, setEditingId] = useState<string | null>(null);
    const [tempTitle, setTempTitle] = useState("");
    const { toggleSidebar } = useUIStore();
    const { toggleTheme, theme } = useSystemStore();  // 获取切换主题的方法
    const isDark = usePrefersDark();
    console.log(isDark)
    const handleRename = (id: string) => {
        if (tempTitle.trim() !== "") {
            renameSession(id, tempTitle.trim());
        }
        setEditingId(null);
    };

    const handleDelete = (id: string) => {
        Modal.confirm({
            title: "确定要删除此会话吗？",
            content: "删除后无法恢复，请谨慎操作。",
            onOk: () => {
                // 删除会话
                removeSession(id);

                // 如果删除的是当前会话，则切换到剩余的第一个会话
                if (activeId === id) {
                    const nextSession = sessions.find((session) => session.id !== id);
                    if (nextSession) {
                        switchSession(nextSession.id);
                    }
                }
            },
        });
    };

    return (
        <div className="w-64 flex flex-col bg-gray-50 dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700">
            {/* 顶部 */}
            <div className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-gray-700">
                <h2 className="font-bold text-gray-800 dark:text-gray-100">ChainChat</h2>
                <div className="flex items-center space-x-2">
                    <button
                        onClick={toggleSidebar}
                        className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 transition"
                    >
                        <ChevronLeft size={18} className="text-gray-600 dark:text-gray-300" />
                    </button>
                    <button
                        onClick={() => newSession()}
                        className="p-1 rounded hover:bg-indigo-100 dark:hover:bg-indigo-800 transition"
                        title="新建会话"
                    >
                        <Plus size={18} className="text-indigo-600 dark:text-indigo-300" />
                    </button>
                </div>
            </div>

            {/* 会话列表 */}
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {sessions.map((s) => (
                    <div
                        key={s.id}
                        className={`group flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition
                            ${
                            activeId === s.id
                                ? "bg-indigo-500 text-white font-medium"
                                : "bg-gray-50 dark:bg-gray-800 hover:bg-indigo-100 dark:hover:bg-indigo-700 text-gray-700 dark:text-gray-300"
                        }`}
                        onClick={() => switchSession(s.id)}
                    >
                        {editingId === s.id ? (
                            <input
                                autoFocus
                                value={tempTitle}
                                onChange={(e) => setTempTitle(e.target.value)}
                                onBlur={() => handleRename(s.id)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") handleRename(s.id);
                                }}
                                className="flex-1 px-2 py-1 text-sm rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100"
                            />
                        ) : (
                            <>
                                <span className="flex-1 truncate">{s.title}</span>
                                <div className="flex items-center space-x-2">
                                    <Edit3
                                        size={14}
                                        className="ml-2 text-gray-400 dark:text-gray-500 opacity-0 group-hover:opacity-100 cursor-pointer hover:text-indigo-500"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setEditingId(s.id);
                                            setTempTitle(s.title);
                                        }}
                                    />
                                    <Trash2
                                        size={14}
                                        className="ml-2 text-gray-400 dark:text-gray-500 opacity-0 group-hover:opacity-100 cursor-pointer hover:text-red-500"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleDelete(s.id); // 使用确认框进行删除
                                        }}
                                    />
                                </div>
                            </>
                        )}
                    </div>
                ))}
            </div>

            {/* 底部：切换主题按钮 */}
            <div className="p-4 border-t border-gray-200 dark:border-gray-700 flex justify-center">
                <button
                    onClick={toggleTheme}  // 点击切换主题
                    className="px-4 py-2 rounded-lg bg-blue-100 dark:bg-blue-800 text-blue-600 dark:text-blue-200 hover:bg-blue-200 dark:hover:bg-blue-700"
                >
                    {theme === "dark" ? "切换到浅色模式" : "切换到深色模式"}
                </button>
            </div>
        </div>
    );
}
