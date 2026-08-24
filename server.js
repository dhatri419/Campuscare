// server.js - Backend for CampusCare Health Portal with Real-Time Multi-Device Tracking
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const os = require('os');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Trust proxy for IP extraction if deployed behind proxy
app.set('trust proxy', true);

// Serve static frontend files
app.use(express.static(path.join(__dirname)));

// Root route handler for Vercel / serverless deployments
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Initialize Database
db.init();

// Helper to get local network IP addresses
function getLocalNetworkAddresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push(iface.address);
      }
    }
  }
  return addresses;
}

// ============================================================================
// DEVICE & BROWSER DETECTION HELPER
// ============================================================================
function parseDeviceInfo(req) {
  const ua = req.headers['user-agent'] || 'Unknown Device';
  
  // Clean IP Address
  let ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip || '127.0.0.1';
  if (ip.includes(',')) ip = ip.split(',')[0].trim();
  if (ip.startsWith('::ffff:')) ip = ip.substring(7);
  if (ip === '::1') ip = '127.0.0.1 (Localhost)';

  let device_type = '💻 Desktop';
  let osName = 'Unknown OS';
  let browser = 'Browser';

  // Detect OS / Platform
  if (/iphone/i.test(ua)) {
    device_type = '📱 Mobile';
    osName = 'iPhone (iOS)';
  } else if (/ipad/i.test(ua)) {
    device_type = '📱 Tablet';
    osName = 'iPad (iPadOS)';
  } else if (/android/i.test(ua)) {
    device_type = '📱 Mobile';
    osName = 'Android Device';
  } else if (/windows phone/i.test(ua)) {
    device_type = '📱 Mobile';
    osName = 'Windows Phone';
  } else if (/windows nt 10/i.test(ua)) {
    osName = 'Windows 10/11 PC';
  } else if (/windows/i.test(ua)) {
    osName = 'Windows PC';
  } else if (/macintosh|mac os x/i.test(ua)) {
    osName = 'macOS (MacBook/iMac)';
  } else if (/linux/i.test(ua)) {
    osName = 'Linux PC';
  }

  // Detect Browser
  if (/edg/i.test(ua)) {
    browser = 'Microsoft Edge';
  } else if (/chrome|crios/i.test(ua) && !/opr|opera/i.test(ua)) {
    browser = 'Google Chrome';
  } else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) {
    browser = 'Apple Safari';
  } else if (/firefox|fxios/i.test(ua)) {
    browser = 'Mozilla Firefox';
  } else if (/opr|opera/i.test(ua)) {
    browser = 'Opera Browser';
  }

  const device_summary = `${device_type} (${osName}) • ${browser}`;

  return {
    device_type: `${device_type} (${osName})`,
    browser,
    ip_address: ip,
    user_agent: ua,
    device_summary
  };
}

// ============================================================================
// 1. AUTHENTICATION & LIVE LOGIN LOGGING
// ============================================================================

// Register
app.post(['/api/auth/register', '/api/student/register', '/api/faculty/register'], (req, res) => {
  const { reg_num, password, name, phone, role } = req.body;

  if (!reg_num || !password) {
    return res.status(400).json({ error: 'Registration number and password are required.' });
  }

  if (!/^[0-9]+$/.test(String(reg_num).trim()) || !/^[0-9]+$/.test(String(password).trim())) {
    return res.status(400).json({ error: 'Registration number and password must contain numbers only.' });
  }

  const cleanReg = String(reg_num).trim();
  const cleanPass = String(password).trim();
  const cleanName = name ? String(name).trim() : 'Campus Member';
  const cleanPhone = phone ? String(phone).trim() : 'N/A';
  const cleanRole = role ? String(role).trim() : 'Student';
  const dev = parseDeviceInfo(req);

  const stmt = db.prepare('INSERT INTO users (reg_num, password, name, phone, role) VALUES (?, ?, ?, ?, ?)');
  stmt.run(cleanReg, cleanPass, cleanName, cleanPhone, cleanRole, function (err) {
    if (err) {
      if (err.message.includes('UNIQUE')) {
        return res.status(400).json({ error: 'This Registration Number is already registered. Please login.' });
      }
      return res.status(500).json({ error: err.message });
    }

    // Log Registration Activity to DB for Admin visibility
    db.run(
      `INSERT INTO login_activity (reg_num, action, device_type, browser, ip_address, user_agent, status, timestamp, last_active)
       VALUES (?, 'Registered Account', ?, ?, ?, ?, 'Active', datetime('now'), datetime('now'))`,
      [cleanReg, dev.device_type, dev.browser, dev.ip_address, dev.user_agent]
    );

    res.json({ success: true, userId: this.lastID, message: 'Account registered successfully!' });
  });
});

// Login
app.post(['/api/auth/login', '/api/student/login', '/api/faculty/login'], (req, res) => {
  const { reg_num, password } = req.body;

  if (!reg_num || !password) {
    return res.status(400).json({ error: 'Please enter both Registration Number and Password.' });
  }

  const cleanReg = String(reg_num).trim();
  const cleanPass = String(password).trim();
  const dev = parseDeviceInfo(req);

  const stmt = db.prepare('SELECT id, reg_num, name, phone, role, created_at FROM users WHERE reg_num = ? AND password = ?');
  stmt.get(cleanReg, cleanPass, (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) {
      return res.status(401).json({ error: 'Invalid Registration Number or Password. Please check and try again.' });
    }

    // Log Login Activity with exact device & IP in DB
    db.run(
      `INSERT INTO login_activity (reg_num, action, device_type, browser, ip_address, user_agent, status, timestamp, last_active)
       VALUES (?, 'Logged In', ?, ?, ?, ?, 'Active', datetime('now'), datetime('now'))`,
      [cleanReg, dev.device_type, dev.browser, dev.ip_address, dev.user_agent]
    );

    res.json({ success: true, user: row, device: dev.device_summary });
  });
});

// Heartbeat / Active Ping (keeps status 'Active')
app.post('/api/auth/heartbeat', (req, res) => {
  const { reg_num } = req.body;
  if (reg_num) {
    db.run(
      `UPDATE login_activity SET last_active = datetime('now'), status = 'Active' 
       WHERE reg_num = ? AND timestamp >= datetime('now', '-24 hours')`,
      [String(reg_num).trim()]
    );
  }
  res.json({ success: true });
});

// Logout
app.post('/api/auth/logout', (req, res) => {
  const { reg_num } = req.body;
  const dev = parseDeviceInfo(req);
  if (reg_num) {
    db.run(
      `INSERT INTO login_activity (reg_num, action, device_type, browser, ip_address, user_agent, status, timestamp, last_active)
       VALUES (?, 'Logged Out', ?, ?, ?, ?, 'Offline', datetime('now'), datetime('now'))`,
      [String(reg_num).trim(), dev.device_type, dev.browser, dev.ip_address, dev.user_agent]
    );
  }
  res.json({ success: true });
});

// ============================================================================
// 2. COMPLAINT & GRIEVANCE SYSTEM (Visible for 24 Hours Only + Device Info)
// ============================================================================

// Submit Authenticated Complaint
app.post('/api/complaints/submit', (req, res) => {
  const { user_id, reg_num, name, phone, category, priority, location, gps_coords, maps_link, description } = req.body;

  if (!description || !description.trim()) {
    return res.status(400).json({ error: 'Please describe the health complaint or symptoms.' });
  }

  const validPriority = ['Critical', 'Urgent', 'Normal'].includes(priority) ? priority : 'Normal';
  const isEmergency = validPriority === 'Critical' ? 1 : 0;
  const dev = parseDeviceInfo(req);

  const stmt = db.prepare(`
    INSERT INTO complaints (user_type, user_id, reg_num, name, phone, category, priority, location, gps_coords, maps_link, device_info, description, emergency, status, timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  `);

  stmt.run(
    'Campus Member',
    user_id || null,
    reg_num || 'Anonymous',
    name || 'Campus Member',
    phone || 'N/A',
    category || 'General Health Issue',
    validPriority,
    location || 'Campus Premises',
    gps_coords || null,
    maps_link || null,
    dev.device_summary,
    description.trim(),
    isEmergency,
    validPriority === 'Critical' ? 'Urgent Triage' : 'Under Review',
    function (err) {
      if (err) return res.status(500).json({ error: err.message });

      // Log Complaint Activity for Admin visibility
      db.run(
        `INSERT INTO login_activity (reg_num, action, device_type, browser, ip_address, user_agent, status, timestamp, last_active)
         VALUES (?, ?, ?, ?, ?, ?, 'Complained', datetime('now'), datetime('now'))`,
        [reg_num || 'Anonymous', `Filed Complaint (#${this.lastID} - ${validPriority})`, dev.device_type, dev.browser, dev.ip_address, dev.user_agent]
      );

      res.json({
        success: true,
        complaintId: this.lastID,
        message: 'Complaint submitted successfully! It will remain active for 24 hours.'
      });
    }
  );
});

// Emergency SOS (No registration needed + Device Tracked)
app.post('/api/emergency/complaint', (req, res) => {
  const { name, contact, description, location, gps_coords, maps_link } = req.body;

  if (!description || !description.trim()) {
    return res.status(400).json({ error: 'Emergency medical details are required.' });
  }

  const dev = parseDeviceInfo(req);
  const callerName = name ? String(name).trim() : 'Emergency Caller';
  const callerPhone = contact ? String(contact).trim() : 'N/A';
  const detailedDesc = `[EMERGENCY SOS] ${description.trim()}${callerPhone ? ` | Contact: ${callerPhone}` : ''}`;

  const stmt = db.prepare(`
    INSERT INTO complaints (user_type, reg_num, name, phone, category, priority, location, gps_coords, maps_link, device_info, description, emergency, status, timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  `);

  stmt.run(
    'Emergency SOS',
    'EMERGENCY-CALLER',
    callerName,
    callerPhone,
    'Critical Emergency',
    'Critical',
    location || 'Live GPS Location Shared',
    gps_coords || null,
    maps_link || null,
    dev.device_summary,
    detailedDesc,
    1,
    'Critical Alert Dispatched',
    function (err) {
      if (err) return res.status(500).json({ error: err.message });

      // Log Emergency in Activity feed
      db.run(
        `INSERT INTO login_activity (reg_num, action, device_type, browser, ip_address, user_agent, status, timestamp, last_active)
         VALUES ('Emergency SOS', 'Triggered Emergency SOS', ?, ?, ?, ?, 'Critical Alert', datetime('now'), datetime('now'))`,
        [dev.device_type, dev.browser, dev.ip_address, dev.user_agent]
      );

      res.json({
        success: true,
        complaintId: this.lastID,
        message: '🚨 EMERGENCY ALERT DISPATCHED! Campus medical team has been alerted.'
      });
    }
  );
});

      if (err) return res.status(500).json({ error: err.message });

      // Log Emergency in Activity feed
      db.run(
        `INSERT INTO login_activity (reg_num, action, device_type, browser, ip_address, user_agent, status, timestamp, last_active)
         VALUES ('Emergency SOS', 'Triggered Emergency SOS', ?, ?, ?, ?, 'Critical Alert', datetime('now'), datetime('now'))`,
        [dev.device_type, dev.browser, dev.ip_address, dev.user_agent]
      );

      res.json({
        success: true,
        complaintId: this.lastID,
        message: '🚨 EMERGENCY ALERT DISPATCHED! Campus medical team has been alerted.'
      });
    }
  );
});

// Get User's Complaints (Last 24 Hours Only)
app.get('/api/complaints/my/:reg_num', (req, res) => {
  const { reg_num } = req.params;
  const sql = `
    SELECT * FROM complaints 
    WHERE reg_num = ? 
      AND timestamp >= datetime('now', '-24 hours')
    ORDER BY timestamp DESC
  `;
  db.all(sql, [reg_num], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, complaints: rows });
  });
});

// Get Live Emergency Requests
app.get('/api/emergency/live-requests', (req, res) => {
  const sql = `
    SELECT id, reg_num, location, category, priority, description, maps_link, timestamp, status 
    FROM complaints 
    WHERE (emergency = 1 OR priority = 'Critical' OR priority = 'Urgent')
      AND timestamp >= datetime('now', '-24 hours')
    ORDER BY emergency DESC, timestamp DESC
    LIMIT 6
  `;
  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, liveRequests: rows });
  });
});

// ============================================================================
// 3. AI HEALTH ADVISOR
// ============================================================================

app.post('/api/ai/diagnose', (req, res) => {
  const { query } = req.body;
  if (!query || !query.trim()) {
    return res.status(400).json({ error: 'Please enter your symptom or health query.' });
  }

  const text = query.toLowerCase();
  let response = {
    title: 'AI Health Assessment',
    condition: 'General Health Observation',
    urgency: 'Normal (Mild)',
    color: '#10b981',
    firstAid: [
      'Rest comfortably in a calm, well-ventilated environment.',
      'Stay properly hydrated by drinking clean water and electrolyte fluids.',
      'Monitor your symptoms closely over the next few hours.'
    ],
    medications: ['Consult the on-duty campus medical officer before taking unprescribed medications.'],
    warnings: ['⚠️ If symptoms worsen or persist, visit the Campus Medical Room (Block B) immediately.'],
    disclaimer: 'This is an AI automated first-aid suggestion for mild conditions.'
  };

  if (text.includes('fever') || text.includes('temperature') || text.includes('pyrexia')) {
    response = {
      title: 'AI Advisory: Fever & Elevated Temperature',
      condition: 'Fever (Mild to Moderate)',
      urgency: 'Normal to Urgent',
      color: '#f59e0b',
      firstAid: [
        'Rest in a cool room wearing light cotton clothes.',
        'Apply a clean, damp cloth to forehead and neck.',
        'Drink ORS electrolyte water or warm soups to prevent dehydration.'
      ],
      medications: ['Paracetamol (500mg/650mg) after food if temperature exceeds 100°F.'],
      warnings: ['⚠️ If fever exceeds 102°F or lasts > 48 hours, visit the Campus Dispensary immediately.']
    };
  } else if (text.includes('headache') || text.includes('migraine')) {
    response = {
      title: 'AI Advisory: Headache & Migraine Relief',
      condition: 'Tension Headache / Migraine Symptoms',
      urgency: 'Normal',
      color: '#10b981',
      firstAid: [
        'Rest in a dark, quiet room away from screens.',
        'Drink 2 large glasses of water immediately.',
        'Apply a cold gel pack to your forehead or temples.'
      ],
      medications: ['Paracetamol 500mg or Ibuprofen 400mg with water after light food.'],
      warnings: ['⚠️ Seek emergency care if headache is sudden, severe, or accompanied by vision loss.']
    };
  }

  res.json({ success: true, diagnosis: response });
});

// ============================================================================
// 4. ADMIN MEDICAL CONTROLS, REGISTERED USERS & LIVE MULTI-DEVICE ACTIVITY
// ============================================================================

const VALID_ADMIN_KEYS = ['adminsecret', 'admin123', 'campuscare2026'];

app.post('/api/admin/login', (req, res) => {
  const { key } = req.body;
  if (VALID_ADMIN_KEYS.includes(key)) {
    res.json({ success: true, token: 'adminsecret' });
  } else {
    res.status(401).json({ error: 'Invalid master developer/admin passcode. Access denied.' });
  }
});

// Network info for multi-device sharing
app.get('/api/admin/network-info', (req, res) => {
  const localIps = getLocalNetworkAddresses();
  const serverUrls = localIps.map(ip => `http://${ip}:${PORT}`);
  res.json({
    port: PORT,
    localIps,
    serverUrls,
    primaryUrl: serverUrls[0] || `http://localhost:${PORT}`
  });
});

// Get Complaints (with Device Info & GPS)
app.get('/api/admin/complaints', (req, res) => {
  const token = req.headers['authorization'];
  if (token !== `Bearer adminsecret`) {
    return res.status(403).json({ error: 'Forbidden: Admin access only.' });
  }
  
  const sql = `
    SELECT * FROM complaints 
    WHERE timestamp >= datetime('now', '-24 hours')
    ORDER BY emergency DESC, timestamp DESC
  `;
  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ complaints: rows });
  });
});

// Get All Registered Users Directory
app.get('/api/admin/users', (req, res) => {
  const token = req.headers['authorization'];
  if (token !== `Bearer adminsecret`) {
    return res.status(403).json({ error: 'Forbidden: Admin access only.' });
  }

  const sql = `
    SELECT 
      u.id, 
      u.reg_num, 
      u.name,
      u.phone,
      u.role,
      u.created_at,

      (SELECT COUNT(*) FROM complaints WHERE reg_num = u.reg_num) AS complaint_count,
      (SELECT timestamp FROM login_activity WHERE reg_num = u.reg_num ORDER BY timestamp DESC LIMIT 1) AS last_login,
      (SELECT device_type FROM login_activity WHERE reg_num = u.reg_num ORDER BY timestamp DESC LIMIT 1) AS last_device,
      (SELECT ip_address FROM login_activity WHERE reg_num = u.reg_num ORDER BY timestamp DESC LIMIT 1) AS last_ip,
      (SELECT status FROM login_activity WHERE reg_num = u.reg_num ORDER BY timestamp DESC LIMIT 1) AS live_status
    FROM users u
    ORDER BY u.created_at DESC
  `;
  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, users: rows });
  });
});

// Get Live User Logins & Device Activity
app.get('/api/admin/activity', (req, res) => {
  const token = req.headers['authorization'];
  if (token !== `Bearer adminsecret`) {
    return res.status(403).json({ error: 'Forbidden: Admin access only.' });
  }

  const sql = `
    SELECT * FROM login_activity
    ORDER BY timestamp DESC
    LIMIT 150
  `;
  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    
    // Count distinct active users
    const activeCount = new Set(rows.filter(r => r.status === 'Active' || r.status === 'Complained').map(r => r.reg_num)).size;
    const deviceCount = new Set(rows.map(r => r.ip_address + '-' + r.device_type)).size;

    res.json({
      success: true,
      activity: rows,
      activeUsersOnline: activeCount,
      uniqueDevices: deviceCount
    });
  });
});

// Update Complaint Status
app.post('/api/admin/complaints/:id/status', (req, res) => {
  const token = req.headers['authorization'];
  if (token !== `Bearer adminsecret`) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const { id } = req.params;
  const { status } = req.body;
  db.run('UPDATE complaints SET status = ? WHERE id = ?', [status, id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, message: 'Status updated successfully.' });
  });
});

// Public Stats (Active 24h Window)
app.get('/api/public/stats', (req, res) => {
  const sql = `
    SELECT 
      COUNT(*) AS totalComplaints,
      SUM(CASE WHEN emergency = 1 OR priority = 'Critical' THEN 1 ELSE 0 END) AS emergencies,
      SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved
    FROM complaints
    WHERE timestamp >= datetime('now', '-24 hours')
  `;
  db.get(sql, [], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({
      totalComplaints: Number((row && (row.totalComplaints || row.totalcomplaints)) || 0),
      emergencies: Number((row && row.emergencies) || 0),
      resolved: Number((row && row.resolved) || 0),
      activeDoctors: 3,
      ambulanceStatus: 'Ready 24/7'
    });

  });
});

// Start Server if run directly (local development)
if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    const ips = getLocalNetworkAddresses();
    console.log(`====================================================`);
    console.log(`🏥 CampusCare Health Portal running!`);
    console.log(`💻 Local Laptop Access:   http://localhost:${PORT}`);
    ips.forEach(ip => {
      console.log(`📱 Other Devices on WiFi: http://${ip}:${PORT}`);
    });
    console.log(`✨ Real-Time Multi-Device & Login Tracking Active`);
    console.log(`====================================================`);
  });
}

module.exports = app;
