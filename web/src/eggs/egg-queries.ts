import { queryOptions, useQuery, type QueryClient } from '@tanstack/react-query'
import type { RecordModel } from 'pocketbase'
import { pb, type User } from '@/lib/pb'
import { useRealtime } from '@/lib/queries'
import type { EggId, FeatId, GameId } from './catalog'
import { dayStamp } from './daily'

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

export interface EarnedFeat extends RecordModel {
  user: string
  feat: FeatId
  expand?: { user?: User }
}

const scoresQuery = queryOptions({
  queryKey: ['game_scores'],
  queryFn: () => pb.collection('game_scores').getFullList<GameScore>({ sort: '-score,updated', expand: 'user' }),
})

export const findsQuery = queryOptions({
  queryKey: ['egg_finds'],
  queryFn: () => pb.collection('egg_finds').getFullList<EggFind>({ fields: 'id,user,egg' }),
})

const dailyQuery = (day: string) => queryOptions({
  queryKey: ['daily_runs', day],
  queryFn: () => pb.collection('daily_runs').getFullList<GameScore>({ filter: pb.filter('day = {:day}', { day }), sort: '-score,updated', expand: 'user' }),
})

const featsQuery = queryOptions({
  queryKey: ['game_feats'],
  queryFn: () => pb.collection('game_feats').getFullList<EarnedFeat>({ sort: 'created', expand: 'user' }),
})

export function useScores() {
  useRealtime(['game_scores'], [['game_scores']])
  return useQuery(scoresQuery)
}

export function useDailyRuns() {
  useRealtime(['daily_runs'], [['daily_runs']])
  return useQuery(dailyQuery(dayStamp()))
}

export const useFeats = () => useQuery(featsQuery)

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

export async function claimDailyRun(client: QueryClient, game: GameId, user: string) {
  const { id } = await pb.collection('daily_runs').create({ user, game, day: dayStamp(), score: 0 })
  await client.invalidateQueries({ queryKey: ['daily_runs'] })
  return id
}

export async function finishDailyRun(client: QueryClient, run: string, score: number) {
  if (score < 1) return
  await pb.collection('daily_runs').update(run, { score })
  await client.invalidateQueries({ queryKey: ['daily_runs'] })
}

export async function recordFeat(client: QueryClient, feat: FeatId, user: string) {
  const earned = await client.ensureQueryData(featsQuery)
  if (earned.some((row) => row.user === user && row.feat === feat)) return false
  await pb.collection('game_feats').create({ user, feat })
  await client.invalidateQueries({ queryKey: featsQuery.queryKey })
  return true
}
