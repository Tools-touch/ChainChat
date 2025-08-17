// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/**
 * @title StakePassFixed
 * @notice 押金式解锁（固定面额版）：
 *         - 用户每次 stake() 必须附带且仅能附带 0.01 ETH
 *         - 用户每次 unstake() 仅能取回 0.01 ETH（前提是账户已质押余额 >= 0.01）
 *         - 是否解锁（isActive）以余额是否 >= 0.01 ETH 判定
 *         - 不设置冷却期、不计收益、不接喂价，适合做 MVP / Demo
 *
 * @dev 安全说明（简化版）：
 *      - 采用 Checks-Effects-Interactions 顺序：先改账本再转账，避免常见可重入路径
 *      - 未引入外部依赖（如 OZ），以减少环境要求
 *      - 若将来上生产，建议增加：Pausable、ReentrancyGuard、事件索引、紧急开关等
 */
contract StakePassFixed {
    /// @notice 固定的质押/赎回面额：0.01 ETH
    uint256 public constant UNIT = 0.01 ether;

    /// @notice 每个地址的质押余额
    mapping(address => uint256) private _stakes;

    /// @notice 合约内总质押量（可选，便于监控）
    uint256 public totalStaked;

    /// @notice 质押事件
    event Staked(address indexed user, uint256 amount);
    /// @notice 赎回事件
    event Unstaked(address indexed user, uint256 amount);

    /**
     * @notice 质押固定 0.01 ETH
     * @dev 需在 Remix/前端的 Value 里填写 0.01（单位选择 ether）
     */
    function stake() external payable {
        require(msg.value == UNIT, "EXPECT_0.01_ETH");
        _stakes[msg.sender] += UNIT;
        totalStaked += UNIT;
        emit Staked(msg.sender, UNIT);
    }

    /**
     * @notice 赎回固定 0.01 ETH（需余额 >= 0.01 ETH）
     * @dev Checks-Effects-Interactions：先减余额再转账
     */
    function unstake() external {
        uint256 bal = _stakes[msg.sender];
        require(bal >= UNIT, "INSUFFICIENT_STAKE");

        // Effects
        _stakes[msg.sender] = bal - UNIT;
        totalStaked -= UNIT;

        // Interaction
        (bool ok, ) = msg.sender.call{value: UNIT}("");
        require(ok, "ETH_SEND_FAIL");

        emit Unstaked(msg.sender, UNIT);
    }

    /**
     * @notice 查询某地址是否已解锁（余额 >= 0.01 ETH）
     */
    function isActive(address user) external view returns (bool) {
        return _stakes[user] >= UNIT;
    }

    /**
     * @notice 查询某地址的质押余额（单位：wei）
     */
    function balanceOf(address user) external view returns (uint256) {
        return _stakes[user];
    }

    /**
     * @notice 返回固定面额（0.01 ETH，单位：wei）
     */
    function unit() external pure returns (uint256) {
        return UNIT;
    }
}
