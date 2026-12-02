import {icon,label} from '../ui.mjs';

export const SALES_EMAIL = 'davletvm@gmail.com';
export const ANNUAL_DISCOUNT = 0.15;
export const plans = [
  {name:'Starter', monthly:490, tagline:'One production workload with memory you can audit.', cta:'Buy Starter',
    features:['1 production environment + 1 staging','Up to 3 namespaces','REST /v1, Python & TypeScript SDKs, MCP server','Quoted recall with provenance and history','Forgetting, erasure, export and restore','Email support, reply within 2 business days','All updates during the subscription']},
  {name:'Team', monthly:1900, featured:true, tagline:'Several teams and agents on one governed memory.', cta:'Buy Team',
    features:['Up to 5 environments','Up to 25 namespaces','Everything in Starter','Scoped API keys and per-namespace grants','Consolidation into long-term memory','Paired with/without-memory evaluation','Support within 1 business day + onboarding call']},
  {name:'Enterprise', monthly:null, tagline:'Regulated data, many tenants and contractual guarantees.', cta:'Contact sales',
    features:['Unlimited environments and namespaces','Everything in Team','Support SLA and named contact','Deployment and integration assistance','Security review and data-processing terms','Custom contract, invoicing and procurement']},
];
const annual = m => Math.round(m*(1-ANNUAL_DISCOUNT));
const money = n => '$'+n.toLocaleString('en-US');
const mail = subject => `mailto:${SALES_EMAIL}?subject=${encodeURIComponent(subject)}`;
const faqs = [
  ['Where does Remnexa run?','In your infrastructure: the REST service, workers and PostgreSQL 17 run next to your application. Your records do not leave your environment.'],
  ['How do I buy?',`Choose a plan and write to ${SALES_EMAIL}. We send an order form and an invoice; access to the release and onboarding follow payment.`],
  ['What counts as an environment?','One running Remnexa service with its own PostgreSQL database, for example production or staging.'],
  ['Can I change plans?','Yes, upgrade at any time; the price difference is prorated. Downgrades take effect at the next billing period.'],
  ['Do prices include taxes?','Prices are in USD and exclude VAT and sales tax. Annual billing saves 15%.'],
  ['Is there a hosted version?','Not yet. A managed API is planned; today Remnexa is licensed for self-hosting.'],
];

export function pricing(){return `<section class="z-section rx-pricing-hero" data-section="pricing-head"><div class="container"><div class="z-head">${label('PRICING')}<h1>Simple plans for <em>memory you control.</em></h1><p>Self-hosted Remnexa with every memory feature included. Pick the scale you need; switch to annual billing and save ${ANNUAL_DISCOUNT*100}%.</p></div>
<div class="rx-billing" role="group" aria-label="Billing period"><button type="button" data-billing="monthly" aria-pressed="true">Monthly</button><button type="button" data-billing="annual" aria-pressed="false">Annual <span>−${ANNUAL_DISCOUNT*100}%</span></button></div>
<div class="rx-plans">${plans.map(p=>`<article class="rx-plan${p.featured?' rx-featured':''}">${p.featured?'<span class="rx-badge">Most popular</span>':''}<h2>${p.name}</h2><p class="rx-tag">${p.tagline}</p><p class="rx-price">${p.monthly?`<strong data-monthly="${money(p.monthly)}" data-annual="${money(annual(p.monthly))}">${money(p.monthly)}</strong><span>per month</span>`:'<strong>Custom</strong><span>annual agreement</span>'}</p><p class="rx-note" ${p.monthly?`data-monthly-note="Billed monthly" data-annual-note="${money(annual(p.monthly)*12)} billed annually"`:''}>${p.monthly?'Billed monthly':'Volume and multi-year pricing'}</p><a class="button${p.featured?'':' secondary'}" href="${mail(`Remnexa ${p.name} plan`)}">${p.cta} ${icon('arrow-up-right')}</a><ul>${p.features.map(f=>`<li>${icon('check')}${f}</li>`).join('')}</ul></article>`).join('')}</div>
<p class="fineprint rx-fine">All plans: self-hosted license, prices in USD excluding taxes. Questions? Write to <a href="${mail('Remnexa pricing question')}">${SALES_EMAIL}</a>.</p></div></section>
<section class="z-section z-alt" data-section="pricing-questions"><div class="container z-split"><div>${label('PRICING QUESTIONS')}<h2>Before you <em>buy.</em></h2></div><div class="questions">${faqs.map(([q,a])=>`<details><summary>${q}<span>+</span></summary><p>${a}</p></details>`).join('')}</div></div></section>`;}
