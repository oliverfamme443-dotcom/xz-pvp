import "dotenv/config";
import express from "express";
import session from "express-session";
import crypto from "node:crypto";

const app = express();
const PORT = process.env.PORT || 3000;
const GUILD_ID = process.env.DISCORD_GUILD_ID || "1580929920203231384";
const REDIRECT_URI = process.env.DISCORD_REDIRECT_URI;

const required = ["DISCORD_CLIENT_ID", "DISCORD_CLIENT_SECRET", "SESSION_SECRET", "DISCORD_REDIRECT_URI"];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

app.set("trust proxy", 1);
app.use(session({
  name: "xzpvpsid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

app.use(express.static("public"));

app.get("/auth/discord", (req, res) => {
  const state = crypto.randomBytes(24).toString("hex");
  req.session.oauthState = state;
  const params = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    response_type: "code",
    redirect_uri: REDIRECT_URI,
    scope: "identify guilds.members.read",
    state
  });
  res.redirect(`https://discord.com/oauth2/authorize?${params.toString()}`);
});

app.get("/auth/discord/callback", async (req, res) => {
  const { code, state, error } = req.query;
  if (error) return res.status(401).send("Discord-login blev afbrudt. Du kan lukke vinduet og prøve igen.");
  if (!code || !state || state !== req.session.oauthState) {
    return res.status(400).send("Ugyldig login-session. Prøv at logge ind igen.");
  }
  delete req.session.oauthState;

  try {
    const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: "authorization_code",
        code: String(code),
        redirect_uri: REDIRECT_URI
      })
    });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) {
      console.error("Discord token exchange failed:", tokenData);
      return res.status(502).send("Kunne ikke gennemføre Discord-login. Prøv igen senere.");
    }

    const headers = { Authorization: `Bearer ${tokenData.access_token}` };
    const [userResponse, memberResponse] = await Promise.all([
      fetch("https://discord.com/api/users/@me", { headers }),
      fetch(`https://discord.com/api/users/@me/guilds/${GUILD_ID}/member`, { headers })
    ]);

    if (memberResponse.status === 404) {
      return res.status(403).send(`Du er ikke medlem af XZ PvP Discord. Join serveren her: <a href="https://discord.gg/agm43YFzUf">Join XZ PvP Discord</a>`);
    }
    if (!userResponse.ok || !memberResponse.ok) {
      console.error("Discord profile/member check failed:", userResponse.status, memberResponse.status);
      return res.status(502).send("Kunne ikke kontrollere dit Discord-medlemskab. Prøv igen senere.");
    }

    const user = await userResponse.json();
    req.session.user = {
      id: user.id,
      username: user.global_name || user.username,
      avatar: user.avatar
    };
    res.redirect("/profile");
  } catch (err) {
    console.error(err);
    res.status(500).send("Der opstod en fejl under Discord-verificeringen.");
  }
});

app.get("/profile", (req, res) => {
  if (!req.session.user) return res.redirect("/auth/discord");
  const user = JSON.stringify(req.session.user).replace(/</g, "\\u003c");
  res.type("html").send(`<!doctype html><html lang="da"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>XZ PvP · Profil</title><style>body{margin:0;background:#0b1424;color:#fff;font:16px Arial;display:grid;place-items:center;min-height:100vh}.card{background:#17263e;border:1px solid #ffffff20;border-radius:20px;padding:36px;width:min(420px,calc(100% - 48px));text-align:center}a,button{display:inline-block;margin-top:18px;padding:13px 20px;border:0;border-radius:10px;background:#5865f2;color:white;text-decoration:none;font-weight:bold;cursor:pointer}.muted{color:#b8c5d8}</style><div class="card"><h1>XZ PvP</h1><h2>Velkommen, <span id="name"></span>!</h2><p class="muted">Din Discord-konto er verificeret, og du er medlem af XZ PvP Discord.</p><a href="/auth/logout">Log ud</a></div><script>const u=${user};document.getElementById('name').textContent=u.username;</script></html>`);
});

app.get("/auth/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

app.listen(PORT, () => console.log(`XZ PvP website running on port ${PORT}`));
