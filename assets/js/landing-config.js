/* ==========================================================================
   CAN 2 CURB — LANDING / ADS CONFIG  (ONE FILE — edit values here)
   Used by the Facebook/Instagram ad landing pages and /welcome/.
   --------------------------------------------------------------------------
   Only PUBLISHABLE values live here (safe to expose in the browser).
   NEVER put secret API keys or private tokens in this file.

   ⚠️  Replace every value marked TODO before going live.
       scripts/check-config.mjs FAILS the production build if a required value
       is missing/placeholder or a Stripe link still contains "/test_".
   ========================================================================== */
(function (root) {
  var CONFIG = {
    /* --- Stripe Payment Links (LIVE) ------------------------------------ */
    /* Each link's after-payment redirect must be set in Stripe to:
       https://can2curb.ca/welcome/?session_id={CHECKOUT_SESSION_ID}&plan=curbside
       (use plan=curbside-clean for the Curbside + Clean link). */
    STRIPE_LINK_CURBSIDE:       "https://buy.stripe.com/aFa8wJ3qt4lreLi38Nebu00", // Curbside $49/mo (LIVE)
    STRIPE_LINK_CURBSIDE_CLEAN: "https://buy.stripe.com/aFa4gtd137xD8mU5gVebu01", // Curbside + Clean $69/mo (LIVE)

    /* --- Meta (Facebook) Pixel ------------------------------------------- */
    META_PIXEL_ID: "",            // TODO(Doug): your Meta Pixel ID (digits only, e.g. "123456789012345")

    /* --- Service area: first 3 characters (FSA) of postal codes we serve - */
    /* TODO(Doug): confirm/adjust. SW Edmonton — Magrath, Windermere, Terwillegar + nearby. */
    SERVICE_POSTAL_PREFIXES: ["T6W", "T6R", "T6X", "T6M"],

    /* --- Lead plumbing (reused from the main site; publishable, safe) ----- */
    GROWTHEON: {
      endpoint: "https://auth.growtheon.co/functions/v1/handle-form-submission",
      key: "sb_publishable_enLE5YM6C8teak0PBuPBHA_yxTm1MXO",
      /* Reusing the existing "Check My Address" Growtheon form for now.
         TODO(Doug): optionally create a dedicated "Ad Signups" Growtheon form
         (with real fields for plan / referred-for / UTM / waitlist) and put its id here. */
      leadFormId: "980bc265-b072-4700-90e3-dbb56af105d2",
      /* Field-id -> role map for the form above (from the live Growtheon form). */
      fields: {
        name:    "full-name-field_1787070412759_f7xbzr",
        email:   "email-field_1786976969620_j38epc",
        address: "address-field_1787076292743_35p9js",
        postal:  "zipcode-field_1787076299100_9gbqcl",
        phone:   "phone-field_1787070567818_c7mxn2",
        message: "textarea-field_1787072563394_5tkkvl"
      }
    },

    /* --- Misc --- */
    PHONE: "(587) 545-0586",
    PHONE_TEL: "+15875450586",
    WELCOME_PATH: "/welcome/",
    CURRENCY: "CAD",
    PLAN_PRICE: { "curbside": 49, "curbside-clean": 69 }
  };

  root.CAN2CURB_LANDING = CONFIG;
  // Dual-mode: lets scripts/check-config.mjs load this file under Node too.
  if (typeof module !== "undefined" && module.exports) { module.exports = CONFIG; }
})(typeof window !== "undefined" ? window : globalThis);
