import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { GoogleGenAI } from "@google/genai";
import serverless from 'serverless-http';
import dotenv from 'dotenv';
import helmet from 'helmet';
import cors from 'cors';

dotenv.config();

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(cors());
app.use(helmet({
  contentSecurityPolicy: false, // For development and iframe compatibility
}));

// AI Studio initialization
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Help extraction regex
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const JUNK_EMAILS = ['noreply', 'sentry', 'wix', 'godaddy', 'example', 'domain', 'image', 'png', 'jpg', '@2x'];

// Utility to sort and filter emails
const processEmails = (emails: string[]): string[] => {
  const unique = Array.from(new Set(emails.map(e => e.toLowerCase())));
  const filtered = unique.filter(email => {
    return !JUNK_EMAILS.some(junk => email.includes(junk)) && email.length < 50;
  });

  return filtered.sort((a, b) => {
    const aHasDot = a.split('@')[0].includes('.');
    const bHasDot = b.split('@')[0].includes('.');
    if (aHasDot && !bHasDot) return -1;
    if (!aHasDot && bHasDot) return 1;
    return 0;
  });
};

// API: Geocode city/state
app.get('/api/geocode', async (req, res) => {
  const { city, state } = req.query as { city: string, state: string };
  const apiKey = process.env.GEOAPIFY_API_KEY;

  if (!apiKey) return res.status(500).json({ error: 'GEOAPIFY_API_KEY missing' });

  try {
    // Strip state suffix if present (e.g. "Glendale (CA)" -> "Glendale")
    const cleanCity = city.replace(/\s*\(.*\)$/, '');
    const query = `${cleanCity}, ${state}, USA`;
    const response = await axios.get(`https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(query)}&apiKey=${apiKey}`);
    
    if (response.data.features && response.data.features.length > 0) {
      const feature = response.data.features[0];
      res.json({
        place_id: feature.properties.place_id,
        lat: feature.properties.lat,
        lon: feature.properties.lon
      });
    } else {
      res.status(404).json({ error: 'City not found' });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// API: Fetch local leads
app.get('/api/leads', async (req, res) => {
  const { categories, place_id, lat, lon } = req.query;
  const apiKey = process.env.GEOAPIFY_API_KEY;

  if (!apiKey) return res.status(500).json({ error: 'GEOAPIFY_API_KEY missing' });

  try {
    let url = `https://api.geoapify.com/v2/places?categories=${categories}&filter=place:${place_id}&limit=20&apiKey=${apiKey}`;
    let response = await axios.get(url);

    // Fallback to circle filter if no results
    if (!response.data.features || response.data.features.length === 0) {
      url = `https://api.geoapify.com/v2/places?categories=${categories}&filter=circle:${lon},${lat},15000&limit=20&apiKey=${apiKey}`;
      response = await axios.get(url);
    }

    const features = response.data.features || [];
    const leads = features
      .map((f: any) => ({
        id: f.properties.place_id,
        name: f.properties.name,
        address: f.properties.address_line2,
        website: f.properties.website,
        lat: f.properties.lat,
        lon: f.properties.lon
      }))
      .filter((l: any) => l.website && l.website.startsWith('http') && l.name);

    res.json(leads);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// API: Extract Contact Info
app.post('/api/extract-emails', async (req, res) => {
  const { website } = req.body;
  if (!website) return res.status(400).json({ error: 'Website URL required' });

  const rootUrl = new URL(website);
  const candidates = [
    '',
    '/contact',
    '/contact-us',
    '/about',
    '/about-us',
    '/location',
    '/locations',
    '/team'
  ];

  const foundEmails: string[] = [];
  
  for (const path of candidates) {
    try {
      const target = `${rootUrl.origin}${path}`;
      const response = await axios.get(target, { 
        timeout: 5000,
        validateStatus: (status) => status < 500,
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });
      
      const html = response.data;
      const matches = html.match(EMAIL_REGEX);
      if (matches) foundEmails.push(...matches);
    } catch (e) {
      // Continue to next candidate
    }
  }

  res.json({ emails: processEmails(foundEmails) });
});

// API: Audit Website via Gemini Vision
app.post('/api/audit', async (req, res) => {
  const { screenshotUrl, businessName, website } = req.body;
  console.log(`Starting audit for ${businessName} (URL: ${website})`);

  let base64Image = '';
  let mimeType = 'image/png';
  let screenshotFailed = false;

  try {
    // 1. Fetch Microlink JSON to get the most reliable screenshot URL
    const queryUrl = `https://api.microlink.io?url=${encodeURIComponent(website)}&screenshot=true&meta=false&proxy=true`;
    console.log(`Fetching Microlink JSON for ${businessName}: ${queryUrl}`);
    
    let actualImageUrl = '';
    try {
      const microRes = await axios.get(queryUrl, { timeout: 15000 });
      if (microRes.data?.data?.screenshot?.url) {
        actualImageUrl = microRes.data.data.screenshot.url;
      } else {
        throw new Error('No screenshot URL in Microlink response');
      }
    } catch (e: any) {
      console.warn(`Microlink JSON fetch failed: ${e.message}. Using fallback.`);
      screenshotFailed = true;
    }

    if (!screenshotFailed && actualImageUrl) {
      // 2. Fetch the actual image bytes
      const imageResponse = await axios.get(actualImageUrl, { 
        responseType: 'arraybuffer',
        timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });
      
      base64Image = Buffer.from(imageResponse.data).toString('base64');
      const ct = imageResponse.headers['content-type'];
      mimeType = (typeof ct === 'string') ? ct : 'image/png';
    }
  } catch (err: any) {
    console.warn(`Image processing failed for ${businessName}: ${err.message}. Falling back to text audit.`);
    screenshotFailed = true;
  }

  try {
    let prompt = '';
    let contents: any = {};

    if (!screenshotFailed && base64Image) {
      prompt = `Analyze this website screenshot for "${businessName}". 
      Evaluate it on:
      1. UI/UX Clarity (e.g., is the headline clear?)
      2. Conversion Optimization (e.g., is there a clear CTA?)
      3. Mobile Readiness (visual cues)
      4. Design Modernity (colors, spacing)
      
      Provide a JSON response with:
      - score: number (0-100)
      - findings: array of strings (specific observations)
      - gap: string (one major missing conversion element)
      - improvementSuggestion: string (actionable advice)`;

      contents = {
        parts: [
          { inlineData: { mimeType: mimeType.includes('image') ? mimeType : "image/png", data: base64Image } },
          { text: prompt }
        ]
      };
    } else {
      // Text-based fallback: Scrape some homepage text
      let siteText = '';
      try {
        const pageRes = await axios.get(website, { timeout: 8000, headers: { 'User-Agent': 'Mozilla/5.0' } });
        const $ = cheerio.load(pageRes.data);
        $('script, style').remove();
        siteText = $('body').text().substring(0, 3000).replace(/\s+/g, ' ');
      } catch (e) {
        siteText = "Could not scrape text.";
      }

      prompt = `Auditing "${businessName}" based on its homepage content:
      Content Sample: ${siteText}
      
      Even without visuals, analyze the messaging and professional appeal.
      Provide a JSON response with:
      - score: number (0-100)
      - findings: array of strings (content/messaging observations)
      - gap: string (missing value proposition or CTA in text)
      - improvementSuggestion: string (actionable advice)`;

      contents = { parts: [{ text: prompt }] };
    }

    const result = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents,
      config: { responseMimeType: "application/json" }
    });

    const text = result.text || '{}';
    try {
      const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      res.json(JSON.parse(cleanJson));
    } catch (parseErr) {
      console.error('Audit JSON parse error:', parseErr, 'Raw text:', text);
      // Return a basic object if JSON fails
      res.json({
        score: 50,
        findings: ["Site scan completed (partial results)"],
        gap: "General conversion optimization needed.",
        improvementSuggestion: "Analyze technical SEO and page speed."
      });
    }
  } catch (err: any) {
    console.error('Audit core error:', err.message);
    res.status(500).json({ error: 'Audit failed', details: err.message });
  }
});

// API: Draft Cold Email
app.post('/api/draft-email', async (req, res) => {
  const { businessName, auditResult, niche } = req.body;

  try {
    const prompt = `Draft a hyper-personalized short cold email based on this website audit. 
    Business: ${businessName}
    Niche: ${niche}
    Audit Findings: ${JSON.stringify(auditResult.findings || [])}
    The Gap: ${auditResult.gap || 'N/A'}
    
    Framework: Observation -> Insight -> Gap.
    Rules: 
    - No flattery ("Your site is great").
    - No "I hope you are well".
    - No "I noticed your website".
    - Subject: 2-4 words, lowercase, specific.
    - Signature: "Animesh, ProspectPilot".
    - Tone: Helpful peer, 2-minute video pitch.
    
    Return JSON with:
    - subject: string
    - body: string`;

    const result = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = result.text || '{}';
    try {
      const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      res.json(JSON.parse(cleanJson));
    } catch (parseErr) {
      console.error('Draft JSON parse error. Raw text:', text);
      res.status(500).json({ error: 'Failed to parse AI draft response' });
    }
  } catch (err: any) {
    console.error('Draft pipeline error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Vite Middleware & Static Serving
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Only listen if not in a serverless function
  if (process.env.LAMBDA_TASK_ROOT || process.env.VERCEL) {
    // Export for serverless
  } else {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  }
}

startServer();

// Serverless export
export const handler = serverless(app);
