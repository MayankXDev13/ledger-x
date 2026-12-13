# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users

Small-shop owners in India keep a running account of credit (*udhar*) for regular customers. At the counter, they need to find the right person, record a sale or payment and check the remaining balance while serving the next customer.

## Product Purpose

Ledger-X replaces a paper *khata* with a customer ledger shared across Android and the web. A shopkeeper should be able to answer three questions quickly. Who owes money? How long has it been outstanding? What changed after the last entry?

## Operating Context

Shopkeepers often use a phone one-handed with intermittent connectivity. They can record entries offline and review pending or failed changes when connectivity returns. A shopkeeper following up on a balance can show a UPI QR code or share a customer statement as a PDF.

## Capabilities and Constraints

- Google sign-in identifies the account. Optional App Lock protects access on the device with a PIN and supports biometrics on enrolled devices.
- Credit given increases the customer's outstanding balance. Payment received reduces it. Enter positive whole rupees and reject fractional amounts without rounding. Payment methods include Cash, UPI and Other.
- A UPI link or QR code requests payment. The shopkeeper verifies receipt and records the payment manually.
- The Android app groups unpaid amounts by age. Day 30 belongs to the first group, day 60 to the second and older amounts to the group labelled “60+”.
- The local SQLite queue keeps changes by account across restarts. Distinguish entries waiting to sync from failed entries that need attention.

## Product Principles

1. Keep the customer, amount and direction of each entry clear before saving.
2. Show the remaining balance separately from the latest transaction.
3. Make it clear when an entry is saved on the phone and when it has synced, so the shopkeeper knows whether to retry.

## Accessibility & Inclusion

Use familiar shop terms and Indian rupee grouping. Support customer names in Latin and Devanagari scripts. Give actions and amounts meaningful TalkBack labels, and communicate transaction direction and sync status in words as well as through colour.
