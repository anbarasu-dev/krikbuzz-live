# Krikbuzz Live - Architecture

## 1. System Overview

Krikbuzz Live follows a React frontend and Node.js/Express backend architecture.

```mermaid
flowchart TD
    U[User Browser]
    F[React Frontend]
    A[Express REST API]
    W[WebSocket Server]
    DB[(MongoDB)]
    C[Cricket Data API]
    G[Google Gemini API]
    E[Email Service]

    U --> F
    F -->|HTTP / JSON| A
    F <-->|WebSocket| W
    A --> DB
    W --> DB
    A --> C
    A --> G
    A --> E
```

## 2. Main Components

### Frontend
- React application.
- Pages for home, live matches, predictions, players, analytics, chat and AI.
- Axios for API requests.
- React Router for navigation.
- Recharts for analytics visualizations.

### Backend
- Express REST API.
- Controllers handle application operations.
- Middleware handles authentication and authorization.
- Services integrate external APIs and application logic.
- Mongoose manages MongoDB models.

### Real-Time Layer
- WebSocket server provides live match updates.
- Ball events are stored for persistent match history.
- Replay functionality allows clients to recover missed events.
- Authentication is checked for protected connections.

### External Services
- Cricket API for match information and scorecards.
- Google Gemini for AI answers and commentary.
- Nodemailer for email-related functionality.

## 3. Database Model

MongoDB stores application data using Mongoose models.

| Model | Responsibility |
|---|---|
| User | User identity, password hash, role and points |
| Match | Match information, teams, scores and status |
| BallEvent | Persistent ball-by-ball events and sequence |
| CricketCache | Cached cricket API responses |
| Prediction | Winner and over-run predictions |
| ChatMessage | Fan messages, replies and reactions |
| Poll | Match polls, options and votes |
| Notification | User notifications and read status |
| PasswordReset | OTP verification and expiry |

### Main Relationships

- A user can create multiple predictions.
- A user can create multiple chat messages.
- Chat messages can reference another message as a reply.
- Predictions reference a match ID and may reference a match instance.
- Ball events reference a match ID and match instance.
- Notifications reference a user and match.
- Polls reference their creator and match.

## 4. Authentication and Authorization

1. Users register and log in through authentication endpoints.
2. Passwords are hashed using bcryptjs.
3. JWT tokens are used for authenticated requests.
4. Authentication middleware protects private routes.
5. Admin middleware checks administrative permissions.
6. Password reset uses OTP verification and expiry.

## 5. Live Match Data Flow

```mermaid
flowchart TD
    API[Cricket Data API]
    CACHE[CricketCache]
    MATCH[Match Data]
    EVENT[BallEvent]
    WS[WebSocket Broadcast]
    CLIENT[Connected React Clients]
    REPLAY[Reconnect Replay]

    API --> CACHE
    CACHE --> MATCH
    MATCH --> EVENT
    EVENT --> WS
    WS --> CLIENT
    EVENT --> REPLAY
    REPLAY --> CLIENT
```

The application uses stored events to support match history and reconnect replay. External cricket API availability and cache freshness affect the data available to clients.

## 6. AI Processing Flow

```mermaid
flowchart TD
    Q[User Question]
    R[POST /api/ai/ask]
    D[Stored Match Data]
    C[Cricket API Context]
    G[Gemini]
    F[Fallback or Error Handling]
    O[AI Response]

    Q --> R
    R --> D
    D -->|Available| G
    R --> C
    C -->|When required| G
    G --> O
    G -->|Quota or network failure| F
    F --> O
```

The AI service uses `gemini-3.5-flash-lite`. It is instructed to use supplied match data and avoid inventing statistics. Some score questions can use stored MongoDB data without Gemini.

## 7. Design Trade-offs

### REST API and WebSockets
REST is used for normal application operations. WebSockets are used for real-time updates. This separates standard requests from continuous event delivery.

### MongoDB
MongoDB provides flexible document storage for match information, ball events, chat and predictions. Mongoose schemas provide validation and relationships through references.

### Cricket API Caching
Cached responses reduce repeated external API calls. The trade-off is that cached information can become stale.

### AI Fallback
Stored match data can answer some score questions when Gemini is unavailable. More complex AI analysis still depends on external AI availability.

### Persistent Ball Events
Persisting ball events supports replay and history. This adds database storage and event-sequencing requirements.

### Security
JWT authentication and role-based authorization protect private functionality. Rate limits help reduce repeated authentication and OTP requests.

## 8. Scalability Considerations

- Use indexed match IDs and event sequence fields for efficient retrieval.
- Monitor WebSocket connection counts and message delivery.
- Use caching to reduce external API traffic.
- Consider a shared event broker when scaling WebSocket servers across multiple instances.
- Monitor MongoDB storage and event retention.
- Apply request limits and monitor AI API quotas.

## 9. Deployment

- Frontend hosted on Vercel.
- Backend hosted on Render.
- Database hosted on MongoDB Atlas.
- External API keys and secrets configured through deployment environment variables.

Production URLs:

- Frontend: https://krikbuzz-live-pink-two.vercel.app
- Backend: https://krikbuzz-live-backend-6gze.onrender.com
- Health: https://krikbuzz-live-backend-6gze.onrender.com/api/health
