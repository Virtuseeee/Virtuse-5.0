// POST /cfo/ask  { question, lang, facts, hp, key }
//
// Order: JSON -> honeypot -> question -> open? -> subscription (CFO_PAID=1) -> facts schema -> advice question
// (declined here, no model call) -> monthly budget -> per-IP daily limit ->
// Claude (one more try if the answer reads like advice) -> record the spend.
//
// Secret: ANTHROPIC_API_KEY. Vars: CFO_ASK_ENABLED = "1" opens it;
// CFO_ASK_MONTHLY_CAP_EUR (default 20); CFO_ASK_PER_IP_DAY (default 30);
// CFO_ASK_EFFORT (default "low"). KV: RATE_LIMIT_KV (cfo:ip:*, cfo:spend:*).

import { clientIp, readJson } from '../../http/request.js';
import { json } from '../../http/responses.js';
import { ipHash } from '../../shared/crypto.js';
import { SPEND_RESERVE_EUR, createSpendLedger } from '../verdict/budget.js';
import { aiJson } from '../verdict/handler.js';
import { DECLINE, DECLINE_JUDGE, LANGS, adviceInAnswer, asksForAdvice, asksForJudgement, cleanAnswer, cleanContext, cleanQuestion } from './domain.js';
import { cfoCost } from './model.js';
import { requireSub } from '../cfo-sub/handler.js';

const ERR = {
  question: { sk: 'Napíšte otázku.', en: 'Please write a question.' },
  facts: { sk: 'Údaje pre CFO sa nepodarilo prečítať.', en: 'The facts for the CFO could not be read.' },
  closed: { sk: 'AI CFO zatiaľ nie je zapnutý.', en: 'The AI CFO is not switched on yet.' },
  busy: { sk: 'AI CFO má teraz veľa otázok. Skúste to neskôr.', en: 'The AI CFO is busy. Please try again later.' },
  fail: { sk: 'Niečo sa pokazilo. Skúste to o chvíľu.', en: 'Something went wrong. Please try again in a moment.' },
};

// Books the real cost. A refused write is tried again after the KV per-key
// window (1 s) plus a random wait, so questions that finished together do not
// collide again and the month's spend is not left short.
const SETTLE_TRIES = 5;
async function settle(ledger, delta) {
  if (!delta) return;
  for (let i = 0; i < SETTLE_TRIES; i++) {
    try {
      await ledger.add(delta);
      return;
    } catch (e) {
      console.error(`cfo-ask: spend not booked, attempt ${i + 1} of ${SETTLE_TRIES}`, e);
      if (i < SETTLE_TRIES - 1) await new Promise((r) => setTimeout(r, 1100 + Math.random() * 1500));
    }
  }
}

export async function handleCfoAsk(ctx) {
  const { request, env, origin, now, services, defer = (p) => p } = ctx;
  const parsed = await readJson(request);
  if (!parsed.ok) return json(400, { error: 'Invalid JSON body' }, origin);
  const body = parsed.value || {};
  const lang = LANGS.includes(body.lang) ? body.lang : 'en';
  if (body.hp) return json(200, { kind: 'decline', lines: DECLINE[lang], sources: [] }, origin);
  const question = cleanQuestion(body.question);
  if (!question) return json(400, { error: ERR.question[lang] }, origin);
  if (env.CFO_ASK_ENABLED !== '1' || !env.ANTHROPIC_API_KEY) return json(503, { error: ERR.closed[lang] }, origin);
  // Paid part (CFO_PAID=1): a subscription key that Stripe still counts as paid.
  const gate = await requireSub(ctx, body.key, lang);
  if (gate) return gate;
  const facts = cleanContext(body.facts);
  if (!facts) return json(400, { error: ERR.facts[lang] }, origin);
  if (asksForAdvice(question)) return json(200, { kind: 'decline', lines: (asksForJudgement(question) ? DECLINE_JUDGE : DECLINE)[lang], sources: [], ai_generated: false }, origin);

  const ledger = createSpendLedger(env.RATE_LIMIT_KV, now, 'cfo:spend:');
  let spent;
  try {
    spent = await ledger.spent();
  } catch (e) {
    console.error('cfo-ask: spend not readable', e);
    return json(429, { error: ERR.busy[lang] }, origin);
  }
  if (spent >= parseFloat(env.CFO_ASK_MONTHLY_CAP_EUR || '20')) return json(429, { error: ERR.busy[lang] }, origin);
  const day = new Date(now).toISOString().slice(0, 10);
  const ipKey = `cfo:ip:${await ipHash(clientIp(request), day, env)}`;
  // KV refuses a second write to the same key within a second. Questions that
  // arrive together must not end as a 500: a counter that cannot be written for
  // this address means "too many right now"; a missed reserve on the shared
  // spend key is logged and the question is still answered.
  let over;
  try {
    over = await services.limiter.exceeded(ipKey, parseInt(env.CFO_ASK_PER_IP_DAY || '30', 10), 86_400);
  } catch (e) {
    console.error('cfo-ask: per-address counter not written', e);
    over = true;
  }
  if (over) return json(429, { error: ERR.busy[lang] }, origin);

  let reserved = false;
  try {
    await ledger.add(SPEND_RESERVE_EUR);
    reserved = true;
  } catch (e) {
    console.error('cfo-ask: spend reserve not booked', e);
  }
  let cost = 0;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const { out, usage, refused } = await services.cfoModel.ask(question, facts, lang);
      cost += cfoCost(usage);
      if (refused) return aiJson({ kind: 'decline', lines: DECLINE[lang], sources: [] }, origin);
      const answer = cleanAnswer(out);
      if (!answer) continue;
      if (answer.kind === 'answer' && adviceInAnswer(answer.lines)) {
        console.error('cfo-ask: advice-like wording dropped, attempt ' + (attempt + 1));
        continue;
      }
      return aiJson(answer, origin);
    }
    return aiJson({ kind: 'decline', lines: DECLINE[lang], sources: [] }, origin);
  } catch (e) {
    console.error(e);
    return json(502, { error: ERR.fail[lang] }, origin);
  } finally {
    // After the response where the runtime allows it, so a retry never delays the answer.
    await defer(settle(ledger, cost - (reserved ? SPEND_RESERVE_EUR : 0)));
  }
}
