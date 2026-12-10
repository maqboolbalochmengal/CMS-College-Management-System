import 'dotenv/config';
import express, {NextFunction, Request, Response} from 'express';
import {App as AdminApp, getApp, getApps, initializeApp} from 'firebase-admin/app';
import {DecodedIdToken, getAuth} from 'firebase-admin/auth';
import fs from 'fs';
import path from 'path';
import {createServer as createViteServer} from 'vite';

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

interface AuthenticatedRequest extends Request {
  firebaseUser?: DecodedIdToken;
}

function loadFirebaseConfig(): FirebaseAppletConfig | null {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    return null;
  }
  try {
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    if (
      !parsed.projectId ||
      parsed.projectId === 'remixed-project-id' ||
      parsed.firestoreDatabaseId === 'remixed-firestore-database-id'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function getFirebaseAdminApp(): AdminApp | null {
  const config = loadFirebaseConfig();
  if (!config?.projectId) {
    return null;
  }
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp({projectId: config.projectId});
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({error: 'Missing or invalid Authorization Bearer token'});
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({error: 'Empty authentication token'});
    return;
  }
  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
    res.status(503).json({error: 'Firebase project is not configured on the server'});
    return;
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    req.firebaseUser = decoded;
    next();
  } catch {
    res.status(401).json({error: 'Invalid or expired Firebase ID token'});
  }
}

function calculateGrade(percentage: number): {gradeLetter: string; gradePoint: number} {
  if (percentage >= 85) return {gradeLetter: 'A', gradePoint: 4.0};
  if (percentage >= 80) return {gradeLetter: 'A-', gradePoint: 3.7};
  if (percentage >= 75) return {gradeLetter: 'B+', gradePoint: 3.3};
  if (percentage >= 70) return {gradeLetter: 'B', gradePoint: 3.0};
  if (percentage >= 65) return {gradeLetter: 'B-', gradePoint: 2.7};
  if (percentage >= 60) return {gradeLetter: 'C+', gradePoint: 2.3};
  if (percentage >= 55) return {gradeLetter: 'C', gradePoint: 2.0};
  if (percentage >= 50) return {gradeLetter: 'D', gradePoint: 1.0};
  return {gradeLetter: 'F', gradePoint: 0.0};
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });
  app.use(express.json({limit: '100kb'}));

  app.get('/api/health', (_req: Request, res: Response) => {
    const config = loadFirebaseConfig();
    res.json({
      status: 'ok',
      service: 'al-qalam-bs-cms',
      firebaseConfigured: Boolean(config?.projectId),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/auth/verify', requireFirebaseAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.firebaseUser;
    if (!user) {
      res.status(401).json({error: 'Unauthenticated'});
      return;
    }
    res.json({
      verified: true,
      uid: user.uid,
      email: user.email ?? null,
      emailVerified: Boolean(user.email_verified),
      name: typeof user.name === 'string' ? user.name : null,
    });
  });

  app.post(
    '/api/academics/gpa-calculate',
    requireFirebaseAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        courses?: Array<{creditHours?: unknown; obtainedMarks?: unknown; maxMarks?: unknown}>;
      };
      if (!Array.isArray(body?.courses) || body.courses.length === 0 || body.courses.length > 80) {
        res.status(400).json({error: 'Provide between 1 and 80 course records'});
        return;
      }

      let totalCredits = 0;
      let totalQualityPoints = 0;
      const breakdown = [];

      for (const course of body.courses) {
        const creditHours = Number(course.creditHours);
        const obtainedMarks = Number(course.obtainedMarks);
        const maxMarks = Number(course.maxMarks);

        if (
          !Number.isFinite(creditHours) ||
          creditHours <= 0 ||
          creditHours > 8 ||
          !Number.isFinite(maxMarks) ||
          maxMarks <= 0 ||
          maxMarks > 200 ||
          !Number.isFinite(obtainedMarks) ||
          obtainedMarks < 0 ||
          obtainedMarks > maxMarks
        ) {
          res.status(400).json({error: 'Invalid course credit hours or marks range'});
          return;
        }

        const percentage = (obtainedMarks / maxMarks) * 100;
        const {gradeLetter, gradePoint} = calculateGrade(percentage);
        const qualityPoints = Number((gradePoint * creditHours).toFixed(2));
        totalCredits += creditHours;
        totalQualityPoints += qualityPoints;
        breakdown.push({
          creditHours,
          percentage: Number(percentage.toFixed(2)),
          gradeLetter,
          gradePoint,
          qualityPoints,
        });
      }

      const gpa = totalCredits > 0 ? Number((totalQualityPoints / totalCredits).toFixed(2)) : 0;
      res.json({
        totalCredits,
        totalQualityPoints: Number(totalQualityPoints.toFixed(2)),
        gpa,
        breakdown,
      });
    },
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Al-Qalam BS College Portal server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
