import {useChatStore} from "@/stores/chatStore.ts";
import {hiddenMiddle} from "@/utils/addressUtils.ts";
import { useState } from "react"
import { useConnect, useDisconnect, useAccount } from "wagmi"
import { sepolia } from "wagmi/chains"

export default function WalletBar() {
    const { connect, connectors, status, error } = useConnect()
    const { disconnect } = useDisconnect()
    const { address, isConnected } = useAccount()
    const [open, setOpen] = useState(false)
    const [selecting, setSelecting] = useState<string | null>(null)
    const { clear } = useChatStore();

    const onConnect = (connector: any) => {
        setSelecting(connector.uid ?? connector.id)
        setOpen(false)
        connect({ connector, chainId: sepolia.id })
    }
    const onDisconnect = () => {
        disconnect();
        clear()
    }
    return (
        <div className="relative flex justify-between items-center p-4 bg-white shadow">
            <h1 className="text-xl font-bold">ChainChat</h1>

            {isConnected ? (
                <div className="flex gap-2 items-center">
                    <span className="text-sm">{hiddenMiddle((address as string))}</span>
                    <button
                        className="px-3 py-1 bg-gray-200 rounded"
                        onClick={() => onDisconnect()}
                    >
                        Disconnect
                    </button>
                </div>
            ) : (
                <div className="relative">
                    <button
                        className="px-3 py-1 bg-indigo-600 text-white rounded"
                        onClick={() => setOpen((v) => !v)}
                    >
                        {(status as string) === "connecting" ? "连接中…" : "连接钱包"}
                    </button>

                    {open && (
                        <div className="absolute right-0 mt-2 w-56 bg-white border rounded shadow-lg p-2 z-50">
                            {connectors.length === 0 && (
                                <div className="text-sm text-gray-500 px-2 py-1">
                                    未发现可用钱包
                                </div>
                            )}

                            {connectors.map((c) => (
                                <button
                                    key={(c as any).uid ?? c.id}
                                    onClick={() => onConnect(c)}
                                    // disabled={!c.ready || isPending}
                                    className="w-full text-left px-3 py-2 rounded hover:bg-gray-100 disabled:opacity-50"
                                >
                                    {c.name==="Injected"?"默认":c.name}
                                    {selecting === ((c as any).uid ?? c.id) && (status as string) === "connecting" ? " · 连接中" : ""}
                                </button>
                            ))}
                        </div>
                    )}

                    {error && (
                        <div className="mt-2 text-sm text-red-600">
                            {error && <div>{error.message}</div>}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
