# auth-user-service (port 8081)
POST  /api/auth/register
POST  /api/auth/login
GET   /api/auth/session             (Authorization: Bearer <access-token>)
POST  /api/auth/refresh
POST  /api/auth/logout
PATCH /api/candidates/me/consents   (Authorization: Bearer <access-token>)
GET   /internal/candidates/{userId}/consents
GET   /internal/candidates/{userId}/ai-context
GET   /internal/candidates/discoverable
GET   /internal/candidates/{id}/contact

User APIs accept a signed access JWT only; do not send `X-User-Id` or
`X-User-Role` as identity. Login/register return access and refresh JWTs in the
JSON response body (no auth cookie). Access tokens expire after 15 minutes;
refresh tokens after 7 days. Refresh currently does not rotate/revoke the token
used to refresh. Logout revocation is in-memory and affects only the supplied
refresh token.

Internal APIs require `X-Internal-Token`. The AI context endpoint returns only
education level and desired job preferences, and only while CV-analysis consent
is enabled. This service credential represents a backend service, not a user.
