import type { CardData } from './types'

export const localCardData: CardData = {
  contractVersion: '1.0.0',
  displayMode: 'custom',
  views: {
    initial: {
      title: '暗夜狼人杀推理局',
      subtitle: '9人预女猎标准局 · 随机抽取身份开启纯逻辑博弈',
      highlight: '点击开始抽牌，揭晓本局身份并体验首日对跳推理',
    },
    expanded: {
      title: '完整9人昼夜对局',
      body: '包含夜晚狼人袭击、预言家查验、女巫解药毒药、猎人反击及白天顺位发言与平票PK。',
      tags: ['9人标准局', '随机身份', '逻辑推理'],
    },
  },
  meta: {
    source: 'local-packaged',
  },
}
