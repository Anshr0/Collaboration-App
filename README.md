# Collaboration App

A real-time collaboration platform — think a lightweight blend of Google Docs and Trello — with shared workspaces, live document editing, and team chat, built on a React/TypeScript frontend and a Spring Boot backend.

---

## Overview

Collaboration App lets teams create shared **workspaces**, invite members with role-based permissions, co-edit **rich-text documents** in real time, and communicate over a **live chat** — all backed by JWT-authenticated REST APIs and WebSocket (STOMP) channels.

Users can sign up with a username/password or Google OAuth2, create or join workspaces, and collaborate with owners, editors, and viewers who each have different levels of access.

---



## Features



### Authentication

- Username/password registration and login, plus Google OAuth2
- JWT access + refresh token flow with automatic refresh on expiry
- Secure logout with server-side token invalidation



### Workspaces

- Create, update, and delete workspaces (owner-only for update/delete)
- Cascading deletion — removes members, invitations, documents, and chat history together
- Search workspaces by name, scoped to the current user's memberships
- Invite users by username or email; accept/decline invitations
- Member management — change roles (`VIEWER` ↔ `EDITOR`), remove members
- Role-based access control: `OWNER`, `EDITOR`, `VIEWER`



### Real-Time Document Collaboration

- Rich text editor (TipTap) with bold, italic, headings, and lists
- Multi-user simultaneous editing synced over WebSocket (HTML-based sync)
- Manual snapshot saving with update history persisted server-side
- Read-only mode for viewers; edit access for owners/editors



### Real-Time Chat

- Per-workspace chat over STOMP/WebSocket with JWT-authenticated connections
- Persistent message history, join/leave notifications, and online status
- Seamless reconnection on user/account switching



### Platform

- API rate limiting (per-user and per-IP) with a stricter tier on auth endpoints, returning `429` + `Retry-After`
- CORS configured for cross-origin frontend/backend deployment
- Responsive UI with loading, empty, and error states throughout

---



## Tech Stack



### Frontend

- **React 19** + **TypeScript**
- **Vite** for dev/build tooling
- **Tailwind CSS** for styling
- **React Router v6** for routing
- **React Hook Form** for form handling/validation
- **Axios** with request/response interceptors for auth and token refresh
- **@stomp/stompjs** + **sockjs-client** for WebSocket messaging
- **@tiptap/react** + **@tiptap/starter-kit** for the collaborative rich text editor
- Deployed on **Vercel**



### Backend

- **Java 17** + **Spring Boot 3.5**
- **Spring Security** with stateless JWT authentication (`jjwt`)
- **Spring Data JPA** + **PostgreSQL**
- **Spring WebSocket** (STOMP over SockJS) for chat and document collaboration
- **Spring OAuth2 Client** for Google sign-in
- **Bucket4j** for in-memory API rate limiting
- **ModelMapper** for DTO/entity mapping
- **JUnit / MockMvc / H2** for the test suite
- Deployed on **Render**

---



## Project Structure

```
Collaboration App/
├── Frontend/
│   └── src/
│       ├── pages/                  # Route-level pages (Landing, Login, Signup, Dashboard,
│       │                           #   Workspace, Invitations, Document, OAuth2 callback)
│       ├── components/
│       │   ├── layout/             # Sidebar navigation
│       │   ├── workspace/          # Workspace cards, member list, invite modal, chat room
│       │   └── document/           # Collaborative document editor, document list/modal
│       ├── services/                # api.ts, workspaceApi.ts, documentApi.ts, chatApi.ts,
│       │                           #   websocketService.ts, documentCollaborationService.ts
│       ├── types/                   # TypeScript interfaces matching backend DTOs
│       └── hooks/                   # Custom React hooks
│
└── Backend/
    └── src/main/java/.../App/
        ├── controller/              # REST + STOMP @MessageMapping controllers
        ├── service/                 # Business logic (auth, workspace, chat, documents)
        ├── entity/                  # JPA entities
        ├── repository/              # Spring Data repositories
        ├── dto/                     # Request/response DTOs
        ├── auth/                    # JWT filter, OAuth2 success handler
        ├── config/                  # Security, CORS, WebSocket configuration
        └── ratelimit/                # Bucket4j-based rate limiting filter
```

---



## API Endpoints

Base URL: `{BACKEND_URL}/api/v1`

### Authentication (`/auth`)


| Method | Endpoint                       | Description                        | Auth required |
| ------ | ------------------------------ | ---------------------------------- | ------------- |
| POST   | `/auth/register`               | Register a new user                | No            |
| POST   | `/auth/authenticate`           | Log in with username/password      | No            |
| POST   | `/auth/refresh-token`          | Refresh an access token            | No            |
| GET    | `/auth/me`                     | Get the current authenticated user | Yes           |
| POST   | `/auth/logout`                 | Log out and invalidate tokens      | Yes           |
| GET    | `/oauth2/authorization/google` | Start Google OAuth2 flow           | No            |




### Users (`/users`)


| Method | Endpoint                  | Description                        |
| ------ | ------------------------- | ---------------------------------- |
| GET    | `/users?usernameOrEmail=` | Look up users by username or email |
| GET    | `/users/{id}`             | Get a user by ID                   |
| POST   | `/users`                  | Create a user                      |
| PUT    | `/users/{id}`             | Update a user                      |




### Workspaces (`/workspaces`)


| Method | Endpoint                                          | Description                                                            | Restriction |
| ------ | ------------------------------------------------- | ---------------------------------------------------------------------- | ----------- |
| GET    | `/workspaces?name=`                               | List (or search) the current user's workspaces                         | Member      |
| GET    | `/workspaces/owner/{ownerId}`                     | Recent workspaces a user owns                                          | —           |
| GET    | `/workspaces/{workspaceId}`                       | Get workspace details                                                  | —           |
| POST   | `/workspaces`                                     | Create a workspace                                                     | —           |
| PUT    | `/workspaces/{workspaceId}`                       | Update a workspace                                                     | Owner       |
| DELETE | `/workspaces/{workspaceId}`                       | Delete a workspace (cascades to members, invitations, documents, chat) | Owner       |
| GET    | `/workspaces/{workspaceId}/members?name=`         | List (or search) members                                               | Member      |
| GET    | `/workspaces/{workspaceId}/members/{userId}`      | Get a specific member                                                  | —           |
| PUT    | `/workspaces/{workspaceId}/members/{userId}/role` | Change a member's role                                                 | Owner       |
| DELETE | `/workspaces/{workspaceId}/members/{userId}`      | Remove a member                                                        | Owner       |
| POST   | `/workspaces/{workspaceId}/invite`                | Invite a user by username or email                                     | Owner       |
| GET    | `/workspaces/invitations/{userId}`                | Get pending invitations for a user                                     | —           |
| POST   | `/workspaces/invitations/{invitationId}/accept`   | Accept an invitation                                                   | —           |
| POST   | `/workspaces/invitations/{invitationId}/decline`  | Decline an invitation                                                  | —           |




### Documents (`/workspaces/{workspaceId}/documents`)


| Method | Endpoint                                           | Description                               | Restriction  |
| ------ | -------------------------------------------------- | ----------------------------------------- | ------------ |
| GET    | `/workspaces/{workspaceId}/documents?name=`        | List (or search) documents in a workspace | Member       |
| GET    | `/workspaces/{workspaceId}/documents/{documentId}` | Get a document                            | Member       |
| POST   | `/workspaces/{workspaceId}/documents`              | Create a document                         | Owner/Editor |
| PUT    | `/workspaces/{workspaceId}/documents/{documentId}` | Rename/update a document                  | Owner/Editor |
| DELETE | `/workspaces/{workspaceId}/documents/{documentId}` | Delete a document                         | Owner        |
| GET    | `/documents/{documentId}/state`                    | Get the latest snapshot + pending updates | Member       |




### Chat (`/workspaces/{workspaceId}/messages`)


| Method | Endpoint                             | Description                      | Restriction |
| ------ | ------------------------------------ | -------------------------------- | ----------- |
| GET    | `/workspaces/{workspaceId}/messages` | Get chat history for a workspace | Member      |


All endpoints except `register`, `authenticate`, `refresh-token`, the OAuth2 login routes, and `/actuator/health` require a valid `Authorization: Bearer <JWT>` header. Requests are additionally subject to [rate limiting](#rate-limiting).

---



## WebSocket Events

Both the chat and document editors connect over STOMP-over-SockJS, authenticated with a JWT passed as a URL query parameter on the handshake.


| Endpoint                                   | Purpose                           |
| ------------------------------------------ | --------------------------------- |
| `WS {BACKEND_URL}/ws-chat?token={jwt}`     | Chat connection                   |
| `WS {BACKEND_URL}/ws-document?token={jwt}` | Document collaboration connection |




### Chat channels


| Type                   | Destination                               | Description                                                                 |
| ---------------------- | ----------------------------------------- | --------------------------------------------------------------------------- |
| Send                   | `/app/chat/{workspaceId}/sendMessage`     | Send a chat message                                                         |
| Send                   | `/app/chat/{workspaceId}/join`            | Join a workspace's chat (marks the member online, broadcasts a join notice) |
| Subscribe              | `/topic/workspace/{workspaceId}/messages` | Receive new chat messages                                                   |
| Subscribe              | `/topic/workspace/{workspaceId}/status`   | Receive join/leave/online-status notifications                              |
| Subscribe (user queue) | `/queue/errors`                           | Receive message-send errors                                                 |




### Document collaboration channels


| Type      | Destination                                 | Description                                                |
| --------- | ------------------------------------------- | ---------------------------------------------------------- |
| Send      | `/app/document/{documentId}/edit-html`      | Broadcast an HTML content update                           |
| Subscribe | `/topic/document/{documentId}/html-updates` | Receive HTML content updates from other editors            |
| Send      | `/app/document/{documentId}/edit`           | Send a binary document update (base64-encoded)             |
| Subscribe | `/topic/document/{documentId}/updates`      | Receive binary document updates                            |
| Send      | `/app/document/{documentId}/snapshot`       | Persist a full document snapshot and clear pending updates |


Only workspace `OWNER`s and `EDITOR`s may publish edits; `VIEWER`s can subscribe but are rejected if they attempt to edit.

---



## Setup Instructions



### Prerequisites

- Node.js 20+
- Java 17+
- A PostgreSQL database (local or hosted)
- A Google OAuth2 client ID/secret (for Google sign-in)



### 1. Clone the repository

```bash
git clone <repo-url>
cd "Collaboration App"
```



### 2. Backend setup

```bash
cd Backend
```

Create a `.env` file in `Backend/` (loaded automatically via `spring.config.import`):

```bash
SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/collaboration_app
SPRING_DATASOURCE_USERNAME=your_db_username
SPRING_DATASOURCE_PASSWORD=your_db_password

JWT_SECRET_KEY=<base64-encoded-secret>
JWT_EXPIRATION_TIME=expiration_time_in_milliseconds
REFRESH_TOKEN_EXPIRATION_TIME=expiration_time_in_milliseconds
TEST_JWT_SECRET_KEY=<base64-encoded-secret>

GOOGLE_CLIENT_ID=your_google_oauth2_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth2_client_secret

RATE_LIMIT_GENERAL_CAPACITY=max_number_of_requests_per_period
RATE_LIMIT_AUTH_CAPACITY=max_number_of_requests_per_period
RATE_LIMIT_REFILL_PERIOD=refill_period_in_seconds

# Optional (defaults to localhost values shown)
FRONTEND_URL=http://localhost:5173
CORS_ALLOWED_ORIGINS=http://localhost:5173
WS_ALLOWED_ORIGIN_PATTERNS=http://localhost:*
```

> Set `spring.jpa.hibernate.ddl-auto=create` (in `application.properties`) only for local/first-run schema generation, then switch back to `none` — production should never auto-generate schema.

Run the backend:

```bash
./mvnw spring-boot:run
```

The API will be available at `http://localhost:8080/api/v1`.

### 3. Frontend setup

```bash
cd Frontend
npm install
```

Create a `.env` file in `Frontend/`:

```bash
VITE_API_BASE_URL=http://localhost:8080/api/v1
VITE_WS_BASE_URL=http://localhost:8080
```

Run the frontend:

```bash
npm run dev
```

The app will be available at `http://localhost:5173`.

### 4. Run both together

From `Frontend/`, `npm start` runs the frontend (`npm run dev`) and backend (`./mvnw spring-boot:run`) concurrently.

---



## Rate Limiting

All API requests pass through a Bucket4j-backed filter after JWT authentication:

- **General tier** — generous limit applied to authenticated (per-user) or anonymous (per-IP) traffic
- **Auth tier** — a stricter limit on `/auth/authenticate` and `/auth/register` to slow brute-force/credential-stuffing attempts
- Exceeding a limit returns `429 Too Many Requests` with a JSON error body and a `Retry-After` header

Limits are environment-variable driven (`RATE_LIMIT_GENERAL_CAPACITY`, `RATE_LIMIT_AUTH_CAPACITY`, `RATE_LIMIT_REFILL_PERIOD`) and are in-memory only — they reset on restart and are not shared across multiple backend instances.

---



## Deployment

- **Frontend** — deployed to **Vercel**. `vercel.json` rewrites all routes to `index.html` for client-side routing. Set `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` to the deployed backend URL as Vercel environment variables.
- **Backend** — deployed to **Render**. Set all variables from the `.env` list above as Render environment variables, and point `SPRING_DATASOURCE_URL` at a managed Postgres instance. `CORS_ALLOWED_ORIGINS`, `WS_ALLOWED_ORIGIN_PATTERNS`, and `FRONTEND_URL` should be updated to the deployed Vercel domain.



## Testing

Backend tests (JUnit + MockMvc + H2 in-memory database) run via:

```bash
cd Backend
./mvnw test
```

Frontend linting and type-checked build:

```bash
cd Frontend
npm run lint
npm run build
```

Both are run automatically in CI (`.github/workflows/ci.yml`) on every push and PR to `main`.