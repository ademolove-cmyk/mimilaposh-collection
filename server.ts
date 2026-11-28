import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { products } from './src/db/schema.ts';
import { ensureDatabaseSeeded } from './src/db/seed.ts';
import accountRouter from './src/routes/account.ts';
import adminRouter from './src/routes/admin.ts';
import checkoutRouter from './src/routes/checkout.ts';
import storefrontRouter from './src/routes/storefront.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();

  app.set('trust proxy', 1);

  // Baseline security headers (keeping iframe preview embedding functional)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Preserve rawBody for Paystack HMAC-SHA512 webhook signature verification
  app.use(
    express.json({
      limit: '8mb',
      verify: (req, _res, buf) => {
        (req as unknown as { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  // Serve uploaded product media safely
  const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }));

  // Lazy database seeding on first incoming API request (never at module load time)
  app.use('/api', async (_req, res, next) => {
    try {
      await ensureDatabaseSeeded();
      next();
    } catch (error) {
      console.error('Database seed/init middleware error:', error);
      res.status(503).json({
        error: 'Database service is initializing. Please retry shortly.',
      });
    }
  });

  // API Routers
  app.use('/api', storefrontRouter);
  app.use('/api', checkoutRouter);
  app.use('/api/account', accountRouter);
  app.use('/api/admin', adminRouter);

  // Dynamic SEO: robots.txt & sitemap.xml
  app.get('/robots.txt', (req, res) => {
    const baseUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL.replace(/\/$/, '')
        : `${req.protocol}://${req.get('host')}`;
    res.type('text/plain');
    res.send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      await ensureDatabaseSeeded();
      const baseUrl =
        process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
          ? process.env.APP_URL.replace(/\/$/, '')
          : `${req.protocol}://${req.get('host')}`;

      const staticPaths = [
        '/',
        '/shop',
        '/about',
        '/contact',
        '/track-order',
        '/size-guide',
        '/faq',
        '/privacy-policy',
        '/terms',
        '/shipping-policy',
        '/returns-policy',
      ];

      const activeProds = await db
        .select({ slug: products.slug, updatedAt: products.updatedAt })
        .from(products)
        .where(eq(products.isActive, true));

      const urls = [
        ...staticPaths.map(
          (p) =>
            `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq><priority>${
              p === '/' ? '1.0' : '0.8'
            }</priority></url>`
        ),
        ...activeProds.map(
          (p) =>
            `<url><loc>${baseUrl}/product/${encodeURIComponent(
              p.slug
            )}</loc><lastmod>${p.updatedAt.toISOString()}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>`
        ),
      ];

      res.type('application/xml');
      res.send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join(
          '\n'
        )}\n</urlset>`
      );
    } catch (error) {
      console.error('Sitemap error:', error);
      res.status(500).type('text/plain').send('Unable to generate sitemap.');
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mimlaposh Collection server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
