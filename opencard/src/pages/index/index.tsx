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
  drawRandomThreeChoices,
  type QuickSuspectOption,
  type QuickTrialScenario,
} from '@/game/quick-scenarios'
import './index.css'

type CardStage = 'entry' | 'draw' | 'trial' | 'verdict'

const ALL_ROLES: RoleId[] = ['werewolf', 'seer', 'witch', 'hunter', 'villager']
const SLOT_LABELS = ['壹号星牌', '贰号星牌', '叁号星牌']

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
  const flipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [cardData, setCardData] = useState<CardData>(() => localCardData)
  const [isCompact, setIsCompact] = useState(false)
  const [stage, setStage] = useState<CardStage>('entry')
  const [deckChoices, setDeckChoices] = useState<RoleId[]>(() => drawRandomThreeChoices())
  const [flippingSlot, setFlippingSlot] = useState<number | null>(null)
  const [scenario, setScenario] = useState<QuickTrialScenario | null>(null)
  const [selectedSuspect, setSelectedSuspect] = useState<QuickSuspectOption | null>(null)

  useActualTti(Boolean(cardData), 'game_ready')

  useDidHide(() => {
    if (flipTimerRef.current) {
      clearTimeout(flipTimerRef.current)
      flipTimerRef.current = null
      setFlippingSlot(null)
    }
  })

  useEffect(() => {
    return () => {
      mountedRef.current = false
      if (flipTimerRef.current) {
        clearTimeout(flipTimerRef.current)
      }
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

  const handleStartDraw = useCallback(() => {
    setDeckChoices(drawRandomThreeChoices())
    setFlippingSlot(null)
    setSelectedSuspect(null)
    setStage('draw')
  }, [])

  const handlePickCard = useCallback(
    (slotIndex: number) => {
      if (flippingSlot !== null) return
      const pickedRole = deckChoices[slotIndex] ?? 'seer'
      setFlippingSlot(slotIndex)
      if (flipTimerRef.current) {
        clearTimeout(flipTimerRef.current)
      }
      flipTimerRef.current = setTimeout(() => {
        if (!mountedRef.current) return
        setScenario(buildScenarioForRole(pickedRole))
        setSelectedSuspect(null)
        setFlippingSlot(null)
        setStage('trial')
      }, 240)
    },
    [deckChoices, flippingSlot],
  )

  const handleVoteSuspect = useCallback((option: QuickSuspectOption) => {
    setSelectedSuspect(option)
    setStage('verdict')
  }, [])

  const handleInternalLeftAction = useCallback(() => {
    if (stage === 'draw') {
      setStage('entry')
      return
    }
    handleStartDraw()
  }, [stage, handleStartDraw])

  // 全卡唯一落地页跳转入口（跨状态统一复用同一入口节点）
  const handleEnterFullMatch = useCallback(() => {
    const taro = taroRef.current
    if (!taro) return
    const roleParam = scenario?.playerRole ? `&cardRole=${encodeURIComponent(scenario.playerRole)}` : ''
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
    stage === 'entry'
      ? '开始抽牌'
      : stage === 'draw'
        ? '返回封面'
        : stage === 'trial'
          ? '重抽身份'
          : '再抽一局'

  const landingButtonLabel =
    stage === 'trial' || stage === 'verdict' ? '进入完整9人局' : '完整9人局'

  const isEntryStage = stage === 'entry'
  const displayedRole: RoleId | null =
    stage === 'verdict' && selectedSuspect
      ? selectedSuspect.actualRole
      : stage === 'trial' && scenario
        ? scenario.playerRole
        : null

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
        {/* 连续暗夜丝绒星轨环境层：首屏全显，内页保留微光纹理与烛光暖晕消除死黑平涂 */}
        <Image
          className={isEntryStage ? 'ww-entry-image' : 'ww-entry-image is-ambient'}
          src={WEREWOLF_ASSETS.entryCover}
          mode="aspectFill"
        />
        {isEntryStage ? null : <View className="ww-ambient-glow" />}

        {/* 预解码角色立绘缓存层：仅在用户点击「开始抽牌」离开首屏后挂载，不抢占首屏封面带宽，且在抽牌/发言期提前解码确保揭晓0黑框 */}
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
                  <Text className="ww-gold-pill-text">☾ 9人预女猎标准局 · 随机身份</Text>
                </View>
              </View>
              <View className="ww-entry-copy-box">
                <Text className="ww-entry-heading">✦ 暗夜圆桌已启 · 抽取本局底牌 ✦</Text>
                {isCompact ? null : (
                  <Text className="ww-entry-sub">
                    翻开塔罗身份体验首日对跳破局，或直入完整昼夜推理
                  </Text>
                )}
              </View>
            </View>
          ) : null}

          {stage === 'draw' ? (
            <View className="ww-draw-content">
              <View className="ww-panel-header">
                <Text className="ww-ornament-line">─── ✦ 暗夜洗牌完毕 ✦ ───</Text>
                <Text className="ww-panel-title">点击任一星盘暗牌 · 揭晓本局身份</Text>
                {isCompact ? null : (
                  <Text className="ww-panel-sub">3狼人 · 预言家 · 女巫 · 猎人 · 3平民</Text>
                )}
              </View>
              <View className="ww-draw-row">
                {deckChoices.map((roleId, idx) => {
                  const isFlipping = flippingSlot === idx
                  const cardClass = isFlipping ? 'ww-tarot-slot is-flipping' : 'ww-tarot-slot'
                  const slotLabel = SLOT_LABELS[idx] ?? '暗夜星牌'
                  return (
                    <View
                      key={`${roleId}-${idx}`}
                      className={cardClass}
                      ariaLabel={`抽取${slotLabel}`}
                      onClick={() => handlePickCard(idx)}
                    >
                      <View className="ww-tarot-frame">
                        <Image
                          className="ww-tarot-img"
                          src={WEREWOLF_ASSETS.cardBack}
                          mode="aspectFill"
                        />
                      </View>
                      <Text className="ww-slot-caption">{slotLabel}</Text>
                    </View>
                  )
                })}
              </View>
            </View>
          ) : null}

          {stage === 'trial' && scenario && activeRoleMeta && displayedRole ? (
            <View className="ww-trial-wrap">
              {isCompact ? null : (
                <View className="ww-trial-topbar">
                  <Text className="ww-trial-topbar-title">☾ 第壹日 · 真假预言家对跳指认</Text>
                  <Text className="ww-trial-topbar-badge">{`✦ ${activeRoleMeta.campLabel}`}</Text>
                </View>
              )}
              <View className="ww-trial-main">
                <View className="ww-role-column">
                  <View className="ww-role-card-box">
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
                  <View className="ww-clue-banner">
                    <Text className="ww-clue-banner-text">{scenario.privateClue}</Text>
                  </View>
                  <View className="ww-speech-box">
                    <Text className="ww-speech-line">{scenario.speechA}</Text>
                    <Text className="ww-speech-line">{scenario.speechB}</Text>
                  </View>
                  <Text className="ww-vote-prompt">{scenario.promptText}</Text>
                  <View className="ww-suspect-row">
                    {scenario.options.map((opt) => (
                      <View
                        key={opt.seat}
                        className="ww-suspect-chip"
                        ariaLabel={`投票放逐${opt.tag}`}
                        onClick={() => handleVoteSuspect(opt)}
                      >
                        <Text className="ww-suspect-chip-text">{`放逐 ${opt.seat}号`}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            </View>
          ) : null}

          {stage === 'verdict' && scenario && selectedSuspect && exiledRoleMeta && displayedRole ? (
            <View className="ww-trial-wrap">
              {isCompact ? null : (
                <View className="ww-trial-topbar">
                  <Text className="ww-trial-topbar-title">✦ 公投揭晓 · 放逐席位真实底牌</Text>
                  <Text className="ww-trial-topbar-badge">{exiledRoleMeta.campLabel}</Text>
                </View>
              )}
              <View className="ww-trial-main">
                <View className="ww-role-column">
                  <View
                    className={
                      exiledRoleMeta.camp === 'wolf'
                        ? 'ww-role-card-box is-revealed-wolf'
                        : 'ww-role-card-box is-revealed'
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
                      {`${selectedSuspect.seat}号底牌 · ${exiledRoleMeta.name}`}
                    </Text>
                  </View>
                </View>

                <View className="ww-clue-column">
                  <View
                    className={
                      selectedSuspect.isBestChoice
                        ? 'ww-verdict-badge is-gold'
                        : 'ww-verdict-badge is-crimson'
                    }
                  >
                    <Text className="ww-verdict-badge-text">
                      {`✦ ${selectedSuspect.outcomeTitle}`}
                    </Text>
                  </View>
                  <View className="ww-verdict-detail">
                    <Text className="ww-verdict-text">{selectedSuspect.explanation}</Text>
                  </View>
                  {isCompact ? null : (
                    <Text className="ww-verdict-hint">
                      完整9人局含夜晚狼预女技能、顺位发言与平票PK复盘
                    </Text>
                  )}
                </View>
              </View>
            </View>
          ) : null}
        </View>

        <View className={isEntryStage ? 'ww-action-bar is-entry-bar' : 'ww-action-bar'}>
          <View
            className={isEntryStage ? 'ww-btn-primary' : 'ww-btn-ghost'}
            ariaLabel={leftActionLabel}
            onClick={handleInternalLeftAction}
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
