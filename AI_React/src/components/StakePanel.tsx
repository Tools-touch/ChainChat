import { usePublicClient, useReadContract, useWriteContract, useAccount } from "wagmi";
import { parseEther } from "viem";
import abi from "../abi/StakePass.json";

const CONTRACT = import.meta.env.VITE_CONTRACT as `0x${string}`;
const FIXED_ETH = "0.01";

export default function StakePanel() {
    const { address, chainId, isConnected } = useAccount();
    const publicClient = usePublicClient();

    const { data: active, refetch } = useReadContract({
        abi,
        address: CONTRACT,
        functionName: "isActive",
        args: [address ?? "0x0000000000000000000000000000000000000000"],
        query: { enabled: !!address, refetchInterval: 4000 },
    });

    const { writeContractAsync, isPending } = useWriteContract();
    const chainOk = !isConnected || chainId === 11155111; // Sepolia

    async function doStake() {
        const hash = await writeContractAsync({
            abi,
            address: CONTRACT,
            functionName: "stake",
            value: parseEther(FIXED_ETH),
        });
        await publicClient!.waitForTransactionReceipt({ hash });
        await refetch();
    }

    async function doUnstake() {
        const hash = await writeContractAsync({
            abi,
            address: CONTRACT,
            functionName: "unstake",
        });
        await publicClient!.waitForTransactionReceipt({ hash });
        await refetch();
    }

    return (
        <div className="p-4 flex gap-4 bg-gray-100">
      <span>
        网络:{" "}
          <b className={chainOk ? "text-green-600" : "text-red-600"}>
          {chainOk ? "Sepolia ✅" : `Wrong (${chainId})`}
        </b>
      </span>
            <span>
        状态:{" "}
                <b className={active ? "text-green-600" : "text-red-600"}>
          {active ? "Active" : "Inactive"}
        </b>
      </span>
            <button
                onClick={doStake}
                disabled={!isConnected || !chainOk || isPending}
                className="px-2 py-1 bg-indigo-600 text-white rounded"
            >
                Stake 0.01 ETH
            </button>
            <button
                onClick={doUnstake}
                disabled={!isConnected || !chainOk || isPending}
                className="px-2 py-1 bg-gray-300 rounded"
            >
                Unstake
            </button>
        </div>
    );
}
