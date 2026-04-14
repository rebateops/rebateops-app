# Public Packet Analysis

Updated: March 24, 2026

## Objective

Use publicly available rebate forms, invoice checklists, FAQs, and trade-ally guidance to build the first RebateOps workflow assets before asking for any proprietary contractor documents.

## Public packet examples reviewed

### 1. Nicor Gas 2026 Residential Rebate Application

Source:
[https://www.nicorgas.com/content/dam/southern-co-gas/nicor-gas/docs/energy-efficiency/residential/20251211-heer-residential-rebate-application.pdf](https://www.nicorgas.com/content/dam/southern-co-gas/nicor-gas/docs/energy-efficiency/residential/20251211-heer-residential-rebate-application.pdf)

Useful signals:

- submit within 90 days of installation or by January 31, 2027
- application requires invoice and supporting documents
- account holder and installation address fields are explicit
- equipment fields include manufacturer, model, and sometimes serial number
- the invoice must include:
  - equipment type
  - manufacturer, model, and serial number
  - installation date
  - total installation cost
  - contractor details
  - account holder and installation address

### 2. Nicor Gas Rebate FAQ

Source:
[https://www.nicorgas.com/residential/ways-to-save/rebates/rebate-faq.html](https://www.nicorgas.com/residential/ways-to-save/rebates/rebate-faq.html)

Useful signals:

- complete applications are the key determinant of timely processing
- additional information requests happen when applications are incomplete
- required contractor invoice fields are listed explicitly
- landlord and tenant scenarios add extra signature and account-data requirements

### 3. Nicor Gas Trade-Ally Processing Tips

Source:
[https://www.nicorgas.com/business/ways-to-save/trade-allies/newsletters-events-training/past-newsletters.html](https://www.nicorgas.com/business/ways-to-save/trade-allies/newsletters-events-training/past-newsletters.html)

Useful signals:

- application portal availability can change
- invoice checklist compliance is important enough to be called out repeatedly
- names and install addresses must match the customer’s utility bill
- punctuation and formatting quirks can matter in online submissions

### 4. Nicor Invoice Checklists

Residential checklist source:
[https://www.nicorgas.com/content/dam/southern-co-gas/shared/pdf/residential-/eep2024/20231221%20residential%20invoice%20checklists%20non.pdf](https://www.nicorgas.com/content/dam/southern-co-gas/shared/pdf/residential-/eep2024/20231221%20residential%20invoice%20checklists%20non.pdf)

Commercial checklist source:
[https://www.nicorgas.com/content/dam/southern-co-gas/shared/pdf/business/eep2024/20231220%20comm%20rebate%20invoice%20checklist%20non%20sign.pdf](https://www.nicorgas.com/content/dam/southern-co-gas/shared/pdf/business/eep2024/20231220%20comm%20rebate%20invoice%20checklist%20non%20sign.pdf)

Useful signals:

- incomplete or missing invoice information delays processing
- some rebate types require extra invoice details beyond the generic fields
- proof of payment or payment terms is required

### 5. Illinois EPA Energy Rebates page

Source:
[https://epa.illinois.gov/topics/energy/energy-rebates.html](https://epa.illinois.gov/topics/energy/energy-rebates.html)

Useful signals:

- Illinois has $263 million allocated for HOMES and HEAR
- program launch is still pending approvals
- Illinois explicitly says retroactive rebates are not planned under the federal IRA home energy rebate program
- for now, customers should check existing utility rebates first

## First workflow implications

Public materials are enough to support a real first-pass workflow.

### Core required fields

- account holder name
- install address
- utility territory
- installation date
- contractor name, address, and phone number
- equipment type
- manufacturer
- model number
- serial number when required
- total installed cost
- proof of payment or payment terms
- customer signature or authorized substitute when required

### Known exception states

- missing invoice fields
- illegible invoice
- account name mismatch with utility bill
- install address mismatch with utility bill
- missing customer signature
- late submission window risk
- program portal timing or cutoff issues
- rebate assigned to contractor but not shown correctly on invoice

### Practical inference

This is enough to build:

- the job schema
- the missing-item detector
- the packet checklist engine
- the first exception board

It is not enough yet to guarantee that all real-world contractor packets behave the same way.

## What remains truly human-gated

- proprietary packet examples from live contractors
- real rejected or corrected submissions from the target market
- access to live contractor systems or accounts

Those are still valuable, but they are no longer prerequisites for building the first workflow assets.
