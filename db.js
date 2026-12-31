// db.js - Robust Dual Database Engine (SQLite3 & PostgreSQL) for CampusCare
const path = require('path');
const fs = require('fs');
const os = require('os');

const usePostgres = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('postgres'));

let db = {};

if (usePostgres) {
  const { Pool } = require('pg');
  const connectionString = process.env.DATABASE_URL;
  const pool = new Pool({
    connectionString,
    ssl: connectionString.includes('localhost') || connectionString.includes('127.0.0.1') ? false : { rejectUnauthorized: false }
  });

  function convertSql(sql) {
    let paramIdx = 1;
    let isInsertOrIgnore = /^\s*INSERT\s+OR\s+IGNORE\s+INTO\s+/i.test(sql);
    let converted = sql.replace(/^\s*INSERT\s+OR\s+IGNORE\s+INTO\s+/i, 'INSERT INTO ');
    converted = converted.replace(/\?/g, () => `$${paramIdx++}`);
    converted = converted.replace(/datetime\('now',\s*'-24 hours'\)/gi, "NOW() - INTERVAL '24 hours'");
    converted = converted.replace(/datetime\('now'\)/gi, 'NOW()');
    if (isInsertOrIgnore && !/ON\s+CONFLICT/i.test(converted)) {
      if (/INSERT\s+INTO\s+users\b/i.test(converted)) {
        converted += ' ON CONFLICT (reg_num) DO NOTHING';
      } else {
        converted += ' ON CONFLICT DO NOTHING';
      }
    }
    return converted;
  }

  function processError(err) {
    if (!err) return null;
    if (err.code === '23505' && !err.message.includes('UNIQUE')) {
      err.message = `UNIQUE constraint failed: ${err.detail || err.message}`;
    }
    return err;
  }

  db = {
    type: 'postgres',
    pool,
    query: async (sql, params = []) => {
      return pool.query(convertSql(sql), params);
    },
    all: (sql, params = [], callback) => {
      if (typeof params === 'function') { callback = params; params = []; }
      pool.query(convertSql(sql), params, (err, res) => {
        if (callback) callback(processError(err), res ? res.rows : []);
      });
    },
    get: (sql, params = [], callback) => {
      if (typeof params === 'function') { callback = params; params = []; }
      pool.query(convertSql(sql), params, (err, res) => {
        if (callback) callback(processError(err), res && res.rows.length > 0 ? res.rows[0] : null);
      });
    },
    run: function (sql, params = [], callback) {
      if (typeof params === 'function') { callback = params; params = []; }
      let convertedSql = convertSql(sql);
      if (/^\s*INSERT\s+INTO/i.test(convertedSql) && !/RETURNING/i.test(convertedSql)) {
        convertedSql += ' RETURNING id';
      }
      pool.query(convertedSql, params, (err, res) => {
        const processedErr = processError(err);
        if (callback) {
          const lastID = (res && res.rows && res.rows[0] && res.rows[0].id) ? res.rows[0].id : null;
          const changes = res ? res.rowCount : 0;
          callback.call({ lastID, changes }, processedErr);
        }
      });
    },
    prepare: function (sql) {
      const self = this;
      return {
        run: function (...args) {
          let cb = null;
          let params = args;
          if (args.length > 0 && typeof args[args.length - 1] === 'function') {
            cb = args[args.length - 1];
            params = args.slice(0, -1);
          }
          if (params.length === 1 && Array.isArray(params[0])) params = params[0];
          self.run(sql, params, cb);
        },
        get: function (...args) {
          let cb = null;
          let params = args;
          if (args.length > 0 && typeof args[args.length - 1] === 'function') {
            cb = args[args.length - 1];
            params = args.slice(0, -1);
          }
          if (params.length === 1 && Array.isArray(params[0])) params = params[0];
          self.get(sql, params, cb);
        }
      };
    },
    init: async () => {
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            reg_num VARCHAR(255) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            name VARCHAR(255),
            email VARCHAR(255),
            phone VARCHAR(255),
            role VARCHAR(255) DEFAULT 'Student',
            department VARCHAR(255),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );
        `);
        await pool.query(`
          CREATE TABLE IF NOT EXISTS complaints (
            id SERIAL PRIMARY KEY,
            user_type VARCHAR(255) NOT NULL,
            user_id INTEGER,
            reg_num VARCHAR(255),
            name VARCHAR(255),
            phone VARCHAR(255),
            category VARCHAR(255) DEFAULT 'General Health',
            priority VARCHAR(255) DEFAULT 'Normal',
            location VARCHAR(255),
            gps_coords VARCHAR(255),
            maps_link VARCHAR(255),
            device_info VARCHAR(255),
            description TEXT NOT NULL,
            emergency INTEGER DEFAULT 0,
            status VARCHAR(255) DEFAULT 'Under Review',
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );
        `);
        await pool.query(`
          CREATE TABLE IF NOT EXISTS login_activity (
            id SERIAL PRIMARY KEY,
            reg_num VARCHAR(255) NOT NULL,
            action VARCHAR(255) DEFAULT 'Logged In',
            device_type VARCHAR(255),
            browser VARCHAR(255),
            ip_address VARCHAR(255),
            user_agent TEXT,
            status VARCHAR(255) DEFAULT 'Active',
            last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );
        `);
        console.log('✅ PostgreSQL database schema initialized.');
      } catch (err) {
        console.error('⚠️ PostgreSQL schema error:', err.message);
      }
    }
  };
} else {
  // SQLite3 Local File Storage (Default & Zero Configuration)
  // On Vercel serverless, __dirname is read-only, so fall back to os.tmpdir().
  let sqliteDb = null;
  let sqliteLoadError = null;
  const dbFile = process.env.VERCEL
    ? path.join(os.tmpdir(), 'campuscare.db')
    : path.join(__dirname, 'campuscare.db');

  try {
    const sqlite3 = require('sqlite3').verbose();
    sqliteDb = new sqlite3.Database(dbFile);
  } catch (err) {
    sqliteLoadError = err;
    console.error('⚠️ SQLite3 unavailable in this runtime. Set DATABASE_URL for PostgreSQL:', err.message);
  }

  const unavailableError = () => sqliteLoadError || new Error('Database unavailable. Configure DATABASE_URL for PostgreSQL.');

  db = {
    type: sqliteDb ? 'sqlite3' : 'unavailable',
    dbFile,
    all: (sql, params = [], callback) => {
      if (typeof params === 'function') { callback = params; params = []; }
      if (!sqliteDb) { if (callback) callback(unavailableError(), []); return; }
      sqliteDb.all(sql, params, callback);
    },
    get: (sql, params = [], callback) => {
      if (typeof params === 'function') { callback = params; params = []; }
      if (!sqliteDb) { if (callback) callback(unavailableError(), null); return; }
      sqliteDb.get(sql, params, callback);
    },
    run: function (sql, params = [], callback) {
      if (typeof params === 'function') { callback = params; params = []; }
      if (!sqliteDb) { if (callback) callback.call({ lastID: null, changes: 0 }, unavailableError()); return; }
      sqliteDb.run(sql, params, function (err) {
        if (callback) callback.call(this, err);
      });
    },
    prepare: function (sql) {
      const self = this;
      return {
        run: function (...args) {
          let cb = null;
          let params = args;
          if (args.length > 0 && typeof args[args.length - 1] === 'function') {
            cb = args[args.length - 1];
            params = args.slice(0, -1);
          }
          if (params.length === 1 && Array.isArray(params[0])) params = params[0];
          self.run(sql, params, cb);
        },
        get: function (...args) {
          let cb = null;
          let params = args;
          if (args.length > 0 && typeof args[args.length - 1] === 'function') {
            cb = args[args.length - 1];
            params = args.slice(0, -1);
          }
          if (params.length === 1 && Array.isArray(params[0])) params = params[0];
          self.get(sql, params, cb);
        }
      };
    },
    init: () => {
      if (!sqliteDb) return;
      sqliteDb.serialize(() => {
        sqliteDb.run(`
          CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            reg_num TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            name TEXT,
            email TEXT,
            phone TEXT,
            role TEXT DEFAULT 'Student',
            department TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          );
        `);

        sqliteDb.run(`
          CREATE TABLE IF NOT EXISTS complaints (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_type TEXT NOT NULL,
            user_id INTEGER,
            reg_num TEXT,
            name TEXT,
            phone TEXT,
            category TEXT DEFAULT 'General Health',
            priority TEXT DEFAULT 'Normal',
            location TEXT,
            gps_coords TEXT,
            maps_link TEXT,
            device_info TEXT,
            description TEXT NOT NULL,
            emergency INTEGER DEFAULT 0,
            status TEXT DEFAULT 'Under Review',
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
          );
        `);

        sqliteDb.run(`
          CREATE TABLE IF NOT EXISTS login_activity (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            reg_num TEXT NOT NULL,
            action TEXT DEFAULT 'Logged In',
            device_type TEXT,
            browser TEXT,
            ip_address TEXT,
            user_agent TEXT,
            status TEXT DEFAULT 'Active',
            last_active DATETIME DEFAULT CURRENT_TIMESTAMP,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
          );
        `);

        console.log(`✅ SQLite3 database initialized at ${dbFile}`);
      });
    }
  };
}

module.exports = db;
