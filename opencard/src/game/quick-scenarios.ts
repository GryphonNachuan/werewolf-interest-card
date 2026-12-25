import type { RoleId } from '@/assets/werewolf-assets'

export interface RoleMeta {
  id: RoleId
  name: string
  camp: 'good' | 'wolf'
  campLabel: string
  brief: string
}

export const ROLE_METAS: Record<RoleId, RoleMeta> = {
  werewolf: {
    id: 'werewolf',
    name: '狼人',
    camp: 'wolf',
    campLabel: '狼人阵营',
    brief: '暗夜隐藏底牌，配合悍跳队友混淆视线',
  },
  seer: {
    id: 'seer',
    name: '预言家',
    camp: 'good',
    campLabel: '神职阵营',
    brief: '每夜查验一人真伪，带队找出悍跳狼人',
  },
  witch: {
    id: 'witch',
    name: '女巫',
    camp: 'good',
    campLabel: '神职阵营',
    brief: '执掌解药与毒药，凭银水线索分辨真假预言家',
  },
  hunter: {
    id: 'hunter',
    name: '猎人',
    camp: 'good',
    campLabel: '神职阵营',
    brief: '出局可发动猎弩反击，果断清除场上狼位',
  },
  villager: {
    id: 'villager',
    name: '平民',
    camp: 'good',
    campLabel: '好人阵营',
    brief: '无夜间技能，依靠发言矛盾与票型推理放逐狼人',
  },
}

const STANDARD_9P_POOL: RoleId[] = [
  'werewolf',
  'werewolf',
  'werewolf',
  'seer',
  'witch',
  'hunter',
  'villager',
  'villager',
  'villager',
]

export interface QuickSuspectOption {
  seat: number
  tag: string
  actualRole: RoleId
  isBestChoice: boolean
  outcomeTitle: string
  explanation: string
}

export interface QuickTrialScenario {
  playerSeat: number
  playerRole: RoleId
  privateClue: string
  speechA: string
  speechB: string
  promptText: string
  options: QuickSuspectOption[]
}

export function drawRandomThreeChoices(): RoleId[] {
  const pool = [...STANDARD_9P_POOL]
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = pool[i]
    pool[i] = pool[j]
    pool[j] = tmp
  }
  return [pool[0], pool[1], pool[2]]
}

export function buildScenarioForRole(role: RoleId): QuickTrialScenario {
  if (role === 'seer') {
    return {
      playerSeat: 1,
      playerRole: 'seer',
      privateClue: '你首夜查验 4号为【金水好人】，昨夜平安夜',
      speechA: '3号起跳：我是预言家，昨夜查验 4号是查杀狼！',
      speechB: '6号发言：3号状态很凶，建议先出 4号或 3号。',
      promptText: '谁是伪造查验的悍跳狼？点击放逐：',
      options: [
        {
          seat: 3,
          tag: '3号 对跳位',
          actualRole: 'werewolf',
          isBestChoice: true,
          outcomeTitle: '推理命中 · 精准放逐悍跳狼',
          explanation: '你亲手验出4号是金水好人，3号却诬陷4号查杀，3号必为悍跳狼！6号为其冲锋狼队友。',
        },
        {
          seat: 4,
          tag: '4号 被查杀',
          actualRole: 'villager',
          isBestChoice: false,
          outcomeTitle: '误放金水 · 好人轮次落后',
          explanation: '4号是你首夜亲验的金水平民，放逐4号正中悍跳狼3号圈套。',
        },
        {
          seat: 6,
          tag: '6号 煽动位',
          actualRole: 'werewolf',
          isBestChoice: true,
          outcomeTitle: '揪出冲锋狼 · 敏锐捕捉票型',
          explanation: '6号暗中帮悍跳狼3号带节奏推你的金水，实为冲锋狼人！',
        },
      ],
    }
  }

  if (role === 'witch') {
    return {
      playerSeat: 8,
      playerRole: 'witch',
      privateClue: '你首夜用解药救起 2号（银水），今日平安夜',
      speechA: '5号跳预：昨夜验 2号是狼人查杀，全票出2！',
      speechB: '7号对跳：我是真预言家，昨夜验 5号才是查杀！',
      promptText: '结合手中银水信息，今日应放逐谁？',
      options: [
        {
          seat: 5,
          tag: '5号 报2查杀',
          actualRole: 'werewolf',
          isBestChoice: true,
          outcomeTitle: '银水破局 · 识破悍跳假查杀',
          explanation: '2号是昨夜被狼袭击的银水，5号却悍跳发2号查杀，暴露狼人刀口视角，5号必是悍跳狼！',
        },
        {
          seat: 2,
          tag: '2号 银水牌',
          actualRole: 'hunter',
          isBestChoice: false,
          outcomeTitle: '误伤神职 · 银水实为真猎人',
          explanation: '2号是你救下的银水猎人（非自刀狼），5号悍跳狼故意倒打一耙抗推好人。',
        },
        {
          seat: 7,
          tag: '7号 报5查杀',
          actualRole: 'seer',
          isBestChoice: false,
          outcomeTitle: '错放真预 · 狼队控场占优',
          explanation: '7号准确点杀悍跳狼5号，是全场唯一的真预言家！',
        },
      ],
    }
  }

  if (role === 'werewolf') {
    return {
      playerSeat: 9,
      playerRole: 'werewolf',
      privateClue: '你是潜伏狼，队友 2号正在悍跳预言家抗推真预',
      speechA: '2号(狼友)：我是预言家，昨夜验 6号查杀，出6！',
      speechB: '6号起跳：2号悍跳！我才是真预，昨夜验 9号查杀！',
      promptText: '6号真预言家已查杀到你！投票抗推谁破局？',
      options: [
        {
          seat: 6,
          tag: '6号 真预言家',
          actualRole: 'seer',
          isBestChoice: true,
          outcomeTitle: '完美冲锋 · 成功抗推真预言家',
          explanation: '身为狼人果断配合悍跳队友2号冲票，将查杀你的真预言家6号抗推出局，狼队大优！',
        },
        {
          seat: 2,
          tag: '2号 悍跳狼友',
          actualRole: 'werewolf',
          isBestChoice: false,
          outcomeTitle: '倒钩过猛 · 卖掉悍跳狼队友',
          explanation: '虽然做高了你的倒钩身份，但2号出局后6号真预言家存活，你已被报查杀极易被女巫毒走。',
        },
        {
          seat: 4,
          tag: '4号 划水外置',
          actualRole: 'villager',
          isBestChoice: false,
          outcomeTitle: '分票失误 · 真预言家逃过一劫',
          explanation: '在2号与6号焦点对决时分票外置位4号，会导致狼队票数分散让6号真预言家活过白天。',
        },
      ],
    }
  }

  return {
    playerSeat: 5,
    playerRole: role,
    privateClue: '昨夜 1号出局；女巫明报 1号非银水（女巫未救）',
    speechA: '3号跳预：昨夜验 8号金水，警下逻辑清晰请站我。',
    speechB: '8号跳预：不接3号金水！我才是真预，验 3号是狼！',
    promptText: '8号反水拒接金水反查杀3号，谁是悍跳狼？',
    options: [
      {
        seat: 3,
        tag: '3号 发8金水',
        actualRole: 'werewolf',
        isBestChoice: true,
        outcomeTitle: '高阶识破 · 反水立警揪出悍跳狼',
        explanation: '8号宁可不要金水也要起跳反查杀3号，说明8号是真预言家，3号是想发金水拉拢外置位却踢到铁板的悍跳狼！',
      },
      {
        seat: 8,
        tag: '8号 反水跳预',
        actualRole: 'seer',
        isBestChoice: false,
        outcomeTitle: '误放真预 · 错信假金水套路',
        explanation: '狼人若接到真预金水极少主动反水暴露自己，敢反水拒接金水起跳的8号大概率是真预言家！',
      },
      {
        seat: 7,
        tag: '7号 站边3号',
        actualRole: 'werewolf',
        isBestChoice: true,
        outcomeTitle: '精准盲狙 · 抓获外置冲锋狼',
        explanation: '7号无视反水铁逻辑强行站边3号，实为替悍跳队友扇风的冲锋狼！',
      },
    ],
  }
}
