const { expect } = require('chai')
const { ethers } = require('hardhat')

/**
 * Demo 版单测（不做高级安全场景）：
 * - 构造参数：minEth=0.01, cooldown=0
 * - isActive 判定
 * - 多次 stake 叠加
 * - 部分赎回仍达标/赎回到阈值下
 * - 事件断言（Staked / Unstaked）
 * - 基本异常：0 值质押、0 值赎回、余额不足
 * - owner 配置（setMinEth / setCooldown）
 * - firstStakeAt 仅首次设置
 */

describe('StakePass (demo)', function () {
  const MIN_ETH = ethers.parseEther('0.01')
  const ZERO = 0n

  async function deploy(minEth = MIN_ETH, cooldown = 0n) {
    const [owner, user, other] = await ethers.getSigners()
    const F = await ethers.getContractFactory('StakePass')
    const sp = await F.deploy(minEth, cooldown)
    await sp.waitForDeployment()
    return { sp, owner, user, other }
  }

  it('constructor sets params', async () => {
    const { sp } = await deploy()
    expect(await sp.minEth()).to.equal(MIN_ETH)
    expect(await sp.cooldownSeconds()).to.equal(0n)
  })

  it('isActive is false before staking', async () => {
    const { sp, user } = await deploy()
    expect(await sp.isActive(user.address)).to.equal(false)
  })

  it('stake accumulates; becomes active only when >= minEth (events)', async () => {
    const { sp, user } = await deploy()

    await expect(
      sp.connect(user).stake({ value: ethers.parseEther('0.005') })
    ).to.emit(sp, 'Staked').withArgs(user.address, ethers.parseEther('0.005'))
    expect(await sp.isActive(user.address)).to.equal(false)

    await expect(
      sp.connect(user).stake({ value: ethers.parseEther('0.005') })
    ).to.emit(sp, 'Staked').withArgs(user.address, ethers.parseEther('0.005'))
    expect(await sp.isActive(user.address)).to.equal(true)
  })

  it('partial unstake keeps active if still >= minEth (event)', async () => {
    const { sp, user } = await deploy()
    await sp.connect(user).stake({ value: ethers.parseEther('0.012') })
    expect(await sp.isActive(user.address)).to.equal(true)

    await expect(
      sp.connect(user).unstake(ethers.parseEther('0.001'))
    ).to.emit(sp, 'Unstaked').withArgs(user.address, ethers.parseEther('0.001'))

    expect(await sp.isActive(user.address)).to.equal(true)
  })

  it('unstake below threshold turns inactive', async () => {
    const { sp, user } = await deploy()
    await sp.connect(user).stake({ value: ethers.parseEther('0.011') })
    expect(await sp.isActive(user.address)).to.equal(true)

    await sp.connect(user).unstake(ethers.parseEther('0.002')) // 0.009 < 0.01
    expect(await sp.isActive(user.address)).to.equal(false)
  })

  it('reverts on zero-value stake and zero/insufficient unstake', async () => {
    const { sp, user } = await deploy()

    await expect(sp.connect(user).stake({ value: ZERO }))
      .to.be.revertedWith('NO_VALUE')

    await expect(sp.connect(user).unstake(ZERO))
      .to.be.revertedWith('ZERO')

    await sp.connect(user).stake({ value: ethers.parseEther('0.003') })
    await expect(sp.connect(user).unstake(ethers.parseEther('0.004')))
      .to.be.revertedWith('INSUFFICIENT')
  })

  it('owner can update minEth & cooldown (basic)', async () => {
    const { sp, owner } = await deploy()

    await expect(sp.connect(owner).setMinEth(ethers.parseEther('0.02')))
      .to.emit(sp, 'MinEthUpdated')
    expect(await sp.minEth()).to.equal(ethers.parseEther('0.02'))

    await expect(sp.connect(owner).setCooldown(3600))
      .to.emit(sp, 'CooldownUpdated')
    expect(await sp.cooldownSeconds()).to.equal(3600n)
  })

  it('firstStakeAt set only on first stake', async () => {
    const { sp, user } = await deploy()
    let s0 = await sp.stakes(user.address)
    expect(s0.firstStakeAt).to.equal(0)

    await sp.connect(user).stake({ value: ethers.parseEther('0.001') })
    const s1 = await sp.stakes(user.address)
    const first = Number(s1.firstStakeAt)
    expect(first).to.be.greaterThan(0)

    await sp.connect(user).stake({ value: ethers.parseEther('0.001') })
    const s2 = await sp.stakes(user.address)
    expect(Number(s2.firstStakeAt)).to.equal(first)
  })
})
