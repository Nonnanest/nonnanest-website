/*
 * Nonnanest $30-off offer.
 *
 * One script, two jobs:
 *   1. The "$30 off" side tab and pop-up, on every page except the ones
 *      listed in NO_TAB (the guide pages carry the form inline instead).
 *      The pop-up also opens on its own, until the visitor signs up:
 *        - 5 seconds after they land on the site (once per visit), and
 *        - once more when they reach /shop/ after having seen it.
 *      Add ?nnpopup=reset to a URL to clear those flags while testing.
 *   2. Any element marked data-nn-offer="guide" gets the same form inline.
 *
 * A sign-up goes to Klaviyo (Email List, which starts the welcome flow) with
 * signup_source set to "site" or "guide"; the flow uses that to pick which
 * version of email 1 to send. Klaviyo is the record of sign-ups; leads are
 * counted there (by signup_source) and in GA4 `generate_lead`. Every
 * sign-up fires Meta `Lead`, GA4 `generate_lead` and OpenAI `lead_created`
 * with one shared event id so each platform can deduplicate.
 *
 * Optional SMS step: once the email sign-up succeeds, the thank-you screen
 * can ask for a mobile number so the code is texted too (SMS_ENABLED; set it
 * to false to hide the step). A phone sign-up
 * is a second, separate Klaviyo subscription, so a failure there never
 * touches the email sign-up, and it fires GA4 `sms_opt_in` only (it is not
 * another lead). Add ?nnsms=on to a URL to preview the step for the visit,
 * ?nnsms=off to stop.
 *
 * Stamped onto every page by _partials/sync_analytics.py.
 */
(function () {
  'use strict';

  var KLAVIYO_COMPANY = 'WZWyAb';
  var KLAVIYO_LIST = 'TUKPBA';

  // On since 2026-12-13: toll-free number approved, Klaviyo flow R6PtUq live.
  var SMS_ENABLED = true;

  // Pages that show no side tab: the guide pages have the form inline, and
  // the rest are for people who already own one or are mid-task.
  var NO_TAB = ['/guide-offer/', '/how-to-choose-a-baby-monitor/', '/quickstart/', '/gift/',
    '/returns/', '/support/', '/feedback/', '/privacy-policy/', '/terms/', '/sms-terms/'];

  var SIGNED_UP = 'nn_offer_signed_up';   // localStorage: never show the tab again
  var DISMISSED = 'nn_offer_tab_hidden';  // sessionStorage: tab closed this visit
  var AUTO_SHOWN = 'nn_offer_auto_shown';  // sessionStorage: 5-second pop-up shown this visit
  var SHOP_SHOWN = 'nn_offer_shop_shown';  // sessionStorage: /shop/ repeat shown this visit
  var SMS_PREVIEW = 'nn_sms_preview';    // sessionStorage: ?nnsms=on preview
  var AUTO_DELAY = 5000;  // ms after landing before the first pop-up
  var SHOP_DELAY = 1500;  // ms after reaching /shop/ before the repeat

  // signup is the signup_source the welcome flow branches on: guide sign-ups
  // get email 1A, everything else 1B.
  var SOURCES = {
    site:       { formName: 'site_30_off_tab', content: 'Site $30 tab', signup: 'site' },
    guide:      { formName: 'guide_30_off', content: 'Baby monitor guide $30 offer', signup: 'guide' },
    newsletter: { formName: 'home_newsletter', content: 'Homepage newsletter', signup: 'site' }
  };

  var offer = window.nnOfferForm = { ready: false, leads: 0 };

  function store(kind) {
    try { return window[kind]; } catch (e) { return null; }
  }
  function getFlag(kind, key) {
    var s = store(kind);
    try { return s ? s.getItem(key) : null; } catch (e) { return null; }
  }
  function setFlag(kind, key) {
    var s = store(kind);
    try { if (s) s.setItem(key, '1'); } catch (e) { /* private mode */ }
  }

  var css = '' +
    '.nn-offer-form{display:grid;gap:12px;font-family:Outfit,system-ui,sans-serif;text-align:left}' +
    '.nn-offer-form label{display:grid;gap:5px;font-size:14px;font-weight:500;color:#2C2520}' +
    '.nn-offer-form label small{font-weight:300;color:#6B6560}' +
    '.nn-offer-form input[type=email],.nn-offer-form input[type=date],.nn-offer-form input[type=tel]{width:100%;box-sizing:border-box;' +
      'font:inherit;font-size:16px;font-weight:400;padding:12px 14px;border:1px solid #D4CCC2;border-radius:10px;' +
      'background:#fff;color:#2C2520;min-height:48px}' +
    '.nn-offer-form input:focus{outline:2px solid #2E5D57;outline-offset:1px;border-color:#2E5D57}' +
    '.nn-offer-form .nn-consent{display:flex;gap:10px;align-items:flex-start;font-size:13px;font-weight:300;' +
      'line-height:1.5;color:#5C4F43}' +
    '.nn-offer-form .nn-consent input{margin:3px 0 0;width:18px;height:18px;flex:none;accent-color:#2E5D57}' +
    '.nn-offer-form .nn-consent a{color:#2E5D57}' +
    '.nn-offer-form button{font:inherit;font-size:16px;font-weight:500;color:#fff;background:#2E5D57;border:0;' +
      'border-radius:10px;padding:14px 18px;cursor:pointer;min-height:50px}' +
    '.nn-offer-form button:hover{background:#244a45}' +
    '.nn-offer-form button[disabled]{opacity:.6;cursor:default}' +
    '.nn-sms-form{margin-top:18px;padding-top:18px;border-top:1px solid #E4DCD2}' +
    '.nn-sms-form .nn-sms-ask{margin:0;font-size:16px;font-weight:500;color:#2C2520}' +
    '.nn-sms-form .nn-sms-ask small{font-weight:300;color:#6B6560}' +
    '.nn-sms-terms{margin:0;font-size:11.5px;font-weight:300;line-height:1.5;color:#6B6560}' +
    '.nn-sms-terms a{color:#2E5D57}' +
    '.nn-offer-error{margin:0;font-size:14px;color:#C45B4A}' +
    '.nn-offer-done{font-family:Outfit,system-ui,sans-serif;text-align:center;padding:8px 0}' +
    '.nn-offer-done h3{font-family:Fraunces,Georgia,serif;font-weight:400;font-size:24px;margin:0 0 8px;color:#2C2520}' +
    '.nn-offer-done p{margin:0 0 6px;font-size:15px;font-weight:300;line-height:1.55;color:#5C4F43}' +
    '.nn-tab{position:fixed;left:0;top:50%;transform:translateY(-50%);z-index:9998;display:flex;flex-direction:column;' +
      'align-items:center;font-family:Outfit,system-ui,sans-serif}' +
    '.nn-tab-open{writing-mode:vertical-rl;transform:rotate(180deg);background:#2E5D57;color:#fff;border:0;' +
      'padding:16px 11px;font:inherit;font-size:15px;font-weight:500;letter-spacing:.06em;' +
      'cursor:pointer;box-shadow:0 2px 10px rgba(44,37,32,.18);border-radius:10px 0 0 10px}' +
    '.nn-tab-open:hover{background:#244a45}' +
    '.nn-tab-x{margin-top:6px;width:24px;height:24px;border-radius:50%;border:0;background:#fff;color:#2C2520;' +
      'font-size:15px;line-height:1;cursor:pointer;box-shadow:0 1px 6px rgba(44,37,32,.2);margin-left:-4px}' +
    '.nn-modal{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;' +
      'padding:16px;background:rgba(44,37,32,.45)}' +
    '.nn-modal[hidden]{display:none}' +
    '.nn-dialog{position:relative;width:100%;max-width:420px;max-height:calc(100vh - 32px);' +
      'max-height:calc(100dvh - 32px);overflow:auto;' +
      'box-sizing:border-box;background:#FAF8F5;border-radius:18px;padding:28px 24px 22px;' +
      'box-shadow:0 12px 40px rgba(44,37,32,.25)}' +
    '.nn-dialog:focus{outline:none}' +
    '.nn-dialog-x{position:absolute;top:10px;right:10px;width:36px;height:36px;border:0;background:transparent;' +
      'font-size:24px;line-height:1;color:#5C4F43;cursor:pointer;border-radius:50%}' +
    '.nn-dialog-x:hover{background:#EDE7DF}' +
    '.nn-dialog-img{display:block;width:calc(100% + 48px);max-width:none;height:auto;' +
      'object-fit:cover;object-position:50% 35%;margin:-28px -24px 20px;border-radius:18px 18px 0 0;' +
      'aspect-ratio:2009/1875;background:#EDE7DF}' +
    '.nn-dialog-img + .nn-eyebrow{margin-top:0}' +
    // Show the whole image on phones: its headline sits at the top and the
    // award badge at the bottom, so any crop loses one. The email field
    // still lands in view on a phone. Only very short screens (landscape
    // phones) crop, keeping the top.
    '@media (max-height:560px){.nn-dialog-img{max-height:30vh;object-position:50% 0}}' +
    '.nn-dialog .nn-dialog-x{z-index:1;background:rgba(250,248,245,.85)}' +
    '.nn-eyebrow{margin:0 0 6px;font-family:Outfit,system-ui,sans-serif;font-size:12px;letter-spacing:.14em;' +
      'text-transform:uppercase;font-weight:500;color:#2E5D57}' +
    '.nn-dialog h2{font-family:Fraunces,Georgia,serif;font-weight:400;font-size:28px;line-height:1.15;' +
      'margin:0 0 8px;color:#2C2520}' +
    '.nn-dialog .nn-lede{font-family:Outfit,system-ui,sans-serif;font-size:15px;font-weight:300;line-height:1.55;' +
      'color:#5C4F43;margin:0 0 18px}' +
    '.nn-fine{margin:14px 0 0;font-family:Outfit,system-ui,sans-serif;font-size:11.5px;line-height:1.5;color:#6B6560}';

  function injectCss() {
    if (document.getElementById('nn-offer-css')) return;
    var s = document.createElement('style');
    s.id = 'nn-offer-css';
    s.textContent = css;
    document.head.appendChild(s);
  }

  var uid = 0;
  function formHtml() {
    var n = ++uid;
    return '' +
      '<form class="nn-offer-form" novalidate>' +
        '<label for="nn-email-' + n + '">Email' +
          '<input id="nn-email-' + n + '" name="email" type="email" autocomplete="email" required ' +
          'placeholder="you@example.com"></label>' +
        '<label for="nn-date-' + n + '"><span>Due date or baby&rsquo;s birthday <small>(optional)</small></span>' +
          '<input id="nn-date-' + n + '" name="baby_date" type="date"></label>' +
        '<label class="nn-consent"><input name="consent" type="checkbox" required>' +
          '<span>Yes, email me the code and the occasional note from Nonnanest. Unsubscribe anytime. ' +
          '<a href="/privacy-policy/">Privacy Policy</a></span></label>' +
        '<p class="nn-offer-error" role="alert" hidden></p>' +
        '<button type="submit">Send my $30 code</button>' +
      '</form>';
  }

  var DONE_HTML = '' +
    '<div class="nn-offer-done" role="status">' +
      '<h3>Check your inbox.</h3>' +
      '<p>Your $30 code is on its way. It&rsquo;s good for 60 days on SightAware&trade;.</p>' +
      '<p>Don&rsquo;t see it in a few minutes? Check your promotions or spam folder.</p>' +
    '</div>';

  // The disclosure carriers and the TCPA expect next to an SMS opt-in.
  // Keep it word for word in step with /sms-terms/.
  function smsFormHtml() {
    var n = ++uid;
    return '' +
      '<form class="nn-offer-form nn-sms-form" novalidate>' +
        '<p class="nn-sms-ask">Want the code by text too? <small>(optional)</small></p>' +
        '<label for="nn-phone-' + n + '">Mobile number' +
          '<input id="nn-phone-' + n + '" name="phone" type="tel" inputmode="tel" autocomplete="tel-national" ' +
          'placeholder="(555) 555-5555"></label>' +
        '<p class="nn-sms-terms">By entering your number and tapping &ldquo;Text me the code,&rdquo; you agree to ' +
          'receive recurring automated marketing text messages from Nonnanest at the number provided. ' +
          'Consent is not a condition of purchase. Msg &amp; data rates may apply. Msg frequency varies. ' +
          'Reply HELP for help, STOP to cancel. ' +
          '<a href="/sms-terms/">SMS Terms</a> &middot; <a href="/privacy-policy/">Privacy Policy</a></p>' +
        '<p class="nn-offer-error" role="alert" hidden></p>' +
        '<button type="submit">Text me the code</button>' +
      '</form>';
  }

  var SMS_DONE_HTML = '' +
    '<div class="nn-offer-done nn-sms-form" role="status">' +
      '<p><strong>You\u2019re in.</strong> Your $30 code is on its way by text too.</p>' +
    '</div>';

  function smsOn() {
    return SMS_ENABLED || getFlag('sessionStorage', SMS_PREVIEW) === '1';
  }

  // US numbers only: 10 digits, or 11 with a leading 1. Returns E.164 or null.
  function toE164(raw) {
    var d = String(raw).replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    if (d.length !== 10 || /^[01]/.test(d) || /^\d{3}[01]/.test(d)) return null;
    return '+1' + d;
  }

  function toKlaviyo(email, babyDate, source) {
    var props = { signup_source: SOURCES[source].signup, signup_page: location.pathname };
    if (babyDate) props.baby_due_or_birth_date = babyDate;
    return fetch('https://a.klaviyo.com/client/subscriptions?company_id=' + KLAVIYO_COMPANY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/vnd.api+json', revision: '2024-10-15' },
      body: JSON.stringify({ data: {
        type: 'subscription',
        attributes: {
          custom_source: SOURCES[source].content,
          profile: { data: { type: 'profile', attributes: {
            // No subscriptions field: this endpoint rejects it, and a
            // subscription here already records email marketing consent.
            email: email,
            properties: props
          } } }
        },
        relationships: { list: { data: { type: 'list', id: KLAVIYO_LIST } } }
      } })
    }).then(function (r) {
      if (!r.ok) throw new Error('klaviyo ' + r.status);
    });
  }

  // A second subscription on the same list adds the phone number with SMS
  // consent. The profile is already on the list, so the welcome flow does
  // not start again; Klaviyo sends its own double opt-in text.
  function toKlaviyoSms(email, phone, source) {
    return fetch('https://a.klaviyo.com/client/subscriptions?company_id=' + KLAVIYO_COMPANY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/vnd.api+json', revision: '2024-10-15' },
      body: JSON.stringify({ data: {
        type: 'subscription',
        attributes: {
          custom_source: SOURCES[source].content + ' (SMS)',
          profile: { data: { type: 'profile', attributes: {
            email: email,
            phone_number: phone,
            properties: { sms_signup_source: SOURCES[source].signup, sms_signup_page: location.pathname }
          } } }
        },
        relationships: { list: { data: { type: 'list', id: KLAVIYO_LIST } } }
      } })
    }).then(function (r) {
      if (!r.ok) throw new Error('klaviyo sms ' + r.status);
    });
  }

  function mountSmsForm(host, email, source) {
    host.insertAdjacentHTML('beforeend', smsFormHtml());
    var form = host.querySelector('.nn-sms-form');
    var err = form.querySelector('.nn-offer-error');
    var btn = form.querySelector('button');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      err.hidden = true;
      var phone = toE164(form.phone.value);
      if (!phone) {
        err.textContent = 'Please enter a 10-digit US mobile number.';
        err.hidden = false;
        form.phone.focus();
        return;
      }
      btn.disabled = true;
      btn.textContent = 'Sending…';
      toKlaviyoSms(email, phone, source).then(function () {
        form.outerHTML = SMS_DONE_HTML;
        if (typeof gtag === 'function') {
          gtag('event', 'sms_opt_in', { form_id: 'nn_offer_' + source, page_path: location.pathname });
        }
      }).catch(function () {
        btn.disabled = false;
        btn.textContent = 'Text me the code';
        err.textContent = 'We couldn\u2019t add that number. Your code is still on its way by email.';
        err.hidden = false;
      });
    });
  }

  function trackLead(source) {
    var meta = SOURCES[source];
    // The ad landing page keeps the GA4 form name it has always reported.
    var formName = location.pathname.indexOf('/guide-offer/') === 0 ? 'guide_30_off_lp' : meta.formName;
    var eventId = formName + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    if (typeof fbq === 'function') {
      fbq('track', 'Lead', { content_name: meta.content }, { eventID: eventId });
    }
    if (typeof gtag === 'function') {
      gtag('event', 'generate_lead', { form_id: 'nn_offer_' + source, form_name: formName,
        page_path: location.pathname });
    }
    if (typeof oaiq === 'function') {
      oaiq('measure', 'lead_created', { type: 'customer_action', event_id: eventId });
    }
  }

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function mountForm(host, source) {
    host.innerHTML = formHtml();
    var form = host.querySelector('form');
    var err = form.querySelector('.nn-offer-error');
    var btn = form.querySelector('button');
    var sent = false;

    function fail(msg, field) {
      err.textContent = msg;
      err.hidden = false;
      if (field) field.focus();
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sent) return;
      var email = form.email.value.trim();
      var babyDate = form.baby_date.value;
      err.hidden = true;
      if (!EMAIL_RE.test(email)) return fail('Please enter a valid email address.', form.email);
      if (!form.consent.checked) return fail('Please tick the box so we can email you the code.', form.consent);

      btn.disabled = true;
      btn.textContent = 'Sending…';
      toKlaviyo(email, babyDate, source).then(function () {
        sent = true;
        offer.leads++;
        setFlag('localStorage', SIGNED_UP);
        trackLead(source);
        if (window.klaviyo && typeof window.klaviyo.identify === 'function') {
          try { window.klaviyo.identify({ email: email }); } catch (x) { /* optional */ }
        }
        host.innerHTML = DONE_HTML;
        if (smsOn()) mountSmsForm(host, email, source);
        var tab = document.querySelector('.nn-tab');
        if (tab) tab.remove();
      }).catch(function () {
        btn.disabled = false;
        btn.textContent = 'Send my $30 code';
        fail('Something went wrong on our end. Please try again, or email hello@nonnanest.com.');
      });
    });
  }

  function buildTab() {
    var path = location.pathname;
    for (var i = 0; i < NO_TAB.length; i++) if (path.indexOf(NO_TAB[i]) === 0) return;
    // A sale banner from promo.js is showing a bigger offer; one at a time.
    if (window.nnPromo && window.nnPromo.active) return;
    if (getFlag('localStorage', SIGNED_UP)) return;

    var modal = document.createElement('div');
    modal.className = 'nn-modal';
    modal.hidden = true;
    modal.innerHTML = '' +
      '<div class="nn-dialog" role="dialog" aria-modal="true" aria-labelledby="nn-offer-title" tabindex="-1">' +
        '<button type="button" class="nn-dialog-x" aria-label="Close">&times;</button>' +
        '<img class="nn-dialog-img" src="/images/offer-popup-handheld.jpg" width="840" height="784" ' +
          'alt="SightAware handheld display showing a sleeping baby with skin and room temperature readings">' +
        '<p class="nn-eyebrow">2026 Award-Winning Baby Monitor</p>' +
        '<h2 id="nn-offer-title">$30 off SightAware&trade;</h2>' +
        '<p class="nn-lede">Get $30 off your first order, plus a few short notes on choosing a monitor ' +
          'and how SightAware works.</p>' +
        '<div class="nn-offer-slot"></div>' +
        '<p class="nn-fine">One code per customer. Valid for 60 days on SightAware.</p>' +
      '</div>';
    document.body.appendChild(modal);
    mountForm(modal.querySelector('.nn-offer-slot'), 'site');

    // The side tab stays hidden for the visit once its own x is clicked;
    // the timed pop-ups below still run until the visitor signs up.
    var tab = null;
    if (!getFlag('sessionStorage', DISMISSED)) {
      tab = document.createElement('div');
      tab.className = 'nn-tab';
      tab.innerHTML = '<button type="button" class="nn-tab-open" aria-haspopup="dialog">$30 OFF</button>' +
        '<button type="button" class="nn-tab-x" aria-label="Hide the $30 off tab">&times;</button>';
      document.body.appendChild(tab);
      tab.querySelector('.nn-tab-open').addEventListener('click', function () { open('tab'); });
      tab.querySelector('.nn-tab-x').addEventListener('click', function () {
        setFlag('sessionStorage', DISMISSED);
        tab.remove();
      });
    }

    var returnFocus = null;
    function open(trigger) {
      if (!modal.hidden) return;
      returnFocus = document.activeElement;
      modal.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      if (trigger === 'tab') {
        var first = modal.querySelector('input');
        (first || modal.querySelector('.nn-dialog-x')).focus();
        if (typeof gtag === 'function') gtag('event', 'offer_tab_open', { page_path: location.pathname });
      } else {
        // Opened on its own: focus the dialog, not the email field, so a
        // phone keyboard doesn't jump up over the offer.
        modal.querySelector('.nn-dialog').focus();
        if (typeof gtag === 'function') {
          gtag('event', 'offer_popup_open', { trigger: trigger, page_path: location.pathname });
        }
      }
    }
    function close() {
      modal.hidden = true;
      document.documentElement.style.overflow = '';
      if (returnFocus && document.body.contains(returnFocus) && returnFocus.focus) returnFocus.focus();
    }
    modal.querySelector('.nn-dialog-x').addEventListener('click', close);
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) close();
    });

    // Timed pop-ups. Each checks again when it fires, in case the visitor
    // signed up through another form on the page in the meantime.
    function autoOpen(flag, trigger) {
      if (getFlag('localStorage', SIGNED_UP) || getFlag('sessionStorage', flag)) return;
      if (!modal.hidden) return;
      setFlag('sessionStorage', flag);
      open(trigger);
    }
    if (!getFlag('sessionStorage', AUTO_SHOWN)) {
      setTimeout(function () { autoOpen(AUTO_SHOWN, 'landing_5s'); }, AUTO_DELAY);
    } else if (path.indexOf('/shop/') === 0) {
      setTimeout(function () { autoOpen(SHOP_SHOWN, 'shop_page'); }, SHOP_DELAY);
    }
  }

  function init() {
    var sms = /[?&]nnsms=(on|off)\b/.exec(location.search);
    if (sms) {
      try {
        if (sms[1] === 'on') sessionStorage.setItem(SMS_PREVIEW, '1');
        else sessionStorage.removeItem(SMS_PREVIEW);
      } catch (e) { /* private mode */ }
    }
    if (/[?&]nnpopup=reset\b/.test(location.search)) {
      try {
        sessionStorage.removeItem(AUTO_SHOWN);
        sessionStorage.removeItem(SHOP_SHOWN);
        sessionStorage.removeItem(DISMISSED);
        localStorage.removeItem(SIGNED_UP);
      } catch (e) { /* private mode */ }
    }
    injectCss();
    var inline = document.querySelectorAll('[data-nn-offer]');
    for (var i = 0; i < inline.length; i++) {
      var src = inline[i].getAttribute('data-nn-offer');
      mountForm(inline[i], SOURCES[src] ? src : 'guide');
    }
    buildTab();
    offer.ready = true;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
