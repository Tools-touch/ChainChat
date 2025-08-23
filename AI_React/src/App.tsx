import SidebarToggleButton from "@/components/SidebarToggleButton.tsx";
import {useSystemStore} from "@/stores/systemStore.ts";
import {useUIStore} from "@/stores/uiStore.ts";
import {useEffect} from "react";
import TopBar from "./components/TopBar";
import Chat from "./components/Chat";
import Sidebar from "./components/Sidebar"; // 如果有聊天列表

export default function App() {

    const { sidebarOpen } = useUIStore();
    const { theme } = useSystemStore(); // 获取当前主题
    useEffect(() => {
        // 根据当前主题状态切换 dark 类
        if (theme === "dark") {
            document.documentElement.classList.add("dark");
        } else {
            document.documentElement.classList.remove("dark");
        }
    }, [theme]);
    return (
        <div className="h-screen flex bg-gray-50">
            {/* 左侧：聊天列表 */}
            {/* 侧边栏 */}
            {sidebarOpen && <Sidebar />}

            {/* 右侧：主内容 */}
            <div className="flex flex-col flex-1">
                {/* 顶部栏 */}
                <TopBar />

                {/* Chat 占满剩余高度 */}
                <div className="flex-1 overflow-hidden">
                    <Chat />
                </div>
            </div>
            <SidebarToggleButton />
        </div>
    );
}
