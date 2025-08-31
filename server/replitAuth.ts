import * as client from "openid-client";
import { Strategy, type VerifyFunction } from "openid-client/passport";

import passport from "passport";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import memoize from "memoizee";
import connectPg from "connect-pg-simple";
import { storage } from "./storage";

if (!process.env.REPLIT_DOMAINS) {
  throw new Error("Environment variable REPLIT_DOMAINS not provided");
}

const getOidcConfig = memoize(
  async () => {
    return await client.discovery(
      new URL(process.env.ISSUER_URL ?? "https://replit.com/oidc"),
      process.env.REPL_ID!
    );
  },
  { maxAge: 3600 * 1000 }
);

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: true,
      maxAge: sessionTtl,
    },
  });
}

function updateUserSession(
  user: any,
  tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers
) {
  user.claims = tokens.claims();
  user.access_token = tokens.access_token;
  user.refresh_token = tokens.refresh_token;
  user.expires_at = user.claims?.exp;
}

async function upsertUser(
  claims: any,
  consentData?: {
    smsConsent: boolean;
    smsConsentDate?: string;
    ipAddress?: string;
  }
) {
  const userData: any = {
    id: claims["sub"],
    email: claims["email"],
    firstName: claims["first_name"],
    lastName: claims["last_name"],
    profileImageUrl: claims["profile_image_url"],
  };
  
  // Add consent data if provided
  if (consentData) {
    userData.smsConsentGiven = consentData.smsConsent;
    if (consentData.smsConsent && consentData.smsConsentDate) {
      userData.smsConsentDate = new Date(consentData.smsConsentDate);
    }
    if (consentData.ipAddress) {
      userData.smsConsentIpAddress = consentData.ipAddress;
    }
  }
  
  await storage.upsertUser(userData);
}

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  const config = await getOidcConfig();

  const verify: VerifyFunction = async (
    tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers,
    verified: passport.AuthenticateCallback
  ) => {
    const user = {};
    updateUserSession(user, tokens);
    await upsertUser(tokens.claims());
    verified(null, user);
  };

  // Get all domains (development + production)
  const replitDomains = process.env.REPLIT_DOMAINS?.split(",") || [];
  const customDomains = ["remindrr.clarityops.co"]; // Add your custom domain here
  const allDomains = [...replitDomains, ...customDomains];

  for (const domain of allDomains) {
    const strategy = new Strategy(
      {
        name: `replitauth:${domain}`,
        config,
        scope: "openid email profile offline_access",
        callbackURL: `https://${domain}/api/callback`,
      },
      verify,
    );
    passport.use(strategy);
  }

  passport.serializeUser((user: Express.User, cb) => cb(null, user));
  passport.deserializeUser((user: Express.User, cb) => cb(null, user));

  app.get("/api/login", (req, res, next) => {
    const authenticateOptions: any = {
      prompt: "login consent",
      scope: ["openid", "email", "profile", "offline_access"],
    };

    // Try multiple parameter variations for email pre-filling
    if (req.query.login_hint) {
      // Standard OpenID Connect parameter
      authenticateOptions.login_hint = req.query.login_hint as string;
      // Also try alternative parameter names
      authenticateOptions.email = req.query.login_hint as string;
      authenticateOptions.user_hint = req.query.login_hint as string;
      authenticateOptions.hd = req.query.login_hint as string; // Google-style domain hint
      
      console.log(`Testing multiple email hint parameters: ${req.query.login_hint}`);
      console.log('Authentication options with multiple hints:', JSON.stringify(authenticateOptions, null, 2));
    }

    passport.authenticate(`replitauth:${req.hostname}`, authenticateOptions)(req, res, next);
  });

  // Separate endpoint for account creation (uses same auth flow since prompt=create not supported)
  app.get("/api/signup", (req, res, next) => {
    const authenticateOptions: any = {
      prompt: "login consent",
      scope: ["openid", "email", "profile", "offline_access"],
    };

    // Try multiple parameter variations for email pre-filling
    if (req.query.login_hint) {
      // Standard OpenID Connect parameter
      authenticateOptions.login_hint = req.query.login_hint as string;
      // Also try alternative parameter names
      authenticateOptions.email = req.query.login_hint as string;
      authenticateOptions.user_hint = req.query.login_hint as string;
      authenticateOptions.hd = req.query.login_hint as string; // Google-style domain hint
      
      console.log(`Testing multiple email hint parameters for signup: ${req.query.login_hint}`);
      console.log('Signup authentication options with multiple hints:', JSON.stringify(authenticateOptions, null, 2));
    }

    passport.authenticate(`replitauth:${req.hostname}`, authenticateOptions)(req, res, next);
  });

  app.get("/api/callback", (req, res, next) => {
    console.log('=== CALLBACK RECEIVED ===');
    console.log('Hostname:', req.hostname);
    console.log('Query params:', req.query);
    console.log('Headers:', req.headers);
    
    passport.authenticate(`replitauth:${req.hostname}`, {
      successReturnToOrRedirect: "/auth/capture-consent",
      failureRedirect: "/login",
    })(req, res, next);
  });

  // Custom route to capture consent data after successful auth
  app.get("/auth/capture-consent", (req, res) => {
    // Redirect to a client-side page that will handle consent capture
    res.send(`
      <html>
        <head><title>Completing Sign In...</title></head>
        <body>
          <script>
            // Get consent data from localStorage
            const smsConsentGiven = localStorage.getItem('smsConsentGiven') === 'true';
            const smsConsentDate = localStorage.getItem('smsConsentDate');
            
            if (smsConsentGiven) {
              // Get user data and send consent data to backend
              const userPhoneNumber = localStorage.getItem('userPhoneNumber');
              const userFirstName = localStorage.getItem('userFirstName');
              const userLastName = localStorage.getItem('userLastName');
              fetch('/api/auth/capture-consent', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  smsConsent: smsConsentGiven,
                  smsConsentDate: smsConsentDate,
                  phoneNumber: userPhoneNumber,
                  firstName: userFirstName,
                  lastName: userLastName
                })
              }).then(() => {
                // Clear localStorage and redirect to dashboard
                localStorage.removeItem('smsConsentGiven');
                localStorage.removeItem('smsConsentDate');
                localStorage.removeItem('userPhoneNumber');
                localStorage.removeItem('userFirstName');
                localStorage.removeItem('userLastName');
                localStorage.removeItem('authIntent');
                window.location.href = '/dashboard';
              });
            } else {
              // No consent, just redirect to dashboard
              window.location.href = '/dashboard';
            }
          </script>
          <p>Completing sign in...</p>
        </body>
      </html>
    `);
  });

  app.get("/api/logout", (req, res) => {
    req.logout(() => {
      res.redirect(
        client.buildEndSessionUrl(config, {
          client_id: process.env.REPL_ID!,
          post_logout_redirect_uri: `${req.protocol}://${req.hostname}`,
        }).href
      );
    });
  });
}

// Admin permission middleware
export const isAdmin: RequestHandler = async (req, res, next) => {
  const user = req.user as any;

  if (!req.isAuthenticated() || !user.expires_at) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const now = Math.floor(Date.now() / 1000);
  if (now > user.expires_at) {
    const refreshToken = user.refresh_token;
    if (!refreshToken) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    try {
      const config = await getOidcConfig();
      const tokenResponse = await client.refreshTokenGrant(config, refreshToken);
      updateUserSession(user, tokenResponse);
    } catch (error) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }
  }

  // Check if user is admin (only in dev or if specific user in prod)
  const userId = user.claims.sub;
  const isDevEnvironment = process.env.NODE_ENV === 'development';
  const isSuperAdmin = userId === '47071867';
  
  if (!isDevEnvironment && !isSuperAdmin) {
    return res.status(403).json({ message: "Admin access denied" });
  }

  return next();
};

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  const user = req.user as any;

  if (!req.isAuthenticated() || !user.expires_at) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const now = Math.floor(Date.now() / 1000);
  if (now <= user.expires_at) {
    return next();
  }

  const refreshToken = user.refresh_token;
  if (!refreshToken) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  try {
    const config = await getOidcConfig();
    const tokenResponse = await client.refreshTokenGrant(config, refreshToken);
    updateUserSession(user, tokenResponse);
    return next();
  } catch (error) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }
};
