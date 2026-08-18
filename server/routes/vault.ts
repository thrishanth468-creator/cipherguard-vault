import express, { Response } from 'express';
import { db } from '../db.js';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.js';
import {
  encryptAES256GCM,
  decryptAES256GCM,
  computePasswordFingerprint,
  analyzePasswordStrength,
  checkPasswordBreach,
  PasswordStrengthReport,
} from '../crypto.js';

const router = express.Router();

export interface DecryptedVaultItem {
  id: string;
  title: string;
  url: string;
  username: string;
  password: string; // Decrypted exclusively in memory for the authenticated user
  category: 'Social' | 'Banking' | 'Education' | 'Work' | 'Shopping' | 'Entertainment' | 'Other';
  notes?: string;
  isFavorite?: boolean;
  twoFactorEnabled?: boolean;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
  lastPasswordChange: string;
  // Computed Security Hygiene Attributes
  strength: PasswordStrengthReport;
  reuseCount: number;
  reusePeers: string[];
  isWeak: boolean;
  isOld: boolean; // > 90 days
  ageDays: number;
  isBreached?: boolean;
  breachCount?: number;
  vulnerabilityScore: number; // 0 (safest) to 100 (most vulnerable)
}

/**
 * Helper to compute hygiene metrics across a collection of decrypted vault items
 */
function enrichVaultItemsWithHygiene(
  items: Array<{ raw: any; decryptedPassword: string }>,
  breachMap: Map<string, { breached: boolean; count: number }> = new Map()
): { items: DecryptedVaultItem[]; summary: any } {
  // 1. Group by password fingerprint to detect reuse
  const fingerprintMap = new Map<string, string[]>();
  items.forEach(item => {
    const fp = item.raw.passwordFingerprint || computePasswordFingerprint(item.decryptedPassword);
    const existing = fingerprintMap.get(fp) || [];
    existing.push(item.raw.title);
    fingerprintMap.set(fp, existing);
  });

  const now = Date.now();
  let weakCount = 0;
  let reusedCount = 0;
  let breachedCount = 0;
  let oldCount = 0;
  let strongCount = 0;
  let totalScoreSum = 0;

  const enriched: DecryptedVaultItem[] = items.map(item => {
    const { raw, decryptedPassword } = item;
    const strength = analyzePasswordStrength(decryptedPassword, [raw.title, raw.username, raw.url]);
    const fp = raw.passwordFingerprint || computePasswordFingerprint(decryptedPassword);
    const peers = (fingerprintMap.get(fp) || []).filter(title => title !== raw.title);
    const isReused = peers.length > 0;

    const ageDays = Math.floor((now - new Date(raw.lastPasswordChange || raw.updatedAt || raw.createdAt).getTime()) / (1000 * 60 * 60 * 24));
    const isOld = ageDays > 90;
    const isWeak = strength.score <= 1 || decryptedPassword.length < 10;

    const breachInfo = breachMap.get(decryptedPassword) || { breached: false, count: 0 };
    const isBreached = breachInfo.breached;

    // Vulnerability calculation
    let vuln = 0;
    if (isBreached) vuln += 50;
    if (isWeak) vuln += 35;
    if (isReused) vuln += 25;
    if (isOld) vuln += 10;
    if (!raw.twoFactorEnabled && (raw.category === 'Banking' || raw.category === 'Work')) vuln += 10;
    const vulnerabilityScore = Math.min(100, vuln);

    if (isWeak) weakCount++;
    if (isReused) reusedCount++;
    if (isBreached) breachedCount++;
    if (isOld) oldCount++;
    if (strength.score >= 3 && !isReused && !isBreached) strongCount++;

    // Item individual health score (0-100)
    let itemHealth = strength.score * 25; // 0 to 100 base
    if (isReused) itemHealth = Math.max(10, itemHealth - 30);
    if (isBreached) itemHealth = 0;
    if (isOld) itemHealth = Math.max(20, itemHealth - 15);
    totalScoreSum += itemHealth;

    return {
      id: raw.id,
      title: raw.title,
      url: raw.url,
      username: raw.username,
      password: decryptedPassword,
      category: raw.category,
      notes: raw.notes,
      isFavorite: !!raw.isFavorite,
      twoFactorEnabled: !!raw.twoFactorEnabled,
      tags: raw.tags || [],
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
      lastPasswordChange: raw.lastPasswordChange || raw.createdAt,
      strength,
      reuseCount: peers.length,
      reusePeers: peers,
      isWeak,
      isOld,
      ageDays,
      isBreached,
      breachCount: breachInfo.count,
      vulnerabilityScore,
    };
  });

  const total = enriched.length;
  const overallScore = total === 0 ? 100 : Math.round(totalScoreSum / total);

  // Letter grade
  let grade = 'A';
  if (overallScore >= 90) grade = 'A+';
  else if (overallScore >= 80) grade = 'A';
  else if (overallScore >= 70) grade = 'B';
  else if (overallScore >= 55) grade = 'C';
  else if (overallScore >= 40) grade = 'D';
  else grade = 'F';

  return {
    items: enriched,
    summary: {
      total,
      overallScore,
      grade,
      weakCount,
      reusedCount,
      breachedCount,
      oldCount,
      strongCount,
      healthyCount: total - (weakCount + reusedCount + breachedCount),
    },
  };
}

// 1. Get All Vault Items (with hygiene analysis)
router.get('/', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const keyHash = req.userKeyHash!;
    const rawItems = db.getVaultItems(userId);

    const decryptedList: Array<{ raw: any; decryptedPassword: string }> = [];
    for (const raw of rawItems) {
      try {
        const pass = decryptAES256GCM(raw.encryptedPassword, keyHash);
        decryptedList.push({ raw, decryptedPassword: pass });
      } catch (err) {
        console.error(`Decryption failed for item ${raw.id}`);
        decryptedList.push({ raw, decryptedPassword: '' });
      }
    }

    const { items, summary } = enrichVaultItemsWithHygiene(decryptedList);
    return res.json({ items, summary });
  } catch (err: any) {
    console.error('Fetch vault items error:', err);
    return res.status(500).json({ error: 'Failed to retrieve vault items.' });
  }
});

// 2. Add New Vault Item
router.post('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const keyHash = req.userKeyHash!;
    const { title, url, username, password, category, notes, isFavorite, twoFactorEnabled, tags } = req.body;

    if (!title || !password) {
      return res.status(400).json({ error: 'Website/App Name and Password are required.' });
    }

    // Encrypt password using AES-256-GCM
    const encryptedPassword = encryptAES256GCM(password, keyHash);
    const passwordFingerprint = computePasswordFingerprint(password);

    const newItem = db.createVaultItem({
      userId,
      title: title.trim(),
      url: (url || '').trim(),
      username: (username || '').trim(),
      category: category || 'Other',
      notes: (notes || '').trim(),
      isFavorite: !!isFavorite,
      twoFactorEnabled: !!twoFactorEnabled,
      tags: Array.isArray(tags) ? tags : [],
      encryptedPassword,
      passwordFingerprint,
      lastPasswordChange: new Date().toISOString(),
    });

    db.addAuditLog({
      userId,
      action: 'VAULT_ITEM_CREATED',
      details: `Added new encrypted credential for "${newItem.title}" (${newItem.category})`,
      severity: 'info',
    });

    return res.status(201).json({
      message: 'Vault item encrypted and stored securely.',
      item: {
        ...newItem,
        password, // Echo decrypted password back to caller in memory
      },
    });
  } catch (err: any) {
    console.error('Create vault item error:', err);
    return res.status(500).json({ error: 'Failed to create encrypted vault item.' });
  }
});

// 3. Update Vault Item
router.put('/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const keyHash = req.userKeyHash!;
    const { id } = req.params;
    const { title, url, username, password, category, notes, isFavorite, twoFactorEnabled, tags } = req.body;

    const existing = db.getVaultItemById(id, userId);
    if (!existing) {
      return res.status(404).json({ error: 'Vault entry not found.' });
    }

    const updates: any = {};
    if (title !== undefined) updates.title = title.trim();
    if (url !== undefined) updates.url = (url || '').trim();
    if (username !== undefined) updates.username = (username || '').trim();
    if (category !== undefined) updates.category = category;
    if (notes !== undefined) updates.notes = notes;
    if (isFavorite !== undefined) updates.isFavorite = !!isFavorite;
    if (twoFactorEnabled !== undefined) updates.twoFactorEnabled = !!twoFactorEnabled;
    if (tags !== undefined) updates.tags = Array.isArray(tags) ? tags : [];

    let passwordChanged = false;
    if (password && typeof password === 'string') {
      // Re-encrypt updated password
      updates.encryptedPassword = encryptAES256GCM(password, keyHash);
      updates.passwordFingerprint = computePasswordFingerprint(password);
      updates.lastPasswordChange = new Date().toISOString();
      passwordChanged = true;
    }

    const updated = db.updateVaultItem(id, userId, updates);

    db.addAuditLog({
      userId,
      action: 'VAULT_ITEM_UPDATED',
      details: `Updated vault item "${updated?.title}" ${passwordChanged ? '(password rotated & re-encrypted)' : ''}`,
      severity: passwordChanged ? 'success' : 'info',
    });

    return res.json({
      message: 'Vault item updated successfully.',
      item: updated,
    });
  } catch (err: any) {
    console.error('Update vault item error:', err);
    return res.status(500).json({ error: 'Failed to update vault item.' });
  }
});

// 4. Delete Vault Item
router.delete('/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { id } = req.params;

    const existing = db.getVaultItemById(id, userId);
    if (!existing) {
      return res.status(404).json({ error: 'Vault entry not found.' });
    }

    const title = existing.title;
    const deleted = db.deleteVaultItem(id, userId);
    if (!deleted) {
      return res.status(400).json({ error: 'Failed to delete vault item.' });
    }

    db.addAuditLog({
      userId,
      action: 'VAULT_ITEM_DELETED',
      details: `Deleted encrypted credential for "${title}"`,
      severity: 'warning',
    });

    return res.json({ message: 'Vault entry permanently removed.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to delete vault item.' });
  }
});

// 5. Batch Breach Scan (HIBP k-Anonymity)
router.post('/batch-breach-scan', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const keyHash = req.userKeyHash!;
    const rawItems = db.getVaultItems(userId);

    const breachMap = new Map<string, { breached: boolean; count: number }>();
    const decryptedList: Array<{ raw: any; decryptedPassword: string }> = [];

    // Decrypt all items and deduplicate passwords for scan
    const uniquePasswords = new Set<string>();
    for (const raw of rawItems) {
      try {
        const pass = decryptAES256GCM(raw.encryptedPassword, keyHash);
        decryptedList.push({ raw, decryptedPassword: pass });
        if (pass) uniquePasswords.add(pass);
      } catch (err) {
        decryptedList.push({ raw, decryptedPassword: '' });
      }
    }

    // Run k-anonymity scans in parallel (limited chunks)
    const scanPromises = Array.from(uniquePasswords).map(async (password) => {
      const result = await checkPasswordBreach(password);
      breachMap.set(password, result);
    });

    await Promise.all(scanPromises);

    const { items, summary } = enrichVaultItemsWithHygiene(decryptedList, breachMap);

    db.addAuditLog({
      userId,
      action: 'BREACH_SCAN_COMPLETED',
      details: `Scanned ${rawItems.length} vault items against HIBP database. Found ${summary.breachedCount} exposed passwords.`,
      severity: summary.breachedCount > 0 ? 'critical' : 'success',
    });

    return res.json({
      items,
      summary,
      message: `Hygiene breach audit complete. ${summary.breachedCount} breached credentials detected.`,
    });
  } catch (err: any) {
    console.error('Batch breach scan error:', err);
    return res.status(500).json({ error: 'Failed to complete breach scan.' });
  }
});

// 6. Export Vault (JSON / CSV backup)
router.post('/export', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const keyHash = req.userKeyHash!;
    const { format } = req.body; // 'json' or 'csv'

    const rawItems = db.getVaultItems(userId);
    const exportData = rawItems.map(item => {
      let password = '';
      try {
        password = decryptAES256GCM(item.encryptedPassword, keyHash);
      } catch (e) {
        password = '[DECRYPTION_ERROR]';
      }

      return {
        title: item.title,
        url: item.url,
        username: item.username,
        password,
        category: item.category,
        notes: item.notes || '',
        twoFactorEnabled: item.twoFactorEnabled ? 'Yes' : 'No',
        tags: (item.tags || []).join('; '),
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      };
    });

    db.addAuditLog({
      userId,
      action: 'VAULT_EXPORTED',
      details: `Exported ${exportData.length} records in ${format || 'json'} format`,
      severity: 'warning',
    });

    if (format === 'csv') {
      const headers = ['Title', 'URL', 'Username', 'Password', 'Category', 'Notes', '2FA Enabled', 'Tags', 'Created At', 'Updated At'];
      const csvRows = [
        headers.join(','),
        ...exportData.map(row =>
          [
            `"${(row.title || '').replace(/"/g, '""')}"`,
            `"${(row.url || '').replace(/"/g, '""')}"`,
            `"${(row.username || '').replace(/"/g, '""')}"`,
            `"${(row.password || '').replace(/"/g, '""')}"`,
            `"${(row.category || '').replace(/"/g, '""')}"`,
            `"${(row.notes || '').replace(/"/g, '""')}"`,
            `"${row.twoFactorEnabled}"`,
            `"${(row.tags || '').replace(/"/g, '""')}"`,
            `"${row.createdAt}"`,
            `"${row.updatedAt}"`,
          ].join(',')
        ),
      ].join('\n');

      return res.json({ format: 'csv', content: csvRows, filename: `cipherguard_export_${Date.now()}.csv` });
    }

    return res.json({
      format: 'json',
      content: JSON.stringify(exportData, null, 2),
      filename: `cipherguard_export_${Date.now()}.json`,
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Export failed.' });
  }
});

// 7. Import Items
router.post('/import', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const keyHash = req.userKeyHash!;
    const { items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Import list must be a non-empty array of items.' });
    }

    const validCategories = ['Social', 'Banking', 'Education', 'Work', 'Shopping', 'Entertainment', 'Other'];

    const preparedItems = items
      .filter((i: any) => i.title && (i.password || i.Password))
      .map((i: any) => {
        const rawPassword = i.password || i.Password || 'temp-pass';
        const title = (i.title || i.Title || 'Imported Entry').trim();
        const url = (i.url || i.URL || '').trim();
        const username = (i.username || i.Username || '').trim();
        const rawCategory = i.category || i.Category || 'Other';
        const category = validCategories.includes(rawCategory) ? rawCategory : 'Other';
        const notes = (i.notes || i.Notes || '').trim();

        const encryptedPassword = encryptAES256GCM(rawPassword, keyHash);
        const passwordFingerprint = computePasswordFingerprint(rawPassword);

        return {
          userId,
          title,
          url,
          username,
          category: category as any,
          notes,
          isFavorite: false,
          twoFactorEnabled: i.twoFactorEnabled === 'Yes' || i.twoFactorEnabled === true,
          tags: typeof i.tags === 'string' ? i.tags.split(';').map((t: string) => t.trim()).filter(Boolean) : (Array.isArray(i.tags) ? i.tags : ['imported']),
          encryptedPassword,
          passwordFingerprint,
          lastPasswordChange: new Date().toISOString(),
        };
      });

    if (preparedItems.length === 0) {
      return res.status(400).json({ error: 'No valid records found in import payload.' });
    }

    const inserted = db.bulkInsertVaultItems(userId, preparedItems);

    db.addAuditLog({
      userId,
      action: 'VAULT_IMPORTED',
      details: `Imported and AES-256 encrypted ${inserted.length} records into vault`,
      severity: 'success',
    });

    return res.json({
      message: `Successfully imported and encrypted ${inserted.length} items.`,
      count: inserted.length,
    });
  } catch (err: any) {
    console.error('Import error:', err);
    return res.status(500).json({ error: 'Import failed due to server error.' });
  }
});

// 8. Get Audit Logs
router.get('/audit-logs', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const logs = db.getAuditLogs(userId);
    return res.json({ logs });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

export default router;
