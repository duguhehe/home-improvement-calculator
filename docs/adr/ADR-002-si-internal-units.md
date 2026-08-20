# ADR-002: SI base units for internal physical quantities

- Status: Accepted
- Date: 2026-08-20
- Stage: 0

## Context

The product must accept and display both Imperial and Metric measurements without letting unit-system choice change the underlying physical project.

## Decision

All future physical calculations normalize validated inputs to SI base units before formula execution. Display units and parsing formats remain explicit boundary concerns. Unit switching converts the existing physical value rather than reinterpreting unchanged digits.

## Consequences

Every conversion requires tested constants and documented tolerance. Formula fixtures must demonstrate Imperial/Metric equivalence. Display precision can be tailored to construction practice without reducing internal calculation consistency.
