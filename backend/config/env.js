import dotenv from 'dotenv';

// Load backend/.env locally. On Render the variables come from the dashboard.
dotenv.config();

// Fail fast with one clear message if required configuration is missing.
// This file is imported first in app.js, so it runs before any route module.
const REQUIRED_ENV = [
  'MONGO_URI',
  'JWT_SECRET',
  'REFRESH_SECRET',
  'FRONTEND_URL',
  'IMAGEKIT_PUBLIC_KEY',
  'IMAGEKIT_PRIVATE_KEY',
  'IMAGEKIT_URL_ENDPOINT',
];

const missing = REQUIRED_ENV.filter((key) => !process.env[key]);

// Tests set their own variables and import routes directly, so only check
// when the server itself is started.
if (missing.length > 0 && process.env.NODE_ENV !== 'test') {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}
