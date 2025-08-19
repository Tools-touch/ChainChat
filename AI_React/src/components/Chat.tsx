import MarkdownViewer from "@/components/MarkdownViewer.tsx";
import { useState } from "react";
import { useChatStore } from "../stores/chatStore";
import { useAccount } from "wagmi";
import { API } from "@/api";

export default function Chat() {
    const { messages, addMessage, clear } = useChatStore();
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const { address } = useAccount();

    async function sendMessage() {
        if (!input.trim() || !address) return;
        addMessage("user", input);
        setInput("");
        setLoading(true);

        try {
            const res = await API.chatSend(address, {
                model: "deepseek-chat",
                messages: [{ role: "user", content: input }],
                max_tokens: 512,
            });
            console.log(res)
            addMessage("assistant", res.data.data.choices[0].message.content || "(无内容)");
        } catch (e: any) {

            addMessage("assistant", `调用失败: ${e}`);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="flex-1 flex flex-col">
            {/* 消息区 */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {messages.map((m) => (
                    <div
                        key={m.id}
                        className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                        <div
                            className={`px-3 py-2 rounded-2xl max-w-[70%] ${
                                m.role === "user" ? "bg-indigo-500 text-white" : "bg-gray-200 text-gray-800"
                            }`}
                        >
                            <MarkdownViewer source={m.content} />

                        </div>
                    </div>
                ))}
            </div>

            {/* 输入区 */}
            <div className="p-4 flex gap-2 border-t bg-white">
        <textarea
            className="flex-1 border rounded px-2 py-1"
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入消息…"
        />
                <button
                    onClick={sendMessage}
                    disabled={!address || loading}
                    className="px-4 py-2 bg-indigo-600 text-white rounded"
                >
                    {loading ? "发送中…" : "发送"}
                </button>
                <button onClick={clear} className="px-3 py-2 bg-gray-200 rounded">
                    清空
                </button>
            </div>
        </div>
    );
}
