// db.js - PostgreSQL (Neon) helper for CampusCare
const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/campuscare';

const pool = new Pool({
  connectionString,
  ssl: connectionString.includes('localhost') || connectionString.includes('127.0.0.1') ? false : { rejectUnauthorized: false }
});

function convertSql(sql) {
  let paramIdx = 1;
  let converted = sql.replace(/\?/g, () => `$${paramIdx++}`);
  converted = converted.replace(/datetime\('now',\s*'-24 hours'\)/gi, "NOW() - INTERVAL '24 hours'");
  converted = converted.replace(/datetime\('now'\)/gi, 'NOW()');
  return converted;
}

function processError(err) {
  if (!err) return null;
  if (err.code === '23505' && !err.message.includes('UNIQUE')) {
    err.message = `UNIQUE constraint failed: ${err.detail || err.message}`;
  }
  return err;
}

const db = {
  pool,
  
  query: async (sql, params = []) => {
    let convertedSql = convertSql(sql);
    return pool.query(convertedSql, params);
  },

  all: (sql, params = [], callback) => {
    if (typeof params === 'function') {
      callback = params;
      params = [];
    }
    const convertedSql = convertSql(sql);
    pool.query(convertedSql, params, (err, res) => {
      if (callback) callback(processError(err), res ? res.rows : []);
    });
  },

  get: (sql, params = [], callback) => {
    if (typeof params === 'function') {
      callback = params;
      params = [];
    }
    const convertedSql = convertSql(sql);
    pool.query(convertedSql, params, (err, res) => {
      if (callback) callback(processError(err), res && res.rows.length > 0 ? res.rows[0] : null);
    });
  },

  run: function (sql, params = [], callback) {
    if (typeof params === 'function') {
      callback = params;
      params = [];
    }
    let convertedSql = convertSql(sql);
    
    // Append RETURNING id if it's an INSERT statement without RETURNING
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
        if (params.length === 1 && Array.isArray(params[0])) {
          params = params[0];
        }
        self.run(sql, params, cb);
      },
      get: function (...args) {
        let cb = null;
        let params = args;
        if (args.length > 0 && typeof args[args.length - 1] === 'function') {
          cb = args[args.length - 1];
          params = args.slice(0, -1);
        }
        if (params.length === 1 && Array.isArray(params[0])) {
          params = params[0];
        }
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
          phone VARCHAR(255),
          role VARCHAR(255) DEFAULT 'Student',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS students (
          id SERIAL PRIMARY KEY,
          reg_num VARCHAR(255) UNIQUE NOT NULL,
          password VARCHAR(255) NOT NULL,
          name VARCHAR(255),
          email VARCHAR(255),
          phone VARCHAR(255),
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

      // Safe column additions for existing Postgres databases
      const safeAlters = [
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS name VARCHAR(255)",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(255)",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(255) DEFAULT 'Student'",
        "ALTER TABLE complaints ADD COLUMN IF NOT EXISTS name VARCHAR(255)",
        "ALTER TABLE complaints ADD COLUMN IF NOT EXISTS phone VARCHAR(255)"
      ];

      for (const q of safeAlters) {
        try { await pool.query(q); } catch (e) {}
      }

      console.log('PostgreSQL database schema initialized.');
    } catch (err) {
      console.error('Error initializing PostgreSQL schema:', err.message);
    }

  }
};

module.exports = db;
