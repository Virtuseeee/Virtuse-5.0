// The referral emails: the personal link with the current count, and the reward.
// EN + SK, same plain light layout as the Brief emails. Every email carries the
// recipient's own unsubscribe link.

import { REFERRALS_PER_REWARD, REFERRAL_HOLD_DAYS } from './domain.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const T = {
  en: {
    linkSubject: 'Your Virtuse Brief invite link',
    rewardSubject: 'You earned a free month of Virtuse CFO',
    hello: 'Here is your personal link to share the Virtuse Brief:',
    rule: `Every ${REFERRALS_PER_REWARD} people who sign up through it and stay subscribed for ${REFERRAL_HOLD_DAYS} days earn you one month of Virtuse CFO free.`,
    status: (p) => `So far: ${p.confirmed} confirmed, ${p.pending} waiting for the ${REFERRAL_HOLD_DAYS} days, ${p.rewards} free month${p.rewards === 1 ? '' : 's'} earned. ${p.toNext} more to the next month.`,
    rewardLead: (n) => `${n} people you invited are now reading the Virtuse Brief. Thank you.`,
    codeLine: 'Your code for one month of Virtuse CFO free:',
    codeHow: 'Enter it at checkout when you choose the monthly plan. It works once.',
    later: 'Virtuse CFO paid plans are not open yet. We will email you the code on the day they open; your free month stays reserved for you.',
    terms: 'The free month cannot be exchanged for money. Details: virtuse.com/terms-and-conditions.html#brief-referral',
    team: 'The Virtuse team',
    why: 'You get this email because you are on the Virtuse Brief list.',
    unsub: 'Unsubscribe',
  },
  sk: {
    linkSubject: 'Váš odkaz na pozvanie do Virtuse Brief',
    rewardSubject: 'Získali ste mesiac Virtuse CFO zadarmo',
    hello: 'Toto je váš osobný odkaz, ktorým môžete Virtuse Brief odporučiť ďalej:',
    rule: `Každí ${REFERRALS_PER_REWARD} ľudia, ktorí sa cez neho prihlásia a ostanú prihlásení ${REFERRAL_HOLD_DAYS} dní, vám prinesú jeden mesiac Virtuse CFO zadarmo.`,
    status: (p) => `Zatiaľ: potvrdené ${p.confirmed}, čaká na ${REFERRAL_HOLD_DAYS} dní ${p.pending}, získané mesiace zadarmo ${p.rewards}. Do ďalšieho mesiaca chýba ${p.toNext}.`,
    rewardLead: (n) => `Virtuse Brief už číta ${n} ľudí, ktorých ste pozvali. Ďakujeme.`,
    codeLine: 'Váš kód na jeden mesiac Virtuse CFO zadarmo:',
    codeHow: 'Zadajte ho pri platbe, keď si vyberiete mesačný plán. Platí raz.',
    later: 'Platené plány Virtuse CFO ešte nie sú otvorené. Kód vám pošleme e-mailom v deň, keď sa otvoria; váš mesiac zadarmo ostáva rezervovaný.',
    terms: 'Mesiac zadarmo nie je možné vymeniť za peniaze. Podrobnosti: virtuse.com/sk/terms-and-conditions.html#brief-referral',
    team: 'Tím Virtuse',
    why: 'Tento e-mail dostávate, pretože ste prihlásení do Virtuse Brief.',
    unsub: 'Odhlásiť sa',
  },
};

const P = 'margin:0 0 16px;font-family:Georgia,\'Times New Roman\',serif;font-size:17px;line-height:1.6;color:#3d3d3d;';
const SMALL = 'margin:0 0 8px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;line-height:1.5;color:#5c5c5c;';

function layout(lang, body, unsubscribeUrl) {
  const t = T[lang] || T.en;
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Virtuse Brief</title></head>
<body style="margin:0;padding:0;background:#f4f2ee;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f2ee;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;background:#ffffff;border:1px solid #e2e0da;">
<tr><td style="padding:24px 32px 0;"><p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:20px;font-weight:800;color:#16120c;"><span style="color:#5FAEDE;">V</span>irtuse Brief</p></td></tr>
<tr><td style="padding:24px 32px 8px;">${body}<p style="${P}margin-bottom:24px;font-weight:700;color:#16120c;">${t.team}</p></td></tr>
<tr><td style="padding:20px 32px 24px;border-top:1px solid #e2e0da;">
<p style="${SMALL}">${t.terms}</p>
<p style="${SMALL}">Virtuse Wealth Management, a.s., Borinka 65, 900 32 Borinka, Slovakia · info@virtuse.com</p>
<p style="${SMALL}">${t.why}</p>
<p style="${SMALL}margin:0;"><a href="${esc(unsubscribeUrl)}" style="color:#5c5c5c;">${t.unsub}</a></p>
</td></tr></table></td></tr></table></body></html>`;
}

const linkBox = (url) => `<p style="${P}"><a href="${esc(url)}" style="color:#c2640a;font-weight:700;word-break:break-all;">${esc(url)}</a></p>`;

export function renderLinkEmail({ lang, url, progress, unsubscribeUrl }) {
  const t = T[lang] || T.en;
  return {
    subject: t.linkSubject,
    html: layout(lang, `<p style="${P}">${t.hello}</p>${linkBox(url)}<p style="${P}">${t.rule}</p><p style="${P}">${t.status(progress)}</p>`, unsubscribeUrl),
  };
}

// code: the Stripe promotion code, or null while Virtuse CFO paid plans are not open.
export function renderRewardEmail({ lang, confirmed, code, url, unsubscribeUrl }) {
  const t = T[lang] || T.en;
  const codePart = code
    ? `<p style="${P}">${t.codeLine}</p><p style="${P}font-family:ui-monospace,Menlo,Consolas,monospace;font-size:22px;font-weight:700;color:#16120c;letter-spacing:.06em;">${esc(code)}</p><p style="${P}">${t.codeHow}</p>`
    : `<p style="${P}">${t.later}</p>`;
  return {
    subject: t.rewardSubject,
    html: layout(lang, `<p style="${P}">${t.rewardLead(confirmed)}</p>${codePart}<p style="${P}">${t.rule}</p>${linkBox(url)}`, unsubscribeUrl),
  };
}

// The block inside the welcome email ({{referral_block}} in email/welcome-template*.html).
export function welcomeReferralBlock(lang, url) {
  const t = {
    en: { h: 'Know someone who should read this?', p: `Share your personal link. Every ${REFERRALS_PER_REWARD} people who sign up through it and stay subscribed for ${REFERRAL_HOLD_DAYS} days earn you one month of Virtuse CFO free.` },
    sk: { h: 'Poznáte niekoho, kto by to mal čítať?', p: `Pošlite mu svoj osobný odkaz. Každí ${REFERRALS_PER_REWARD} ľudia, ktorí sa cez neho prihlásia a ostanú prihlásení ${REFERRAL_HOLD_DAYS} dní, vám prinesú jeden mesiac Virtuse CFO zadarmo.` },
  }[lang] || null;
  const s = t || { h: 'Know someone who should read this?', p: `Share your personal link. Every ${REFERRALS_PER_REWARD} people who sign up through it and stay subscribed for ${REFERRAL_HOLD_DAYS} days earn you one month of Virtuse CFO free.` };
  return `<p style="margin:8px 0 8px;font-family:'Source Serif 4', Georgia, 'Times New Roman', serif;font-size:17px;line-height:1.6;font-weight:700;color:#16120c;">${s.h}</p>`
    + `<p style="margin:0 0 8px;font-family:'Source Serif 4', Georgia, 'Times New Roman', serif;font-size:17px;line-height:1.6;color:#5c5c5c;">${s.p}</p>`
    + `<p style="margin:0 0 16px;font-family:'IBM Plex Mono',ui-monospace,Menlo,Consolas,monospace;font-size:13px;line-height:1.5;"><a href="${esc(url)}" style="color:#c2640a;font-weight:600;word-break:break-all;">${esc(url)}</a></p>`;
}
