import type { Chance } from '../engine/chance'
import type { BoardWords } from './words'

export type RuleId = 'rollback' | 'thursday' | 'night' | 'length' | 'self'

export interface ChangeRequest {
  title: number
  day: number
  hour: number
  hours: number
  rollback: boolean
  requester: number
  reviewer: number
  vip: boolean
}

export interface Rule {
  id: RuleId
  breaks: (request: ChangeRequest) => boolean
  spoil: (request: ChangeRequest, chance: Chance) => ChangeRequest
}

const THURSDAY = 4
const WEEKDAYS = [0, 1, 2, 3, THURSDAY]
const LONGEST = 4
const REMEMBERED_TITLES = 12
const SPOILED = 0.5
const SPOILED_VIP = 0.7
const VIP = 0.16

export const RULES: readonly Rule[] = [
  { id: 'rollback', breaks: ({ rollback }) => !rollback, spoil: (request) => ({ ...request, rollback: false }) },
  { id: 'thursday', breaks: ({ day }) => day === THURSDAY, spoil: (request) => ({ ...request, day: THURSDAY }) },
  { id: 'night', breaks: ({ hour }) => hour < 22 && hour > 5, spoil: (request, chance) => ({ ...request, hour: chance.pick([9, 11, 13, 14, 16]) }) },
  { id: 'length', breaks: ({ hours }) => hours > LONGEST, spoil: (request, chance) => ({ ...request, hours: chance.pick([5, 6, 8, 12]) }) },
  { id: 'self', breaks: ({ requester, reviewer }) => requester === reviewer, spoil: (request) => ({ ...request, reviewer: request.requester }) },
]

export const brokenRule = (request: ChangeRequest, rules: readonly Rule[]) => rules.find((rule) => rule.breaks(request))
export const isAllowed = (request: ChangeRequest, rules: readonly Rule[]) => request.vip || !brokenRule(request, rules)

export class Inbox {
  private recent: number[] = []
  private readonly chance: Chance
  private readonly titles: number[]
  private readonly people: number[]

  constructor(chance: Chance, { titles, people }: Pick<BoardWords, 'titles' | 'people'>) {
    this.chance = chance
    this.titles = [...titles.keys()]
    this.people = [...people.keys()]
  }

  next(rules: readonly Rule[], vips: boolean): ChangeRequest {
    const { chance } = this
    const learned = new Set(rules.map(({ id }) => id))
    const requester = chance.pick(this.people)
    const clean: ChangeRequest = {
      title: this.freshTitle(),
      day: chance.pick(learned.has('thursday') ? WEEKDAYS.filter((day) => day !== THURSDAY) : WEEKDAYS),
      hour: chance.pick(learned.has('night') ? [22, 23, 0, 1, 2, 3] : [22, 1, 2, 9, 14]),
      hours: chance.pick([1, 2, 3, 4]),
      rollback: true,
      requester,
      reviewer: chance.pick(this.people.filter((person) => person !== requester)),
      vip: vips && chance.happens(VIP),
    }
    const spoiled = rules.length > 0 && chance.happens(clean.vip ? SPOILED_VIP : SPOILED)
    return spoiled ? chance.pick(rules).spoil(clean, chance) : clean
  }

  private freshTitle() {
    const title = this.chance.pick(this.titles.filter((candidate) => !this.recent.includes(candidate)))
    this.recent = [title, ...this.recent].slice(0, REMEMBERED_TITLES)
    return title
  }
}
