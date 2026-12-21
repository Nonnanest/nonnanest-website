{% raw %}
<!-- raw: GitHub Pages runs Jekyll, which would read Klaviyo's {% coupon_code %} tags as Liquid and fail the build. -->

# SMS welcome texts ($30 code)

**Live flow: `SLnkNv`** (https://www.klaviyo.com/flow/SLnkNv/edit), built
2026-12-13. Toll-free number +1 855-979-9122 (approved). The phone step in
`js/offer.js` is on (`SMS_ENABLED`).

The first version (`R6PtUq`) used `{% coupon_code %}` in the texts, which hands
out a second, different code on top of the welcome email's code: two $30 codes
per person. It is switched off. Never use `{% coupon_code %}` in the SMS flow.

## Flow setup

**The text reuses the welcome email's code.** When Welcome 1A/1B renders its
`{% coupon_code %}` tag, Klaviyo records a "Coupon Assigned" event with the
exact code (`UniqueCode`) and the pool (`CouponKey`). The SMS flow is triggered
by that event and prints `{{ event.UniqueCode }}`, so email and text always
match.

- **Name:** NN SMS Welcome ($30 code, same as email)
- **Trigger:** metric "Coupon Assigned", where CouponKey is SITE30 or GUIDE30
- **Wait 5 minutes:** the code is assigned when the welcome email sends, often
  a few seconds before the visitor has typed their phone number. The wait gives
  them time to finish the phone step before the flow looks for a number. Anyone who
  gives a number later than 5 minutes after signing up gets the code by email
  only.
- **Phone number split:** profiles with a phone number go on; everyone else
  (most sign-ups, who skip the phone step) leaves the flow quietly. It checks
  for a number, not consent: the visitor agrees to texts on the phone step,
  and Klaviyo itself never sends a marketing text without SMS consent. A
  "can receive SMS marketing" split was tried first and left profiles stuck
  at the split, so don't switch back to it.
- **Sign-up is single opt-in:** the site subscribes the number directly, so
  there is no "Reply Y" step.
- **Every SMS message:** quiet hours ON, smart sending OFF for Text 1 (they
  are waiting for it), ON for Text 2. Shorten links ON.
- **Org prefix:** `Nonnanest` is set in SMS settings and Klaviyo adds it to
  every text, so the bodies in the flow leave out the `Nonnanest:` shown below.
- **Opt-out line:** Klaviyo appends "Text STOP to opt-out" to Text 1 only.
- **Re-entry:** once per profile, ever.

```
Trigger: Coupon Assigned (CouponKey is SITE30 or GUIDE30)
  └ Wait 5 minutes
  └ Conditional split: phone number is set
      └ NO → exit
      └ YES → Trigger split: CouponKey equals GUIDE30
          ├ YES → Text 1A
          └ NO  → Text 1B
          └ Each branch: Wait 57 days → Text 2 (only if Placed Order zero times, all time)
```

Klaviyo branches can't rejoin, so Text 2 appears twice (2A and 2B) with the
same wording. Text 2 goes on day 57 so it lands a few days after the "expires
in a week" email (day 53) instead of on the same day.

## Keep texts plain

Use plain characters only: no ™, no curly quotes or apostrophes, no emoji.
Any one of those switches the whole text to a different encoding that fits 70
characters per segment instead of 160, which roughly doubles the cost per
send. Klaviyo shows the segment count in the editor; aim for 1 to 2.

## Text 1A: guide sign-ups

```
Nonnanest: Here's the $30 code we promised with the buying guide: {{ event.UniqueCode }}

It's the same code as in your email, good for 60 days on SightAware. Enter it at checkout: https://www.nonnanest.com/shop/
```

## Text 1B: everyone else (site pop-up, homepage)

```
Nonnanest: Thanks for signing up. Your $30 SightAware code is {{ event.UniqueCode }}

It's the same code as in your email, good for 60 days. Enter it at checkout: https://www.nonnanest.com/shop/
```

## Text 2: code expiring (day 57, no purchase yet)

```
Nonnanest: Heads-up, your $30 SightAware code {{ event.UniqueCode }} expires in 3 days. https://www.nonnanest.com/shop/
```

## Settings texts (Klaviyo SMS settings)

No double opt-in request: site sign-ups are single opt-in (see Flow setup).

**HELP reply:**

```
Nonnanest: Need help? Email support@nonnanest.com. Msg frequency varies. Msg & data rates may apply. Reply STOP to cancel.
```

If Klaviyo sends its own "you're subscribed" text when a number is added,
turn it off or keep it to one line, so Text 1 isn't the second text in a row.

## Testing

Sign up on the site with a new email and a phone number Klaviyo hasn't seen
(re-entry is once per profile), between 8am and 8pm. Text 1 arrives about 5
minutes later. Check that the code in the text matches the welcome email.

## Optional later: one mid-series text

Only if the first month shows low opt-outs. Day 10, purchase filter as above.

```
Nonnanest: Still comparing monitors? Our buying guide covers the five questions worth asking, whichever monitor you pick. https://www.nonnanest.com/how-to-choose-a-baby-monitor/
```

This one points to the guide instead of describing the skin temperature
feature, because the brand guardrails require the wellness disclaimer
wherever that feature is described, and it won't fit in a text.

{% endraw %}
