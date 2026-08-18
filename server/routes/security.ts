import express, { Request, Response } from 'express';
import crypto from 'crypto';
import { analyzePasswordStrength, checkPasswordBreach, calculateEntropy } from '../crypto.js';
import { GoogleGenAI } from '@google/genai';

const router = express.Router();

// Diceware EFF large wordlist subset for memorable passphrases
const WORDLIST = [
  'acrobat', 'albatross', 'alpine', 'amber', 'anchor', 'antenna', 'apollo', 'apron', 'arcade', 'arctic',
  'armor', 'arrow', 'atlas', 'autumn', 'avatar', 'avenue', 'beacon', 'breeze', 'bridge', 'bronze',
  'cactus', 'canyon', 'canvas', 'carbon', 'castle', 'cedar', 'champion', 'cipher', 'citadel', 'cliff',
  'clover', 'cobalt', 'comet', 'compass', 'copper', 'coral', 'cosmos', 'crater', 'crystal', 'cypress',
  'dagger', 'delta', 'desert', 'diamond', 'dolphin', 'dragon', 'drift', 'eagle', 'echo', 'eclipse',
  'emerald', 'ember', 'falcon', 'feather', 'fjord', 'flame', 'forest', 'fossil', 'galaxy', 'garnet',
  'glacier', 'granite', 'grove', 'harbor', 'haven', 'hawk', 'helix', 'horizon', 'hurricane', 'hydra',
  'iceberg', 'iguana', 'impact', 'island', 'jasper', 'javelin', 'journey', 'jungle', 'jupiter', 'karat',
  'lagoon', 'lantern', 'laser', 'legend', 'leopard', 'lighthouse', 'lightning', 'lotus', 'lunar', 'lynx',
  'magnet', 'mantle', 'marble', 'matrix', 'meadow', 'meteor', 'monarch', 'mountain', 'mystic', 'nebula',
  'nexus', 'nomad', 'north', 'oasis', 'obsidian', 'ocean', 'olympus', 'opal', 'orbit', 'orchid',
  'oxygen', 'panther', 'paradise', 'pebble', 'pegasus', 'phoenix', 'pioneer', 'planet', 'plasma', 'prism',
  'pulsar', 'pyramid', 'quantum', 'quartz', 'quiver', 'radar', 'radiance', 'ranger', 'raven', 'reef',
  'relic', 'ridge', 'ripple', 'river', 'rocket', 'ruby', 'safari', 'sapphire', 'satellite', 'saturn',
  'serpent', 'shadow', 'shield', 'sierra', 'silver', 'solstice', 'spark', 'spectrum', 'sphinx', 'spirit',
  'starling', 'stellar', 'stone', 'storm', 'stride', 'summit', 'sunburst', 'surge', 'talon', 'tapestry',
  'tempo', 'titan', 'topaz', 'tornado', 'transit', 'tundra', 'turtle', 'twilight', 'typhoon', 'unicorn',
  'valiant', 'valley', 'vault', 'vector', 'velocity', 'venture', 'vertex', 'vessel', 'vortex', 'voyage',
  'wander', 'warrior', 'wave', 'whisper', 'wildcat', 'willow', 'windward', 'zenith', 'zephyr', 'zodiac'
];

// 1. Analyze any password
router.post('/analyze', (req: Request, res: Response) => {
  const { password, userInputs } = req.body;
  if (typeof password !== 'string') {
    return res.status(400).json({ error: 'Password string is required.' });
  }

  const report = analyzePasswordStrength(password, Array.isArray(userInputs) ? userInputs : []);
  return res.json(report);
});

// 2. Check breach status of a single password (HIBP k-anonymity)
router.post('/check-breach', async (req: Request, res: Response) => {
  const { password } = req.body;
  if (!password) {
    return res.status(400).json({ error: 'Password is required for breach check.' });
  }

  const result = await checkPasswordBreach(password);
  return res.json(result);
});

// 3. Generate Memorable Passphrase
router.post('/generate-passphrase', (req: Request, res: Response) => {
  const {
    wordsCount = 4,
    separator = '-',
    capitalize = true,
    includeNumber = true,
  } = req.body;

  const count = Math.max(3, Math.min(8, Number(wordsCount) || 4));
  const chosenWords: string[] = [];

  for (let i = 0; i < count; i++) {
    const randomIndex = crypto.randomInt(0, WORDLIST.length);
    let word = WORDLIST[randomIndex];
    if (capitalize) {
      word = word.charAt(0).toUpperCase() + word.slice(1);
    }
    chosenWords.push(word);
  }

  if (includeNumber) {
    const num = crypto.randomInt(10, 999);
    chosenWords.push(num.toString());
  }

  const passphrase = chosenWords.join(separator);
  const strength = analyzePasswordStrength(passphrase);

  return res.json({
    passphrase,
    strength,
    entropy: calculateEntropy(passphrase),
  });
});

// 4. AI Security Advisor (Gemini powered remediation suggestions with intelligent multi-tier fallback)
function generateDynamicRemediationAdvice(summary: any, services: string[]): string {
  const breached = summary?.breachedCount || 0;
  const reused = summary?.reusedCount || 0;
  const weak = summary?.weakCount || 0;
  const old = summary?.oldCount || 0;
  const score = summary?.overallScore || 0;

  const points: string[] = [];

  if (breached > 0) {
    points.push(`🚨 **CRITICAL: Mitigate Data Breach Exposures** — ${breached} credential(s) have been detected in known public leaks (HIBP). Immediately rotate passwords for ${services.slice(0, 3).join(', ') || 'affected accounts'}.`);
  }
  if (reused > 0) {
    points.push(`⚠️ **Eliminate Reused Credentials** — ${reused} account(s) share identical passwords. Replace duplicate keys with unique 16+ character passphrases to stop credential-stuffing lateral movement.`);
  }
  if (weak > 0) {
    points.push(`🛡️ **Upgrade Low-Entropy Passwords** — Strengthen ${weak} weak account(s) by enforcing uppercase, numbers, and symbols.`);
  }
  if (points.length < 3 && old > 0) {
    points.push(`⏳ **Rotate Stale Passwords** — ${old} password(s) have not been rotated in over 90 days. Schedule a refresh for critical portals.`);
  }
  if (points.length === 0) {
    points.push(`✅ **Maintain Strong Posture** — Your vault health score is an outstanding ${score}/100. Ensure Multi-Factor Authentication (2FA) is turned on for all banking and enterprise logins.`);
  }

  return points.join('\n\n');
}

router.post('/ai-hygiene-remediation', async (req: Request, res: Response) => {
  const { auditSummary, weakServices = [] } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.json({
      advice: generateDynamicRemediationAdvice(auditSummary, weakServices),
    });
  }

  const prompt = `You are a Chief Information Security Officer (CISO) and password hygiene expert.
Review the following user vault audit summary:
- Total credentials: ${auditSummary?.total || 0}
- Health Score: ${auditSummary?.overallScore || 0}/100 (Grade: ${auditSummary?.grade || 'B'})
- Weak Passwords: ${auditSummary?.weakCount || 0}
- Reused Passwords: ${auditSummary?.reusedCount || 0}
- Breached Passwords in HIBP: ${auditSummary?.breachedCount || 0}
- Passwords older than 90 days: ${auditSummary?.oldCount || 0}
- Affected service names: ${weakServices.join(', ') || 'Various accounts'}

Provide a 3-step prioritized remediation action plan in concise, professional bullet points, highlighting the most urgent risk first. Keep it under 150 words.`;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  // Attempt primary model first, with fallback to lite model before rule-based fallback
  const modelsToTry = ['gemini-3.7-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
      });

      if (response && response.text) {
        return res.json({ advice: response.text });
      }
    } catch {
      // Model unavailable or transient error, continue to next model
      continue;
    }
  }

  // Graceful rule-based CISO heuristic advice fallback
  return res.json({
    advice: generateDynamicRemediationAdvice(auditSummary, weakServices),
  });
});

export default router;
