import { useCallback, useEffect, useRef, useState } from 'react'
import { View, Text, Image } from '@tarojs/components'
import Taro, {
  useLoad,
  useCardTaro,
  useDidShow,
  useDidHide,
  useUnload,
} from '@tarojs/taro'
import { navigateToMiniProgram } from '@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard'
import { localCardData } from '../../../card-data/local-data'
import {
  extractOpenCardLoadData,
  resolveCardData,
  resolveCardDataFromLoadData,
  type CardData,
  type OpenCardLoadData,
} from '@/services/card-data'
import { WEREWOLF_ASSETS, type RoleId } from '@/assets/werewolf-assets'
import {
  ROLE_METAS,
  buildScenarioForRole,
  type QuickSuspectOption,
  type QuickTrialScenario,
} from '@/game/quick-scenarios'
import './index.css'

type CardStage = 'entry' | 'trial' | 'verdict'

const ALL_ROLES: RoleId[] = ['werewolf', 'seer', 'witch', 'hunter', 'villager']

function pickRandomRole(prevRole?: RoleId): RoleId {
  const pool = prevRole ? ALL_ROLES.filter((r) => r !== prevRole) : ALL_ROLES
  const idx = Math.floor(Math.random() * pool.length)
  return pool[idx] ?? 'seer'
}

function splitSpeechSpeaker(line: string): { speaker: string; body: string } {
  const colonIdx = line.indexOf('：')
  const asciiColonIdx = line.indexOf(':')
  const idx = colonIdx >= 0 ? colonIdx : asciiColonIdx
  if (idx > 0 && idx <= 10) {
    return {
      speaker: line.slice(0, idx).trim(),
      body: line.slice(idx + 1).trim(),
    }
  }
  return { speaker: '场上发言', body: line }
}

function useActualTti(ready: boolean, stage = 'game_ready') {
  const pageRef = useRef(Taro.getCurrentInstance().page)
  const sent = useRef(false)
  const shown = useRef(false)
  const [showVersion, setShowVersion] = useState(0)

  useDidShow(() => {
    shown.current = true
    if (!sent.current) {
      setShowVersion((v) => v + 1)
    }
  })
  useDidHide(() => {
    shown.current = false
  })
  useUnload(() => {
    pageRef.current = null
  })

  useEffect(() => {
    const page = pageRef.current
    if (!shown.current || !ready || sent.current || typeof page?.setData !== 'function') {
      return
    }
    try {
      page.setData({ __lynx_timing_actual_tti: { stage } })
      sent.current = true
    } catch {
      // Ignore observation failure so main UI is unaffected
    }
  }, [showVersion, ready, stage])
}

export default function IndexPage() {
  const taroRef = useRef<openCardTaro>()
  const mountedRef = useRef(true)
  const bootstrappedRef = useRef(false)
  const loadDataRef = useRef<OpenCardLoadData>()

  const [cardData, setCardData] = useState<CardData>(() => localCardData)
  const [isCompact, setIsCompact] = useState(false)
  const [stage, setStage] = useState<CardStage>('entry')
  const [scenario, setScenario] = useState<QuickTrialScenario | null>(null)
  const [selectedSuspect, setSelectedSuspect] = useState<QuickSuspectOption | null>(null)
  const [animRound, setAnimRound] = useState(0)

  useActualTti(Boolean(cardData), 'game_ready')

  useEffect(() => {
    return () => {
      mountedRef.current = false
    }
  }, [])

  const measureWidgetSlot = useCallback((taro: openCardTaro) => {
    try {
      const query = taro.createSelectorQuery() as unknown as {
        select(selector: string): { boundingClientRect(): unknown }
        exec(cb: (res: Array<{ height?: number } | null>) => void): void
      }
      query.select('.widget-root').boundingClientRect()
      query.exec((res) => {
        if (!mountedRef.current) return
        const height = res?.[0]?.height ?? 0
        if (height > 0) {
          setIsCompact(height <= 345)
        }
      })
    } catch {
      // Fallback to default layout when measurement is unavailable
    }
  }, [])

  const bootstrapCardData = useCallback(async () => {
    const taro = taroRef.current
    if (!taro) return
    measureWidgetSlot(taro)
    const data = await resolveCardData(taro, loadDataRef.current)
    if (!mountedRef.current) return
    if (data) {
      setCardData(data)
    }
  }, [measureWidgetSlot])

  const tryBootstrapCardData = useCallback(() => {
    if (bootstrappedRef.current || !taroRef.current) return
    bootstrappedRef.current = true
    void bootstrapCardData()
  }, [bootstrapCardData])

  useLoad((...args: unknown[]) => {
    const query = args[0] as Record<string, unknown> | undefined
    const data = args[1] as OpenCardLoadData | undefined
    const extracted = extractOpenCardLoadData(query, data)
    loadDataRef.current = extracted
    const syncData = resolveCardDataFromLoadData(extracted)
    if (syncData) {
      setCardData(syncData)
    }
    tryBootstrapCardData()
  })

  useCardTaro((taro) => {
    taroRef.current = taro
    tryBootstrapCardData()
  })

  // 点击入口直接随机揭示玩家身份并开始首日对跳破局（省去多余选牌中间页）
  const handleStartDirect = useCallback(() => {
    const nextRole = pickRandomRole(scenario?.playerRole)
    setScenario(buildScenarioForRole(nextRole))
    setSelectedSuspect(null)
    setAnimRound((n) => n + 1)
    setStage('trial')
  }, [scenario?.playerRole])

  const handleVoteSuspect = useCallback((option: QuickSuspectOption) => {
    setSelectedSuspect(option)
    setAnimRound((n) => n + 1)
    setStage('verdict')
  }, [])

  // 全卡唯一落地页跳转入口（跨状态统一复用同一入口节点）
  const handleEnterFullMatch = useCallback(() => {
    const taro = taroRef.current
    if (!taro) return
    const roleParam = scenario?.playerRole
      ? `&cardRole=${encodeURIComponent(scenario.playerRole)}`
      : ''
    void navigateToMiniProgram(taro, {
      path: `pages/index/index?fromCard=1${roleParam}`,
    }).catch((error: unknown) => {
      try {
        taro.getBusinessLogManager?.()?.error({
          event: 'card.nav.landing_failed',
          message: JSON.stringify({
            stage,
            err: error instanceof Error ? error.message.slice(0, 120) : 'nav_failed',
          }),
        })
      } catch {
        // Ignore logging unsupported
      }
    })
  }, [scenario, stage])

  const activeRoleMeta = scenario ? ROLE_METAS[scenario.playerRole] : null
  const exiledRoleMeta = selectedSuspect ? ROLE_METAS[selectedSuspect.actualRole] : null

  const leftActionLabel =
    stage === 'entry' ? '开始游戏' : stage === 'trial' ? '换一局身份' : '再来一局'

  const landingButtonLabel =
    stage === 'entry' ? '完整9人局' : '进入完整9人局'

  const isEntryStage = stage === 'entry'
  const displayedRole: RoleId | null =
    stage === 'verdict' && selectedSuspect
      ? selectedSuspect.actualRole
      : stage === 'trial' && scenario
        ? scenario.playerRole
        : null

  const bubbleA = scenario ? splitSpeechSpeaker(scenario.speechA) : null
  const bubbleB = scenario ? splitSpeechSpeaker(scenario.speechB) : null

  return (
    <View
      className={
        isCompact
          ? `widget-root ww-root ww-stage-${stage} is-compact`
          : `widget-root ww-root ww-stage-${stage}`
      }
    >
      <View
        className="widget-body ww-body"
        __lynx_timing_flag="__lynx_timing_actual_fmp"
      >
        <Image
          className={isEntryStage ? 'ww-entry-image' : 'ww-entry-image is-ambient'}
          src={WEREWOLF_ASSETS.entryCover}
          mode="aspectFill"
        />
        {isEntryStage ? null : <View className="ww-ambient-glow" />}

        {isEntryStage ? null : (
          <View className="ww-preload-cache">
            {ALL_ROLES.map((rid) => (
              <Image
                key={rid}
                className="ww-preload-img"
                src={WEREWOLF_ASSETS.roles[rid]}
                mode="aspectFill"
              />
            ))}
          </View>
        )}

        <View className="ww-content-area">
          {stage === 'entry' ? (
            <View className="ww-entry-content">
              <View className="ww-entry-top-bar">
                <View className="ww-gold-pill">
                  <Text className="ww-gold-pill-text">☾ 9人标准局 · 随机身份逻辑对局</Text>
                </View>
              </View>
              <View className="ww-entry-copy-box">
                <Text className="ww-entry-heading">✦ 暗夜狼人杀推理局 ✦</Text>
                {isCompact ? null : (
                  <Text className="ww-entry-sub">
                    点击即刻随机分配身份开局，从发言气泡识破真假预言家
                  </Text>
                )}
              </View>
            </View>
          ) : null}

          {stage === 'trial' &&
          scenario &&
          activeRoleMeta &&
          displayedRole &&
          bubbleA &&
          bubbleB ? (
            <View key={`trial-${animRound}`} className="ww-trial-wrap">
              {isCompact ? null : (
                <View className="ww-trial-topbar">
                  <Text className="ww-trial-topbar-title">
                    {`✦ 你的身份：${scenario.playerSeat}号·${activeRoleMeta.name}`}
                  </Text>
                  <Text className="ww-trial-topbar-badge">{activeRoleMeta.campLabel}</Text>
                </View>
              )}
              <View className="ww-trial-main">
                <View className="ww-role-column">
                  <View className="ww-role-card-box ww-anim-card-flip">
                    {ALL_ROLES.map((rid) => (
                      <Image
                        key={rid}
                        className={
                          rid === displayedRole
                            ? 'ww-tarot-layer is-visible'
                            : 'ww-tarot-layer'
                        }
                        src={WEREWOLF_ASSETS.roles[rid]}
                        mode="aspectFill"
                      />
                    ))}
                  </View>
                  <View
                    className={
                      activeRoleMeta.camp === 'wolf'
                        ? 'ww-role-tag is-wolf'
                        : 'ww-role-tag is-good'
                    }
                  >
                    <Text className="ww-role-tag-text">
                      {`${scenario.playerSeat}号 · ${activeRoleMeta.name}`}
                    </Text>
                  </View>
                </View>

                <View className="ww-clue-column">
                  <Text className="ww-private-tip">{scenario.privateClue}</Text>

                  {/* 聊天气泡 1 */}
                  <View className="ww-chat-item ww-anim-bubble-1">
                    <Text className="ww-chat-sender">{bubbleA.speaker}</Text>
                    <View className="ww-chat-bubble">
                      <Text className="ww-chat-text">{bubbleA.body}</Text>
                    </View>
                  </View>

                  {/* 聊天气泡 2 */}
                  <View className="ww-chat-item ww-anim-bubble-2">
                    <Text className="ww-chat-sender">{bubbleB.speaker}</Text>
                    <View className="ww-chat-bubble is-rival">
                      <Text className="ww-chat-text">{bubbleB.body}</Text>
                    </View>
                  </View>

                  <View className="ww-suspect-row">
                    {scenario.options.map((opt) => (
                      <View
                        key={opt.seat}
                        className="ww-suspect-chip"
                        ariaLabel={`投票放逐${opt.tag}`}
                        onClick={() => handleVoteSuspect(opt)}
                      >
                        <Text className="ww-suspect-chip-text">{`投 ${opt.seat}号`}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            </View>
          ) : null}

          {stage === 'verdict' &&
          scenario &&
          selectedSuspect &&
          exiledRoleMeta &&
          displayedRole ? (
            <View key={`verdict-${animRound}`} className="ww-trial-wrap">
              {isCompact ? null : (
                <View className="ww-trial-topbar">
                  <Text className="ww-trial-topbar-title">✦ 放逐席位真实底牌揭晓</Text>
                  <Text className="ww-trial-topbar-badge">{exiledRoleMeta.campLabel}</Text>
                </View>
              )}
              <View className="ww-trial-main">
                <View className="ww-role-column">
                  <View
                    className={
                      exiledRoleMeta.camp === 'wolf'
                        ? 'ww-role-card-box is-revealed-wolf ww-anim-card-flip'
                        : 'ww-role-card-box is-revealed ww-anim-card-flip'
                    }
                  >
                    {ALL_ROLES.map((rid) => (
                      <Image
                        key={rid}
                        className={
                          rid === displayedRole
                            ? 'ww-tarot-layer is-visible'
                            : 'ww-tarot-layer'
                        }
                        src={WEREWOLF_ASSETS.roles[rid]}
                        mode="aspectFill"
                      />
                    ))}
                  </View>
                  <View
                    className={
                      exiledRoleMeta.camp === 'wolf'
                        ? 'ww-role-tag is-wolf'
                        : 'ww-role-tag is-good'
                    }
                  >
                    <Text className="ww-role-tag-text">
                      {`${selectedSuspect.seat}号 · ${exiledRoleMeta.name}`}
                    </Text>
                  </View>
                </View>

                <View className="ww-clue-column">
                  <View
                    className={
                      selectedSuspect.isBestChoice
                        ? 'ww-verdict-badge is-gold ww-anim-bubble-1'
                        : 'ww-verdict-badge is-crimson ww-anim-bubble-1'
                    }
                  >
                    <Text className="ww-verdict-badge-text">
                      {`✦ ${selectedSuspect.outcomeTitle}`}
                    </Text>
                  </View>
                  <View className="ww-chat-bubble is-verdict ww-anim-bubble-2">
                    <Text className="ww-verdict-text">{selectedSuspect.explanation}</Text>
                  </View>
                </View>
              </View>
            </View>
          ) : null}
        </View>

        <View className={isEntryStage ? 'ww-action-bar is-entry-bar' : 'ww-action-bar'}>
          <View
            className={isEntryStage ? 'ww-btn-primary' : 'ww-btn-ghost'}
            ariaLabel={leftActionLabel}
            onClick={handleStartDirect}
          >
            <Text className={isEntryStage ? 'ww-btn-primary-text' : 'ww-btn-ghost-text'}>
              {leftActionLabel}
            </Text>
          </View>
          <View
            className={isEntryStage ? 'ww-btn-secondary' : 'ww-btn-primary'}
            ariaLabel="进入完整九人狼人杀推理对局落地页"
            onClick={handleEnterFullMatch}
          >
            <Text className={isEntryStage ? 'ww-btn-secondary-text' : 'ww-btn-primary-text'}>
              {landingButtonLabel}
            </Text>
          </View>
        </View>
      </View>
    </View>
  )
}
