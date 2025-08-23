import { useMemo, useState } from 'react'
import {
    useAccount,
    useConnect,
    useDisconnect,
    usePublicClient,
    useReadContract,
    useWriteContract,
} from 'wagmi'
import { sepolia } from 'wagmi/chains'
import { injected } from 'wagmi/connectors'
import abi from './abi/StakePass.json'
import axios from 'axios'
import { parseEther } from 'viem'
import './index.css'

const CONTRACT = import.meta.env.VITE_CONTRACT as `0x${string}`
const BACKEND = import.meta.env.VITE_SERVER as string
const FIXED_ETH = '0.01' // 固定 0.01 ETH

export default function App() {
    /** 钱包 */
    const { connect, connectors, status: connectStatus } = useConnect()
    const { disconnect } = useDisconnect()
    const { address, chainId, isConnected } = useAccount()
    const publicClient = usePublicClient()

    /** 链上是否 Active（≥ 0.01 ETH） */
    const { data: active, refetch: refetchActive } = useReadContract({
        abi,
        address: CONTRACT,
        functionName: 'isActive',
        args: [address ?? '0x0000000000000000000000000000000000000000'],
        query: {
            enabled: !!address,
            // 轻量轮询，防止极少数情况下事件漏触发
            refetchInterval: 4000,
        },
    })

    /** 写合约 */
    const { writeContractAsync, isPending } = useWriteContract()

    /** UI 状态 */
    const [prompt, setPrompt] = useState('')
    const [reply, setReply] = useState('')
    const [loadingChat, setLoadingChat] = useState(false)
    const [statusInfo, setStatusInfo] = useState<any>(null)

    /** 连接钱包（Injected + 指定 Sepolia） */
    const onConnect = () => {
        const ic = connectors.find((c) => c.id === injected().id) || connectors[0]
        connect({ connector: ic, chainId: sepolia.id })
    }

    /** 固定 0.01 ETH 质押：发送 -> 等待确认 -> 刷新 active + 用量 */
    async function doStakeFixed() {
        const hash = await writeContractAsync({
            abi,
            address: CONTRACT,
            functionName: 'stake',
            value: parseEther(FIXED_ETH),
        })
        await publicClient!.waitForTransactionReceipt({ hash })
        await refetchActive()
        await refreshStatus()
    }

    /** 固定 0.01 ETH 赎回（无参）：发送 -> 等待确认 -> 刷新 active + 用量 */
    async function doUnstakeFixed() {
        const hash = await writeContractAsync({
            abi,
            address: CONTRACT,
            functionName: 'unstake',
        })
        await publicClient!.waitForTransactionReceipt({ hash })
        await refetchActive()
        await refreshStatus()
    }

    /** 拉取后端 /access/status */
    async function refreshStatus() {
        if (!address) return
        try {
            const r = await axios.get(`${BACKEND}/access/status`, { params: { address } })
            setStatusInfo(r.data)
        } catch (e) {
            // 静默失败即可，避免打断主流程
            // console.error(e)
        }
    }

    /** 调用后端 /chat */
    async function chat() {
        if (!address) return
        setLoadingChat(true)
        setReply('')
        try {
            const r = await axios.post(
                `${BACKEND}/chat`,
                {
                    model: 'deepseek-chat',
                    messages: [{ role: 'user', content: prompt }],
                    max_tokens: 512,
                },
                { headers: { 'x-address': address } },
            )
            setReply(r?.data?.data?.choices?.[0]?.message?.content || '(no content)')
        } catch (e: any) {
            setReply(`调用失败：${e?.response?.data?.msg || e.message}`)
        } finally {
            setLoadingChat(false)
            refreshStatus()
        }
    }

    const chainOk = useMemo(() => !isConnected || chainId === sepolia.id, [isConnected, chainId])

    return (
        <div className="app">
            {/* 顶栏 */}
            <div className="topbar">
                <div className="brand">
                    <h1>ChainChat</h1>
                    <span className="badge">Sepolia</span>
                </div>

                <div className="row">
                    {isConnected ? (
                        <>
                            <div className="wallet">👛 {address}</div>
                            <button className="btn secondary" onClick={() => disconnect()}>
                                Disconnect
                            </button>
                        </>
                    ) : (
                        <button className="btn" onClick={onConnect} disabled={(connectStatus as string) === 'connecting'}>
                            {(connectStatus as string) === 'connecting' ? 'Connecting…' : 'Connect Wallet'}
                        </button>
                    )}
                </div>
            </div>

            {/* 状态 & 固定 0.01 操作 */}
            <div className="card" style={{ marginBottom: 16 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                    <div className="row">
                        <strong>网络：</strong>
                        <span className={`pill ${chainOk ? 'ok' : 'no'}`}>
              {chainOk ? 'Sepolia ✅' : `Wrong network (${chainId}) ❌`}
            </span>
                    </div>
                    <div className="row">
                        <strong>状态：</strong>
                        <span className={`pill ${active ? 'ok' : 'no'}`}>
              {active ? 'Active' : 'Inactive'}
            </span>
                    </div>
                </div>

                <div className="hr" />

                <div className="row" style={{ gap: 12 }}>
                    <button
                        className="btn"
                        onClick={doStakeFixed}
                        disabled={!isConnected || !chainOk || isPending}
                        title="stake 0.01 ETH"
                    >
                        Stake 0.01 ETH
                    </button>

                    <button
                        className="btn secondary"
                        onClick={doUnstakeFixed}
                        disabled={!isConnected || !chainOk || isPending}
                        title="unstake 0.01 ETH"
                    >
                        Unstake 0.01 ETH
                    </button>

                    <button className="btn ghost" onClick={refreshStatus}>
                        刷新用量
                    </button>
                    <span className="helper">
            {statusInfo
                ? `今日已用字符：${statusInfo.used ?? 0} / 上限 ${statusInfo.daily_limit ?? 0}`
                : '（点击刷新以查看当日用量）'}
          </span>
                </div>
            </div>

            {/* Chat */}
            <div className="card">
                <div className="helper" style={{ marginBottom: 8 }}>
                    只有在 <b>Active</b> 状态下才可发送消息
                </div>
                <textarea
                    className="textarea"
                    rows={6}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="输入你的问题…"
                />
                <div className="row" style={{ marginTop: 10 }}>
                    <button className="btn" onClick={chat} disabled={!isConnected || !active || loadingChat || !chainOk}>
                        {loadingChat ? 'Sending…' : '发送'}
                    </button>
                    <button className="btn secondary" onClick={() => { setPrompt(''); setReply('') }}>
                        清空
                    </button>
                </div>

                <div className="hr" />
                <div className="output">{reply || '(等待回复…)'} </div>
            </div>
        </div>
    )
}
