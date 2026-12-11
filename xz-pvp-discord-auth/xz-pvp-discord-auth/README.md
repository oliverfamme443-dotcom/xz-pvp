# XZ PvP — Discord login + membership verification

This project serves the XZ PvP website and adds real Discord OAuth2 login. A player is only admitted to `/profile` if Discord confirms that their account is a member of guild `1580929920203231384`.

## Setup

1. Create an application at https://discord.com/developers/applications.
2. Open **OAuth2** and copy the Client ID and Client Secret.
3. Add this exact redirect URL under OAuth2 Redirects:
   `https://YOUR-DOMAIN.com/auth/discord/callback`
4. Copy `.env.example` to `.env` and fill in the values. Use a long random `SESSION_SECRET`.
5. Install and start:
   ```bash
   npm install
   npm start
   ```
6. Host this project on a Node.js server with HTTPS. Point your domain to it.

## Important

- OAuth scopes used: `identify` and `guilds.members.read`.
- No Discord bot token is required for this user-membership check.
- Keep `.env` private. Never put the Client Secret or session secret in frontend HTML or share them publicly.
- The server must be reachable at the same domain used in `DISCORD_REDIRECT_URI`.
- This checks membership at login. If a player leaves the Discord later, they will need a fresh membership check to revoke access immediately.
