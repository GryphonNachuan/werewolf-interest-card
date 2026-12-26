/**
 * 暗夜狼人杀推理局 —— 兴趣卡落地页（一屏锁定上下 3:1 分屏环绕圆桌推理牌桌）
 * 上方 3/4：9 名玩家塔罗头像顺时针环布屏幕四周（本人固定正下方 6 点钟位），合围中央实时发言与行动舞台
 * 下方 1/4：我方专属发言组合、夜晚技能释放与公投操作舱
 * 严格遵循个人页作品规范：无底部 TabBar / 自绘页面切换栏，深色一体式首屏导航避让，Tailwind 原子类优先。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { View, Text, Image, ScrollView } from '@tarojs/components'
import Taro, {
  useLoad,
  useDidShow,
  useDidHide,
  useUnload,
  useShareAppMessage,
} from '@tarojs/taro'
import { Button } from '@open-dy/vibecoding-sdk-taro/ui/button'
import { Badge } from '@open-dy/vibecoding-sdk-taro/ui/badge'
import {
  BookOpen,
  Eye,
  FastForward,
  FileText,
  Moon,
  RotateCcw,
  Shield,
  Sparkles,
  Sun,
} from '@open-dy/lucide-taro'
import { CustomNavSpace } from '@/components/custom-nav-space'
import { WEREWOLF_ASSETS, type RoleId } from '@/shared/werewolf-assets'
import {
  CLAIM_LABELS,
  ROLE_SPECS,
  createNewMatch,
  fastForwardSpeeches,
  getAliveSeats,
  getSeat,
  proceedAfterExileResult,
  revealHumanCard,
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
  SpeechEntry,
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
  backgroundColor: 'rgba(15, 23, 42, 0.88)',
  color: 'rgba(226, 232, 240, 0.48)',
} as const

const SERIF_TITLE_STYLE = {
  fontFamily: '"Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif',
  textShadow: '0 2px 10px rgba(232, 193, 112, 0.28)',
} as const

const ROLE_ORDER: RoleId[] = ['werewolf', 'seer', 'witch', 'hunter', 'villager']

const PK_DEFENSE_OPTIONS: Array<{ tag: string; line: string }> = [
  {
    tag: '被狼冲票',
    line: '我是真好人牌被狼队冲票抗推！请大家看清刚才投我的狼位，改票投对面！',
  },
  {
    tag: '逻辑自洽',
    line: '我的发言逻辑前后一致，对面才是悍跳/冲锋狼阵营，这轮出我好人必亏轮次！',
  },
  {
    tag: '号召改票',
    line: '我身份干净坦荡，请场外清醒好人分清真假预言家视角，把票挂给对面！',
  },
]

type SpeechComposerStep = 'claim' | 'relation' | 'accuse'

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

/**
 * 以玩家本人固定坐镇正下方 6 点钟位（bottomCenter），顺时针环绕排布其余 8 名玩家头像
 */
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
        `我起跳预言家！昨夜查验 ${draft.checkTarget}号 是【${
          draft.checkIsWolf ? '查杀狼人' : '金水好人'
        }】`,
      )
    } else {
      parts.push('我起跳预言家带队盘逻辑')
    }
  } else if (draft.claim === 'witch') {
    parts.push(
      witchSilverSeat !== null
        ? `我起跳女巫，报出银水 ${witchSilverSeat}号`
        : '我起跳女巫牌坐实神职视角',
    )
  } else if (draft.claim === 'hunter') {
    parts.push('我亮出猎人底牌威慑全场，谁冲我直接猎弩带走')
  } else if (draft.claim === 'villager') {
    parts.push('我认闭眼平民好人牌坦荡表水')
  } else {
    parts.push('好人阵营视角盘逻辑')
  }

  if (draft.claim !== 'seer' && draft.supportSeat !== null) {
    parts.push(`明确站边认可 ${draft.supportSeat}号为好人`)
  }

  if (draft.accuseSeat !== null) {
    parts.push(`重点怀疑并号召归票放逐 ${draft.accuseSeat}号！`)
  } else {
    parts.push('暂不强行归票，听完后置位发言再定票型。')
  }

  return parts.join('，')
}

export default function Index() {
  const [match, setMatch] = useState<MatchState>(() => createNewMatch())
  const [entryNotice, setEntryNotice] = useState<string>('')
  const [selectedTarget, setSelectedTarget] = useState<number | null>(null)
  const [speechStep, setSpeechStep] = useState<SpeechComposerStep>('claim')
  const [pkOptionIdx, setPkOptionIdx] = useState<number>(0)

  const [showIdentityModal, setShowIdentityModal] = useState(false)
  const [showRuleModal, setShowRuleModal] = useState(false)
  const [showLogModal, setShowLogModal] = useState(false)
  const [showTruthModal, setShowTruthModal] = useState(false)
  const [inspectSeatNum, setInspectSeatNum] = useState<number | null>(null)

  const [speechDraft, setSpeechDraft] = useState<PlayerSpeechDraft>({
    claim: 'none',
    checkTarget: null,
    checkIsWolf: true,
    supportSeat: null,
    accuseSeat: null,
  })

  useActualTti(true, 'game_ready')

  useLoad((query) => {
    if (query?.fromCard === '1') {
      const cardRole = typeof query?.cardRole === 'string' ? (query.cardRole as RoleId) : null
      const roleTitle = cardRole && ROLE_SPECS[cardRole] ? ROLE_SPECS[cardRole].name : null
      setEntryNotice(
        roleTitle
          ? `已从外层试推局（${roleTitle}视角）入场 · 本局9人席位已重新随机洗牌`
          : '已从外层兴趣卡入场 · 本局9人席位与底牌已随机分配',
      )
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

  const currentSpeakerSeat =
    match.phase === 'day_speech'
      ? match.speechQueue[match.speechCursor] ?? null
      : match.phase === 'day_pk_speech'
        ? match.pkCandidates[match.pkSpeechCursor] ?? null
        : null

  const isHumanSpeaking =
    match.phase === 'day_speech' &&
    currentSpeakerSeat === match.humanSeat &&
    humanPlayer.alive

  const isHumanPkSpeaking =
    match.phase === 'day_pk_speech' &&
    currentSpeakerSeat === match.humanSeat &&
    humanPlayer.alive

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
    setInspectSeatNum(null)
    setShowIdentityModal(false)
    setShowLogModal(false)
    setShowTruthModal(false)
  }, [])

  const handleFlipDealCard = useCallback(() => {
    setMatch((m) => revealHumanCard(m))
  }, [])

  const handleEnterFirstNight = useCallback(() => {
    setEntryNotice('')
    setSelectedTarget(null)
    setMatch((m) => startNightPhase(m))
  }, [])

  const isNightPhase =
    match.phase === 'night_wolf' ||
    match.phase === 'night_seer' ||
    match.phase === 'night_witch'

  // 本轮最新发言条目（供中央圆桌舞台聚光展示）
  const latestRoundSpeech: SpeechEntry | null = useMemo(() => {
    for (let i = match.publicLogs.length - 1; i >= 0; i -= 1) {
      const entry = match.publicLogs[i]
      if (!entry.isSystem && entry.round === match.round) {
        return entry
      }
    }
    return null
  }, [match.publicLogs, match.round])

  // 最近一条遗言或系统播报（供票型结算台同步呈现）
  const latestRoundLastWords: SpeechEntry | null = useMemo(() => {
    for (let i = match.publicLogs.length - 1; i >= 0; i -= 1) {
      const entry = match.publicLogs[i]
      if (!entry.isSystem && entry.stageLabel.includes('遗言') && entry.round === match.round) {
        return entry
      }
    }
    return null
  }, [match.publicLogs, match.round])

  // 场上已起跳身份汇总（供公投阶段快速复盘）
  const claimedSummaryText = useMemo(() => {
    const claimed = match.seats.filter((s) => s.publicClaim !== 'none')
    if (claimed.length === 0) return '场上暂无人公开跳神'
    return claimed
      .map(
        (s) =>
          `${s.seat}号[${CLAIM_LABELS[s.publicClaim]}]${s.alive ? '' : '(出)'}`,
      )
      .join(' · ')
  }, [match.seats])

  // 票型分组汇总（被投目标 -> 投票者列表）
  const voteGroups = useMemo(() => {
    const rec = match.latestVoteRecord
    if (!rec) return []
    const map = new Map<number | null, number[]>()
    for (const v of rec.votes) {
      const list = map.get(v.targetSeat) ?? []
      list.push(v.voterSeat)
      map.set(v.targetSeat, list)
    }
    return Array.from(map.entries()).sort((a, b) => {
      if (a[0] === null) return 1
      if (b[0] === null) return -1
      return b[1].length - a[1].length
    })
  }, [match.latestVoteRecord])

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

  // 点击四周任意玩家头像：技能/投票/发言选人阶段直接锁定目标，其余时刻查阅发言档案或自身底牌
  const handleAvatarTap = useCallback(
    (seatNum: number) => {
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
          setSelectedTarget(seatNum)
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

  // 渲染四周环绕的单个玩家头像节点（含3:4塔罗立绘、生存印章、跳神角标、发言光环与投票轨迹）
  const renderPerimeterAvatar = (seatNum: number) => {
    const s = getSeat(match, seatNum)
    const isSpeaking = currentSpeakerSeat === s.seat && s.alive
    const isWolfMate =
      humanPlayer.role === 'werewolf' && s.role === 'werewolf'
    const showRealRole =
      match.phase === 'game_over' || s.isHuman || isWolfMate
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

    const frameBorderClass = isTargeted
      ? 'border-2 border-rose-400 shadow-md'
      : isSpeaking
        ? 'border-2 border-amber-300 shadow-md'
        : s.isHuman && s.alive
          ? 'border-2 border-amber-400/85'
          : !s.alive
            ? 'border border-slate-800 opacity-60'
            : 'border border-amber-500/35'

    let statusText = '在场'
    let statusClass = 'bg-slate-900/90 text-slate-300 border border-slate-800'

    if (match.phase === 'exile_result' && voteCastByThisSeat !== undefined) {
      statusText =
        voteCastByThisSeat.targetSeat !== null
          ? `投${voteCastByThisSeat.targetSeat}号`
          : '弃票'
      statusClass =
        voteCastByThisSeat.targetSeat !== null
          ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
          : 'bg-slate-900 text-slate-400 border border-slate-800'
    } else if (isTargeted) {
      statusText = '◎锁定'
      statusClass = 'bg-rose-500/30 text-rose-200 border border-rose-400/60 font-semibold'
    } else if (isSpeaking) {
      statusText = '发言中'
      statusClass = 'bg-amber-400/25 text-amber-200 border border-amber-300/60 font-semibold'
    } else if (!s.alive) {
      statusText = showRealRole ? ROLE_SPECS[s.role].name : '已出局'
      statusClass = 'bg-slate-950/90 text-slate-500 border border-slate-800/80'
    } else if (showRealRole) {
      statusText = ROLE_SPECS[s.role].name
      statusClass =
        s.role === 'werewolf'
          ? 'bg-rose-950/90 text-rose-200 border border-rose-400/40'
          : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
    } else if (s.publicClaim !== 'none') {
      statusText = CLAIM_LABELS[s.publicClaim]
      statusClass = 'bg-indigo-950/90 text-indigo-200 border border-indigo-400/40'
    }

    return (
      <View
        key={s.seat}
        onClick={() => handleAvatarTap(s.seat)}
        className="w-14 shrink-0 flex flex-col items-center select-none"
      >
        <View
          className={`relative w-12 h-14 rounded-lg overflow-hidden bg-slate-900 ${frameBorderClass}`}
        >
          <Image
            src={avatarSrc}
            mode="aspectFill"
            className="w-full h-full"
          />

          {/* 左上角座位铭牌 */}
          <View
            className={`absolute top-0 left-0 px-1 py-0.5 rounded-br ${
              s.isHuman
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-950/90 text-amber-100 border-r border-b border-amber-400/35'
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

          {/* 右上角查验/狼友/PK角标 */}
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
                {seerChecked.isWolf ? '杀' : '金'}
              </Text>
            </View>
          ) : isWolfMate && !s.isHuman ? (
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

          {/* 生存状态遮罩：淘汰出局火漆章 */}
          {!s.alive ? (
            <View className="absolute inset-0 bg-slate-950/75 flex items-center justify-center">
              <View className="px-1 py-0.5 rounded bg-rose-950/95 border border-rose-400/70">
                <Text className="block text-xs leading-none font-bold text-rose-200">
                  {getOutStampText(s.outReason)}
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* 头像下方状态/身份胶囊 */}
        <View className={`mt-0.5 w-full rounded px-1 py-0.5 text-center ${statusClass}`}>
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

  return (
    <View className="h-screen max-h-screen overflow-hidden flex flex-col bg-slate-950 text-slate-100">
      <CustomNavSpace />

      {/* 顶部紧凑一体式状态栏（不占中间关注区，无底部 TabBar） */}
      <View className="shrink-0 px-3 py-1.5 flex items-center justify-between gap-1.5 border-b border-amber-500/20 bg-slate-950">
        <View className="flex items-center gap-1.5 min-w-0">
          <View className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/15 border border-amber-400/40">
            {isNightPhase ? (
              <Moon size={13} color="#E8C170" strokeWidth={2} />
            ) : (
              <Sun size={13} color="#E8C170" strokeWidth={2} />
            )}
          </View>
          <View className="min-w-0">
            <Text
              style={SERIF_TITLE_STYLE}
              className="block text-xs font-bold text-amber-100 whitespace-nowrap"
            >
              {match.phase === 'deal'
                ? '✦ 开局随机发牌'
                : match.phase === 'game_over'
                  ? '✦ 终局底牌揭晓'
                  : isNightPhase
                    ? `☾ 第${match.round}夜·暗夜行动`
                    : `✦ 第${match.round}天·圆桌博弈`}
            </Text>
            <Text className="block text-xs text-slate-400 whitespace-nowrap">
              {`在场 ${alivePlayers.length}/9 · ${match.humanSeat}号(你)`}
            </Text>
          </View>
        </View>

        <View className="flex items-center gap-1.5 shrink-0">
          {match.cardRevealed ? (
            <Button
              variant="outline"
              size="xs"
              className="border-amber-400/40 bg-slate-900/90 text-amber-200 px-2"
              onClick={() => setShowIdentityModal(true)}
            >
              <Eye size={12} color="#FDE68A" strokeWidth={2} />
              <Text className="ml-0.5 text-xs text-amber-200">底牌</Text>
            </Button>
          ) : null}
          {match.phase !== 'deal' ? (
            <Button
              variant="outline"
              size="xs"
              className="border-slate-700 bg-slate-900/90 text-slate-200 px-2"
              onClick={() => setShowLogModal(true)}
            >
              <FileText size={12} color="#CBD5E1" strokeWidth={2} />
              <Text className="ml-0.5 text-xs text-slate-200">记录</Text>
            </Button>
          ) : null}
          <Button
            variant="outline"
            size="xs"
            className="border-slate-700 bg-slate-900/90 text-slate-200 px-2"
            onClick={() => setShowRuleModal(true)}
          >
            <BookOpen size={12} color="#CBD5E1" strokeWidth={2} />
            <Text className="ml-0.5 text-xs text-slate-200">图鉴</Text>
          </Button>
          <Button
            variant="outline"
            size="xs"
            className="border-slate-700 bg-slate-900/90 text-slate-200 px-2"
            onClick={handleRestartMatch}
          >
            <RotateCcw size={12} color="#CBD5E1" strokeWidth={2} />
          </Button>
        </View>
      </View>

      {/* ==================== 阶段 1：开局一屏随机抽身份仪式 ==================== */}
      {match.phase === 'deal' ? (
        <View className="flex-1 min-h-0 px-4 py-3 flex flex-col justify-between">
          <View className="flex flex-col gap-2">
            {entryNotice.length > 0 ? (
              <View className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1.5">
                <Text className="block text-xs text-amber-200">{entryNotice}</Text>
              </View>
            ) : null}

            <View className="flex items-center justify-between rounded-xl border border-amber-500/25 bg-slate-900/85 px-3 py-2">
              <Text className="text-xs text-amber-100">
                9人标准局（3狼 · 预女猎 · 3民）
              </Text>
              <Badge className="bg-amber-500/20 text-amber-200 border border-amber-400/40">
                屠边获胜
              </Badge>
            </View>
          </View>

          <View className="flex-1 min-h-0 my-2.5 rounded-2xl border border-amber-500/30 bg-slate-900/90 p-4 flex flex-col items-center justify-center">
            <Text
              style={SERIF_TITLE_STYLE}
              className="block text-base font-bold text-amber-100 mb-1"
            >
              {`✦ 本局你已随机落座【${match.humanSeat}号席位】 ✦`}
            </Text>
            <Text className="block text-xs text-slate-400 mb-3 text-center">
              {match.cardRevealed
                ? `已揭晓底牌【${humanRoleSpec.name}】，入夜后将坐镇圆桌正下方席位`
                : '点击下方鎏金星盘暗牌，揭晓你的本局隐藏身份'}
            </Text>

            <View
              className={`relative rounded-xl overflow-hidden border-2 border-amber-400/75 shadow-lg bg-slate-950 mb-3.5 shrink-0 ${
                match.cardRevealed ? 'w-36 h-48' : 'w-44 h-60'
              }`}
              onClick={() => {
                if (!match.cardRevealed) handleFlipDealCard()
              }}
            >
              <Image
                src={WEREWOLF_ASSETS.roles[humanPlayer.role]}
                mode="aspectFill"
                className="absolute inset-0 w-full h-full rounded-xl"
              />
              <Image
                src={WEREWOLF_ASSETS.cardBack}
                mode="aspectFill"
                className={`absolute inset-0 w-full h-full rounded-xl transition-opacity duration-200 ${
                  match.cardRevealed ? 'opacity-0' : 'opacity-100'
                }`}
              />
            </View>

            {match.cardRevealed ? (
              <View className="w-full rounded-xl bg-slate-950/90 border border-amber-500/25 p-3">
                <View className="flex items-center justify-between mb-1">
                  <Text
                    style={SERIF_TITLE_STYLE}
                    className="text-sm font-bold text-amber-100"
                  >
                    {`${match.humanSeat}号 · ${humanRoleSpec.name}`}
                  </Text>
                  <Badge
                    className={
                      humanRoleSpec.camp === 'wolf'
                        ? 'bg-rose-500/20 text-rose-200 border border-rose-400/50'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                    }
                  >
                    {humanRoleSpec.badgeText}
                  </Badge>
                </View>
                <Text className="block text-xs leading-5 text-slate-300 mb-1">
                  {humanRoleSpec.abilityDesc}
                </Text>
                {humanPlayer.role === 'werewolf' ? (
                  <Text className="block text-xs font-medium text-rose-300">
                    {`你的本局狼队友：${wolfTeammates.map((w) => `${w.seat}号`).join('、')}`}
                  </Text>
                ) : (
                  <Text className="block text-xs text-amber-300/90">
                    {`获胜目标：${humanRoleSpec.winGoal}`}
                  </Text>
                )}
              </View>
            ) : null}
          </View>

          <View className="shrink-0 flex gap-2.5">
            {!match.cardRevealed ? (
              <Button
                size="lg"
                style={GOLD_BTN_STYLE}
                className="flex-1 border border-amber-200/50 font-bold"
                onClick={handleFlipDealCard}
              >
                点击翻开本局身份牌
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="lg"
                  className="border-amber-500/30 bg-slate-900 text-slate-200"
                  onClick={handleRestartMatch}
                >
                  重洗换局
                </Button>
                <Button
                  size="lg"
                  style={GOLD_BTN_STYLE}
                  className="flex-1 border border-amber-200/50 font-bold"
                  onClick={handleEnterFirstNight}
                >
                  天黑闭眼 · 进入圆桌对局
                </Button>
              </>
            )}
          </View>
        </View>
      ) : (
        /* ==================== 阶段 2～终局：上下 3:1 分屏环绕圆桌对局 ==================== */
        <View className="flex-1 min-h-0 flex flex-col">
          {/* -------------------- 上方 ~3/4：四周环绕玩家头像 + 中央发言/行为舞台 -------------------- */}
          <View className="basis-3/4 min-h-0 px-2 pt-1.5 pb-1 flex flex-col justify-between overflow-hidden">
            {/* 顶边 2 席 + 圆桌阵位铭牌 */}
            <View className="shrink-0 flex items-center justify-between px-5">
              {renderPerimeterAvatar(perimeterSeats.topLeft)}
              <View className="px-2.5 py-1 rounded-full border border-amber-500/20 bg-slate-900/75 text-center">
                <Text
                  style={SERIF_TITLE_STYLE}
                  className="block text-xs font-semibold text-amber-200/90"
                >
                  {isNightPhase ? '☾ 暗夜闭眼回合' : '✦ 顺时针圆桌席'}
                </Text>
                <Text className="block text-xs text-slate-400">
                  点头像选目标/查档案
                </Text>
              </View>
              {renderPerimeterAvatar(perimeterSeats.topRight)}
            </View>

            {/* 中段：左侧 2 席 | 中央核心发言与行为舞台 | 右侧 2 席 */}
            <View className="flex-1 min-h-0 my-1 flex items-stretch gap-1.5">
              {/* 左边缘 2 席（由上至下逆序，构成顺时针左弧） */}
              <View className="w-14 shrink-0 flex flex-col justify-around items-center">
                {renderPerimeterAvatar(perimeterSeats.leftUpper)}
                {renderPerimeterAvatar(perimeterSeats.leftLower)}
              </View>

              {/* 中央核心舞台：所有发言、技能指引、公投票型与胜负结算均聚焦于此 */}
              <View className="flex-1 min-w-0 min-h-0 rounded-2xl border border-amber-500/30 bg-slate-900/85 p-2.5 flex flex-col justify-between overflow-hidden shadow-lg">
                {/* 舞台顶栏：当前阶段徽标 + 历史记录抽屉入口 */}
                <View className="shrink-0 flex items-center justify-between gap-1 border-b border-amber-500/15 pb-1.5 mb-1.5">
                  <Text
                    style={SERIF_TITLE_STYLE}
                    className="block text-xs font-bold text-amber-200 truncate"
                  >
                    {match.phase === 'night_wolf'
                      ? `☾ 第${match.round}夜 · 狼人狩猎`
                      : match.phase === 'night_seer'
                        ? `☾ 第${match.round}夜 · 水晶球查验`
                        : match.phase === 'night_witch'
                          ? `☾ 第${match.round}夜 · 炼金双药`
                          : match.phase === 'hunter_shoot'
                            ? '✦ 猎人出局反击'
                            : match.phase === 'day_speech'
                              ? `☀ 顺位发言 ${Math.min(match.speechCursor + 1, match.speechQueue.length)}/${match.speechQueue.length}`
                              : match.phase === 'day_vote'
                                ? `✦ 第${match.round}天 · 放逐公投`
                                : match.phase === 'day_pk_speech'
                                  ? '✦ 平票 PK 台辩词'
                                  : match.phase === 'day_pk_vote'
                                    ? '✦ 二次 PK 决胜投票'
                                    : match.phase === 'exile_result'
                                      ? '✦ 公投票型揭晓'
                                      : '✦ 终局胜负揭晓'}
                  </Text>
                  <View
                    className="px-1.5 py-0.5 rounded bg-slate-950/90 border border-amber-500/25 shrink-0"
                    onClick={() => setShowLogModal(true)}
                  >
                    <Text className="block text-xs text-amber-200/90">
                      {`记录(${match.publicLogs.length})`}
                    </Text>
                  </View>
                </View>

                {/* 舞台中心动态内容 */}
                <View className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
                  {/* 1. 夜晚狼人舞台 */}
                  {match.phase === 'night_wolf' ? (
                    <View className="flex-1 flex flex-col items-center justify-center text-center px-1">
                      <Image
                        src={WEREWOLF_ASSETS.roles.werewolf}
                        mode="aspectFill"
                        className="w-14 h-20 rounded-lg border border-rose-400/60 mb-2 shrink-0"
                      />
                      <Text
                        style={SERIF_TITLE_STYLE}
                        className="block text-sm font-bold text-rose-200 mb-1"
                      >
                        狼人请睁眼 · 锁定刀口
                      </Text>
                      <Text className="block text-xs leading-4 text-slate-300 mb-2">
                        {wolfTeammates.length > 0
                          ? `同伴：${wolfTeammates
                              .map((w) => `${w.seat}号${w.alive ? '' : '(出)'}`)
                              .join('、')}（首夜可自刀博银水）`
                          : '你是场上唯一孤狼，请谨慎择刀'}
                      </Text>
                      <View className="w-full rounded-lg bg-slate-950/90 border border-rose-400/30 px-2 py-1.5">
                        <Text className="block text-xs font-semibold text-rose-200">
                          {selectedTarget !== null
                            ? `◎ 已锁定袭击【${selectedTarget}号】，点下方确认`
                            : '请点击四周存活玩家头像或下方号码选目标'}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {/* 2. 夜晚预言家舞台 */}
                  {match.phase === 'night_seer' ? (
                    <View className="flex-1 flex flex-col items-center justify-center text-center px-1">
                      <Image
                        src={WEREWOLF_ASSETS.roles.seer}
                        mode="aspectFill"
                        className="w-14 h-20 rounded-lg border border-amber-400/60 mb-2 shrink-0"
                      />
                      <Text
                        style={SERIF_TITLE_STYLE}
                        className="block text-sm font-bold text-amber-200 mb-1"
                      >
                        预言家请睁眼 · 查验真伪
                      </Text>
                      <Text className="block text-xs leading-4 text-slate-300 mb-2">
                        {match.realSeerChecks.length > 0
                          ? `已验：${match.realSeerChecks
                              .map((c) => `${c.targetSeat}号=${c.isWolf ? '查杀' : '金水'}`)
                              .join(' · ')}`
                          : '查验任意席位建立首条铁逻辑线索'}
                      </Text>
                      <View className="w-full rounded-lg bg-slate-950/90 border border-amber-400/30 px-2 py-1.5">
                        <Text className="block text-xs font-semibold text-amber-200">
                          {selectedTarget !== null
                            ? `◎ 已锁定查验【${selectedTarget}号】，点下方确认`
                            : '请点击四周任意未知头像或下方号码查验'}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {/* 3. 夜晚女巫舞台 */}
                  {match.phase === 'night_witch' ? (
                    <View className="flex-1 flex flex-col items-center justify-center text-center px-1">
                      <Image
                        src={WEREWOLF_ASSETS.roles.witch}
                        mode="aspectFill"
                        className="w-14 h-20 rounded-lg border border-emerald-400/60 mb-2 shrink-0"
                      />
                      <Text
                        style={SERIF_TITLE_STYLE}
                        className="block text-sm font-bold text-emerald-200 mb-1"
                      >
                        女巫请睁眼 · 双药抉择
                      </Text>
                      <View className="w-full rounded-lg bg-slate-950/90 border border-emerald-400/30 px-2 py-1.5 mb-1.5">
                        <Text className="block text-xs leading-4 text-emerald-200">
                          {match.witchAntidoteLeft && match.tonightWolfTarget !== null
                            ? `今夜狼刀：【${match.tonightWolfTarget}号】遭袭${
                                isWitchSelfSaveBlocked ? '（次夜禁自救）' : ''
                              }`
                            : '解药已用尽（无法获知今夜刀口）'}
                        </Text>
                      </View>
                      <Text className="block text-xs leading-4 text-slate-300">
                        {selectedTarget !== null
                          ? `◎ 已选毒药目标【${selectedTarget}号】，点下方施毒`
                          : `解药:${match.witchAntidoteLeft ? '可用' : '空'} · 毒药:${
                              match.witchPoisonLeft ? '点四周头像施毒' : '空'
                            }`}
                      </Text>
                    </View>
                  ) : null}

                  {/* 4. 猎人反击舞台 */}
                  {match.phase === 'hunter_shoot' ? (
                    <View className="flex-1 flex flex-col items-center justify-center text-center px-1">
                      <Image
                        src={WEREWOLF_ASSETS.roles.hunter}
                        mode="aspectFill"
                        className="w-14 h-20 rounded-lg border border-amber-400/70 mb-2 shrink-0"
                      />
                      <Text
                        style={SERIF_TITLE_STYLE}
                        className="block text-sm font-bold text-amber-200 mb-1"
                      >
                        猎人亮牌反击 · 猎弩锁定
                      </Text>
                      <Text className="block text-xs leading-4 text-slate-300 mb-2">
                        你已出局且非毒杀，可点击四周存活头像发动猎弩带走一人，或压弩放弃。
                      </Text>
                      <View className="w-full rounded-lg bg-slate-950/90 border border-amber-400/35 px-2 py-1.5">
                        <Text className="block text-xs font-semibold text-amber-200">
                          {selectedTarget !== null
                            ? `◎ 已瞄准【${selectedTarget}号】，点下方开弩`
                            : '请点击四周存活玩家头像选定带走目标'}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {/* 5. 白天顺位发言 & 平票 PK 辩词舞台 */}
                  {match.phase === 'day_speech' || match.phase === 'day_pk_speech' ? (
                    <View className="flex-1 min-h-0 flex flex-col justify-between gap-1.5">
                      {/* 顶部破晓死讯条 */}
                      <View className="shrink-0 rounded-lg bg-amber-500/10 border border-amber-400/25 px-2 py-1">
                        <Text className="block text-xs leading-4 text-amber-200 line-clamp-2">
                          {match.phase === 'day_pk_speech'
                            ? `平票PK台：${match.pkCandidates.map((c) => `${c}号`).join(' vs ')} 轮流拉票`
                            : match.dawnAnnouncement}
                        </Text>
                      </View>

                      {/* 中央主聚光发言气泡 */}
                      <View className="flex-1 min-h-0 rounded-xl bg-slate-950/90 border border-amber-500/25 p-2 flex flex-col justify-between">
                        {isHumanSpeaking || isHumanPkSpeaking ? (
                          <>
                            <View className="shrink-0 flex items-center justify-between mb-1">
                              <Text className="text-xs font-bold text-amber-300">
                                {`轮到你（${match.humanSeat}号·${humanRoleSpec.name}）发言`}
                              </Text>
                              <Badge className="bg-amber-500/20 text-amber-200 border border-amber-400/40">
                                实时拟稿
                              </Badge>
                            </View>
                            <ScrollView scrollY className="flex-1 min-h-0">
                              <Text className="block text-xs leading-5 text-amber-100">
                                {isHumanPkSpeaking
                                  ? `「${PK_DEFENSE_OPTIONS[pkOptionIdx]?.line ?? ''}」`
                                  : `「${speechPreviewText}」`}
                              </Text>
                              {latestRoundSpeech !== null ? (
                                <View className="mt-2 pt-1.5 border-t border-slate-800">
                                  <Text className="block text-xs text-slate-400">
                                    {`上麦 ${latestRoundSpeech.seat}号：${latestRoundSpeech.content}`}
                                  </Text>
                                </View>
                              ) : null}
                            </ScrollView>
                          </>
                        ) : latestRoundSpeech !== null ? (
                          <>
                            <View className="shrink-0 flex items-center justify-between gap-1 mb-1">
                              <Text className="text-xs font-bold text-amber-300 truncate">
                                {`${latestRoundSpeech.seat}号${
                                  latestRoundSpeech.seat === match.humanSeat ? '(你)' : ''
                                } 发言`}
                              </Text>
                              {latestRoundSpeech.claimTag !== undefined &&
                              latestRoundSpeech.claimTag.length > 0 ? (
                                <Text className="text-xs px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-200 shrink-0">
                                  {latestRoundSpeech.claimTag}
                                </Text>
                              ) : null}
                            </View>
                            <ScrollView scrollY className="flex-1 min-h-0">
                              <Text className="block text-xs leading-5 text-slate-100">
                                {latestRoundSpeech.content}
                              </Text>
                            </ScrollView>
                          </>
                        ) : (
                          <View className="flex-1 flex flex-col items-center justify-center text-center px-2">
                            <Text
                              style={SERIF_TITLE_STYLE}
                              className="block text-sm font-bold text-amber-200 mb-1"
                            >
                              白昼圆桌议事开启
                            </Text>
                            <Text className="block text-xs leading-5 text-slate-300">
                              {currentSpeakerSeat !== null
                                ? `本轮由【${currentSpeakerSeat}号】率先发言，点击下方按钮逐步听麦或快进至你发言。`
                                : '发言即将进入放逐公投'}
                            </Text>
                          </View>
                        )}

                        <View className="shrink-0 pt-1 mt-1 border-t border-slate-800/90 flex items-center justify-between">
                          <Text className="text-xs text-slate-400">
                            {currentSpeakerSeat !== null
                              ? `当前麦序：${currentSpeakerSeat}号${
                                  currentSpeakerSeat === match.humanSeat ? '(你)' : ''
                                }`
                              : '全员发言完毕'}
                          </Text>
                          <Text className="text-xs text-amber-300/80">
                            四周金框为麦序席
                          </Text>
                        </View>
                      </View>
                    </View>
                  ) : null}

                  {/* 6. 白天公投 & 二次 PK 投票舞台 */}
                  {match.phase === 'day_vote' || match.phase === 'day_pk_vote' ? (
                    <View className="flex-1 flex flex-col justify-between gap-2 py-0.5">
                      <View className="rounded-xl bg-slate-950/90 border border-amber-500/20 p-2">
                        <Text className="block text-xs font-semibold text-amber-200 mb-1">
                          场上公开跳神线索：
                        </Text>
                        <Text className="block text-xs leading-4 text-slate-300">
                          {claimedSummaryText}
                        </Text>
                      </View>

                      <View className="flex-1 rounded-xl bg-slate-950/90 border border-amber-400/35 p-2.5 flex flex-col items-center justify-center text-center">
                        <Text
                          style={SERIF_TITLE_STYLE}
                          className="block text-sm font-bold text-amber-100 mb-1"
                        >
                          {match.phase === 'day_pk_vote'
                            ? `PK决胜投票（${match.pkCandidates.map((n) => `${n}号`).join(' vs ')}）`
                            : `第 ${match.round} 天圆桌放逐公投`}
                        </Text>
                        <Text className="block text-xs leading-4 text-slate-300">
                          {!humanPlayer.alive
                            ? '你已出局旁观，点击下方按钮揭晓全场票型'
                            : match.phase === 'day_pk_vote' && !isPkVoter
                              ? '你位于PK台上本轮免投，点击下方揭晓台下决胜票型'
                              : selectedTarget === -1
                                ? '◎ 已选择【弃票】，点击下方开票'
                                : selectedTarget !== null
                                  ? `◎ 已锁定放逐【${selectedTarget}号】，点击下方确认投票`
                                  : '请直接点击四周玩家头像或下方席位号投票'}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {/* 7. 票型公示与遗言舞台 */}
                  {match.phase === 'exile_result' && match.latestVoteRecord !== null ? (
                    <View className="flex-1 min-h-0 flex flex-col justify-between gap-1.5">
                      <View className="shrink-0 rounded-lg bg-rose-500/15 border border-rose-400/40 px-2 py-1.5 text-center">
                        <Text
                          style={SERIF_TITLE_STYLE}
                          className="block text-xs font-bold text-amber-100"
                        >
                          {match.latestVoteRecord.exiledSeat !== null
                            ? `✦ ${match.latestVoteRecord.exiledSeat}号 被公投放逐出局 ✦`
                            : '✦ 平票平安日 · 本轮无人放逐 ✦'}
                        </Text>
                      </View>

                      <ScrollView scrollY className="flex-1 min-h-0 rounded-xl bg-slate-950/90 border border-slate-800 p-2">
                        <View className="flex flex-col gap-1.5">
                          {voteGroups.map(([target, voters]) => (
                            <View
                              key={target === null ? 'abstain' : String(target)}
                              className="flex items-start justify-between gap-1.5 text-xs border-b border-slate-800/70 pb-1"
                            >
                              <Text className="text-xs font-bold text-amber-300 shrink-0">
                                {target !== null
                                  ? `投 ${target}号(${voters.length}票)`
                                  : `弃票(${voters.length})`}
                              </Text>
                              <Text className="text-xs text-slate-300 text-right">
                                {voters.map((v) => `${v}号`).join('、')}
                              </Text>
                            </View>
                          ))}
                          {latestRoundLastWords !== null ? (
                            <View className="pt-1">
                              <Text className="block text-xs font-semibold text-rose-300 mb-0.5">
                                {`${latestRoundLastWords.seat}号放逐遗言：`}
                              </Text>
                              <Text className="block text-xs leading-4 text-slate-200">
                                {latestRoundLastWords.content}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </ScrollView>
                    </View>
                  ) : null}

                  {/* 8. 终局胜负揭晓舞台（四周9席同步翻开真实底牌） */}
                  {match.phase === 'game_over' ? (
                    <View className="flex-1 flex flex-col items-center justify-between py-1 text-center">
                      <View
                        className={`w-full rounded-xl p-2.5 border ${
                          humanCampWon
                            ? 'bg-emerald-500/15 border-emerald-400/50'
                            : 'bg-rose-500/15 border-rose-400/50'
                        }`}
                      >
                        <View className="flex items-center justify-center gap-1 mb-1">
                          <Sparkles
                            size={15}
                            color={humanCampWon ? '#6EE7B7' : '#FDA4AF'}
                            strokeWidth={2}
                          />
                          <Text
                            style={SERIF_TITLE_STYLE}
                            className="text-sm font-bold text-amber-100"
                          >
                            {humanCampWon
                              ? `推理胜利 · ${humanRoleSpec.badgeText}获胜`
                              : `对局落败 · 你是${match.humanSeat}号${humanRoleSpec.name}`}
                          </Text>
                        </View>
                        <Text className="block text-xs leading-4 text-slate-200">
                          {match.winReason}
                        </Text>
                      </View>

                      <Text className="block text-xs text-amber-200/90 px-1">
                        四周 9 个席位头像已全部翻开真实塔罗身份牌，点击任意头像可回看其发言。
                      </Text>

                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full border-amber-400/50 bg-slate-950 text-amber-200"
                        onClick={() => setShowTruthModal(true)}
                      >
                        查看上帝视角完整暗夜时间线
                      </Button>
                    </View>
                  ) : null}
                </View>
              </View>

              {/* 右边缘 2 席（由上至下构成顺时针右弧） */}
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

          {/* -------------------- 下方 ~1/4：我方发言与技能/公投专属操作舱 -------------------- */}
          <View className="basis-1/4 min-h-0 shrink-0 border-t border-amber-400/30 bg-slate-900/95 px-3 py-2 flex flex-col justify-between overflow-hidden">
            {/* A. 白天听取 AI 顺位发言操作舱 */}
            {match.phase === 'day_speech' && !isHumanSpeaking ? (
              <View className="flex-1 flex flex-col justify-between">
                <View className="flex items-center justify-between">
                  <Text className="text-xs text-amber-200 font-semibold">
                    {`我方席位：${match.humanSeat}号 · ${humanRoleSpec.name}${
                      humanPlayer.alive ? '' : '（已出局旁观）'
                    }`}
                  </Text>
                  <Text className="text-xs text-slate-400">
                    {currentSpeakerSeat !== null
                      ? `待听取 ${currentSpeakerSeat}号`
                      : '准备投票'}
                  </Text>
                </View>

                <Text className="block text-xs text-slate-400 truncate">
                  提示：点击上方四周任意头像可随时调阅该席位历史发言记录
                </Text>

                <View className="flex gap-2.5">
                  <Button
                    size="lg"
                    style={GOLD_BTN_STYLE}
                    className="flex-1 border border-amber-200/50 font-bold"
                    onClick={() => setMatch((m) => stepDaySpeech(m))}
                  >
                    {currentSpeakerSeat !== null
                      ? `听取 ${currentSpeakerSeat}号 发言`
                      : '进入放逐公投'}
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-amber-400/40 bg-slate-950 text-amber-200 px-3"
                    onClick={() => setMatch((m) => fastForwardSpeeches(m))}
                  >
                    <FastForward size={14} color="#FDE68A" strokeWidth={2} />
                    <Text className="ml-1 text-xs text-amber-200">快进</Text>
                  </Button>
                </View>
              </View>
            ) : null}

            {/* B. 轮到我方白天发言：三段紧凑标签式战术操作舱（全量可见无横向截断） */}
            {isHumanSpeaking ? (
              <View className="flex-1 min-h-0 flex flex-col justify-between gap-1">
                {/* 顶部三段维度切换胶囊 */}
                <View className="shrink-0 grid grid-cols-3 gap-1.5">
                  <View
                    onClick={() => setSpeechStep('claim')}
                    className={`rounded-md px-1.5 py-1 text-center border ${
                      speechStep === 'claim'
                        ? 'bg-amber-400/20 border-amber-300 text-amber-100'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <Text className="block text-xs font-semibold truncate text-center">
                      {`①身份:${
                        speechDraft.claim === 'none'
                          ? '表水'
                          : CLAIM_LABELS[speechDraft.claim]
                      }`}
                    </Text>
                  </View>

                  <View
                    onClick={() => setSpeechStep('relation')}
                    className={`rounded-md px-1.5 py-1 text-center border ${
                      speechStep === 'relation'
                        ? 'bg-amber-400/20 border-amber-300 text-amber-100'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <Text className="block text-xs font-semibold truncate text-center">
                      {speechDraft.claim === 'seer'
                        ? `②查验:${
                            speechDraft.checkTarget !== null
                              ? `${speechDraft.checkTarget}${speechDraft.checkIsWolf ? '杀' : '金'}`
                              : '未选'
                          }`
                        : `②站边:${
                            speechDraft.supportSeat !== null
                              ? `${speechDraft.supportSeat}号`
                              : '独立'
                          }`}
                    </Text>
                  </View>

                  <View
                    onClick={() => setSpeechStep('accuse')}
                    className={`rounded-md px-1.5 py-1 text-center border ${
                      speechStep === 'accuse'
                        ? 'bg-amber-400/20 border-amber-300 text-amber-100'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <Text className="block text-xs font-semibold truncate text-center">
                      {`③归票:${
                        speechDraft.accuseSeat !== null
                          ? `${speechDraft.accuseSeat}号`
                          : '不归'
                      }`}
                    </Text>
                  </View>
                </View>

                {/* 中段：紧凑5列宫格选项（无横向截断，同时支持点上方四周头像选号） */}
                {speechStep === 'claim' ? (
                  <View className="grid grid-cols-5 gap-1">
                    {(
                      [
                        ['none', '表水'],
                        ['villager', '认平民'],
                        ['seer', '跳预言'],
                        ['witch', '跳女巫'],
                        ['hunter', '跳猎人'],
                      ] as Array<[PublicClaim, string]>
                    ).map(([val, label]) => (
                      <View
                        key={val}
                        onClick={() =>
                          setSpeechDraft((d) => ({ ...d, claim: val }))
                        }
                        className={`rounded-md py-1.5 text-center border ${
                          speechDraft.claim === val
                            ? 'bg-amber-400 border-amber-300 text-slate-950 font-bold'
                            : 'bg-slate-950 border-slate-700 text-slate-200'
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
                  <View className="grid grid-cols-5 gap-1">
                    <View
                      onClick={() =>
                        setSpeechDraft((d) => ({ ...d, checkIsWolf: false }))
                      }
                      className={`rounded-md py-1 text-center border ${
                        !speechDraft.checkIsWolf
                          ? 'bg-emerald-500 border-emerald-300 font-bold'
                          : 'bg-slate-950 border-slate-700'
                      }`}
                    >
                      <Text
                        className={`block text-xs leading-none text-center ${
                          !speechDraft.checkIsWolf
                            ? 'text-slate-950 font-bold'
                            : 'text-slate-300'
                        }`}
                      >
                        金水
                      </Text>
                    </View>
                    <View
                      onClick={() =>
                        setSpeechDraft((d) => ({ ...d, checkIsWolf: true }))
                      }
                      className={`rounded-md py-1 text-center border ${
                        speechDraft.checkIsWolf
                          ? 'bg-rose-600 border-rose-400 font-bold'
                          : 'bg-slate-950 border-slate-700'
                      }`}
                    >
                      <Text
                        className={`block text-xs leading-none text-center ${
                          speechDraft.checkIsWolf
                            ? 'text-white font-bold'
                            : 'text-slate-300'
                        }`}
                      >
                        查杀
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
                          className={`rounded-md py-1 text-center border ${
                            speechDraft.checkTarget === s.seat
                              ? 'bg-amber-400 border-amber-200 font-bold'
                              : 'bg-slate-950 border-slate-700'
                          }`}
                        >
                          <Text
                            className={`block text-xs leading-none text-center ${
                              speechDraft.checkTarget === s.seat
                                ? 'text-slate-950 font-bold'
                                : 'text-slate-200'
                            }`}
                          >
                            {`${s.seat}号`}
                          </Text>
                        </View>
                      ))}
                  </View>
                ) : null}

                {speechStep === 'relation' && speechDraft.claim !== 'seer' ? (
                  <View className="grid grid-cols-5 gap-1">
                    <View
                      onClick={() =>
                        setSpeechDraft((d) => ({ ...d, supportSeat: null }))
                      }
                      className={`rounded-md py-1 text-center border ${
                        speechDraft.supportSeat === null
                          ? 'bg-slate-700 border-slate-500 font-semibold'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <Text className="block text-xs leading-none text-center text-slate-200">
                        独立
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
                          className={`rounded-md py-1 text-center border ${
                            speechDraft.supportSeat === s.seat
                              ? 'bg-emerald-500 border-emerald-300 font-bold'
                              : 'bg-slate-950 border-slate-700'
                          }`}
                        >
                          <Text
                            className={`block text-xs leading-none text-center ${
                              speechDraft.supportSeat === s.seat
                                ? 'text-slate-950 font-bold'
                                : 'text-slate-200'
                            }`}
                          >
                            {`保${s.seat}号`}
                          </Text>
                        </View>
                      ))}
                  </View>
                ) : null}

                {speechStep === 'accuse' ? (
                  <View className="grid grid-cols-5 gap-1">
                    <View
                      onClick={() =>
                        setSpeechDraft((d) => ({ ...d, accuseSeat: null }))
                      }
                      className={`rounded-md py-1 text-center border ${
                        speechDraft.accuseSeat === null
                          ? 'bg-slate-700 border-slate-500 font-semibold'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <Text className="block text-xs leading-none text-center text-slate-200">
                        不归票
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
                          className={`rounded-md py-1 text-center border ${
                            speechDraft.accuseSeat === s.seat
                              ? 'bg-rose-600 border-rose-400 font-bold'
                              : 'bg-slate-950 border-slate-700'
                          }`}
                        >
                          <Text
                            className={`block text-xs leading-none text-center ${
                              speechDraft.accuseSeat === s.seat
                                ? 'text-white font-bold'
                                : 'text-slate-200'
                            }`}
                          >
                            {`归${s.seat}号`}
                          </Text>
                        </View>
                      ))}
                  </View>
                ) : null}

                {/* 底部一键发表发言 */}
                <Button
                  size="sm"
                  style={GOLD_BTN_STYLE}
                  className="w-full shrink-0 border border-amber-200/50 font-bold"
                  onClick={() => setMatch((m) => submitHumanSpeech(m, speechDraft))}
                >
                  确认发表我方发言并过麦
                </Button>
              </View>
            ) : null}

            {/* C. 夜晚狼人袭击操作舱（5列全量可见宫格） */}
            {match.phase === 'night_wolf' ? (
              <View className="flex-1 flex flex-col justify-between gap-1.5">
                <View className="grid grid-cols-5 gap-1">
                  {alivePlayers.map((p) => (
                    <View
                      key={p.seat}
                      onClick={() => setSelectedTarget(p.seat)}
                      className={`rounded-md py-1.5 text-center border ${
                        selectedTarget === p.seat
                          ? 'bg-rose-600 border-rose-300'
                          : 'bg-slate-950 border-slate-700'
                      }`}
                    >
                      <Text
                        className={`block text-xs leading-none text-center ${
                          selectedTarget === p.seat
                            ? 'text-white font-bold'
                            : 'text-slate-200'
                        }`}
                      >
                        {`${p.seat}号${p.role === 'werewolf' ? '·狼' : ''}`}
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
                  className="w-full border border-rose-400/35 font-bold"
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
                    : '请点击四周头像或上方号码锁定刀口'}
                </Button>
              </View>
            ) : null}

            {/* D. 夜晚预言家查验操作舱（4列全量可见宫格） */}
            {match.phase === 'night_seer' ? (
              <View className="flex-1 flex flex-col justify-between gap-1.5">
                <View className="grid grid-cols-4 gap-1.5">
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
                          className={`rounded-md py-1.5 text-center border ${
                            already
                              ? 'bg-slate-900/50 border-slate-800 opacity-50'
                              : selectedTarget === p.seat
                                ? 'bg-amber-400 border-amber-200'
                                : 'bg-slate-950 border-slate-700'
                          }`}
                        >
                          <Text
                            className={`block text-xs leading-none text-center ${
                              selectedTarget === p.seat && !already
                                ? 'text-slate-950 font-bold'
                                : 'text-slate-200'
                            }`}
                          >
                            {already ? `${p.seat}已验` : `验 ${p.seat}号`}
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
                    ? `水晶球查验 ${selectedTarget}号真伪`
                    : '请点击四周头像或上方号码选择查验对象'}
                </Button>
              </View>
            ) : null}

            {/* E. 夜晚女巫双药操作舱（4列全量可见宫格） */}
            {match.phase === 'night_witch' ? (
              <View className="flex-1 flex flex-col justify-between gap-1.5">
                {match.witchPoisonLeft ? (
                  <View className="grid grid-cols-4 gap-1">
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
                          className={`rounded-md py-1 text-center border ${
                            selectedTarget === p.seat
                              ? 'bg-purple-600 border-purple-300'
                              : 'bg-slate-950 border-slate-700'
                          }`}
                        >
                          <Text
                            className={`block text-xs leading-none text-center ${
                              selectedTarget === p.seat
                                ? 'text-white font-bold'
                                : 'text-slate-200'
                            }`}
                          >
                            {`毒 ${p.seat}号`}
                          </Text>
                        </View>
                      ))}
                  </View>
                ) : (
                  <Text className="block text-xs text-slate-400">
                    毒药已耗尽，请决定是否使用解药或直接闭眼
                  </Text>
                )}

                <View className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-slate-700 bg-slate-950 text-slate-200"
                    onClick={() => {
                      setSelectedTarget(null)
                      setMatch((m) => submitHumanWitchAction(m, { type: 'pass' }))
                    }}
                  >
                    不用药闭眼
                  </Button>

                  {selectedTarget !== null && match.witchPoisonLeft ? (
                    <Button
                      size="sm"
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
                      {`施放毒药淘汰 ${selectedTarget}号`}
                    </Button>
                  ) : match.witchAntidoteLeft && match.tonightWolfTarget !== null ? (
                    <Button
                      size="sm"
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
                        : `解药救起 ${match.tonightWolfTarget}号`}
                    </Button>
                  ) : null}
                </View>
              </View>
            ) : null}

            {/* F. 猎人出局反击操作舱（4列全量可见宫格） */}
            {match.phase === 'hunter_shoot' ? (
              <View className="flex-1 flex flex-col justify-between gap-1.5">
                <View className="grid grid-cols-4 gap-1">
                  {alivePlayers.map((p) => (
                    <View
                      key={p.seat}
                      onClick={() => setSelectedTarget(p.seat)}
                      className={`rounded-md py-1 text-center border ${
                        selectedTarget === p.seat
                          ? 'bg-amber-400 border-amber-200'
                          : 'bg-slate-950 border-slate-700'
                      }`}
                    >
                      <Text
                        className={`block text-xs leading-none text-center ${
                          selectedTarget === p.seat
                            ? 'text-slate-950 font-bold'
                            : 'text-slate-200'
                        }`}
                      >
                        {`带走${p.seat}号`}
                      </Text>
                    </View>
                  ))}
                </View>

                <View className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-slate-700 bg-slate-950 text-slate-300"
                    onClick={() => {
                      setSelectedTarget(null)
                      setMatch((m) => submitHumanHunterShot(m, null))
                    }}
                  >
                    压弩放弃
                  </Button>
                  <Button
                    size="sm"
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
                      : '点选目标发动猎弩'}
                  </Button>
                </View>
              </View>
            ) : null}

            {/* G. 白天首轮公投操作舱（5列全量可见宫格） */}
            {match.phase === 'day_vote' ? (
              <View className="flex-1 flex flex-col justify-between gap-1.5">
                {humanPlayer.alive ? (
                  <View className="grid grid-cols-5 gap-1">
                    {alivePlayers
                      .filter((p) => p.seat !== match.humanSeat)
                      .map((p) => (
                        <View
                          key={p.seat}
                          onClick={() => setSelectedTarget(p.seat)}
                          className={`rounded-md py-1.5 text-center border ${
                            selectedTarget === p.seat
                              ? 'bg-amber-400 border-amber-200'
                              : 'bg-slate-950 border-slate-700'
                          }`}
                        >
                          <Text
                            className={`block text-xs leading-none text-center ${
                              selectedTarget === p.seat
                                ? 'text-slate-950 font-bold'
                                : 'text-slate-200'
                            }`}
                          >
                            {`投${p.seat}号`}
                          </Text>
                        </View>
                      ))}
                    <View
                      onClick={() => setSelectedTarget(-1)}
                      className={`rounded-md py-1.5 text-center border ${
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
                        弃票
                      </Text>
                    </View>
                  </View>
                ) : (
                  <Text className="block text-xs text-slate-400">
                    你已出局无投票权，点击下方揭晓存活玩家公投结果
                  </Text>
                )}

                <Button
                  size="default"
                  disabled={isVoteSubmitDisabled}
                  style={
                    !isVoteSubmitDisabled
                      ? GOLD_BTN_STYLE
                      : MUTED_DISABLED_BTN_STYLE
                  }
                  className="w-full border border-amber-400/35 font-bold"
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
                    ? '揭晓全场放逐公投票型'
                    : selectedTarget === -1
                      ? '确认弃票并开票'
                      : selectedTarget !== null
                        ? `确认投票放逐 ${selectedTarget}号`
                        : '请点击四周头像或上方号码投出放逐票'}
                </Button>
              </View>
            ) : null}

            {/* H. 平票 PK 辩词操作舱 */}
            {match.phase === 'day_pk_speech' ? (
              <View className="flex-1 flex flex-col justify-between gap-1.5">
                {isHumanPkSpeaking ? (
                  <>
                    <View className="flex gap-1.5">
                      {PK_DEFENSE_OPTIONS.map((opt, idx) => (
                        <Button
                          key={opt.tag}
                          size="xs"
                          variant={pkOptionIdx === idx ? 'default' : 'outline'}
                          className={
                            pkOptionIdx === idx
                              ? 'flex-1 bg-amber-400 text-slate-950 font-semibold'
                              : 'flex-1 bg-slate-950 border-slate-700 text-slate-300'
                          }
                          onClick={() => setPkOptionIdx(idx)}
                        >
                          {opt.tag}
                        </Button>
                      ))}
                    </View>
                    <Button
                      size="lg"
                      style={GOLD_BTN_STYLE}
                      className="w-full border border-amber-200/50 font-bold"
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
                      发表 PK 拉票辩词
                    </Button>
                  </>
                ) : (
                  <View className="flex-1 flex flex-col justify-center">
                    <Button
                      size="lg"
                      style={GOLD_BTN_STYLE}
                      className="w-full border border-amber-200/50 font-bold"
                      onClick={() => setMatch((m) => stepPkSpeech(m))}
                    >
                      {currentSpeakerSeat !== null
                        ? `听取 PK 台 ${currentSpeakerSeat}号 辩词`
                        : '进入二次 PK 决胜投票'}
                    </Button>
                  </View>
                )}
              </View>
            ) : null}

            {/* I. 平票二次 PK 投票操作舱 */}
            {match.phase === 'day_pk_vote' ? (
              <View className="flex-1 flex flex-col justify-between gap-1.5">
                {isPkVoter ? (
                  <>
                    <View className="flex gap-2">
                      {match.pkCandidates.map((c) => (
                        <Button
                          key={c}
                          size="sm"
                          variant={selectedTarget === c ? 'default' : 'outline'}
                          className={
                            selectedTarget === c
                              ? 'flex-1 bg-amber-400 text-slate-950 font-semibold'
                              : 'flex-1 bg-slate-950 border-slate-700 text-slate-200'
                          }
                          onClick={() => setSelectedTarget(c)}
                        >
                          {`投 PK台 ${c}号`}
                        </Button>
                      ))}
                    </View>
                    <Button
                      size="lg"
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
                        ? `确认决胜投票放逐 ${selectedTarget}号`
                        : '请选择一名 PK 台候选人'}
                    </Button>
                  </>
                ) : (
                  <View className="flex-1 flex flex-col justify-center">
                    <Button
                      size="lg"
                      style={GOLD_BTN_STYLE}
                      className="w-full border border-amber-200/50 font-bold"
                      onClick={() => setMatch((m) => submitPkVote(m, null))}
                    >
                      揭晓二次 PK 投票结果
                    </Button>
                  </View>
                )}
              </View>
            ) : null}

            {/* J. 票型结算确认操作舱 */}
            {match.phase === 'exile_result' ? (
              <View className="flex-1 flex flex-col justify-between">
                <Text className="block text-xs text-slate-400">
                  四周各席位头像下方已同步标注本轮实际投票去向
                </Text>
                <Button
                  size="lg"
                  style={GOLD_BTN_STYLE}
                  className="w-full border border-amber-200/50 font-bold"
                  onClick={() => setMatch((m) => proceedAfterExileResult(m))}
                >
                  确认票型结算 · 推进下一阶段
                </Button>
              </View>
            ) : null}

            {/* K. 终局复盘与重开操作舱 */}
            {match.phase === 'game_over' ? (
              <View className="flex-1 flex flex-col justify-between">
                <Text className="block text-xs text-slate-400">
                  本局已结束，可重新随机抽取身份开局或分享牌桌
                </Text>
                <View className="flex gap-2">
                  <Button
                    size="lg"
                    style={GOLD_BTN_STYLE}
                    className="flex-1 border border-amber-200/50 font-bold"
                    onClick={handleRestartMatch}
                  >
                    再来一局 · 随机洗牌
                  </Button>
                  <Button
                    openType="share"
                    variant="outline"
                    size="lg"
                    className="border-amber-400/50 bg-slate-950 text-amber-200"
                  >
                    邀请挑战
                  </Button>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      )}

      {/* ==================== 页内轻量弹层 ==================== */}

      {/* 弹层 1：查看我方底牌与夜间笔记 */}
      {showIdentityModal ? (
        <View
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-5"
          onClick={() => setShowIdentityModal(false)}
        >
          <View
            className="w-full max-w-sm rounded-2xl border border-amber-400/50 bg-slate-900 p-4 flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={WEREWOLF_ASSETS.roles[humanPlayer.role]}
              mode="aspectFill"
              className="w-36 h-48 rounded-xl border border-amber-400/60 mb-3"
            />
            <Text
              style={SERIF_TITLE_STYLE}
              className="block text-base font-bold text-amber-200 mb-1"
            >
              {`你的底牌：${match.humanSeat}号 · ${humanRoleSpec.name}`}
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
                {`查验笔记：${match.realSeerChecks
                  .map(
                    (c) =>
                      `第${c.round}夜 ${c.targetSeat}号=${c.isWolf ? '查杀' : '金水'}`,
                  )
                  .join('；')}`}
              </Text>
            ) : null}
            {humanPlayer.role === 'witch' ? (
              <Text className="block text-xs text-emerald-300 mb-3">
                {`药剂余量：解药${match.witchAntidoteLeft ? '1瓶' : '已用'} · 毒药${
                  match.witchPoisonLeft ? '1瓶' : '已用'
                }`}
              </Text>
            ) : null}
            <Button
              size="default"
              style={GOLD_BTN_STYLE}
              className="w-full font-bold"
              onClick={() => setShowIdentityModal(false)}
            >
              合上底牌继续推理
            </Button>
          </View>
        </View>
      ) : null}

      {/* 弹层 2：点击任意玩家头像查阅其个人发言档案 */}
      {inspectedPlayer !== null ? (
        <View
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-5"
          onClick={() => setInspectSeatNum(null)}
        >
          <View
            className="w-full max-w-sm rounded-2xl border border-amber-500/40 bg-slate-900 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <View className="flex items-center justify-between mb-2">
              <Text
                style={SERIF_TITLE_STYLE}
                className="text-sm font-bold text-amber-200"
              >
                {`${inspectedPlayer.seat}号席位${
                  inspectedPlayer.isHuman ? '（你）' : ''
                } · 发言档案`}
              </Text>
              <Badge className="bg-slate-800 text-slate-200">
                {inspectedPlayer.alive
                  ? '在场存活'
                  : `${getOutStampText(inspectedPlayer.outReason)}出局`}
              </Badge>
            </View>
            <ScrollView scrollY className="max-h-64 mb-3">
              {inspectedLogs.length === 0 ? (
                <Text className="block text-xs text-slate-400 py-5 text-center">
                  该席位暂未公开发言
                </Text>
              ) : (
                <View className="flex flex-col gap-2">
                  {inspectedLogs.map((l) => (
                    <View
                      key={l.id}
                      className="rounded-lg bg-slate-950 p-2.5 border border-slate-800"
                    >
                      <Text className="block text-xs font-medium text-amber-300 mb-0.5">
                        {l.stageLabel}
                      </Text>
                      <Text className="block text-xs leading-5 text-slate-200">
                        {l.content}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
            <Button
              size="default"
              style={GOLD_BTN_STYLE}
              className="w-full font-bold"
              onClick={() => setInspectSeatNum(null)}
            >
              返回圆桌
            </Button>
          </View>
        </View>
      ) : null}

      {/* 弹层 3：全盘完整发言与昼夜记录抽屉 */}
      {showLogModal ? (
        <View
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
          onClick={() => setShowLogModal(false)}
        >
          <View
            className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-slate-900 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <View className="flex items-center justify-between mb-2.5">
              <Text
                style={SERIF_TITLE_STYLE}
                className="text-sm font-bold text-amber-200"
              >
                圆桌全盘发言与事件记录
              </Text>
              <Text className="text-xs text-slate-400">
                {`共 ${match.publicLogs.length} 条`}
              </Text>
            </View>
            <ScrollView scrollY className="max-h-96 mb-3">
              <View className="flex flex-col gap-2 pr-1">
                {match.publicLogs.map((entry) => (
                  <View
                    key={entry.id}
                    className={`rounded-xl px-3 py-2 ${
                      entry.isSystem
                        ? 'bg-amber-500/10 border border-amber-400/25'
                        : entry.seat === match.humanSeat
                          ? 'bg-indigo-950/80 border border-amber-400/40'
                          : 'bg-slate-950/90 border border-slate-800'
                    }`}
                  >
                    <View className="flex items-center justify-between mb-0.5">
                      <Text className="text-xs font-semibold text-amber-300">
                        {entry.isSystem
                          ? `【${entry.stageLabel}】`
                          : `${entry.seat}号${
                              entry.seat === match.humanSeat ? '(你)' : ''
                            } · ${entry.stageLabel}`}
                      </Text>
                      {entry.claimTag !== undefined && entry.claimTag.length > 0 ? (
                        <Text className="text-xs px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200">
                          {entry.claimTag}
                        </Text>
                      ) : null}
                    </View>
                    <Text className="block text-xs leading-5 text-slate-200">
                      {entry.content}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
            <Button
              size="default"
              style={GOLD_BTN_STYLE}
              className="w-full font-bold"
              onClick={() => setShowLogModal(false)}
            >
              返回对局
            </Button>
          </View>
        </View>
      ) : null}

      {/* 弹层 4：终局上帝视角完整暗夜与票型时间线 */}
      {showTruthModal ? (
        <View
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
          onClick={() => setShowTruthModal(false)}
        >
          <View
            className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-slate-900 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <Text
              style={SERIF_TITLE_STYLE}
              className="block text-sm font-bold text-amber-200 mb-2.5"
            >
              ✦ 上帝视角 · 9人底牌与暗夜完整时间线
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
              size="default"
              style={GOLD_BTN_STYLE}
              className="w-full font-bold"
              onClick={() => setShowTruthModal(false)}
            >
              关闭复盘时间线
            </Button>
          </View>
        </View>
      ) : null}

      {/* 弹层 5：五大角色塔罗图鉴与 9 人标准局规则 */}
      {showRuleModal ? (
        <View
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
          onClick={() => setShowRuleModal(false)}
        >
          <View
            className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-slate-900 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <View className="flex items-center gap-1.5 mb-2.5">
              <Shield size={16} color="#E8C170" strokeWidth={2} />
              <Text
                style={SERIF_TITLE_STYLE}
                className="text-sm font-bold text-amber-200"
              >
                9人预女猎标准局 · 角色图鉴与屠边规则
              </Text>
            </View>
            <ScrollView scrollY className="max-h-96 mb-3">
              <View className="flex flex-col gap-2.5 pr-1">
                {ROLE_ORDER.map((rid) => {
                  const spec = ROLE_SPECS[rid]
                  return (
                    <View
                      key={rid}
                      className="flex gap-2.5 rounded-xl bg-slate-950 p-2.5 border border-slate-800"
                    >
                      <Image
                        src={WEREWOLF_ASSETS.roles[rid]}
                        mode="aspectFill"
                        className="w-16 h-20 rounded-lg border border-amber-500/40 shrink-0"
                      />
                      <View className="flex-1">
                        <View className="flex items-center justify-between mb-0.5">
                          <Text className="text-xs font-bold text-amber-200">
                            {spec.name}
                          </Text>
                          <Text className="text-xs text-slate-400">
                            {spec.badgeText}
                          </Text>
                        </View>
                        <Text className="block text-xs leading-4 text-slate-300">
                          {spec.abilityDesc}
                        </Text>
                      </View>
                    </View>
                  )
                })}
              </View>
            </ScrollView>
            <Button
              size="default"
              style={GOLD_BTN_STYLE}
              className="w-full font-bold"
              onClick={() => setShowRuleModal(false)}
            >
              返回圆桌对局
            </Button>
          </View>
        </View>
      ) : null}
    </View>
  )
}
