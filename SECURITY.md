# Security policy

SquadTrip handles private trip preferences, personal budgets, member access and invite links. Responsible vulnerability reports are welcome.

## Report a vulnerability

Private vulnerability reporting is enabled for SquadTrip. Open the [security advisories page](https://github.com/Shubham-Pote/SquadTrip/security/advisories) and select **Report a vulnerability** to report a concern directly to the maintainers. For forks where private reporting is unavailable, contact a maintainer privately or open a public issue asking for a private security contact without describing the vulnerability.

Please include the affected commit or version, affected endpoint or feature, reproducible steps using test data and an explanation of the potential impact. Screenshots and logs should redact credentials, tokens, invite secrets and other travellers' information.

Allow maintainers time to investigate and coordinate a fix before publishing exploit details. Use local instances or your own test accounts for investigation and avoid accessing or modifying other travellers' data.

## Development and demo environment

The local API supports built-in demo accounts and development JWTs and uses a single-process JSON file store. Configure a private signing secret for local development, and treat the built-in demo accounts and seeded travel data as test fixtures.

Keep `.env` files and local databases private. The hosted demo uses Cognito, API Gateway JWT verification and DynamoDB. Its shared demo accounts and auto-confirmed registration are intended for demonstration, and a production release requires a separate security review.
