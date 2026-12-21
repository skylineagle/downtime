import { queryOptions, useQuery, type QueryClient } from '@tanstack/react-query'
import type { RecordModel } from 'pocketbase'
import { pb, type User } from '@/lib/pb'
import { useRealtime } from '@/lib/queries'
import type { EggId, GameId } from './catalog'

export interface GameScore extends RecordModel {
  user: string
  game: GameId
  score: number
  expand?: { user?: User }
}

export interface EggFind extends RecordModel {
  user: string
  egg: EggId
}

const scoresQuery = queryOptions({
  queryKey: ['game_scores'],
  queryFn: () => pb.collection('game_scores').getFullList<GameScore>({ sort: '-score,updated', expand: 'user' }),
})

export const findsQuery = queryOptions({
  queryKey: ['egg_finds'],
  queryFn: () => pb.collection('egg_finds').getFullList<EggFind>({ fields: 'id,user,egg' }),
})

export function useScores() {
  useRealtime(['game_scores'], [['game_scores']])
  return useQuery(scoresQuery)
}

export const useFinds = () => useQuery(findsQuery)

export const knownBest = (client: QueryClient, game: GameId, user: string) =>
  client.getQueryData(scoresQuery.queryKey)?.find((row) => row.game === game && row.user === user)?.score ?? 0

export async function saveScore(client: QueryClient, game: GameId, user: string, score: number) {
  if (score < 1) return
  const scores = pb.collection('game_scores')
  const saved = await scores.getList<GameScore>(1, 1, { filter: pb.filter('user = {:user} && game = {:game}', { user, game }) })
  const best = saved.items.at(0)
  if (!best) await scores.create({ user, game, score })
  else if (score > best.score) await scores.update(best.id, { score })
  await client.invalidateQueries({ queryKey: scoresQuery.queryKey })
}

export async function recordFind(client: QueryClient, egg: EggId, user: string) {
  const mine = (await client.ensureQueryData(findsQuery)).filter((find) => find.user === user)
  if (mine.some((find) => find.egg === egg)) return undefined
  await pb.collection('egg_finds').create({ user, egg })
  await client.invalidateQueries({ queryKey: findsQuery.queryKey })
  return mine.length + 1
}
