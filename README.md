# Krikbuzz Live 🏏

A real-time cricket platform built with React, Node.js, Express, MongoDB and WebSockets.

**Live Website:** https://krikbuzz-live-pink-two.vercel.app  
**Backend:** https://krikbuzz-live-backend-6gze.onrender.com  
**GitHub:** https://github.com/anbarasu-dev/krikbuzz-live

## Features

- Live cricket match information and scorecards.
- Real-time score updates using WebSockets.
- Ball-by-ball match history and replay support.
- Cricket player statistics and performance analytics.
- Match winner and over-run predictions.
- Prediction leaderboard and points.
- Fan community chat.
- Chat replies, editing, reactions and moderation.
- Polls and notifications.
- User authentication and profile management.
- Admin dashboard and role-based access.
- AI cricket assistant and AI-generated ball commentary.

## Technology Stack

### Frontend
- React 19
- React Router
- Axios
- Tailwind CSS
- Recharts
- Lucide React

### Backend
- Node.js
- Express 5
- MongoDB and Mongoose
- JSON Web Tokens
- bcryptjs
- WebSocket (`ws`)
- Google Gemini API
- Nodemailer

### Deployment
- Frontend: Vercel
- Backend: Render
- Database: MongoDB Atlas

## Project Structure

```text
krikbuzz-live/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── simulator/
│   ├── server.js
│   ├── websocket.js
│   └── .env.example
├── frontend/
│   ├── public/
│   └── src/
├── README.md
└── ARCHITECTURE.md
```

## Local Setup

### Requirements
- Node.js and npm
- MongoDB database
- Cricket API credentials
- Gemini API key (for AI features)

### 1. Clone the repository

```bash
git clone https://github.com/anbarasu-dev/krikbuzz-live.git
cd krikbuzz-live
```

### 2. Configure backend

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and configure the required values.

### 3. Start backend

```bash
npm run dev
```

The backend uses port 5051 when configured with `PORT=5051`.

### 4. Configure frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a frontend `.env` file:

```env
REACT_APP_API_URL=http://localhost:5051
```

### 5. Start frontend

```bash
npm start
```

Frontend development server normally runs at http://localhost:3000.

## Environment Variables

See `backend/.env.example` for the backend environment variable template.

Never commit real API keys, database credentials, email passwords or JWT secrets.

## API Endpoints

All route paths below are mounted under `/api`.

### Health
- `GET /api/health`

### Authentication
- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/forgot-password`
- `POST /api/auth/verify-otp`
- `POST /api/auth/reset-password`

### Matches
- `GET /api/matches`
- `GET /api/matches/live`
- `GET /api/matches/:id`
- `GET /api/matches/cricket/:id`
- `GET /api/matches/:id/balls`
- `POST /api/matches/:id/simulate`
- `POST /api/matches/:id/predictions`
- `GET /api/matches/:id/leaderboard`

### Predictions
- `GET /api/predictions/match`
- `GET /api/predictions/leaderboard`
- `POST /api/predictions`
- `GET /api/predictions/my`

### Chat
- `GET /api/chat/messages`
- `POST /api/chat/messages`

### AI
- `POST /api/ai/ask`

### Players
- `GET /api/players`
- `GET /api/players/:id`

### Users
- `GET /api/users/profile`
- `PUT /api/users/profile`
- `PUT /api/users/change-password`
- `POST /api/users/logout-all`

### Notifications
- `GET /api/notifications`
- `PATCH /api/notifications/read-all`
- `PATCH /api/notifications/:id/read`
- `DELETE /api/notifications`

### Analytics
- `GET /api/analytics/:matchId`

### Polls
- `POST /api/polls`
- `GET /api/polls/:matchId`
- `POST /api/polls/:pollId/vote`
- `PATCH /api/polls/:pollId/close`

### Admin
- `GET /api/admin/dashboard`
- `GET /api/admin/users`
- `PATCH /api/admin/users/:id/role`
- `GET /api/admin/matches`
- `GET /api/admin/messages`
- `DELETE /api/admin/messages/:id`

Protected endpoints require authentication. Admin endpoints and simulation require appropriate authorization.

## WebSocket

The backend provides real-time match updates and replay support.

Example local connection:

```text
ws://localhost:5051/ws?matchId=demo
```

Authentication and replay behavior are handled by the WebSocket server.

## Test Logins

No public test credentials are included in this repository.

Create a user through the signup page. An administrator account must be configured securely by the project owner.

Do not publish real passwords or personal account credentials.

## Feature Status

| Feature | Status |
|---|---|
| Authentication | Implemented |
| Live match information | Implemented |
| WebSocket updates and replay | Implemented |
| Match scorecards | Implemented |
| Predictions and leaderboard | Implemented |
| Fan chat | Implemented |
| AI assistant | Implemented; depends on Gemini availability |
| Player statistics | Implemented; data availability depends on cached scorecards |
| Analytics | Implemented |
| Polls and notifications | Implemented |
| Admin dashboard | Implemented |
| Deployment | Deployed; verify availability before evaluation |

Feature status describes implemented project functionality, not a guarantee that every external API is always available.

## AI Usage Log

Krikbuzz Live integrates Google Gemini using the `@google/genai` SDK.

Model configured: `gemini-3.5-flash-lite`

AI functionality:
1. Cricket question answering through `POST /api/ai/ask`.
2. Match analysis using stored or retrieved cricket data.
3. Match prediction explanations.
4. Short ball-by-ball AI commentary.

AI safeguards:
- Uses supplied cricket data as context.
- Instructs the model not to invent scores or statistics.
- Handles quota and network errors with cooldowns.
- Provides database-based score fallback where available.
- AI predictions are estimates, not guaranteed outcomes.

AI was used as an integrated feature of the application. Generated responses are not treated as authoritative live match data.

## Security

- Environment secrets are stored outside source control.
- Passwords are hashed using bcryptjs.
- Authentication uses JWT.
- Protected routes use authentication middleware.
- Admin operations use role-based authorization.
- Security headers and request rate limits are configured.

## Architecture

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the architecture diagram, database models and design trade-offs.

## License

This repository currently uses the license declared in its package configuration. Contact the repository owner for reuse permissions.
