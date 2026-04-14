# Review Queue

Updated: March 24, 2026

## Objective

Turn packet states into prioritized action so the team always knows what to touch next.

## Why this matters

Statuses alone are not enough. The queue should tell the operator:

- which job is most urgent
- why it is urgent
- who owns the unblock
- what the next action is

## Priority logic

- `critical`: correction loops or deadline risk
- `high`: mismatches or missing items blocking packet prep
- `medium`: known cleanup work without immediate deadline pressure
- `low`: packet-ready jobs waiting for internal assembly or review
