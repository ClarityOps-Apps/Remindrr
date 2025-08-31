import { initializeApp, getApps, App } from 'firebase-admin/app';
import { getAuth, Auth } from 'firebase-admin/auth';
import admin from 'firebase-admin';
import type { Express, Request, Response, NextFunction } from "express";

// Initialize Firebase Admin SDK
let app: App;
let auth: Auth;

export function initializeFirebaseAdmin() {
  try {
    // Check if Firebase app is already initialized
    if (getApps().length === 0) {
      // Check if we have the required environment variables
      const projectId = process.env.FIREBASE_PROJECT_ID;
      const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
      const privateKey = process.env.FIREBASE_PRIVATE_KEY;
      
      if (!projectId || !clientEmail || !privateKey) {
        console.log('Firebase Admin SDK initialization skipped - credentials needed');
        return;
      }

      // Initialize Firebase Admin with credentials
      app = initializeApp({
        credential: admin.credential.cert({
          projectId,
          clientEmail,
          privateKey: privateKey.replace(/\\n/g, '\n'), // Handle escaped newlines
        }),
        projectId,
      });
      
      auth = getAuth(app);
      console.log('Firebase Admin SDK initialized successfully');
    } else {
      app = getApps()[0];
      auth = getAuth(app);
    }
  } catch (error) {
    console.error('Failed to initialize Firebase Admin SDK:', error);
    // Don't throw in development - allow the app to start
    if (process.env.NODE_ENV === 'production') {
      throw error;
    }
  }
}

// Middleware to verify Firebase ID tokens
export const verifyFirebaseToken = async (req: Request & { user?: any }, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No valid authorization header found' });
    }

    const idToken = authHeader.split('Bearer ')[1];
    
    // Verify the ID token
    const decodedToken = await auth.verifyIdToken(idToken);
    
    // Attach user info to request
    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      email_verified: decodedToken.email_verified,
      name: decodedToken.name,
      picture: decodedToken.picture,
    };
    
    next();
  } catch (error) {
    console.error('Error verifying Firebase token:', error);
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

// Admin middleware (checks if user is super admin)
export const isAdmin = async (req: Request & { user?: any }, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    // Super admin check - only allow specific user in production
    const SUPER_ADMIN_EMAIL = 'garrett@clarityops.co';
    const isDevelopment = process.env.NODE_ENV === 'development';
    
    if (!isDevelopment && req.user.email !== SUPER_ADMIN_EMAIL) {
      return res.status(403).json({ message: 'Admin access required' });
    }
    
    next();
  } catch (error) {
    console.error('Error checking admin status:', error);
    return res.status(500).json({ message: 'Error checking admin status' });
  }
};

export { auth };