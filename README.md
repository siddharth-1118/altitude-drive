# altitude Drive

A standalone file storage application with Google Drive integration, part of the altitude workspace platform.

## Features

- 📁 Google Drive integration with OAuth2
- 📤 File upload, download, and management
- 🗂️ Folder creation and organization
- 🔗 File sharing and permissions
- 📊 Storage usage tracking

## Quick Start

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env.local

# Start development server
npm run dev
```

The app will be available at `http://localhost:3002`.

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_SUPABASE_URL` | Yes | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Yes | Your Supabase anon key |
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Yes | Google OAuth client secret |
| `GOOGLE_REDIRECT_URI` | No | OAuth callback URL (default: http://localhost:3002/api/drive/callback) |

## Google Drive Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the Google Drive API
4. Create OAuth 2.0 credentials
5. Add `http://localhost:3002/api/drive/callback` to authorized redirect URIs
6. Copy the Client ID and Client Secret to your `.env.local`

## Architecture

- **Frontend**: React + Vite + Tailwind CSS
- **Backend**: Express.js server
- **Storage**: Google Drive API
- **Auth**: Supabase + Google OAuth2

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/drive/auth-url` | Get Google OAuth URL |
| GET | `/api/drive/callback` | OAuth callback |
| GET | `/api/drive/status` | Check Drive connection |
| POST | `/api/drive/disconnect` | Disconnect Drive |
| GET | `/api/drive/files` | List files |
| POST | `/api/drive/upload` | Upload file |
| POST | `/api/drive/folders` | Create folder |
| GET | `/api/drive/download/:fileId` | Download file |
| DELETE | `/api/drive/files/:fileId` | Delete file |
| PATCH | `/api/drive/files/:fileId` | Rename file |
| GET | `/api/drive/storage` | Get storage usage |

## License

Part of the altitude workspace platform.
