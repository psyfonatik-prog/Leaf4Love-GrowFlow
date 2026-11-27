import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let aiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const distPath = path.resolve(__dirname, 'dist');
  const hasDist = fs.existsSync(path.join(distPath, 'index.html'));
  const isProduction =
    hasDist &&
    (process.env.NODE_ENV === 'production' ||
      process.env.npm_lifecycle_event === 'start' ||
      process.env.NODE_ENV !== 'development');
  const PORT = 3000;

  app.use(express.json({ limit: '12mb' }));

  app.get('/healthz', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.post('/api/plant-doctor', async (req, res) => {
    try {
      const { symptoms, imageBase64, imageMimeType, context } = req.body ?? {};
      const cleanSymptoms =
        typeof symptoms === 'string' && symptoms.trim().length > 0
          ? symptoms.trim().slice(0, 2000)
          : 'Generelt sundhedstjek af planten';

      const ai = getAiClient();
      if (!ai) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY mangler på serveren. Konfigurér den i Settings > Secrets.',
        });
      }

      const contextText =
        context && typeof context === 'object'
          ? `\nPlantekontekst: Navn=${context.name || 'Ukendt'}, Medie=${context.medium || 'Ukendt'}, Fase=${context.stage || 'Ukendt'}, Seneste pH=${context.ph || '-'}, EC=${context.ec || '-'}, VPD=${context.vpd || '-'}.`
          : '';

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
        {
          text: `Du er en erfaren botanisk dyrkningsekspert for Leaf4love GrowFlow. Giv et kort, præcist og handlingsorienteret svar på dansk i tydelige sektioner (Sandsynlig årsag, Straks-handling, Forebyggelse). Hold svaret koncist (max 220 ord).\nSymptomer: ${cleanSymptoms}${contextText}`,
        },
      ];

      if (typeof imageBase64 === 'string' && imageBase64.length > 0) {
        const mime =
          typeof imageMimeType === 'string' && imageMimeType.startsWith('image/')
            ? imageMimeType
            : 'image/jpeg';
        parts.push({
          inlineData: {
            mimeType: mime,
            data: imageBase64,
          },
        });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const text = response.text?.trim();
      if (!text) {
        return res.status(502).json({ error: 'Intet svar fra Plantedoktoren. Prøv igen.' });
      }

      return res.json({ analysis: text });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Ukendt fejl under analyse';
      console.error('Plant Doctor API error:', message);
      return res.status(500).json({
        error: `Plantedoktoren kunne ikke fuldføre analysen: ${message}`,
      });
    }
  });

  if (!isProduction) {
    process.env.DISABLE_HMR = 'true';
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) { return url; }
export class ErrorOverlay extends HTMLElement {}
`);
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Leaf4love GrowFlow server (${isProduction ? 'production' : 'development'}) running on http://0.0.0.0:${PORT}`
    );
  });
}

startServer();
