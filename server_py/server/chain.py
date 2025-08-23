# chain.py
import os
import json
import re
import requests

# 优先使用 web3 的 ABI 调用；不可用时再走原始 eth_call
_USE_WEB3 = True
try:
    from web3 import Web3
except Exception:
    _USE_WEB3 = False


def _clean_addr(addr: str) -> str:
    if not isinstance(addr, str):
        return ""
    addr = addr.strip()
    if not re.fullmatch(r"0x[0-9a-fA-F]{40}", addr or ""):
        return ""
    return addr


def _is_active_via_web3(rpc: str, contract_addr: str, address: str) -> bool:
    w3 = Web3(Web3.HTTPProvider(rpc, request_kwargs={"timeout": 30}))
    # checksum 地址（等价于 ethers 的处理）
    caddr = Web3.to_checksum_address(contract_addr)
    aaddr = Web3.to_checksum_address(address)

    # 读取同目录 ABI（与 Node 版一致）
    abi_path = os.path.join(os.path.dirname(__file__), "StakePass.abi.json")
    with open(abi_path, "r", encoding="utf-8") as f:
        abi = json.load(f)

    contract = w3.eth.contract(address=caddr, abi=abi)
    try:
        return bool(contract.functions.isActive(aaddr).call())
    except Exception as e:
        print("[isActive web3 error]", e)
        return False


# 原始 eth_call 作为兜底（尽量不走它）
def _keccak_selector(signature: str) -> str:
    try:
        import sha3  # pysha3
        return sha3.keccak_256(signature.encode()).digest()[:4].hex()
    except Exception:
        # isActive(address) 的选择器常量
        return "3c610c22"


def _is_active_via_eth_call(rpc: str, contract_addr: str, address: str) -> bool:
    selector = _keccak_selector("isActive(address)")
    # address 是静态类型，20 字节，左填充到 32 字节
    data = "0x" + selector + address[2:].rjust(64, "0")

    try:
        r = requests.post(
            rpc,
            json={
                "jsonrpc": "2.0",
                "method": "eth_call",
                "params": [{"to": contract_addr, "data": data}, "latest"],
                "id": 1,
            },
            timeout=30,
        )
        r.raise_for_status()
        result = r.json().get("result")
        # 部分节点在异常/找不到函数时可能返回 "0x" 或空，这里统一按 False
        if not isinstance(result, str) or not result.startswith("0x") or len(result) < 3:
            return False
        # bool 编码为 32 字节，非零即 True
        return int(result, 16) != 0
    except Exception as e:
        print("[isActive eth_call error]", getattr(e, "response", None) or e)
        return False


def isActive(address: str) -> bool:
    address = _clean_addr(address)
    rpc = os.getenv("RPC") or ""
    contract_addr = _clean_addr(os.getenv("CONTRACT", ""))

    if not address or not rpc or not contract_addr:
        return False

    # DEBUG：需要时打印原始调用信息
    if os.getenv("DEBUG_CHAIN") == "1":
        print("[DEBUG_CHAIN] rpc:", rpc)
        print("[DEBUG_CHAIN] contract:", contract_addr)
        print("[DEBUG_CHAIN] address:", address)

    if _USE_WEB3:
        ok = _is_active_via_web3(rpc, contract_addr, address)
        if ok:
            return True
        # web3 路径失败时尝试一次 eth_call 兜底
        return _is_active_via_eth_call(rpc, contract_addr, address)
    else:
        return _is_active_via_eth_call(rpc, contract_addr, address)
