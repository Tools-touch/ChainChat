import { useConnect, useDisconnect, useAccount } from "wagmi";
import { sepolia } from "wagmi/chains";
import { injected } from "wagmi/connectors";

export default function WalletBar() {
    const { connect, connectors, status } = useConnect();
    const { disconnect } = useDisconnect();
    const { address, isConnected } = useAccount();

    const onConnect = () => {
        const ic = connectors.find((c) => c.id === injected().id) || connectors[0];
        connect({ connector: ic, chainId: sepolia.id });
    };

    return (
        <div className="flex justify-between items-center p-4 bg-white shadow">
            <h1 className="text-xl font-bold">ChainChat</h1>
            {isConnected ? (
                <div className="flex gap-2 items-center">
                    <span className="text-sm">{address}</span>
                    <button
                        className="px-3 py-1 bg-gray-200 rounded"
                        onClick={() => disconnect()}
                    >
                        Disconnect
                    </button>
                </div>
            ) : (
                <button
                    className="px-3 py-1 bg-indigo-600 text-white rounded"
                    onClick={onConnect}
                >
                    {status === "connecting" ? "连接中…" : "连接钱包"}
                </button>
            )}
        </div>
    );
}
