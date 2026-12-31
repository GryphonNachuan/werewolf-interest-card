/**
 * 暗夜狼人杀推理局 —— 兴趣卡落地页
 * 极简开局链路：点击进入即置身环绕圆桌，翻转提示随机身份后一键直接开局
 * 上方 3/4：9 名玩家头像顺时针环布屏幕四周（展示生存火漆章、发言呼吸光环与票向），合围中央单条指向发言者的聊天气泡（每条 5s）
 * 下方 1/4：我方预发言实时预览、发言组合与极简单行数字操作舱；全部历史发言收归顶栏「日志」按钮
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { View, Text, Image, ScrollView } from '@tarojs/components'
import Taro, {
  useDidShow,
  useDidHide,
  useUnload,
  useShareAppMessage,
} from '@tarojs/taro'
import { Button } from '@open-dy/vibecoding-sdk-taro/ui/button'
import { Badge } from '@open-dy/vibecoding-sdk-taro/ui/badge'
import {
  FastForward,
  FileText,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
} from '@open-dy/lucide-taro'
import { CustomNavSpace } from '@/components/custom-nav-space'
import { WEREWOLF_ASSETS } from '@/shared/werewolf-assets'
import {
  CLAIM_LABELS,
  ROLE_SPECS,
  createNewMatch,
  fastForwardSpeeches,
  getAliveSeats,
  getSeat,
  proceedAfterExileResult,
  startNightPhase,
  stepDaySpeech,
  stepPkSpeech,
  submitDayVote,
  submitHumanHunterShot,
  submitHumanSeerAction,
  submitHumanSpeech,
  submitHumanWitchAction,
  submitHumanWolfAction,
  submitPkVote,
} from '@/game/werewolf-engine'
import type {
  MatchState,
  OutReason,
  PlayerSpeechDraft,
  PublicClaim,
} from '@/game/werewolf-types'

function useActualTti(ready: boolean, stage = 'game_ready') {
  const pageRef = useRef(Taro.getCurrentInstance().page)
  const sent = useRef(false)
  const shown = useRef(false)
  const [showVersion, setShowVersion] = useState(0)

  useDidShow(() => {
    shown.current = true
    sent.current = false
    setShowVersion((v) => v + 1)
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
      // Ignore observation failure
    }
  }, [showVersion, ready, stage])
}

const GOLD_BTN_STYLE = {
  backgroundImage: 'linear-gradient(135deg, #F3D58D 0%, #CFA047 100%)',
  color: '#141926',
  fontFamily: '"Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif',
} as const

const CRIMSON_BTN_STYLE = {
  backgroundImage: 'linear-gradient(135deg, #E11D48 0%, #9F1239 100%)',
  color: '#FFF1F2',
  fontFamily: '"Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif',
} as const

const MUTED_DISABLED_BTN_STYLE = {
  backgroundColor: 'rgba(15, 23, 42, 0.85)',
  color: 'rgba(226, 232, 240, 0.45)',
} as const

const SERIF_TITLE_STYLE = {
  fontFamily: '"Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif',
  textShadow: '0 2px 10px rgba(232, 193, 112, 0.25)',
} as const

const PK_DEFENSE_OPTIONS: Array<{ tag: string; line: string }> = [
  {
    tag: '我是好人',
    line: '我是好人被冤枉了！刚才带头投我的很可能就是狼人，请大家改票投对面！',
  },
  {
    tag: '发言合理',
    line: '我前后说的都很清楚，对面才像在编造身份，投出我好人会很亏！',
  },
  {
    tag: '请投对面',
    line: '我绝对是好人阵营的，请大家看清真假预言家，把票改投给对面！',
  },
]

type SpeechComposerStep = 'claim' | 'relation' | 'accuse'

type PerimeterSlot =
  | 'topLeft'
  | 'topRight'
  | 'leftUpper'
  | 'leftLower'
  | 'rightUpper'
  | 'rightLower'
  | 'bottomLeft'
  | 'bottomCenter'
  | 'bottomRight'

interface PerimeterRingSeats {
  bottomCenter: number
  bottomLeft: number
  leftLower: number
  leftUpper: number
  topLeft: number
  topRight: number
  rightUpper: number
  rightLower: number
  bottomRight: number
}

function getPerimeterRingSeats(humanSeat: number): PerimeterRingSeats {
  const seatAt = (clockwiseOffset: number) =>
    ((humanSeat - 1 + clockwiseOffset) % 9) + 1
  return {
    bottomCenter: seatAt(0),
    bottomLeft: seatAt(1),
    leftLower: seatAt(2),
    leftUpper: seatAt(3),
    topLeft: seatAt(4),
    topRight: seatAt(5),
    rightUpper: seatAt(6),
    rightLower: seatAt(7),
    bottomRight: seatAt(8),
  }
}

function getPerimeterSlotForSeat(
  ring: PerimeterRingSeats,
  seat: number,
): PerimeterSlot {
  if (ring.topLeft === seat) return 'topLeft'
  if (ring.topRight === seat) return 'topRight'
  if (ring.leftUpper === seat) return 'leftUpper'
  if (ring.leftLower === seat) return 'leftLower'
  if (ring.rightUpper === seat) return 'rightUpper'
  if (ring.rightLower === seat) return 'rightLower'
  if (ring.bottomLeft === seat) return 'bottomLeft'
  if (ring.bottomRight === seat) return 'bottomRight'
  return 'bottomCenter'
}

const SLOT_POINTER_META: Record<
  PerimeterSlot,
  { tailClass: string; arrow: string }
> = {
  topLeft: {
    tailClass: '-top-1.5 left-6 border-t border-l',
    arrow: '↖',
  },
  topRight: {
    tailClass: '-top-1.5 right-6 border-t border-l',
    arrow: '↗',
  },
  leftUpper: {
    tailClass: '-left-1.5 top-5 border-b border-l',
    arrow: '←',
  },
  leftLower: {
    tailClass: '-left-1.5 bottom-5 border-b border-l',
    arrow: '←',
  },
  rightUpper: {
    tailClass: '-right-1.5 top-5 border-t border-r',
    arrow: '→',
  },
  rightLower: {
    tailClass: '-right-1.5 bottom-5 border-t border-r',
    arrow: '→',
  },
  bottomLeft: {
    tailClass: '-bottom-1.5 left-6 border-b border-r',
    arrow: '↙',
  },
  bottomCenter: {
    tailClass: '-bottom-1.5 left-1/2 -translate-x-1/2 border-b border-r',
    arrow: '↓',
  },
  bottomRight: {
    tailClass: '-bottom-1.5 right-6 border-b border-r',
    arrow: '↘',
  },
}

function getOutStampText(reason: OutReason): string {
  if (reason === 'wolf') return '夜袭'
  if (reason === 'vote') return '放逐'
  if (reason === 'poison') return '毒出'
  if (reason === 'hunter') return '猎杀'
  return '出局'
}

function buildSpeechPreview(
  draft: PlayerSpeechDraft,
  witchSilverSeat: number | null,
): string {
  const parts: string[] = []
  if (draft.claim === 'seer') {
    if (draft.checkTarget !== null) {
      parts.push(
        `我是预言家！昨晚查了 ${draft.checkTarget}号，他是【${
          draft.checkIsWolf ? '狼人' : '好人'
        }】`,
      )
    } else {
      parts.push('我是预言家，出来带大家找狼人')
    }
  } else if (draft.claim === 'witch') {
    parts.push(
      witchSilverSeat !== null
        ? `我是女巫，第一晚救下了 ${witchSilverSeat}号`
        : '我是女巫，手上有药水线索',
    )
  } else if (draft.claim === 'hunter') {
    parts.push('我是猎人，如果被投出局我可以直接带走一个人')
  } else if (draft.claim === 'villager') {
    parts.push('我是普通平民，绝对是好人')
  } else {
    parts.push('我先正常分析一下局势')
  }

  if (draft.claim !== 'seer' && draft.supportSeat !== null) {
    parts.push(`我比较相信 ${draft.supportSeat}号是好人`)
  }

  if (draft.accuseSeat !== null) {
    parts.push(`我怀疑 ${draft.accuseSeat}号像狼人，建议今天投他！`)
  } else {
    parts.push('具体投谁先听后面的人说完再决定。')
  }

  return parts.join('，')
}

export default function Index() {
  const [match, setMatch] = useState<MatchState>(() => createNewMatch())
  const [selectedTarget, setSelectedTarget] = useState<number | null>(null)
  const [speechStep, setSpeechStep] = useState<SpeechComposerStep>('claim')
  const [pkOptionIdx, setPkOptionIdx] = useState<number>(0)
  const [autoFlowPaused, setAutoFlowPaused] = useState<boolean>(false)
  const [pageVisible, setPageVisible] = useState<boolean>(true)

  const [showIdentityModal, setShowIdentityModal] = useState(false)
  const [showLogModal, setShowLogModal] = useState(false)
  const [showTruthModal, setShowTruthModal] = useState(false)
  const [showRestartConfirmModal, setShowRestartConfirmModal] = useState(false)
  const [inspectSeatNum, setInspectSeatNum] = useState<number | null>(null)

  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [speechDraft, setSpeechDraft] = useState<PlayerSpeechDraft>({
    claim: 'none',
    checkTarget: null,
    checkIsWolf: true,
    supportSeat: null,
    accuseSeat: null,
  })

  useActualTti(true, 'game_ready')

  useDidShow(() => {
    setPageVisible(true)
  })

  useDidHide(() => {
    setPageVisible(false)
    if (autoTimerRef.current) {
      clearTimeout(autoTimerRef.current)
      autoTimerRef.current = null
    }
  })

  useShareAppMessage(({ from }) =>
    from === 'button'
      ? {
          targetType: 2,
          path: '/pages/index/index',
        }
      : {},
  )

  const humanPlayer = useMemo(() => getSeat(match, match.humanSeat), [match])
  const humanRoleSpec = ROLE_SPECS[humanPlayer.role]
  const alivePlayers = useMemo(() => getAliveSeats(match), [match])
  const perimeterSeats = useMemo(
    () => getPerimeterRingSeats(match.humanSeat),
    [match.humanSeat],
  )
  const wolfTeammates = useMemo(
    () =>
      match.seats.filter(
        (s) => s.role === 'werewolf' && s.seat !== match.humanSeat,
      ),
    [match.seats, match.humanSeat],
  )

  const upcomingSpeakerSeat =
    match.phase === 'day_speech'
      ? match.speechQueue[match.speechCursor] ?? null
      : match.phase === 'day_pk_speech'
        ? match.pkCandidates[match.pkSpeechCursor] ?? null
        : null

  const isHumanSpeaking =
    match.phase === 'day_speech' &&
    upcomingSpeakerSeat === match.humanSeat &&
    humanPlayer.alive

  const isHumanPkSpeaking =
    match.phase === 'day_pk_speech' &&
    upcomingSpeakerSeat === match.humanSeat &&
    humanPlayer.alive

  const isAiSpeakingNow =
    (match.phase === 'day_speech' &&
      !isHumanSpeaking &&
      upcomingSpeakerSeat !== null) ||
    (match.phase === 'day_pk_speech' &&
      !isHumanPkSpeaking &&
      upcomingSpeakerSeat !== null)

  // 当前发言阶段正在中央展示的唯一单条发言（与头像金环、气泡指向完全同步）
  const activeSpeechEntry = useMemo(() => {
    if (match.phase !== 'day_speech' && match.phase !== 'day_pk_speech') {
      return null
    }
    const cursor =
      match.phase === 'day_speech' ? match.speechCursor : match.pkSpeechCursor
    if (cursor <= 0) return null
    for (let i = match.publicLogs.length - 1; i >= 0; i -= 1) {
      const entry = match.publicLogs[i]
      if (!entry.isSystem && entry.round === match.round && entry.seat > 0) {
        return entry
      }
    }
    return null
  }, [match.phase, match.speechCursor, match.pkSpeechCursor, match.publicLogs, match.round])

  // 当前真正高亮发光且被中央气泡指向的发言者席位
  const displayedSpeakerSeat =
    isHumanSpeaking || isHumanPkSpeaking
      ? match.humanSeat
      : activeSpeechEntry !== null
        ? activeSpeechEntry.seat
        : null

  const hasAnyModalOpen =
    showIdentityModal ||
    showLogModal ||
    showTruthModal ||
    showRestartConfirmModal ||
    inspectSeatNum !== null

  // AI 发言每条持续 5 秒（5000ms）后自动切换下一位；开局死讯过渡 1200ms 切入首位发言
  useEffect(() => {
    if (autoTimerRef.current) {
      clearTimeout(autoTimerRef.current)
      autoTimerRef.current = null
    }
    if (!pageVisible || autoFlowPaused || hasAnyModalOpen || !isAiSpeakingNow) {
      return undefined
    }
    const delayMs = activeSpeechEntry === null ? 1200 : 5000
    autoTimerRef.current = setTimeout(() => {
      setMatch((m) => {
        if (m.phase === 'day_speech') {
          const speaker = m.speechQueue[m.speechCursor] ?? null
          if (speaker !== null && speaker !== m.humanSeat) {
            return stepDaySpeech(m)
          }
        } else if (m.phase === 'day_pk_speech') {
          const speaker = m.pkCandidates[m.pkSpeechCursor] ?? null
          if (speaker !== null && speaker !== m.humanSeat) {
            return stepPkSpeech(m)
          }
        }
        return m
      })
    }, delayMs)

    return () => {
      if (autoTimerRef.current) {
        clearTimeout(autoTimerRef.current)
        autoTimerRef.current = null
      }
    }
  }, [
    pageVisible,
    autoFlowPaused,
    hasAnyModalOpen,
    isAiSpeakingNow,
    activeSpeechEntry,
    match.phase,
    match.speechCursor,
    match.pkSpeechCursor,
  ])

  useEffect(() => {
    if (isHumanSpeaking) {
      setSpeechStep('claim')
      const latestCheck = match.realSeerChecks[match.realSeerChecks.length - 1]
      if (humanPlayer.role === 'seer' && latestCheck) {
        setSpeechDraft({
          claim: 'seer',
          checkTarget: latestCheck.targetSeat,
          checkIsWolf: latestCheck.isWolf,
          supportSeat: null,
          accuseSeat: latestCheck.isWolf ? latestCheck.targetSeat : null,
        })
      } else {
        setSpeechDraft({
          claim: humanPlayer.publicClaim !== 'none' ? humanPlayer.publicClaim : 'none',
          checkTarget: null,
          checkIsWolf: true,
          supportSeat: null,
          accuseSeat: null,
        })
      }
    }
  }, [isHumanSpeaking, humanPlayer.role, humanPlayer.publicClaim, match.realSeerChecks])

  const handleRestartMatch = useCallback(() => {
    setMatch(createNewMatch())
    setSelectedTarget(null)
    setAutoFlowPaused(false)
    setInspectSeatNum(null)
    setShowIdentityModal(false)
    setShowLogModal(false)
    setShowTruthModal(false)
    setShowRestartConfirmModal(false)
  }, [])

  // 提示身份后一键直接开始对局
  const handleDirectStartGame = useCallback(() => {
    setSelectedTarget(null)
    setAutoFlowPaused(false)
    setMatch((m) => startNightPhase(m))
  }, [])

  const isNightPhase =
    match.phase === 'night_wolf' ||
    match.phase === 'night_seer' ||
    match.phase === 'night_witch'

  // 过滤掉冗余的初始化提示，供「日志」弹层展示完整历史发言与昼夜事件
  const chatFeedEntries = useMemo(
    () => match.publicLogs.filter((entry) => entry.stageLabel !== '牌局就绪'),
    [match.publicLogs],
  )

  const latestSystemNotice = useMemo(() => {
    for (let i = match.publicLogs.length - 1; i >= 0; i -= 1) {
      if (match.publicLogs[i].isSystem) {
        return match.publicLogs[i].content
      }
    }
    return match.dawnAnnouncement
  }, [match.publicLogs, match.dawnAnnouncement])

  const inspectedPlayer =
    inspectSeatNum !== null ? getSeat(match, inspectSeatNum) : null
  const inspectedLogs = useMemo(() => {
    if (inspectSeatNum === null) return []
    return match.publicLogs.filter((l) => l.seat === inspectSeatNum)
  }, [match.publicLogs, inspectSeatNum])

  const humanCampWon =
    match.winner !== null && match.winner === humanRoleSpec.camp
  const isWitchSelfSaveBlocked =
    match.tonightWolfTarget === match.humanSeat && match.round > 1
  const isVoteSubmitDisabled =
    humanPlayer.alive ? selectedTarget === null : false
  const isPkVoter =
    humanPlayer.alive && !match.pkCandidates.includes(match.humanSeat)

  const handleAvatarTap = useCallback(
    (seatNum: number) => {
      if (match.phase === 'deal') return
      const targetSeat = getSeat(match, seatNum)

      if (match.phase === 'night_wolf') {
        if (targetSeat.alive) {
          setSelectedTarget(seatNum)
          return
        }
      } else if (match.phase === 'night_seer') {
        const alreadyChecked = match.realSeerChecks.some(
          (c) => c.targetSeat === seatNum,
        )
        if (targetSeat.alive && !targetSeat.isHuman && !alreadyChecked) {
          setSelectedTarget(seatNum)
          return
        }
      } else if (match.phase === 'night_witch') {
        if (match.witchPoisonLeft && targetSeat.alive && !targetSeat.isHuman) {
          setSelectedTarget((prev) => (prev === seatNum ? null : seatNum))
          return
        }
      } else if (match.phase === 'hunter_shoot') {
        if (targetSeat.alive && !targetSeat.isHuman) {
          setSelectedTarget(seatNum)
          return
        }
      } else if (match.phase === 'day_vote') {
        if (humanPlayer.alive && targetSeat.alive && !targetSeat.isHuman) {
          setSelectedTarget(seatNum)
          return
        }
      } else if (match.phase === 'day_pk_vote') {
        if (isPkVoter && match.pkCandidates.includes(seatNum)) {
          setSelectedTarget(seatNum)
          return
        }
      } else if (isHumanSpeaking && !targetSeat.isHuman) {
        if (speechStep === 'relation') {
          if (speechDraft.claim === 'seer') {
            setSpeechDraft((d) => ({ ...d, checkTarget: seatNum }))
            return
          }
          if (targetSeat.alive) {
            setSpeechDraft((d) => ({
              ...d,
              supportSeat: d.supportSeat === seatNum ? null : seatNum,
            }))
            return
          }
        } else if (speechStep === 'accuse' && targetSeat.alive) {
          setSpeechDraft((d) => ({
            ...d,
            accuseSeat: d.accuseSeat === seatNum ? null : seatNum,
          }))
          return
        }
      }

      if (targetSeat.isHuman) {
        setShowIdentityModal(true)
      } else {
        setInspectSeatNum(seatNum)
      }
    },
    [
      match,
      humanPlayer.alive,
      isPkVoter,
      isHumanSpeaking,
      speechStep,
      speechDraft.claim,
    ],
  )

  const renderPerimeterAvatar = (seatNum: number) => {
    const s = getSeat(match, seatNum)
    const isSpeaking =
      match.phase !== 'deal' && displayedSpeakerSeat === s.seat && s.alive
    const isWolfMate =
      humanPlayer.role === 'werewolf' && s.role === 'werewolf'
    const showRealRole =
      match.phase === 'game_over' ||
      s.isHuman ||
      (match.phase !== 'deal' && isWolfMate)
    const seerChecked =
      humanPlayer.role === 'seer'
        ? match.realSeerChecks.find((c) => c.targetSeat === s.seat)
        : undefined
    const isOnPkStage =
      (match.phase === 'day_pk_speech' || match.phase === 'day_pk_vote') &&
      match.pkCandidates.includes(s.seat)

    const isSpeechTargeted =
      isHumanSpeaking &&
      ((speechStep === 'relation' &&
        ((speechDraft.claim === 'seer' && speechDraft.checkTarget === s.seat) ||
          (speechDraft.claim !== 'seer' && speechDraft.supportSeat === s.seat))) ||
        (speechStep === 'accuse' && speechDraft.accuseSeat === s.seat))

    const isTargeted = selectedTarget === s.seat || isSpeechTargeted

    const voteCastByThisSeat =
      match.phase === 'exile_result' && match.latestVoteRecord !== null
        ? match.latestVoteRecord.votes.find((v) => v.voterSeat === s.seat)
        : undefined

    const avatarSrc = showRealRole
      ? WEREWOLF_ASSETS.roles[s.role]
      : WEREWOLF_ASSETS.cardBack

    const frameStateClass = isTargeted
      ? 'border-2 border-rose-400 ww-avatar-locked'
      : isSpeaking
        ? 'border-2 border-amber-300 ww-avatar-speaking'
        : s.isHuman && s.alive
          ? 'border-2 border-amber-400/80'
          : !s.alive
            ? 'border border-slate-800 opacity-55'
            : 'border border-amber-500/30'

    let statusText = '在场'
    let statusClass = 'bg-slate-900/80 text-slate-400'

    if (match.phase === 'exile_result' && voteCastByThisSeat !== undefined) {
      statusText =
        voteCastByThisSeat.targetSeat !== null
          ? `投${voteCastByThisSeat.targetSeat}号`
          : '弃票'
      statusClass =
        voteCastByThisSeat.targetSeat !== null
          ? 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
          : 'bg-slate-900 text-slate-500'
    } else if (isTargeted) {
      statusText = '已锁定'
      statusClass = 'bg-rose-500/30 text-rose-200 font-semibold'
    } else if (isSpeaking) {
      statusText = '发言中'
      statusClass = 'bg-amber-400/25 text-amber-200 font-semibold'
    } else if (!s.alive) {
      statusText = showRealRole ? ROLE_SPECS[s.role].name : '出局'
      statusClass = 'bg-slate-950/80 text-slate-500'
    } else if (showRealRole) {
      statusText = ROLE_SPECS[s.role].name
      statusClass =
        s.role === 'werewolf'
          ? 'bg-rose-950/85 text-rose-200'
          : 'bg-amber-500/15 text-amber-200'
    } else if (s.publicClaim !== 'none') {
      statusText = CLAIM_LABELS[s.publicClaim]
      statusClass = 'bg-indigo-950/85 text-indigo-200'
    }

    return (
      <View
        key={s.seat}
        onClick={() => handleAvatarTap(s.seat)}
        className="w-14 shrink-0 flex flex-col items-center select-none transition-transform active:scale-95"
      >
        <View
          className={`relative w-12 h-14 rounded-lg overflow-hidden bg-slate-900 transition-all duration-200 ${frameStateClass}`}
        >
          <Image src={avatarSrc} mode="aspectFill" className="w-full h-full" />

          {/* 左上角极简席位号 */}
          <View
            className={`absolute top-0 left-0 px-1 py-0.5 rounded-br ${
              s.isHuman
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-950/85 text-amber-100'
            }`}
          >
            <Text
              className={`block text-xs leading-none font-bold ${
                s.isHuman ? 'text-slate-950' : 'text-amber-100'
              }`}
            >
              {s.isHuman ? `${s.seat}你` : `${s.seat}`}
            </Text>
          </View>

          {/* 右上角查验/狼友/PK微章 */}
          {seerChecked !== undefined ? (
            <View
              className={`absolute top-0 right-0 px-1 py-0.5 rounded-bl ${
                seerChecked.isWolf ? 'bg-rose-600' : 'bg-emerald-500'
              }`}
            >
              <Text
                className={`block text-xs leading-none font-bold ${
                  seerChecked.isWolf ? 'text-white' : 'text-slate-950'
                }`}
              >
                {seerChecked.isWolf ? '狼' : '好'}
              </Text>
            </View>
          ) : match.phase !== 'deal' && isWolfMate && !s.isHuman ? (
            <View className="absolute top-0 right-0 px-1 py-0.5 rounded-bl bg-rose-700">
              <Text className="block text-xs leading-none font-bold text-rose-100">
                狼
              </Text>
            </View>
          ) : isOnPkStage ? (
            <View className="absolute top-0 right-0 px-1 py-0.5 rounded-bl bg-amber-500">
              <Text className="block text-xs leading-none font-bold text-slate-950">
                PK
              </Text>
            </View>
          ) : null}

          {/* 出局火漆落印遮罩 */}
          {!s.alive ? (
            <View className="absolute inset-0 bg-slate-950/75 flex items-center justify-center">
              <View className="ww-stamp-slam px-1.5 py-0.5 rounded-full bg-rose-950/95 border border-rose-400/80">
                <Text className="block text-xs leading-none font-bold text-rose-200">
                  {getOutStampText(s.outReason)}
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        <View className={`mt-0.5 w-14 rounded px-1 py-0.5 text-center ${statusClass}`}>
          <Text className="block text-xs leading-tight truncate text-center">
            {statusText}
          </Text>
        </View>
      </View>
    )
  }

  const speechPreviewText = useMemo(
    () => buildSpeechPreview(speechDraft, match.announcedSilverSeat),
    [speechDraft, match.announcedSilverSeat],
  )

  const headerPhaseTitle =
    match.phase === 'deal'
      ? '准备开局'
      : match.phase === 'game_over'
        ? '对局结束'
        : isNightPhase
          ? `第${match.round}夜 · 暗夜行动`
          : match.phase === 'day_vote' || match.phase === 'day_pk_vote'
            ? `第${match.round}天 · 放逐公投`
            : match.phase === 'exile_result'
              ? `第${match.round}天 · 票型揭晓`
              : `第${match.round}天 · 圆桌发言`

  return (
    <View
      className={`h-screen max-h-screen overflow-hidden flex flex-col text-slate-100 transition-colors duration-500 ${
        isNightPhase ? 'bg-slate-950' : 'bg-slate-950'
      }`}
    >
      <CustomNavSpace />

      {/* 极简顶栏：左侧昼夜进度，右侧仅保留「日志」与「重开」 */}
      <View className="shrink-0 px-3 py-1.5 flex items-center justify-between border-b border-amber-500/15">
        <View className="flex items-center gap-2 min-w-0">
          <View className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/15 border border-amber-400/35">
            {isNightPhase ? (
              <Moon size={13} color="#E8C170" strokeWidth={2} />
            ) : (
              <Sun size={13} color="#E8C170" strokeWidth={2} />
            )}
          </View>
          <Text
            style={SERIF_TITLE_STYLE}
            className="block text-sm font-bold text-amber-100 whitespace-nowrap"
          >
            {headerPhaseTitle}
          </Text>
          <Text className="block text-xs text-slate-400 whitespace-nowrap">
            {`存活 ${alivePlayers.length}/9`}
          </Text>
        </View>

        <View className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="outline"
            size="xs"
            className="border-amber-500/30 bg-slate-900/85 text-amber-100 px-2"
            onClick={() => setShowLogModal(true)}
          >
            <FileText size={12} color="#FDE68A" strokeWidth={2} />
            <Text className="ml-1 text-xs text-amber-100">日志</Text>
          </Button>
          <Button
            variant="outline"
            size="xs"
            className="border-slate-800 bg-slate-900/80 text-slate-300 px-2"
            onClick={() => setShowRestartConfirmModal(true)}
          >
            <RotateCcw size={12} color="#CBD5E1" strokeWidth={2} />
            <Text className="ml-1 text-xs text-slate-300">重开</Text>
          </Button>
        </View>
      </View>

      {/* ==================== 主界面：上下 3:1 分屏环绕圆桌 ==================== */}
      <View className="flex-1 min-h-0 flex flex-col">
        {/* -------------------- 上方 ~3/4：四周 9 人头像环 + 中央无框聊天气泡流 -------------------- */}
        <View
          className={`basis-3/4 min-h-0 px-2 pt-1.5 pb-1 flex flex-col justify-between overflow-hidden ${
            isNightPhase ? 'ww-aura-night' : 'ww-aura-day'
          }`}
        >
          {/* 顶边 2 席（无冗余说明牌） */}
          <View className="shrink-0 flex items-center justify-around px-8">
            {renderPerimeterAvatar(perimeterSeats.topLeft)}
            {renderPerimeterAvatar(perimeterSeats.topRight)}
          </View>

          {/* 中段：左边 2 席 | 中央实时聊天气泡流 | 右边 2 席 */}
          <View className="flex-1 min-h-0 my-1 flex items-stretch gap-1">
            <View className="w-14 shrink-0 flex flex-col justify-around items-center">
              {renderPerimeterAvatar(perimeterSeats.leftUpper)}
              {renderPerimeterAvatar(perimeterSeats.leftLower)}
            </View>

            {/* 中央核心区：仅展示指向当前发言者的单条气泡（或当前阶段单条提示），历史记录归入顶栏「日志」 */}
            <View className="flex-1 min-w-0 min-h-0 flex flex-col justify-center items-center px-2.5 py-2">
              {/* 1. 终局结算单卡 */}
              {match.phase === 'game_over' ? (
                <View
                  key="gameover-bubble"
                  className="ww-bubble-enter w-full rounded-2xl border border-amber-400/50 bg-slate-900/95 p-3 text-center shadow-lg"
                >
                  <View className="flex items-center justify-center gap-1 mb-1">
                    <Sparkles
                      size={14}
                      color={humanCampWon ? '#6EE7B7' : '#FDA4AF'}
                      strokeWidth={2}
                    />
                    <Text
                      style={SERIF_TITLE_STYLE}
                      className="text-sm font-bold text-amber-100"
                    >
                      {humanCampWon
                        ? `对局胜利 · ${humanRoleSpec.badgeText}获胜`
                        : `对局结束 · 你是${match.humanSeat}号${humanRoleSpec.name}`}
                    </Text>
                  </View>
                  <Text className="block text-xs leading-4 text-slate-300 mb-2.5">
                    {match.winReason}
                  </Text>
                  <Button
                    variant="outline"
                    size="xs"
                    className="border-amber-400/50 bg-slate-950 text-amber-200"
                    onClick={() => setShowTruthModal(true)}
                  >
                    查看全盘复盘时间线
                  </Button>
                </View>
              ) : isHumanSpeaking || isHumanPkSpeaking ? (
                /* 2. 轮到我方发言：中央仅保留指向正下方玩家本人的单条提示气泡（预发言内容已移至下方操作区） */
                <View
                  key={`human-turn-${match.round}-${match.speechCursor}`}
                  className="ww-bubble-enter relative w-full rounded-2xl border border-amber-400/60 bg-slate-900/95 px-3 py-2.5 shadow-lg"
                >
                  <View
                    className={`absolute w-3 h-3 rotate-45 bg-slate-900 border-amber-400/60 ${SLOT_POINTER_META.bottomCenter.tailClass}`}
                  />
                  <View className="flex items-center justify-between mb-1">
                    <Text className="text-xs font-bold text-amber-300">
                      {`${SLOT_POINTER_META.bottomCenter.arrow} ${match.humanSeat}号·你 发言回合`}
                    </Text>
                    <Text className="text-xs text-slate-400">
                      {isHumanPkSpeaking ? 'PK 辩词' : '圆桌发言'}
                    </Text>
                  </View>
                  <Text className="block text-xs leading-5 text-slate-200">
                    {isHumanPkSpeaking
                      ? '请在下方选择你的辩解理由并发送，争取让大家改票。'
                      : '请在下方选择你要表达的身份、信任对象和怀疑目标，预览后一键发送。'}
                  </Text>
                </View>
              ) : (match.phase === 'day_speech' ||
                  match.phase === 'day_pk_speech') &&
                activeSpeechEntry !== null ? (
                /* 3. 当前发言者的单条指向气泡（带方位尾针 + 3s 进度条） */
                (() => {
                  const slot = getPerimeterSlotForSeat(
                    perimeterSeats,
                    activeSpeechEntry.seat,
                  )
                  const pointerMeta = SLOT_POINTER_META[slot]
                  const isMine = activeSpeechEntry.seat === match.humanSeat
                  return (
                    <View
                      key={activeSpeechEntry.id}
                      className={`ww-bubble-enter relative w-full rounded-2xl border px-3 py-2.5 shadow-lg ${
                        isMine
                          ? 'bg-amber-950/90 border-amber-400/65'
                          : 'bg-slate-900/95 border-amber-400/45'
                      }`}
                    >
                      <View
                        className={`absolute w-3 h-3 rotate-45 ${
                          isMine
                            ? 'bg-amber-950 border-amber-400/65'
                            : 'bg-slate-900 border-amber-400/45'
                        } ${pointerMeta.tailClass}`}
                      />
                      <View className="flex items-center justify-between gap-1 mb-1">
                        <View className="flex items-center gap-1.5 min-w-0">
                          <Text className="text-xs font-bold text-amber-300 shrink-0">
                            {`${pointerMeta.arrow} ${activeSpeechEntry.seat}号${
                              isMine ? '·你' : ''
                            }`}
                          </Text>
                          {activeSpeechEntry.claimTag !== undefined &&
                          activeSpeechEntry.claimTag.length > 0 ? (
                            <Text className="text-xs px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-200 truncate">
                              {activeSpeechEntry.claimTag}
                            </Text>
                          ) : null}
                        </View>
                        <Text className="text-xs text-slate-400 shrink-0">
                          5s
                        </Text>
                      </View>

                      <Text className="block text-xs leading-5 text-slate-100">
                        {activeSpeechEntry.content}
                      </Text>

                      {isAiSpeakingNow ? (
                        <View className="mt-2 h-0.5 w-full rounded-full bg-slate-800 overflow-hidden">
                          <View
                            className={`h-full w-full bg-amber-400 ww-speech-timer ${
                              autoFlowPaused || hasAnyModalOpen
                                ? 'ww-speech-timer-paused'
                                : ''
                            }`}
                          />
                        </View>
                      ) : null}
                    </View>
                  )
                })()
              ) : (
                /* 4. 暗夜 / 死讯播报 / 猎人 / 放逐公投 / 票型揭晓 的单条居中状态气泡 */
                <View
                  key={`stage-${match.phase}-${match.round}-${selectedTarget ?? 'none'}`}
                  className="ww-bubble-enter w-full rounded-2xl border border-amber-500/35 bg-slate-900/90 px-3 py-3 text-center shadow-md"
                >
                  <Text
                    style={SERIF_TITLE_STYLE}
                    className="block text-xs font-bold text-amber-200 mb-1 text-center"
                  >
                    {match.phase === 'night_wolf'
                      ? '☾ 狼人睁眼 · 暗夜袭击'
                      : match.phase === 'night_seer'
                        ? '☾ 预言家睁眼 · 查验身份'
                        : match.phase === 'night_witch'
                          ? '☾ 女巫睁眼 · 抉择双药'
                          : match.phase === 'hunter_shoot'
                            ? '✦ 猎人反击 · 亮牌开弩'
                            : match.phase === 'day_vote' ||
                                match.phase === 'day_pk_vote'
                              ? `⚖ 第${match.round}天 · 放逐公投`
                              : match.phase === 'exile_result'
                                ? `⚖ 第${match.round}天 · 票型揭晓`
                                : `☀ 第${match.round}天 · 晨光死讯`}
                  </Text>
                  <Text className="block text-xs leading-5 text-slate-200 text-center">
                    {match.phase === 'night_wolf'
                      ? selectedTarget !== null
                        ? `已锁定袭击 ${selectedTarget}号，点击下方按钮确认。`
                        : '请点击四周玩家头像或下方号码，选择今夜袭击目标。'
                      : match.phase === 'night_seer'
                        ? selectedTarget !== null
                          ? `准备查验 ${selectedTarget}号身份，点击下方按钮确认。`
                          : '请点击四周玩家头像或下方号码，查验一名玩家阵营。'
                        : match.phase === 'night_witch'
                          ? match.witchAntidoteLeft &&
                            match.tonightWolfTarget !== null
                            ? `今夜 ${match.tonightWolfTarget}号 遭袭，请在下方决定解药、毒药或不用药。`
                            : '请在下方选择毒药目标或直接不用药结束暗夜。'
                          : match.phase === 'hunter_shoot'
                            ? selectedTarget !== null
                              ? `已瞄准 ${selectedTarget}号，点击下方按钮发动猎弩。`
                              : '点击四周存活头像或下方号码带走一人，或选择压弩放弃。'
                            : match.phase === 'day_vote' ||
                                match.phase === 'day_pk_vote'
                              ? selectedTarget === -1
                                ? '已选择弃票，点击下方按钮确认。'
                                : selectedTarget !== null
                                  ? `已选投票放逐 ${selectedTarget}号，点击下方按钮确认。`
                                  : '全员发言结束，请点击四周头像或下方数字投票（右上「日志」可回看）。'
                              : latestSystemNotice}
                  </Text>
                </View>
              )}
            </View>

            <View className="w-14 shrink-0 flex flex-col justify-around items-center">
              {renderPerimeterAvatar(perimeterSeats.rightUpper)}
              {renderPerimeterAvatar(perimeterSeats.rightLower)}
            </View>
          </View>

          {/* 底边 3 席：左邻席 | 玩家本人固定正下方6点钟位 | 右邻席 */}
          <View className="shrink-0 flex items-end justify-around px-3">
            {renderPerimeterAvatar(perimeterSeats.bottomLeft)}
            {renderPerimeterAvatar(perimeterSeats.bottomCenter)}
            {renderPerimeterAvatar(perimeterSeats.bottomRight)}
          </View>
        </View>

        {/* -------------------- 下方 ~1/4：极简我方发言与操作按钮舱 -------------------- */}
        <View className="basis-1/4 min-h-0 shrink-0 border-t border-amber-500/20 bg-slate-900/95 px-3 py-2 flex flex-col justify-center overflow-hidden">
          {/* A. 白天 AI 自动发言流控制条（每条持续 5s，保留快进） */}
          {match.phase === 'day_speech' && !isHumanSpeaking ? (
            <View className="flex flex-col gap-2">
              <View className="flex items-center justify-between px-0.5">
                <Text className="text-xs text-slate-300">
                  {displayedSpeakerSeat !== null
                    ? `${displayedSpeakerSeat}号发言中（${Math.min(
                        match.speechCursor,
                        match.speechQueue.length,
                      )}/${match.speechQueue.length} · 5s轮播）`
                    : `即将开始发言（0/${match.speechQueue.length}）`}
                </Text>
                <Text className="text-xs text-slate-400">
                  点「日志」看历史发言
                </Text>
              </View>

              <View className="flex gap-2">
                <Button
                  variant="outline"
                  size="default"
                  className="border-slate-700 bg-slate-950 text-slate-200 px-3"
                  onClick={() => setAutoFlowPaused((p) => !p)}
                >
                  {autoFlowPaused ? (
                    <Play size={14} color="#FDE68A" strokeWidth={2} />
                  ) : (
                    <Pause size={14} color="#CBD5E1" strokeWidth={2} />
                  )}
                </Button>
                <Button
                  size="default"
                  style={GOLD_BTN_STYLE}
                  className="flex-1 border border-amber-200/50 font-bold"
                  onClick={() => setMatch((m) => stepDaySpeech(m))}
                >
                  {upcomingSpeakerSeat !== null
                    ? `下一条（${upcomingSpeakerSeat}号）`
                    : '进入投票'}
                </Button>
                <Button
                  variant="outline"
                  size="default"
                  className="border-amber-400/40 bg-slate-950 text-amber-200 px-3"
                  onClick={() => setMatch((m) => fastForwardSpeeches(m))}
                >
                  <FastForward size={14} color="#FDE68A" strokeWidth={2} />
                  <Text className="ml-1 text-xs text-amber-200">快进</Text>
                </Button>
              </View>
            </View>
          ) : null}

          {/* B. 轮到我方发言：预发言预览 + 极简三段标签 + 单行选项 + 发送发言 */}
          {isHumanSpeaking ? (
            <View className="flex-1 min-h-0 flex flex-col justify-between gap-1">
              {/* 用户的预发言内容置入下方操作区 */}
              <View className="shrink-0 rounded-lg bg-amber-500/10 border border-dashed border-amber-400/55 px-2.5 py-1">
                <Text className="block text-xs leading-4 text-amber-100 line-clamp-2">
                  {`预发言：${speechPreviewText}`}
                </Text>
              </View>

              <View className="grid grid-cols-3 gap-1.5">
                <View
                  onClick={() => setSpeechStep('claim')}
                  className={`rounded-lg py-1 text-center border ${
                    speechStep === 'claim'
                      ? 'bg-amber-400/20 border-amber-300 text-amber-100'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <Text className="block text-xs font-semibold truncate text-center">
                    {`身份·${
                      speechDraft.claim === 'none'
                        ? '不亮牌'
                        : CLAIM_LABELS[speechDraft.claim]
                    }`}
                  </Text>
                </View>

                <View
                  onClick={() => setSpeechStep('relation')}
                  className={`rounded-lg py-1 text-center border ${
                    speechStep === 'relation'
                      ? 'bg-amber-400/20 border-amber-300 text-amber-100'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <Text className="block text-xs font-semibold truncate text-center">
                    {speechDraft.claim === 'seer'
                      ? `查验·${
                          speechDraft.checkTarget !== null
                            ? `${speechDraft.checkTarget}${
                                speechDraft.checkIsWolf ? '狼' : '好'
                              }`
                            : '选号'
                        }`
                      : `相信·${
                          speechDraft.supportSeat !== null
                            ? `${speechDraft.supportSeat}号`
                            : '无'
                        }`}
                  </Text>
                </View>

                <View
                  onClick={() => setSpeechStep('accuse')}
                  className={`rounded-lg py-1 text-center border ${
                    speechStep === 'accuse'
                      ? 'bg-amber-400/20 border-amber-300 text-amber-100'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <Text className="block text-xs font-semibold truncate text-center">
                    {`怀疑·${
                      speechDraft.accuseSeat !== null
                        ? `${speechDraft.accuseSeat}号`
                        : '无'
                    }`}
                  </Text>
                </View>
              </View>

              {/* 单行极简选项条 */}
              {speechStep === 'claim' ? (
                <View className="flex items-center gap-1">
                  {(
                    [
                      ['none', '不亮牌'],
                      ['villager', '平民'],
                      ['seer', '预言家'],
                      ['witch', '女巫'],
                      ['hunter', '猎人'],
                    ] as Array<[PublicClaim, string]>
                  ).map(([val, label]) => (
                    <View
                      key={val}
                      onClick={() =>
                        setSpeechDraft((d) => ({ ...d, claim: val }))
                      }
                      className={`flex-1 rounded-lg py-1.5 text-center border transition-transform active:scale-95 ${
                        speechDraft.claim === val
                          ? 'bg-amber-400 border-amber-200'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <Text
                        className={`block text-xs leading-none text-center ${
                          speechDraft.claim === val
                            ? 'text-slate-950 font-bold'
                            : 'text-slate-200'
                        }`}
                      >
                        {label}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {speechStep === 'relation' && speechDraft.claim === 'seer' ? (
                <View className="flex items-center gap-1">
                  <View
                    onClick={() =>
                      setSpeechDraft((d) => ({
                        ...d,
                        checkIsWolf: !d.checkIsWolf,
                      }))
                    }
                    className={`px-2 py-1.5 rounded-lg border shrink-0 ${
                      speechDraft.checkIsWolf
                        ? 'bg-rose-600 border-rose-400'
                        : 'bg-emerald-500 border-emerald-300'
                    }`}
                  >
                    <Text
                      className={`block text-xs leading-none font-bold ${
                        speechDraft.checkIsWolf ? 'text-white' : 'text-slate-950'
                      }`}
                    >
                      {speechDraft.checkIsWolf ? '狼人' : '好人'}
                    </Text>
                  </View>
                  {match.seats
                    .filter((s) => s.seat !== match.humanSeat)
                    .map((s) => (
                      <View
                        key={s.seat}
                        onClick={() =>
                          setSpeechDraft((d) => ({
                            ...d,
                            checkTarget: s.seat,
                          }))
                        }
                        className={`flex-1 rounded-lg py-1.5 text-center border ${
                          speechDraft.checkTarget === s.seat
                            ? 'bg-amber-400 border-amber-200'
                            : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <Text
                          className={`block text-xs leading-none text-center ${
                            speechDraft.checkTarget === s.seat
                              ? 'text-slate-950 font-bold'
                              : 'text-slate-200'
                          }`}
                        >
                          {`${s.seat}`}
                        </Text>
                      </View>
                    ))}
                </View>
              ) : null}

              {speechStep === 'relation' && speechDraft.claim !== 'seer' ? (
                <View className="flex items-center gap-1">
                  <View
                    onClick={() =>
                      setSpeechDraft((d) => ({ ...d, supportSeat: null }))
                    }
                    className={`px-2 py-1.5 rounded-lg border shrink-0 ${
                      speechDraft.supportSeat === null
                        ? 'bg-slate-700 border-slate-500'
                        : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <Text className="block text-xs leading-none text-slate-200">
                      无
                    </Text>
                  </View>
                  {alivePlayers
                    .filter((s) => s.seat !== match.humanSeat)
                    .map((s) => (
                      <View
                        key={s.seat}
                        onClick={() =>
                          setSpeechDraft((d) => ({
                            ...d,
                            supportSeat: s.seat,
                          }))
                        }
                        className={`flex-1 rounded-lg py-1.5 text-center border ${
                          speechDraft.supportSeat === s.seat
                            ? 'bg-emerald-500 border-emerald-300'
                            : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <Text
                          className={`block text-xs leading-none text-center ${
                            speechDraft.supportSeat === s.seat
                              ? 'text-slate-950 font-bold'
                              : 'text-slate-200'
                          }`}
                        >
                          {`${s.seat}`}
                        </Text>
                      </View>
                    ))}
                </View>
              ) : null}

              {speechStep === 'accuse' ? (
                <View className="flex items-center gap-1">
                  <View
                    onClick={() =>
                      setSpeechDraft((d) => ({ ...d, accuseSeat: null }))
                    }
                    className={`px-2 py-1.5 rounded-lg border shrink-0 ${
                      speechDraft.accuseSeat === null
                        ? 'bg-slate-700 border-slate-500'
                        : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <Text className="block text-xs leading-none text-slate-200">
                      无
                    </Text>
                  </View>
                  {alivePlayers
                    .filter((s) => s.seat !== match.humanSeat)
                    .map((s) => (
                      <View
                        key={s.seat}
                        onClick={() =>
                          setSpeechDraft((d) => ({
                            ...d,
                            accuseSeat: s.seat,
                          }))
                        }
                        className={`flex-1 rounded-lg py-1.5 text-center border ${
                          speechDraft.accuseSeat === s.seat
                            ? 'bg-rose-600 border-rose-400'
                            : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <Text
                          className={`block text-xs leading-none text-center ${
                            speechDraft.accuseSeat === s.seat
                              ? 'text-white font-bold'
                              : 'text-slate-200'
                          }`}
                        >
                          {`${s.seat}`}
                        </Text>
                      </View>
                    ))}
                </View>
              ) : null}

              <Button
                size="sm"
                style={GOLD_BTN_STYLE}
                className="w-full shrink-0 border border-amber-200/50 font-bold"
                onClick={() => setMatch((m) => submitHumanSpeech(m, speechDraft))}
              >
                发送发言
              </Button>
            </View>
          ) : null}

          {/* C. 夜晚狼人袭击：单行极简数字键 + 确认键 */}
          {match.phase === 'night_wolf' ? (
            <View className="flex flex-col gap-2">
              <View className="flex items-center gap-1">
                {alivePlayers.map((p) => (
                  <View
                    key={p.seat}
                    onClick={() => setSelectedTarget(p.seat)}
                    className={`flex-1 rounded-lg py-2 text-center border transition-transform active:scale-95 ${
                      selectedTarget === p.seat
                        ? 'bg-rose-600 border-rose-300'
                        : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <Text
                      className={`block text-xs leading-none text-center ${
                        selectedTarget === p.seat
                          ? 'text-white font-bold'
                          : p.role === 'werewolf'
                            ? 'text-rose-300'
                            : 'text-slate-200'
                      }`}
                    >
                      {`${p.seat}`}
                    </Text>
                  </View>
                ))}
              </View>

              <Button
                size="default"
                disabled={selectedTarget === null}
                style={
                  selectedTarget !== null
                    ? CRIMSON_BTN_STYLE
                    : MUTED_DISABLED_BTN_STYLE
                }
                className="w-full border border-rose-400/30 font-bold"
                onClick={() => {
                  if (selectedTarget !== null) {
                    const t = selectedTarget
                    setSelectedTarget(null)
                    setMatch((m) => submitHumanWolfAction(m, t))
                  }
                }}
              >
                {selectedTarget !== null
                  ? `确认袭击 ${selectedTarget}号`
                  : '选择袭击目标'}
              </Button>
            </View>
          ) : null}

          {/* D. 夜晚预言家查验：单行极简数字键 + 确认键 */}
          {match.phase === 'night_seer' ? (
            <View className="flex flex-col gap-2">
              <View className="flex items-center gap-1">
                {alivePlayers
                  .filter((p) => p.seat !== match.humanSeat)
                  .map((p) => {
                    const already = match.realSeerChecks.some(
                      (c) => c.targetSeat === p.seat,
                    )
                    return (
                      <View
                        key={p.seat}
                        onClick={() => {
                          if (!already) setSelectedTarget(p.seat)
                        }}
                        className={`flex-1 rounded-lg py-2 text-center border transition-transform active:scale-95 ${
                          already
                            ? 'bg-slate-900/40 border-slate-800 opacity-40'
                            : selectedTarget === p.seat
                              ? 'bg-amber-400 border-amber-200'
                              : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <Text
                          className={`block text-xs leading-none text-center ${
                            selectedTarget === p.seat && !already
                              ? 'text-slate-950 font-bold'
                              : 'text-slate-200'
                          }`}
                        >
                          {`${p.seat}`}
                        </Text>
                      </View>
                    )
                  })}
              </View>

              <Button
                size="default"
                disabled={selectedTarget === null}
                style={
                  selectedTarget !== null
                    ? GOLD_BTN_STYLE
                    : MUTED_DISABLED_BTN_STYLE
                }
                className="w-full border border-amber-400/30 font-bold"
                onClick={() => {
                  if (selectedTarget !== null) {
                    const t = selectedTarget
                    setSelectedTarget(null)
                    setMatch((m) => submitHumanSeerAction(m, t))
                  }
                }}
              >
                {selectedTarget !== null
                  ? `查验 ${selectedTarget}号身份`
                  : '选择查验席位'}
              </Button>
            </View>
          ) : null}

          {/* E. 夜晚女巫双药：单行极简数字键 + 双药确认 */}
          {match.phase === 'night_witch' ? (
            <View className="flex flex-col gap-2">
              {match.witchPoisonLeft ? (
                <View className="flex items-center gap-1">
                  {alivePlayers
                    .filter((p) => p.seat !== match.humanSeat)
                    .map((p) => (
                      <View
                        key={p.seat}
                        onClick={() =>
                          setSelectedTarget((prev) =>
                            prev === p.seat ? null : p.seat,
                          )
                        }
                        className={`flex-1 rounded-lg py-2 text-center border transition-transform active:scale-95 ${
                          selectedTarget === p.seat
                            ? 'bg-purple-600 border-purple-300'
                            : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <Text
                          className={`block text-xs leading-none text-center ${
                            selectedTarget === p.seat
                              ? 'text-white font-bold'
                              : 'text-slate-200'
                          }`}
                        >
                          {`${p.seat}`}
                        </Text>
                      </View>
                    ))}
                </View>
              ) : null}

              <View className="flex gap-2">
                <Button
                  variant="outline"
                  size="default"
                  className="border-slate-700 bg-slate-950 text-slate-200"
                  onClick={() => {
                    setSelectedTarget(null)
                    setMatch((m) => submitHumanWitchAction(m, { type: 'pass' }))
                  }}
                >
                  不用药
                </Button>

                {selectedTarget !== null && match.witchPoisonLeft ? (
                  <Button
                    size="default"
                    className="flex-1 bg-purple-600 text-white font-bold"
                    onClick={() => {
                      const t = selectedTarget
                      setSelectedTarget(null)
                      setMatch((m) =>
                        submitHumanWitchAction(m, {
                          type: 'poison',
                          targetSeat: t,
                        }),
                      )
                    }}
                  >
                    {`毒药淘汰 ${selectedTarget}号`}
                  </Button>
                ) : match.witchAntidoteLeft && match.tonightWolfTarget !== null ? (
                  <Button
                    size="default"
                    disabled={isWitchSelfSaveBlocked}
                    style={
                      isWitchSelfSaveBlocked
                        ? MUTED_DISABLED_BTN_STYLE
                        : undefined
                    }
                    className={
                      isWitchSelfSaveBlocked
                        ? 'flex-1 border border-slate-700'
                        : 'flex-1 bg-emerald-500 text-slate-950 font-bold'
                    }
                    onClick={() => {
                      setSelectedTarget(null)
                      setMatch((m) => submitHumanWitchAction(m, { type: 'save' }))
                    }}
                  >
                    {isWitchSelfSaveBlocked
                      ? '次夜不可自救'
                      : `解药救 ${match.tonightWolfTarget}号`}
                  </Button>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* F. 猎人出局反击：单行数字键 + 确认 */}
          {match.phase === 'hunter_shoot' ? (
            <View className="flex flex-col gap-2">
              <View className="flex items-center gap-1">
                {alivePlayers.map((p) => (
                  <View
                    key={p.seat}
                    onClick={() => setSelectedTarget(p.seat)}
                    className={`flex-1 rounded-lg py-2 text-center border transition-transform active:scale-95 ${
                      selectedTarget === p.seat
                        ? 'bg-amber-400 border-amber-200'
                        : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <Text
                      className={`block text-xs leading-none text-center ${
                        selectedTarget === p.seat
                          ? 'text-slate-950 font-bold'
                          : 'text-slate-200'
                      }`}
                    >
                      {`${p.seat}`}
                    </Text>
                  </View>
                ))}
              </View>

              <View className="flex gap-2">
                <Button
                  variant="outline"
                  size="default"
                  className="border-slate-700 bg-slate-950 text-slate-300"
                  onClick={() => {
                    setSelectedTarget(null)
                    setMatch((m) => submitHumanHunterShot(m, null))
                  }}
                >
                  放弃带人
                </Button>
                <Button
                  size="default"
                  disabled={selectedTarget === null}
                  style={
                    selectedTarget !== null
                      ? GOLD_BTN_STYLE
                      : MUTED_DISABLED_BTN_STYLE
                  }
                  className="flex-1 border border-amber-400/35 font-bold"
                  onClick={() => {
                    if (selectedTarget !== null) {
                      const t = selectedTarget
                      setSelectedTarget(null)
                      setMatch((m) => submitHumanHunterShot(m, t))
                    }
                  }}
                >
                  {selectedTarget !== null
                    ? `猎弩带走 ${selectedTarget}号`
                    : '选择带走目标'}
                </Button>
              </View>
            </View>
          ) : null}

          {/* G. 白天放逐公投：单行极简数字键 + 确认键 */}
          {match.phase === 'day_vote' ? (
            <View className="flex flex-col gap-2">
              {humanPlayer.alive ? (
                <View className="flex items-center gap-1">
                  {alivePlayers
                    .filter((p) => p.seat !== match.humanSeat)
                    .map((p) => (
                      <View
                        key={p.seat}
                        onClick={() => setSelectedTarget(p.seat)}
                        className={`flex-1 rounded-lg py-2 text-center border transition-transform active:scale-95 ${
                          selectedTarget === p.seat
                            ? 'bg-amber-400 border-amber-200'
                            : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <Text
                          className={`block text-xs leading-none text-center ${
                            selectedTarget === p.seat
                              ? 'text-slate-950 font-bold'
                              : 'text-slate-200'
                          }`}
                        >
                          {`${p.seat}`}
                        </Text>
                      </View>
                    ))}
                  <View
                    onClick={() => setSelectedTarget(-1)}
                    className={`px-2.5 rounded-lg py-2 text-center border shrink-0 transition-transform active:scale-95 ${
                      selectedTarget === -1
                        ? 'bg-slate-600 border-slate-400'
                        : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <Text
                      className={`block text-xs leading-none text-center ${
                        selectedTarget === -1
                          ? 'text-white font-bold'
                          : 'text-slate-400'
                      }`}
                    >
                      弃
                    </Text>
                  </View>
                </View>
              ) : null}

              <Button
                size="default"
                disabled={isVoteSubmitDisabled}
                style={
                  !isVoteSubmitDisabled
                    ? GOLD_BTN_STYLE
                    : MUTED_DISABLED_BTN_STYLE
                }
                className="w-full border border-amber-400/30 font-bold"
                onClick={() => {
                  const voteSeat =
                    !humanPlayer.alive || selectedTarget === -1
                      ? null
                      : selectedTarget
                  setSelectedTarget(null)
                  setMatch((m) => submitDayVote(m, voteSeat))
                }}
              >
                {!humanPlayer.alive
                  ? '揭晓公投票型'
                  : selectedTarget === -1
                    ? '确认弃票'
                    : selectedTarget !== null
                      ? `确认投给 ${selectedTarget}号`
                      : '选择放逐席位'}
              </Button>
            </View>
          ) : null}

          {/* H. 平票 PK 辩词（预发言内容置于下方区域） */}
          {match.phase === 'day_pk_speech' ? (
            isHumanPkSpeaking ? (
              <View className="flex-1 min-h-0 flex flex-col justify-between gap-1">
                <View className="shrink-0 rounded-lg bg-amber-500/10 border border-dashed border-amber-400/55 px-2.5 py-1">
                  <Text className="block text-xs leading-4 text-amber-100 line-clamp-2">
                    {`预发言：${PK_DEFENSE_OPTIONS[pkOptionIdx]?.line ?? ''}`}
                  </Text>
                </View>
                <View className="flex gap-1.5">
                  {PK_DEFENSE_OPTIONS.map((opt, idx) => (
                    <View
                      key={opt.tag}
                      onClick={() => setPkOptionIdx(idx)}
                      className={`flex-1 rounded-lg py-1 text-center border ${
                        pkOptionIdx === idx
                          ? 'bg-amber-400 border-amber-200'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <Text
                        className={`block text-xs leading-none text-center ${
                          pkOptionIdx === idx
                            ? 'text-slate-950 font-bold'
                            : 'text-slate-200'
                        }`}
                      >
                        {opt.tag}
                      </Text>
                    </View>
                  ))}
                </View>
                <Button
                  size="sm"
                  style={GOLD_BTN_STYLE}
                  className="w-full shrink-0 border border-amber-200/50 font-bold"
                  onClick={() =>
                    setMatch((m) =>
                      stepPkSpeech(
                        m,
                        PK_DEFENSE_OPTIONS[pkOptionIdx]?.line ??
                          PK_DEFENSE_OPTIONS[0].line,
                      ),
                    )
                  }
                >
                  发送 PK 辩词
                </Button>
              </View>
            ) : (
              <Button
                size="default"
                style={GOLD_BTN_STYLE}
                className="w-full border border-amber-200/50 font-bold"
                onClick={() => setMatch((m) => stepPkSpeech(m))}
              >
                {upcomingSpeakerSeat !== null
                  ? `下一条 PK 辩词（${upcomingSpeakerSeat}号）`
                  : '进入二次 PK 投票'}
              </Button>
            )
          ) : null}

          {/* I. 二次 PK 投票 */}
          {match.phase === 'day_pk_vote' ? (
            isPkVoter ? (
              <View className="flex flex-col gap-2">
                <View className="flex gap-2">
                  {match.pkCandidates.map((c) => (
                    <View
                      key={c}
                      onClick={() => setSelectedTarget(c)}
                      className={`flex-1 rounded-lg py-2 text-center border ${
                        selectedTarget === c
                          ? 'bg-amber-400 border-amber-200'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <Text
                        className={`block text-xs leading-none text-center ${
                          selectedTarget === c
                            ? 'text-slate-950 font-bold'
                            : 'text-slate-200'
                        }`}
                      >
                        {`投 ${c}号`}
                      </Text>
                    </View>
                  ))}
                </View>
                <Button
                  size="default"
                  disabled={selectedTarget === null}
                  style={
                    selectedTarget !== null
                      ? GOLD_BTN_STYLE
                      : MUTED_DISABLED_BTN_STYLE
                  }
                  className="w-full border border-amber-400/35 font-bold"
                  onClick={() => {
                    const t = selectedTarget
                    setSelectedTarget(null)
                    setMatch((m) => submitPkVote(m, t))
                  }}
                >
                  {selectedTarget !== null
                    ? `确认投给 ${selectedTarget}号`
                    : '选择 PK 台候选人'}
                </Button>
              </View>
            ) : (
              <Button
                size="default"
                style={GOLD_BTN_STYLE}
                className="w-full border border-amber-200/50 font-bold"
                onClick={() => setMatch((m) => submitPkVote(m, null))}
              >
                揭晓二次 PK 结果
              </Button>
            )
          ) : null}

          {/* J. 票型揭晓推进 */}
          {match.phase === 'exile_result' ? (
            <Button
              size="lg"
              style={GOLD_BTN_STYLE}
              className="w-full border border-amber-200/50 font-bold"
              onClick={() => setMatch((m) => proceedAfterExileResult(m))}
            >
              继续下一阶段
            </Button>
          ) : null}

          {/* K. 终局重开与分享 */}
          {match.phase === 'game_over' ? (
            <View className="flex gap-2">
              <Button
                size="lg"
                style={GOLD_BTN_STYLE}
                className="flex-1 border border-amber-200/50 font-bold"
                onClick={handleRestartMatch}
              >
                再来一局
              </Button>
              <Button
                openType="share"
                variant="outline"
                size="lg"
                className="border-amber-400/50 bg-slate-950 text-amber-200"
              >
                分享挑战
              </Button>
            </View>
          ) : null}
        </View>
      </View>

      {/* ==================== 极简开局身份提示浮层（点击直接开局） ==================== */}
      {match.phase === 'deal' ? (
        <View className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 px-7">
          <View className="ww-card-reveal w-full max-w-xs rounded-2xl border border-amber-400/55 bg-slate-900/95 p-5 flex flex-col items-center text-center shadow-2xl">
            <Text className="block text-xs text-amber-300/85 mb-2">
              9人标准狼人杀 · 随机分配身份
            </Text>

            <Image
              src={WEREWOLF_ASSETS.roles[humanPlayer.role]}
              mode="aspectFill"
              className="w-36 h-48 rounded-xl border-2 border-amber-400/75 shadow-lg mb-3"
            />

            <Text
              style={SERIF_TITLE_STYLE}
              className="block text-lg font-bold text-amber-100 mb-1"
            >
              {`${match.humanSeat}号 · ${humanRoleSpec.name}`}
            </Text>

            <Text className="block text-xs leading-5 text-slate-300 mb-3">
              {humanPlayer.role === 'werewolf'
                ? `狼人阵营 · 本局同伴：${wolfTeammates.map((w) => `${w.seat}号`).join('、')}`
                : humanRoleSpec.abilityDesc}
            </Text>

            <Button
              size="lg"
              style={GOLD_BTN_STYLE}
              className="w-full border border-amber-200/60 font-bold"
              onClick={handleDirectStartGame}
            >
              开始对局
            </Button>
          </View>
        </View>
      ) : null}

      {/* ==================== 轻量辅助弹层 ==================== */}

      {/* 点击本人头像查看底牌与技能笔记 */}
      {showIdentityModal ? (
        <View
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-6"
          onClick={() => setShowIdentityModal(false)}
        >
          <View
            className="ww-bubble-enter w-full max-w-xs rounded-2xl border border-amber-400/50 bg-slate-900 p-4 flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={WEREWOLF_ASSETS.roles[humanPlayer.role]}
              mode="aspectFill"
              className="w-32 h-44 rounded-xl border border-amber-400/60 mb-2.5"
            />
            <Text
              style={SERIF_TITLE_STYLE}
              className="block text-base font-bold text-amber-200 mb-1"
            >
              {`${match.humanSeat}号 · ${humanRoleSpec.name}`}
            </Text>
            <Text className="block text-xs leading-5 text-slate-300 text-center mb-2">
              {humanRoleSpec.abilityDesc}
            </Text>
            {humanPlayer.role === 'werewolf' ? (
              <Text className="block text-xs text-rose-300 mb-3">
                {`狼队友：${wolfTeammates.map((w) => `${w.seat}号`).join('、')}`}
              </Text>
            ) : null}
            {humanPlayer.role === 'seer' && match.realSeerChecks.length > 0 ? (
              <Text className="block text-xs text-amber-300 mb-3">
                {`查验：${match.realSeerChecks
                  .map(
                    (c) =>
                      `${c.targetSeat}号=${c.isWolf ? '狼人' : '好人'}`,
                  )
                  .join(' · ')}`}
              </Text>
            ) : null}
            {humanPlayer.role === 'witch' ? (
              <Text className="block text-xs text-emerald-300 mb-3">
                {`解药:${match.witchAntidoteLeft ? '有' : '无'} · 毒药:${
                  match.witchPoisonLeft ? '有' : '无'
                }`}
              </Text>
            ) : null}
            <Button
              size="sm"
              style={GOLD_BTN_STYLE}
              className="w-full font-bold"
              onClick={() => setShowIdentityModal(false)}
            >
              返回对局
            </Button>
          </View>
        </View>
      ) : null}

      {/* 点击其他头像查看该席位单独发言汇总 */}
      {inspectedPlayer !== null ? (
        <View
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-5"
          onClick={() => setInspectSeatNum(null)}
        >
          <View
            className="ww-bubble-enter w-full max-w-sm rounded-2xl border border-amber-500/40 bg-slate-900 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <View className="flex items-center justify-between mb-2">
              <Text
                style={SERIF_TITLE_STYLE}
                className="text-sm font-bold text-amber-200"
              >
                {`${inspectedPlayer.seat}号发言记录`}
              </Text>
              <Badge className="bg-slate-800 text-slate-200">
                {inspectedPlayer.alive
                  ? '在场'
                  : `${getOutStampText(inspectedPlayer.outReason)}出局`}
              </Badge>
            </View>
            <ScrollView scrollY className="max-h-60 mb-3">
              {inspectedLogs.length === 0 ? (
                <Text className="block text-xs text-slate-400 py-5 text-center">
                  该席位暂未发言
                </Text>
              ) : (
                <View className="flex flex-col gap-2">
                  {inspectedLogs.map((l) => (
                    <View
                      key={l.id}
                      className="rounded-2xl rounded-tl-sm bg-slate-800/90 px-3 py-2 border border-slate-700"
                    >
                      <Text className="block text-xs text-amber-300 mb-0.5">
                        {l.stageLabel}
                      </Text>
                      <Text className="block text-xs leading-5 text-slate-100">
                        {l.content}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
            <Button
              size="sm"
              style={GOLD_BTN_STYLE}
              className="w-full font-bold"
              onClick={() => setInspectSeatNum(null)}
            >
              关闭
            </Button>
          </View>
        </View>
      ) : null}

      {/* 终局上帝视角完整时间线 */}
      {showTruthModal ? (
        <View
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
          onClick={() => setShowTruthModal(false)}
        >
          <View
            className="ww-bubble-enter w-full max-w-md rounded-2xl border border-amber-400/50 bg-slate-900 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <Text
              style={SERIF_TITLE_STYLE}
              className="block text-sm font-bold text-amber-200 mb-2.5"
            >
              ✦ 上帝视角 · 9人底牌与暗夜时间线
            </Text>
            <ScrollView scrollY className="max-h-96 mb-3">
              <View className="grid grid-cols-3 gap-2 mb-3">
                {match.seats.map((s) => (
                  <View
                    key={s.seat}
                    className="rounded-lg overflow-hidden border border-amber-500/30 bg-slate-950 flex items-center gap-1.5 p-1.5"
                  >
                    <Image
                      src={WEREWOLF_ASSETS.roles[s.role]}
                      mode="aspectFill"
                      className="w-8 h-11 rounded shrink-0"
                    />
                    <View className="min-w-0">
                      <Text className="block text-xs font-bold text-amber-200 truncate">
                        {`${s.seat}号${s.isHuman ? '(你)' : ''}`}
                      </Text>
                      <Text className="block text-xs text-slate-300 truncate">
                        {ROLE_SPECS[s.role].name}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              <View className="flex flex-col gap-1.5 rounded-xl bg-slate-950 p-2.5 border border-slate-800">
                {match.truthLogs.map((t) => (
                  <View
                    key={t.id}
                    className="border-b border-slate-800/80 pb-1.5 last:border-b-0 last:pb-0"
                  >
                    <Text className="block text-xs font-semibold text-amber-300">
                      {t.phaseTitle}
                    </Text>
                    <Text className="block text-xs leading-5 text-slate-300">
                      {t.detail}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
            <Button
              size="sm"
              style={GOLD_BTN_STYLE}
              className="w-full font-bold"
              onClick={() => setShowTruthModal(false)}
            >
              返回牌桌
            </Button>
          </View>
        </View>
      ) : null}

      {/* 重开二次确认弹层 */}
      {showRestartConfirmModal ? (
        <View
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-7"
          onClick={() => setShowRestartConfirmModal(false)}
        >
          <View
            className="ww-bubble-enter w-full max-w-xs rounded-2xl border border-amber-400/50 bg-slate-900 p-4 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <View className="flex items-center justify-center gap-1.5 mb-2">
              <RotateCcw size={15} color="#E8C170" strokeWidth={2} />
              <Text
                style={SERIF_TITLE_STYLE}
                className="text-sm font-bold text-amber-200"
              >
                确认重新开局？
              </Text>
            </View>
            <Text className="block text-xs leading-5 text-slate-300 mb-4 text-center">
              当前对局进度与历史发言日志将被清空，并重新随机分配 9 人身份与席位。
            </Text>
            <View className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 border-slate-700 bg-slate-950 text-slate-300"
                onClick={() => setShowRestartConfirmModal(false)}
              >
                取消
              </Button>
              <Button
                size="sm"
                style={GOLD_BTN_STYLE}
                className="flex-1 border border-amber-200/50 font-bold"
                onClick={handleRestartMatch}
              >
                确认重开
              </Button>
            </View>
          </View>
        </View>
      ) : null}

      {/* 全部历史发言日志弹层 */}
      {showLogModal ? (
        <View
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
          onClick={() => setShowLogModal(false)}
        >
          <View
            className="ww-bubble-enter w-full max-w-md rounded-2xl border border-amber-400/45 bg-slate-900 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <View className="flex items-center justify-between mb-2.5">
              <View className="flex items-center gap-1.5">
                <FileText size={15} color="#E8C170" strokeWidth={2} />
                <Text
                  style={SERIF_TITLE_STYLE}
                  className="text-sm font-bold text-amber-200"
                >
                  牌局历史日志
                </Text>
              </View>
              <Text className="text-xs text-slate-400">
                {`共 ${chatFeedEntries.length} 条`}
              </Text>
            </View>
            <ScrollView scrollY className="max-h-96 mb-3">
              {chatFeedEntries.length === 0 ? (
                <Text className="block text-xs text-slate-400 py-8 text-center">
                  暂无历史发言记录
                </Text>
              ) : (
                <View className="flex flex-col gap-2 pr-1">
                  {chatFeedEntries.map((entry) => {
                    if (entry.isSystem) {
                      return (
                        <View
                          key={entry.id}
                          className="rounded-xl bg-slate-950/90 border border-amber-500/20 px-2.5 py-1.5 text-center"
                        >
                          <Text className="block text-xs leading-4 text-amber-200/90 text-center">
                            {entry.content}
                          </Text>
                        </View>
                      )
                    }
                    const isMine = entry.seat === match.humanSeat
                    return (
                      <View
                        key={entry.id}
                        className={`rounded-2xl px-3 py-2 border ${
                          isMine
                            ? 'rounded-tr-sm bg-amber-500/15 border-amber-400/45'
                            : 'rounded-tl-sm bg-slate-800/90 border-slate-700/80'
                        }`}
                      >
                        <View className="flex items-center justify-between mb-0.5">
                          <View className="flex items-center gap-1.5">
                            <Text
                              className={`text-xs font-bold ${
                                isMine ? 'text-amber-300' : 'text-amber-200'
                              }`}
                            >
                              {`${entry.seat}号${isMine ? '·你' : ''}`}
                            </Text>
                            {entry.claimTag !== undefined &&
                            entry.claimTag.length > 0 ? (
                              <Text className="text-xs px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-200">
                                {entry.claimTag}
                              </Text>
                            ) : null}
                          </View>
                          <Text className="text-xs text-slate-500">
                            {entry.stageLabel}
                          </Text>
                        </View>
                        <Text className="block text-xs leading-5 text-slate-100">
                          {entry.content}
                        </Text>
                      </View>
                    )
                  })}
                </View>
              )}
            </ScrollView>
            <Button
              size="sm"
              style={GOLD_BTN_STYLE}
              className="w-full font-bold"
              onClick={() => setShowLogModal(false)}
            >
              返回对局
            </Button>
          </View>
        </View>
      ) : null}
    </View>
  )
}
