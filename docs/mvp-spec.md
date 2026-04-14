# MVP Spec

Updated: March 24, 2026

## Goal

Support a concierge-style pilot for northern Illinois heat pump contractors without overbuilding a full platform.

## Core objects

### Job

- customer name
- address
- utility territory
- install date
- invoice amount
- equipment details
- AHRI or equivalent equipment identifiers
- assigned office owner
- current submission state

### Document

- invoice
- install notes
- equipment proof
- customer authorization
- utility-specific support document
- rejection or correction notice

### Missing item

- field missing
- document missing
- responsible party
- due date
- status

### Packet

- target program
- required checklist
- attached docs
- internal notes
- current state

## MVP actions

1. Create a job.
2. Upload or list the docs available.
3. Detect missing fields or missing docs.
4. Produce a submission-prep checklist.
5. Move the job through a simple status board.
6. Draft follow-up or correction text.

## MVP non-goals

- universal OCR perfection
- fully automated filing into external systems
- broad customer portals
- deep CRM/FSM integrations

## Success criteria

- the team can represent a job and its paperwork state cleanly
- missing items are obvious
- packet prep becomes repeatable
- the system supports a real concierge pilot once sample paperwork is available

## Public-source foundation

The first version can be built against public forms and guidance before proprietary contractor documents are available.

See:

- `docs/public-packet-analysis.md`
- `docs/checklist-library.md`
