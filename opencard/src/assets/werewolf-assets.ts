export type RoleId = 'werewolf' | 'seer' | 'witch' | 'hunter' | 'villager'

export const WEREWOLF_ASSETS = {
  entryCover:
    'https://lf-aihub.douyinpic.com/obj/developer/card_7723156617579039497_ext/imagex-q75/9cf307db6be7.jpg',
  cardBack:
    'https://lf-aihub.douyinpic.com/obj/developer/card_7723156617579039497_ext/imagex-q75/0473001dc9e5.jpg',
  roles: {
    werewolf:
      'https://lf-aihub.douyinpic.com/obj/developer/card_7723156617579039497_ext/imagex-q75/db3fa1e7f17d.jpg',
    seer:
      'https://lf-aihub.douyinpic.com/obj/developer/card_7723156617579039497_ext/imagex-q75/b76a81322d4f.jpg',
    witch:
      'https://lf-aihub.douyinpic.com/obj/developer/card_7723156617579039497_ext/imagex-q75/80e7798ec9a1.jpg',
    // Pending single retry after transient 502 CARD_TRANSFER_FILE_UNAVAILABLE
    hunter:
      'https://lf-aihub.douyinpic.com/obj/developer/card_7723156617579039497_ext/imagex-q75/0473001dc9e5.jpg',
    villager:
      'https://lf-aihub.douyinpic.com/obj/developer/card_7723156617579039497_ext/imagex-q75/2f2684598aa3.jpg',
  },
} as const
