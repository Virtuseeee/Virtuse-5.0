// The setup checklist on the dashboard. Which steps are done depends only on
// the data and on what happened in this browser, never on the language.

import type { Profile } from './model'

export const SETUP_STEPS = ['account', 'chat', 'radar', 'goal', 'document', 'analysis', 'saved', 'wrote'] as const
export type SetupStep = (typeof SETUP_STEPS)[number]
export interface SetupFlags { docs: boolean; research: boolean; vault: boolean; wrote: boolean }

export function setupDone(profile: Profile, flags: SetupFlags): Record<SetupStep, boolean> {
  return {
    account: profile.txs.length > 0 || profile.brokers.length > 0 || (profile.banks ?? []).length > 0 || profile.manualAssets.length > 0,
    chat: (profile.chats ?? []).length > 0,
    radar: (profile.rules ?? []).length > 0,
    goal: (profile.goals ?? []).length > 0,
    document: flags.docs,
    analysis: flags.research,
    saved: flags.vault,
    wrote: flags.wrote,
  }
}

export function setupPct(done: Record<SetupStep, boolean>): number {
  return Math.round((SETUP_STEPS.filter((s) => done[s]).length / SETUP_STEPS.length) * 100)
}
