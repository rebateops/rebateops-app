# Payment Path Recommendation

Updated: April 7, 2026

## Recommendation

Use `Stripe` for the first paid pilots. The account, bank path, branded inbox, and public site are already live.

Current live setup:

- live Stripe account
- Bluevine business checking connected for payouts
- branded support path: `hello@rebateops.co`
- public site: `https://rebateops.co`

Recommended live billing motion:

- use `Stripe Invoicing` first
- keep the first pilot as a `one-time invoice`, not a subscription
- keep the invoice wording aligned with the live pilot offer and claims boundary

## Why Stripe is the best first choice

- Stripe's standard pricing is pay-as-you-go with `no setup fees` and `no monthly fees`: [Stripe pricing](https://stripe.com/pricing)
- Stripe Payment Links lets you create a payment page in a few clicks and share it without code: [Stripe Payment Links](https://stripe.com/payments/payment-links)
- Stripe Invoicing lets you create and send invoices without code, with hosted invoice pages and reminders: [Stripe Invoicing](https://stripe.com/invoicing)

My inference:

- for a very early pilot business, Stripe is the lightest path from `offer accepted` to `money collected`
- it avoids a monthly software bill before there is real payment volume
- it fits the current RebateOps stage better than building a deeper billing stack

## Remaining commercial blocker

The remaining payment-path work is not account creation. It is wording discipline:

- approve the exact live invoice description
- confirm indicative pricing language
- confirm pilot boundaries and safe claims language

## Recommended immediate next step

1. Use Stripe Invoicing for the first paid pilot.
2. Keep the first close to one invoice, one scope, and one reply path.
3. Treat the public payment page and specimen PDFs as share-only references, not the primary customer path.
4. Confirm the exact invoice wording before any live pilot close.
