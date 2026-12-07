const express = require('express');
const os = require('os');
const fs = require('fs');
const path = require('path');
const dbManager = require('../config/database');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

function requireItAdmin(req, res, next) {
  requireAuth(req, res, () => {
    const email = String(req.user?.email || '').toLowerCase();
    const role = String(req.user?.role || '').toLowerCase();
    if (role !== 'admin' || email !== 'ferdinand@168part.com') {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak: Menu IT System & Hosting khusus akun IT Ferdinand.'
      });
    }
    next();
  });
}

function sampleCpuUsage(ms = 180) {
  return new Promise((resolve) => {
    const snap = () => os.cpus().map(c => ({ ...c.times }));
    const t1 = snap();
    setTimeout(() => {
      const t2 = snap();
      let idleDiff = 0;
      let totalDiff = 0;
      for (let i = 0; i < t1.length; i++) {
        const a = t1[i];
        const b = t2[i] || a;
        const idle = (b.idle || 0) - (a.idle || 0);
        const total =
          ((b.user || 0) - (a.user || 0)) +
          ((b.nice || 0) - (a.nice || 0)) +
          ((b.sys || 0) - (a.sys || 0)) +
          ((b.irq || 0) - (a.irq || 0)) +
          idle;
        idleDiff += Math.max(0, idle);
        totalDiff += Math.max(0, total);
      }
      const pct = totalDiff > 0 ? Number((((totalDiff - idleDiff) / totalDiff) * 100).toFixed(1)) : 0;
      resolve(pct);
    }, ms);
  });
}

function getGitInfo() {
  try {
    const rootDir = path.resolve(__dirname, '../../..');
    const headRaw = fs.readFileSync(path.join(rootDir, '.git', 'HEAD'), 'utf8').trim();
    if (headRaw.startsWith('ref:')) {
      const ref = headRaw.replace(/^ref:\s*/, '').trim();
      const branch = ref.split('/').pop();
      const hashPath = path.join(rootDir, '.git', ref);
      const hash = fs.existsSync(hashPath) ? fs.readFileSync(hashPath, 'utf8').trim().slice(0, 7) : '-';
      return { branch, commit: hash };
    }
    return { branch: 'detached', commit: headRaw.slice(0, 7) };
  } catch (e) {
    return { branch: '-', commit: '-' };
  }
}

function getDiskInfo() {
  try {
    if (typeof fs.statfsSync === 'function') {
      const target = process.cwd();
      const st = fs.statfsSync(target);
      const bsize = Number(st.bsize || 4096);
      const total = Number(st.blocks || 0) * bsize;
      const free = Number(st.bavail || st.bfree || 0) * bsize;
      const used = Math.max(0, total - free);
      const toGB = (b) => Number((b / (1024 ** 3)).toFixed(2));
      return {
        available: true,
        mountPath: target,
        totalBytes: total,
        usedBytes: used,
        freeBytes: free,
        totalGB: toGB(total),
        usedGB: toGB(used),
        freeGB: toGB(free),
        usedPercent: total > 0 ? Number(((used / total) * 100).toFixed(1)) : 0
      };
    }
  } catch (e) {
    // ignore
  }
  return { available: false, totalGB: 0, usedGB: 0, freeGB: 0, usedPercent: 0, mountPath: process.cwd() };
}

router.get('/metrics', requireItAdmin, async (req, res) => {
  try {
    const [cpuUsagePercent] = await Promise.all([sampleCpuUsage(180)]);

    const cpus = os.cpus() || [];
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = Math.max(0, totalMem - freeMem);
    const procMem = process.memoryUsage();
    const toGB = (b) => Number((b / (1024 ** 3)).toFixed(2));
    const toMB = (b) => Number((b / (1024 ** 2)).toFixed(2));

    const isMysql = dbManager.dbType === 'mysql' || !!dbManager.mysqlPool;
    const dbStart = Date.now();
    let dbInfo = {
      engine: isMysql ? 'mysql' : 'postgresql',
      name: isMysql ? (process.env.DB_NAME || 'mysql') : 'postgres',
      latencyMs: 0,
      totalBytes: 0,
      totalMB: 0,
      totalGB: 0,
      tables: []
    };

    if (isMysql) {
      const tblRows = await dbManager.query(
        `SELECT table_name AS table_name,
                COALESCE(table_rows, 0) AS row_count,
                COALESCE(data_length, 0) AS data_bytes,
                COALESCE(index_length, 0) AS index_bytes,
                COALESCE(data_length, 0) + COALESCE(index_length, 0) AS total_bytes
         FROM information_schema.TABLES
         WHERE table_schema = DATABASE()
         ORDER BY total_bytes DESC`
      );
      dbInfo.latencyMs = Date.now() - dbStart;
      let totalBytes = 0;
      dbInfo.tables = (tblRows || []).map(r => {
        const b = Number(r.total_bytes || 0);
        totalBytes += b;
        return {
          name: r.table_name,
          rows: Number(r.row_count || 0),
          dataMB: toMB(Number(r.data_bytes || 0)),
          indexMB: toMB(Number(r.index_bytes || 0)),
          totalMB: toMB(b),
          totalBytes: b
        };
      });
      dbInfo.totalBytes = totalBytes;
      dbInfo.totalMB = toMB(totalBytes);
      dbInfo.totalGB = Number((totalBytes / (1024 ** 3)).toFixed(4));
    } else {
      const sizeRows = await dbManager.query('SELECT pg_database_size(current_database()) AS db_bytes');
      const tblRows = await dbManager.query(
        `SELECT relname AS table_name,
                COALESCE(n_live_tup, 0) AS row_count,
                pg_total_relation_size(relid) AS total_bytes,
                pg_relation_size(relid) AS data_bytes
         FROM pg_stat_user_tables
         ORDER BY total_bytes DESC`
      );
      dbInfo.latencyMs = Date.now() - dbStart;
      const totalBytes = Number(sizeRows?.[0]?.db_bytes || 0);
      dbInfo.totalBytes = totalBytes;
      dbInfo.totalMB = toMB(totalBytes);
      dbInfo.totalGB = Number((totalBytes / (1024 ** 3)).toFixed(4));
      dbInfo.tables = (tblRows || []).map(r => {
        const tot = Number(r.total_bytes || 0);
        const dat = Number(r.data_bytes || 0);
        return {
          name: r.table_name,
          rows: Number(r.row_count || 0),
          dataMB: toMB(dat),
          indexMB: toMB(Math.max(0, tot - dat)),
          totalMB: toMB(tot),
          totalBytes: tot
        };
      });
    }

    const quotaGB = Number(process.env.DB_QUOTA_GB || 2);
    const quotaBytes = Math.max(1, quotaGB) * (1024 ** 3);
    const remainingBytes = Math.max(0, quotaBytes - dbInfo.totalBytes);
    dbInfo.quotaGB = quotaGB;
    dbInfo.quotaMB = toMB(quotaBytes);
    dbInfo.remainingGB = Number((remainingBytes / (1024 ** 3)).toFixed(4));
    dbInfo.remainingMB = toMB(remainingBytes);
    dbInfo.usedPercent = Number(Math.min(100, (dbInfo.totalBytes / quotaBytes) * 100).toFixed(2));
    dbInfo.quotaStatus = dbInfo.usedPercent >= 90 ? 'KRITIS' : (dbInfo.usedPercent >= 75 ? 'PERINGATAN' : 'AMAN');

    const countTable = async (sql) => {
      try {
        const r = await dbManager.query(sql);
        return Number(r?.[0]?.c || 0);
      } catch (e) {
        return 0;
      }
    };

    const [products, orders, customers, admins, promos, banners, returns, chats] = await Promise.all([
      countTable('SELECT COUNT(*) AS c FROM products'),
      countTable('SELECT COUNT(*) AS c FROM orders'),
      countTable("SELECT COUNT(*) AS c FROM users WHERE LOWER(COALESCE(role,'buyer')) != 'admin'"),
      countTable("SELECT COUNT(*) AS c FROM users WHERE LOWER(COALESCE(role,'')) = 'admin'"),
      countTable('SELECT COUNT(*) AS c FROM promos'),
      countTable('SELECT COUNT(*) AS c FROM banners'),
      countTable('SELECT COUNT(*) AS c FROM order_returns'),
      countTable('SELECT COUNT(*) AS c FROM chat_rooms')
    ]);

    const git = getGitInfo();

    return res.json({
      success: true,
      data: {
        cpu: {
          model: cpus[0]?.model || 'Unknown CPU',
          cores: cpus.length,
          usagePercent: cpuUsagePercent,
          loadAvg: os.loadavg().map(n => Number(n.toFixed(2)))
        },
        memory: {
          totalGB: toGB(totalMem),
          usedGB: toGB(usedMem),
          freeGB: toGB(freeMem),
          usedPercent: totalMem > 0 ? Number(((usedMem / totalMem) * 100).toFixed(1)) : 0,
          processRssMB: toMB(procMem.rss),
          processHeapUsedMB: toMB(procMem.heapUsed),
          processHeapTotalMB: toMB(procMem.heapTotal)
        },
        disk: getDiskInfo(),
        database: dbInfo,
        counts: { products, orders, customers, admins, promos, banners, returns, chats },
        runtime: {
          nodeVersion: process.version,
          platform: `${os.platform()} (${os.arch()})`,
          hostname: os.hostname(),
          appUptimeSec: Math.floor(process.uptime()),
          osUptimeSec: Math.floor(os.uptime()),
          env: process.env.NODE_ENV || 'production',
          gitBranch: git.branch,
          gitCommit: git.commit,
          timestamp: new Date().toISOString()
        }
      }
    });
  } catch (error) {
    console.error('Error /api/system/metrics:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil metrik sistem hosting: ' + error.message
    });
  }
});

module.exports = router;
