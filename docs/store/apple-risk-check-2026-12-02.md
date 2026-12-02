# PromoVote: Apple risk check after the Poleris and Hauling findings (2026-12-02)

Read only check of the code and the store notes in this repo, no code changed (founder decision via CEO, 2026-12-02).

## 1. Prices and purchases (Guideline 3.1.2, the Poleris finding)

No purchase in the app. `apps/mobile` has no StoreKit, Play Billing or IAP library, no screen that shows a price and
no button that starts a purchase, and no hardcoded price (searched src, package.json, app.json, app.config.ts for
storekit, billing, purchase, price, $ amounts, 9.99). In-app purchases are planned for version 2 only.

Small mismatch to fix in App Store Connect (not in code): App Privacy lists "Purchase History" (store/status.md, B4.3)
although 1.0.3 sells nothing. It is harmless but a reviewer can ask; remove it until purchases ship.

## 2. App preview video frame (Guideline 2.3.4, Hauling rejection)

The repo has no PromoVote app preview video (store/assets holds icons, the feature graphic, header and screenshots
only), and the store notes never mention one being uploaded. If a preview video was added in App Store Connect by
hand, check it there: it must show only the app screen, with no device frame and no outside footage. Otherwise no
risk.

## 3. Tracking permission prompt (Guideline 2.1, Hauling rejection)

No risk: PromoVote does not track. There is no App Tracking Transparency library, no NSUserTrackingUsageDescription,
no IDFA or advertising ID, and App Privacy says "tracking: no" for every data type (store/status.md, B4.3). Apple asks
reviewers to find the ATT prompt only when the app declares tracking, so there is nothing for them to look for.
Keep it this way: if an ad SDK or attribution SDK is ever added, the prompt and the privacy answers must come with it.

## Result

* Purchases: none, no 3.1.2 risk.
* App preview frame: no preview in the repo; check App Store Connect only if one was uploaded by hand.
* Tracking prompt: not used and not declared, no 2.1 risk.
* To do in App Store Connect: remove "Purchase History" from App Privacy until purchases ship.
