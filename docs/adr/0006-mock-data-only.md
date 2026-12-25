# ADR-0006: Mock data only in the PoC

- Status: Accepted (kickoff brief)
- Date: 2026-12-25

## Context

Gnome accepts JWTs issued by an LDAP-based auth server. A Google token does not grant access to Gnome, and integrating with the LDAP auth server is out of scope.

## Decision

The PoC serves all business data from a `MockGnomeClient` behind the `GnomeClient` interface ([ADR-0007](0007-authprovider-gnomeclient-interfaces.md)). Mock data is shaped from sanitised Gnome sample responses `[PLACEHOLDER: Gnome sample responses]`. It can simulate delay, errors and stale data so that F3's loading, error and stale states can be demonstrated and tested.

## Consequences

- No network dependency for data. Demos and tests are repeatable.
- No live-data risk is tested: real latency, payload size, pagination, error formats and expiry of the LDAP JWT remain unknown.
- The UI must label mock data visibly so that a demo is not mistaken for real figures. **Assumption:** a small "Sample data" badge. To be confirmed.

## Review notes

None.
