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

// Universal Register (Students, Faculty & Staff)
app.post(['/api/auth/register', '/api/student/register', '/api/faculty/register'], (req, res) => {
  const { reg_num, email, identifier, password, name, phone, contact, role, department } = req.body;

  const rawId = reg_num || email || identifier;
  if (!rawId || !password) {
    return res.status(400).json({ error: 'Registration ID / Email and password are required.' });
  }

  const cleanReg = String(rawId).trim();
  const cleanPass = String(password).trim();
  const cleanName = name ? String(name).trim() : 'Campus Member';
  const cleanPhone = (phone || contact) ? String(phone || contact).trim() : 'N/A';
  const cleanEmail = email ? String(email).trim() : (cleanReg.includes('@') ? cleanReg : null);
  const cleanRole = role ? String(role).trim() : (cleanEmail ? 'Faculty' : 'Student');
  const cleanDept = department ? String(department).trim() : 'Campus Department';
  const dev = parseDeviceInfo(req);

  const stmt = db.prepare('INSERT INTO users (reg_num, password, name, email, phone, role, department) VALUES (?, ?, ?, ?, ?, ?, ?)');
  stmt.run(cleanReg, cleanPass, cleanName, cleanEmail, cleanPhone, cleanRole, cleanDept, function (err) {
    if (err) {
      if (err.message && err.message.includes('UNIQUE')) {
        return res.status(400).json({ error: `Account (${cleanReg}) is already registered. Please log in.` });
      }
      return res.status(500).json({ error: err.message });
    }

    const newUserId = this.lastID;

    // Log Registration Activity to DB for Admin visibility
    db.run(
      `INSERT INTO login_activity (reg_num, action, device_type, browser, ip_address, user_agent, status, timestamp, last_active)
       VALUES (?, ?, ?, ?, ?, ?, 'Active', datetime('now'), datetime('now'))`,
      [cleanReg, `Registered (${cleanRole})`, dev.device_type, dev.browser, dev.ip_address, dev.user_agent]
    );

    res.json({
      success: true,
      userId: newUserId,
      student: { id: newUserId, reg_num: cleanReg, name: cleanName, email: cleanEmail, phone: cleanPhone, role: cleanRole },
      faculty: { id: newUserId, email: cleanReg, name: cleanName, department: cleanDept, role: cleanRole },
      message: 'Account registered successfully!'
    });
  });
});

// Universal Login (Students, Faculty & Staff)
app.post(['/api/auth/login', '/api/student/login', '/api/faculty/login'], (req, res) => {
  const { reg_num, email, identifier, password } = req.body;
  const rawId = reg_num || email || identifier;

  if (!rawId || !password) {
    return res.status(400).json({ error: 'Please enter your Registration ID / Email and Password.' });
  }

  const cleanId = String(rawId).trim();
  const cleanPass = String(password).trim();
  const dev = parseDeviceInfo(req);

  const sql = `
    SELECT id, reg_num, name, email, phone, role, department, created_at 
    FROM users 
    WHERE (reg_num = ? OR email = ?) AND password = ?
  `;
  
  db.get(sql, [cleanId, cleanId, cleanPass], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) {
      return res.status(401).json({ error: 'Invalid ID/Email or Password. Please check and try again.' });
    }

    // Log Login Activity with exact device & IP in DB for real-time tracking
    db.run(
      `INSERT INTO login_activity (reg_num, action, device_type, browser, ip_address, user_agent, status, timestamp, last_active)
       VALUES (?, ?, ?, ?, ?, ?, 'Active', datetime('now'), datetime('now'))`,
      [row.reg_num || cleanId, `Logged In (${row.role || 'Member'})`, dev.device_type, dev.browser, dev.ip_address, dev.user_agent]
    );

    res.json({
      success: true,
      user: row,
      student: row,
      faculty: row,
      device: dev.device_summary
    });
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

// Submit Authenticated Complaint (From Index, Student, or Faculty Portal)
app.post('/api/complaints/submit', (req, res) => {
  const { user_type, user_id, reg_num, identifier, name, user_name, phone, contact, category, priority, location, gps_coords, maps_link, gps_link, description, emergency } = req.body;

  if (!description || !description.trim()) {
    return res.status(400).json({ error: 'Please describe the health complaint or symptoms.' });
  }

  const rawReg = reg_num || identifier || (user_name ? user_name.split('(')[0].trim() : 'Anonymous');
  const cleanReg = String(rawReg).trim();
  const cleanName = name || user_name || 'Campus Member';
  const cleanPhone = phone || contact || 'N/A';
  const cleanType = user_type || 'Student';
  const validPriority = ['Critical', 'Urgent', 'Normal'].includes(priority) ? priority : (emergency == 1 ? 'Critical' : 'Normal');
  const isEmergency = (emergency == 1 || validPriority === 'Critical') ? 1 : 0;
  const cleanMapsLink = maps_link || gps_link || (gps_coords ? `https://www.google.com/maps?q=${gps_coords}` : null);
  const dev = parseDeviceInfo(req);

  // Auto-register user in directory if not present so Admin sees them
  if (cleanReg && cleanReg !== 'Anonymous' && cleanReg !== 'EMERGENCY-CALLER') {
    db.run(
      `INSERT OR IGNORE INTO users (reg_num, password, name, phone, role, created_at) VALUES (?, 'default123', ?, ?, ?, datetime('now'))`,
      [cleanReg, cleanName, cleanPhone, cleanType]
    );
  }

  const stmt = db.prepare(`
    INSERT INTO complaints (user_type, user_id, reg_num, name, phone, category, priority, location, gps_coords, maps_link, device_info, description, emergency, status, timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  `);

  stmt.run(
    cleanType,
    user_id || null,
    cleanReg,
    cleanName,
    cleanPhone,
    category || 'General Health Issue',
    validPriority,
    location || 'Campus Premises',
    gps_coords || null,
    cleanMapsLink,
    dev.device_summary,
    description.trim(),
    isEmergency,
    isEmergency ? 'Urgent Triage' : 'Under Review',
    function (err) {
      if (err) return res.status(500).json({ error: err.message });

      const newComplaintId = this.lastID;

      // Log Complaint Activity for Admin visibility
      db.run(
        `INSERT INTO login_activity (reg_num, action, device_type, browser, ip_address, user_agent, status, timestamp, last_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
        [cleanReg, `Filed Complaint (#${newComplaintId} - ${validPriority})`, dev.device_type, dev.browser, dev.ip_address, dev.user_agent, isEmergency ? 'Critical Alert' : 'Complained']
      );

      res.json({
        success: true,
        complaintId: newComplaintId,
        message: 'Complaint submitted successfully! It will remain active for 24 hours.'
      });
    }
  );
});

// Emergency SOS (Instant 108 Alert with Top Priority)
app.post('/api/emergency/complaint', (req, res) => {
  const { name, contact, phone, description, location, gps_coords, maps_link, gps_link } = req.body;

  if (!description || !description.trim()) {
    return res.status(400).json({ error: 'Emergency medical details are required.' });
  }

  const dev = parseDeviceInfo(req);
  const callerName = name ? String(name).trim() : 'Emergency Caller';
  const callerPhone = (contact || phone) ? String(contact || phone).trim() : 'N/A';
  const cleanMapsLink = maps_link || gps_link || (gps_coords ? `https://www.google.com/maps?q=${gps_coords}` : null);
  const detailedDesc = `[EMERGENCY SOS] ${description.trim()}${callerPhone !== 'N/A' ? ` | Contact: ${callerPhone}` : ''}`;

  const stmt = db.prepare(`
    INSERT INTO complaints (user_type, reg_num, name, phone, category, priority, location, gps_coords, maps_link, device_info, description, emergency, status, timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  `);

  stmt.run(
    'Emergency SOS',
    'EMERGENCY-CALLER',
    callerName,
    callerPhone,
    'Critical Emergency SOS',
    'Critical',
    location || 'Live GPS Emergency Alert',
    gps_coords || null,
    cleanMapsLink,
    dev.device_summary,
    detailedDesc,
    1,
    'Critical Alert Dispatched',
    function (err) {
      if (err) return res.status(500).json({ error: err.message });

      const newEmerId = this.lastID;

      // Log Emergency in Activity feed
      db.run(
        `INSERT INTO login_activity (reg_num, action, device_type, browser, ip_address, user_agent, status, timestamp, last_active)
         VALUES ('Emergency SOS', ?, ?, ?, ?, ?, 'Critical Alert', datetime('now'), datetime('now'))`,
        [`🚨 Triggered 108 SOS (#${newEmerId})`, dev.device_type, dev.browser, dev.ip_address, dev.user_agent]
      );

      res.json({
        success: true,
        complaintId: newEmerId,
        message: '🚨 EMERGENCY ALERT DISPATCHED! Campus medical team has been alerted.'
      });
    }
  );
});

// Get Recent Complaints (24h Window for Home Page Live Table)
app.get(['/api/complaints/recent', '/api/complaints/all-recent'], (req, res) => {
  const sql = `
    SELECT id, user_type, reg_num, name, phone, category, priority, location, maps_link, status, timestamp, emergency
    FROM complaints 
    WHERE timestamp >= datetime('now', '-24 hours')
    ORDER BY emergency DESC, timestamp DESC
    LIMIT 20
  `;
  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, complaints: rows });
  });
});

// Get User's Complaints by reg_num / identifier
app.get('/api/complaints/my/:reg_num', (req, res) => {
  const { reg_num } = req.params;
  const sql = `
    SELECT * FROM complaints 
    WHERE (reg_num = ? OR user_id = ?)
      AND timestamp >= datetime('now', '-24 hours')
    ORDER BY timestamp DESC
  `;
  db.all(sql, [reg_num, Number(reg_num) || 0], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, complaints: rows });
  });
});

// Get Complaints by user_type and user_id (for student.html & faculty.html)
app.get('/api/complaints/user/:user_type/:user_id', (req, res) => {
  const { user_type, user_id } = req.params;
  const sql = `
    SELECT * FROM complaints 
    WHERE user_id = ? OR (user_type = ? AND timestamp >= datetime('now', '-24 hours'))
    ORDER BY timestamp DESC
  `;
  db.all(sql, [user_id, user_type], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, complaints: rows });
  });
});

// Get Live Emergency Requests (For ticker & flashing beacons)
app.get('/api/emergency/live-requests', (req, res) => {
  const sql = `
    SELECT id, name, phone, reg_num, location, category, priority, description, maps_link, timestamp, status, emergency 
    FROM complaints 
    WHERE (emergency = 1 OR priority = 'Critical' OR priority = 'Urgent')
      AND timestamp >= datetime('now', '-24 hours')
    ORDER BY emergency DESC, timestamp DESC
    LIMIT 10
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
    title: 'AI Clinical Health Assessment',
    condition: 'General Health Observation',
    urgency: 'Normal (Routine OPD)',
    color: '#10b981',
    firstAid: [
      'Rest comfortably in a calm, well-ventilated environment.',
      'Stay properly hydrated by drinking clean water and electrolyte fluids (ORS).',
      'Monitor your symptoms closely over the next few hours.'
    ],
    medications: ['Consult the on-duty campus medical officer before taking unprescribed medications.'],
    warnings: ['⚠️ If symptoms worsen or persist, visit the Campus Medical Room: Pharmacy Block Ground Floor | In case of emergency: E22 Room (Ext: 911).'],
    disclaimer: 'This is an AI automated first-aid suggestion for campus wellness.'
  };

  // 8. Emergency Situations
  if (text.includes('chest pain') || text.includes('heart') || text.includes('loss of consciousness') || text.includes('unconscious') || text.includes('seizure') || text.includes('stroke') || text.includes('major accident') || text.includes('heavy bleeding') || text.includes('severe burn')) {
    response = {
      title: '🚨 CRITICAL EMERGENCY ALERT: Immediate Resuscitation Required',
      condition: 'Emergency Situation / Severe Medical Distress',
      urgency: 'Critical Emergency SOS',
      color: '#dc2626',
      firstAid: [
        'Trigger the red + EMERGENCY SOS button or dial 108 / Ext: 911 immediately.',
        'Keep patient calm, airway open, and do not move if neck/spinal trauma is suspected.',
        'Apply direct firm pressure to heavy bleeding wounds; cool severe burns with clean running water.'
      ],
      medications: ['Zero oral medication without emergency doctor evaluation.'],
      warnings: ['🚨 EMERGENCY: Dispatch ambulance immediately to Pharmacy Block Ground Floor / In Case of Emergency: E22 Room.']
    };
  }
  // 6. Breathing Problems
  else if (text.includes('asthma') || text.includes('wheez') || text.includes('difficulty breathing') || text.includes('shortness of breath') || text.includes('gasping')) {
    response = {
      title: '🫁 AI Advisory: Respiratory & Asthma Relief Protocol',
      condition: 'Acute Asthma / Breathing Distress',
      urgency: 'Urgent to Critical',
      color: '#ef4444',
      firstAid: [
        'Sit upright leaning slightly forward (tripod position). Do not lie down.',
        'Administer 4 puffs of blue reliever inhaler (Salbutamol) via spacer if prescribed.',
        'Practice pursed-lip breathing in well-ventilated air.'
      ],
      medications: ['Salbutamol inhaler (100mcg/puff) as prescribed. Oxygen therapy at campus clinic.'],
      warnings: ['⚠️ If unable to speak full sentences or lips turn bluish, trigger 108 SOS immediately.']
    };
  }
  // 5. Skin & Allergy
  else if (text.includes('rash') || text.includes('allergy') || text.includes('allergic') || text.includes('anaphylaxis') || text.includes('hives') || text.includes('skin infection') || text.includes('boil')) {
    response = {
      title: '🧴 AI Advisory: Dermatological & Allergy Care',
      condition: 'Skin Rash / Allergic Reaction / Infection',
      urgency: text.includes('anaphylaxis') || text.includes('severe') ? 'Critical' : 'Normal',
      color: '#f59e0b',
      firstAid: [
        'Apply cool compresses and calamine lotion to soothe itching.',
        'Wash infected skin gently with antibacterial cleanser and keep covered.',
        'If severe swelling of lips/tongue occurs (anaphylaxis), use EpiPen and call 108 immediately.'
      ],
      medications: ['Cetirizine 10mg at bedtime for itching. Topical Mupirocin ointment for bacterial boils.'],
      warnings: ['⚠️ Visit the campus medical room if redness spreads rapidly or pus develops.']
    };
  }
  // 4. Eye, Ear & Dental
  else if (text.includes('eye') || text.includes('ear') || text.includes('tooth') || text.includes('teeth') || text.includes('gum') || text.includes('dental')) {
    response = {
      title: '👁️ AI Advisory: Ophthalmic, Otic & Dental Relief',
      condition: 'Eye, Ear or Dental Distress',
      urgency: 'Normal to Urgent',
      color: '#3b82f6',
      firstAid: [
        'For Tooth/Gums: Warm salt water rinse (1/2 tsp salt in warm water) and cold compress on cheek.',
        'For Eyes: Flush with sterile saline/clean water; do NOT rub eyes; remove contact lenses.',
        'For Ears: Apply warm outer compress; keep ear dry and never insert cotton buds.'
      ],
      medications: ['Paracetamol 650mg for dental/ear pain. Artificial tear drops for eye irritation.'],
      warnings: ['⚠️ Visit clinic if experiencing facial swelling, vision loss, or yellow ear discharge.']
    };
  }
  // 2. Stomach & Digestive
  else if (text.includes('stomach') || text.includes('vomit') || text.includes('acidity') || text.includes('nausea') || text.includes('diarrhea') || text.includes('constipation') || text.includes('food poison')) {
    response = {
      title: '🤢 AI Advisory: Gastrointestinal & Stomach Relief',
      condition: 'Gastritis / Food Poisoning / Diarrhea / Acidity',
      urgency: 'Urgent',
      color: '#f97316',
      firstAid: [
        'Sip ORS electrolyte solution slowly to prevent dehydration.',
        'Follow BRAT diet (Bananas, Rice, Applesauce, Toast). Avoid oily or dairy foods.',
        'Apply warm compress to abdomen to relieve cramping muscles.'
      ],
      medications: ['Antacid gel (Digene/Gelusil) for acidity; ORS packets; Dicyclomine for severe cramps.'],
      warnings: ['⚠️ Seek urgent medical care if unable to retain liquids for > 8h or if right-lower abdominal pain is severe.']
    };
  }
  // 3. Injuries & Physical
  else if (text.includes('cut') || text.includes('wound') || text.includes('burn') || text.includes('sprain') || text.includes('fracture') || text.includes('injury') || text.includes('bruise') || text.includes('muscle pain')) {
    response = {
      title: '🩹 AI Advisory: First-Aid & Trauma Protocol',
      condition: 'Physical Trauma / Sprain / Wound / Burn',
      urgency: text.includes('fracture') || text.includes('deep cut') ? 'Critical' : 'Normal',
      color: '#ef4444',
      firstAid: [
        'For Cuts/Bleeding: Press sterile gauze firmly for 5 mins; apply Betadine and bandage.',
        'For Sprains: Follow R.I.C.E. (Rest, Ice 15 mins, Crepe Compression, Elevation).',
        'For Burns: Hold under cool running tap water for 15 minutes. (No ice or toothpaste).'
      ],
      medications: ['Tetanus Toxoid shot within 24h for dirty wounds. Paracetamol 650mg for pain.'],
      warnings: ['⚠️ Visit Medical Room: Pharmacy Block Ground Floor | In case of emergency: E22 Room.']
    };
  }
  // 1. General Health & Others
  else if (text.includes('fever') || text.includes('cold') || text.includes('cough') || text.includes('throat') || text.includes('headache') || text.includes('dizzy') || text.includes('fatigue') || text.includes('body pain')) {
    response = {
      title: '🌡️ AI Advisory: General Health Care Protocol',
      condition: 'Fever / Cold / Cough / Headache / Body Pain',
      urgency: 'Normal to Urgent',
      color: '#10b981',
      firstAid: [
        'Rest in a well-ventilated room and drink 2–3 liters of warm water and electrolyte fluids.',
        'Warm salt water gargles for throat; steam inhalation for nasal congestion.',
        'Tepid cloth sponging on forehead and neck if body temperature is high.'
      ],
      medications: ['Paracetamol 650mg after food if temperature > 100°F. Cetirizine 10mg for cold/sneezing.'],
      warnings: ['⚠️ If fever exceeds 102.5°F or lasts > 48h, visit Pharmacy Block Ground Floor / E22 Room immediately.']
    };
  }

  res.json({ success: true, diagnosis: response });
});

// ============================================================================
// 4. ADMIN MEDICAL CONTROLS, REGISTERED USERS & LIVE MULTI-DEVICE ACTIVITY
// ============================================================================

const VALID_ADMIN_KEYS = ['adminsecret', 'admin123', 'campuscare2026', 'admin@1234', 'admin'];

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

// Get Open Emergencies for Admin
app.get('/api/admin/emergency', (req, res) => {
  const token = req.headers['authorization'];
  if (token !== `Bearer adminsecret`) {
    return res.status(403).json({ error: 'Forbidden: Admin access only.' });
  }
  
  const sql = `
    SELECT * FROM complaints 
    WHERE (emergency = 1 OR priority = 'Critical')
      AND timestamp >= datetime('now', '-24 hours')
    ORDER BY timestamp DESC
  `;
  db.all(sql, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, emergencies: rows });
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
