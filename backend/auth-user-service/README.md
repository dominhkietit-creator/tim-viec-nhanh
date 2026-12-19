# auth-user-service (port 8081)
POST  /api/auth/register
POST  /api/auth/login
POST  /api/auth/refresh
PATCH /api/candidates/me/consents      (header X-User-Id, X-User-Role)
GET   /internal/candidates/discoverable
GET   /internal/candidates/{id}/contact
