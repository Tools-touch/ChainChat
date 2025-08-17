// chain.js
import { ethers } from 'ethers'
//import abi from './StakePass.abi.json' assert { type: 'json' }
import abi from './StakePass.abi.json' with { type: 'json' }
const provider = new ethers.JsonRpcProvider(process.env.RPC)
const contract = new ethers.Contract(process.env.CONTRACT, abi, provider)

/** 读取链上资格（余额 >= minEth 即 true） */
export async function isActive(address) {
  if (!address || address.length !== 42) return false
  try {
    return await contract.isActive(address)
  } catch (e) {
    console.error('[isActive error]', e?.message || e)
    return false
  }
}
