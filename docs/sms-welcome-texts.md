# SMS welcome texts ($30 code)

Drafts for Klaviyo, to go live once the toll-free number is verified and the
phone step in `js/offer.js` is switched on (`SMS_ENABLED`).

## Flow setup

**New flow, not a step in the email welcome series.** The email series starts
the moment someone joins the Email List. The phone number arrives a few
seconds later, and SMS consent only exists once they reply Y, so an SMS step
inside that flow would skip almost everyone.

- **Name:** NN SMS Welcome ($30 code)
- **Trigger:** metric "Subscribed to SMS Marketing" (fires after they reply Y)
- **Every SMS message:** quiet hours ON, smart sending OFF for Text 1 (they
  are waiting for it), ON for the rest. Shorten links ON. UTM tracking ON.
- **Org prefix:** set to `Nonnanest:` in SMS settings, then delete it from the
  drafts below if Klaviyo adds it automatically (otherwise it shows twice).

```
Trigger: Subscribed to SMS Marketing
  └ Conditional split: signup_source equals "guide"
      ├ YES → Text 1A (GUIDE30)
      └ NO  → Text 1B (SITE30)
  └ Wait 57 days
  └ Filter: Placed Order zero times since starting this flow
  └ Text 2 (code expires in 3 days)
```

Text 2 goes on day 57, not 53, so it lands a few days after the "expires in a
week" email instead of on the same day.

## Keep texts plain

Use plain characters only: no ™, no curly quotes or apostrophes, no emoji.
Any one of those switches the whole text to a different encoding that fits 70
characters per segment instead of 160, which roughly doubles the cost per
send. Klaviyo shows the segment count in the editor; aim for 1 to 2.

## Text 1A: guide sign-ups

```
Nonnanest: Here's the $30 code we promised with the buying guide: {% coupon_code 'GUIDE30' %}

Good for 60 days on SightAware. Enter it at checkout: https://www.nonnanest.com/shop/
```

## Text 1B: everyone else (site pop-up, homepage)

```
Nonnanest: Thanks for signing up. Your $30 SightAware code is {% coupon_code 'SITE30' %}

It's good for 60 days. Enter it at checkout: https://www.nonnanest.com/shop/
```

## Text 2: code expiring (day 57, no purchase yet)

```
Nonnanest: Heads-up, your $30 SightAware code expires in 3 days. It's in our first text to you. https://www.nonnanest.com/shop/
```

## Settings texts (Klaviyo SMS settings)

**Double opt-in request** (sent right after they enter their number):

```
Nonnanest: Reply Y to confirm texts from us, starting with your $30 SightAware code. Msg frequency varies. Msg & data rates may apply. Reply HELP for help, STOP to cancel.
```

**HELP reply:**

```
Nonnanest: Need help? Email support@nonnanest.com. Msg frequency varies. Msg & data rates may apply. Reply STOP to cancel.
```

If Klaviyo also sends its own "you're subscribed" text after the Y reply,
turn it off or keep it to one line, so Text 1 isn't the second text in a row.

## Check before going live

1. **One code or two?** The welcome email already gives each person a unique
   SITE30 or GUIDE30 code. Text 1 will most likely give them a second one. Test with
   your own email and phone: if the codes differ, each one works once, so a
   person could use $30 off on two orders. If that matters, ask Klaviyo
   support whether the SMS can reuse the code already assigned to the
   profile.
2. Send a test of each text to your own phone and check the segment count
   and that the link opens /shop/.
3. Then set `SMS_ENABLED = true` in `js/offer.js`.

## Optional later: one mid-series text

Only if the first month shows low opt-outs. Day 10, purchase filter as above.

```
Nonnanest: Still comparing monitors? Our buying guide covers the five questions worth asking, whichever monitor you pick. https://www.nonnanest.com/how-to-choose-a-baby-monitor/
```

This one points to the guide instead of describing the skin temperature
feature, because the brand guardrails require the wellness disclaimer
wherever that feature is described, and it won't fit in a text.
