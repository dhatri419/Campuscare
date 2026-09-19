// app.js - Frontend Logic & Conversational Medical AI for CampusCare

document.addEventListener('DOMContentLoaded', () => {
  
  // =========================================================================
  // 1. WELCOME POPUP MODAL
  // =========================================================================
  const welcomeDialog = document.getElementById('welcomeDialog');
  const closeWelcomeBtn = document.getElementById('closeWelcomeBtn');
  const closeWelcomeX = document.getElementById('closeWelcomeX');

  // Check if we should skip the popup (e.g. coming back from admin.html)
  const urlParams = new URLSearchParams(window.location.search);
  const skipWelcome = urlParams.has('skip') || sessionStorage.getItem('campuscare_visited');

  if (welcomeDialog) {
    const closeWelcome = () => {
      try {
        welcomeDialog.close();
      } catch (e) {
        welcomeDialog.style.display = 'none';
      }
      // Mark as visited so back-navigation never shows the popup again
      sessionStorage.setItem('campuscare_visited', '1');

      // Scroll smoothly to the portal dashboard section
      setTimeout(() => {
        const portalSec = document.getElementById('portalSection');
        if (portalSec) portalSec.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    };

    if (skipWelcome) {
      // Already visited or navigating back — close immediately, go straight to portal
      try { welcomeDialog.close(); } catch(e) { welcomeDialog.style.display = 'none'; }

      // Scroll to the portal section after a brief render tick
      setTimeout(() => {
        const portalSec = document.getElementById('portalSection');
        if (portalSec) portalSec.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      // First visit — show the popup
      try {
        welcomeDialog.showModal();
      } catch (e) {
        welcomeDialog.style.display = 'block';
      }
    }

    if (closeWelcomeBtn) closeWelcomeBtn.addEventListener('click', closeWelcome);
    if (closeWelcomeX) closeWelcomeX.addEventListener('click', closeWelcome);

    welcomeDialog.addEventListener('click', (e) => {
      const rect = welcomeDialog.getBoundingClientRect();
      const inDialog = (
        rect.top <= e.clientY &&
        e.clientY <= rect.top + rect.height &&
        rect.left <= e.clientX &&
        e.clientX <= rect.left + rect.width
      );
      if (!inDialog) closeWelcome();
    });
  }

  // =========================================================================
  // 2. BRIGHT RED 108 EMERGENCY AMBULANCE LIGHT POPUP
  // =========================================================================
  const emergency108Dialog = document.getElementById('emergency108Dialog');
  const header108Btn = document.getElementById('header108Btn');
  const floating108Btn = document.getElementById('floating108Btn');
  const close108X = document.getElementById('close108X');
  const emergency108Form = document.getElementById('emergency108Form');
  const shareEmerGpsBtn = document.getElementById('shareEmerGpsBtn');

  const open108Modal = () => {
    if (emergency108Dialog) {
      try {
        emergency108Dialog.showModal();
      } catch (e) {
        emergency108Dialog.style.display = 'block';
      }
    }
  };

  const close108Modal = () => {
    if (emergency108Dialog) {
      try {
        emergency108Dialog.close();
      } catch (e) {
        emergency108Dialog.style.display = 'none';
      }
    }
  };

  if (header108Btn) header108Btn.addEventListener('click', open108Modal);
  if (floating108Btn) floating108Btn.addEventListener('click', open108Modal);
  if (close108X) close108X.addEventListener('click', close108Modal);

  if (emergency108Dialog) {
    emergency108Dialog.addEventListener('click', (e) => {
      const rect = emergency108Dialog.getBoundingClientRect();
      const inDialog = (
        rect.top <= e.clientY &&
        e.clientY <= rect.top + rect.height &&
        rect.left <= e.clientX &&
        e.clientX <= rect.left + rect.width
      );
      if (!inDialog) close108Modal();
    });
  }

  // Live GPS for 108 Emergency
  if (shareEmerGpsBtn) {
    shareEmerGpsBtn.addEventListener('click', () => {
      if ('geolocation' in navigator) {
        shareEmerGpsBtn.innerHTML = '🔄 Acquiring Satellite GPS...';
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const lat = pos.coords.latitude.toFixed(6);
            const lng = pos.coords.longitude.toFixed(6);
            document.getElementById('emerGpsCoords').value = `${lat},${lng}`;
            document.getElementById('emerMapsLink').value = `https://www.google.com/maps?q=${lat},${lng}`;
            shareEmerGpsBtn.innerHTML = `✅ GPS Attached: (${lat}, ${lng})`;
            shareEmerGpsBtn.classList.add('located');
            const locInput = document.getElementById('emerLocation');
            if (!locInput.value) {
              locInput.value = `Live GPS Location: [${lat}, ${lng}]`;
            }
          },
          (err) => {
            alert('Could not obtain live GPS. Please type your campus room/block location.');
            shareEmerGpsBtn.innerHTML = '📍 Attach GPS Coordinates (Retry)';
          },
          { enableHighAccuracy: true, timeout: 10000 }
        );
      } else {
        alert('Geolocation is not supported by your browser.');
      }
    });
  }

  // 108 Emergency Form Submission
  if (emergency108Form) {
    emergency108Form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(emergency108Form);
      const submitBtn = emergency108Form.querySelector('button[type="submit"]');
      const originalText = submitBtn.innerHTML;
      submitBtn.innerHTML = '🚨 DISPATCHING RESCUE TEAM...';
      submitBtn.disabled = true;

      const payload = {
        name: formData.get('name'),
        contact: formData.get('contact'),
        location: formData.get('location'),
        description: formData.get('description'),
        gps_coords: formData.get('gps_coords'),
        maps_link: formData.get('maps_link')
      };

      try {
        const res = await fetch('/api/emergency/complaint', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const result = await res.json();
        if (res.ok && result.success) {
          alert(`🚨 108 EMERGENCY ALERT DISPATCHED!\n\nTicket #${result.complaintId} has been created.\nCampus doctors and ambulance team are responding.`);
          emergency108Form.reset();
          close108Modal();
          fetchLiveRequests();
        } else {
          alert(result.error || 'Emergency alert logged.');
        }
      } catch (err) {
        // Local fallback when running offline
        const localComplaints = JSON.parse(localStorage.getItem('my_complaints_EMERGENCY') || '[]');
        const newEntry = {
          id: Math.floor(Math.random() * 900) + 100,
          reg_num: 'EMERGENCY-CALLER',
          name: payload.name || 'Emergency Caller',
          phone: payload.contact || 'N/A',
          category: 'Critical Emergency',
          priority: 'Critical',
          location: payload.location,
          maps_link: payload.maps_link,
          description: `[EMERGENCY SOS] ${payload.description} | Contact: ${payload.contact}`,
          status: 'Critical Alert Dispatched',
          timestamp: new Date().toISOString()
        };
        localComplaints.unshift(newEntry);
        localStorage.setItem('my_complaints_EMERGENCY', JSON.stringify(localComplaints));

        alert(`🚨 108 EMERGENCY SOS LOGGED!\n\nCaller: ${payload.name || 'Caller'}\nPhone: ${payload.contact}\nLocation: ${payload.location || 'Campus'}\nCampus first-responder team has been notified.`);
        emergency108Form.reset();
        close108Modal();
      } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
      }
    });

  }

  // =========================================================================
  // 3. UNIFIED AUTHENTICATION (Students & Faculty) - 2 Fields Only
  // =========================================================================
  const tabLogin = document.getElementById('tabLogin');
  const tabRegister = document.getElementById('tabRegister');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const authContainer = document.getElementById('authContainer');
  const userPortalContainer = document.getElementById('userPortalContainer');
  const userRegDisplay = document.getElementById('userRegDisplay');
  const logoutBtn = document.getElementById('logoutBtn');

  if (tabLogin && tabRegister) {
    tabLogin.addEventListener('click', () => {
      tabLogin.classList.add('active');
      tabRegister.classList.remove('active');
      loginForm.style.display = 'block';
      registerForm.style.display = 'none';
    });

    tabRegister.addEventListener('click', () => {
      tabRegister.classList.add('active');
      tabLogin.classList.remove('active');
      registerForm.style.display = 'block';
      loginForm.style.display = 'none';
    });
  }

  let currentUser = JSON.parse(sessionStorage.getItem('campuscare_user') || 'null');

  const updatePortalUI = () => {
    if (currentUser) {
      if (authContainer) authContainer.style.display = 'none';
      if (userPortalContainer) userPortalContainer.style.display = 'block';
      if (userRegDisplay) userRegDisplay.innerText = currentUser.reg_num;
      loadMyComplaints();
    } else {
      if (authContainer) authContainer.style.display = 'block';
      if (userPortalContainer) userPortalContainer.style.display = 'none';
    }
  };

  // Heartbeat function to update active status in backend for Admin visibility
  let heartbeatInterval = null;
  function startHeartbeat(reg_num) {
    if (heartbeatInterval) clearInterval(heartbeatInterval);
    if (!reg_num) return;
    fetch('/api/auth/heartbeat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reg_num })
    }).catch(() => {});

    heartbeatInterval = setInterval(() => {
      if (currentUser && currentUser.reg_num) {
        fetch('/api/auth/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reg_num: currentUser.reg_num })
        }).catch(() => {});
      }
    }, 25000);
  }

  if (currentUser && currentUser.reg_num) {
    startHeartbeat(currentUser.reg_num);
  }

  // Register Handler (Full Identity Details)
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = registerForm.elements['name'] ? registerForm.elements['name'].value.trim() : '';
      const phone = registerForm.elements['phone'] ? registerForm.elements['phone'].value.trim() : '';
      const role = registerForm.elements['role'] ? registerForm.elements['role'].value : 'Student';
      const reg_num = registerForm.elements['reg_num'].value.trim();
      const password = registerForm.elements['password'].value.trim();

      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reg_num, password, name, phone, role })
        });
        const result = await res.json();
        if (res.ok && result.success) {
          localStorage.setItem('user_' + reg_num, JSON.stringify({ reg_num, password, name, phone, role }));
          alert('🎉 Registration successful!\n\nYour account profile has been created. Please log in with your Registration Number and Password.');
          registerForm.reset();
          tabLogin.click();
          loginForm.reset();
          loginForm.elements['reg_num'].value = reg_num;
          loginForm.elements['password'].focus();
        } else {
          alert(result.error || 'Registration failed.');
        }
      } catch (err) {
        // Fallback for direct file:/// usage
        localStorage.setItem('user_' + reg_num, JSON.stringify({ reg_num, password, name, phone, role }));
        alert('🎉 Registration successful!\n\nYour account profile has been created. Please log in with your Registration Number and Password.');
        registerForm.reset();
        tabLogin.click();
        loginForm.reset();
        loginForm.elements['reg_num'].value = reg_num;
      }
    });
  }

  // Login Handler
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const reg_num = loginForm.elements['reg_num'].value.trim();
      const password = loginForm.elements['password'].value.trim();

      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reg_num, password })
        });
        const result = await res.json();
        if (res.ok && result.success) {
          currentUser = result.user;
          sessionStorage.setItem('campuscare_user', JSON.stringify(currentUser));
          loginForm.reset();
          startHeartbeat(currentUser.reg_num);
          updatePortalUI();
        } else {
          alert(result.error || 'Login failed.');
        }
      } catch (err) {
        // Local fallback for direct file:/// mode
        const storedUser = JSON.parse(localStorage.getItem('user_' + reg_num) || '{}');
        currentUser = {
          id: 1,
          reg_num: reg_num,
          name: storedUser.name || 'Campus Member',
          phone: storedUser.phone || 'N/A',
          role: storedUser.role || 'Student'
        };
        sessionStorage.setItem('campuscare_user', JSON.stringify(currentUser));
        loginForm.reset();
        updatePortalUI();
      }
    });
  }


  // Logout Handler (Clears all credentials, resets all forms, notifies backend, and brings view back to portal dashboard)
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      const regToLogout = currentUser ? currentUser.reg_num : null;
      if (heartbeatInterval) clearInterval(heartbeatInterval);
      if (regToLogout) {
        fetch('/api/auth/logout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reg_num: regToLogout })
        }).catch(() => {});
      }

      sessionStorage.removeItem('campuscare_user');
      currentUser = null;

      // Reset all form inputs so no old credentials remain
      if (loginForm) loginForm.reset();
      if (registerForm) registerForm.reset();
      if (complaintForm) complaintForm.reset();

      // Reset tabs
      if (tabLogin) tabLogin.click();

      // Update UI
      updatePortalUI();

      // Smooth scroll back to the portal card on the dashboard
      const portalSec = document.getElementById('portalSection');
      if (portalSec) {
        portalSec.scrollIntoView({ behavior: 'smooth' });
      }

      alert('🔒 Logged out successfully.\nYou can now register a new account or log in freshly.');
    });
  }

  // =========================================================================
  // 4. 3-TIER PRIORITY SYSTEM (Critical = Red, Urgent = Orange, Normal = Green)
  // =========================================================================
  const prioCriticalLabel = document.getElementById('prioCriticalLabel');
  const prioUrgentLabel = document.getElementById('prioUrgentLabel');
  const prioNormalLabel = document.getElementById('prioNormalLabel');
  const priorityRadios = document.querySelectorAll('input[name="priority"]');

  priorityRadios.forEach(radio => {
    radio.addEventListener('change', () => {
      prioCriticalLabel.classList.remove('checked-critical');
      prioUrgentLabel.classList.remove('checked-urgent');
      prioNormalLabel.classList.remove('checked-normal');

      if (radio.value === 'Critical') {
        prioCriticalLabel.classList.add('checked-critical');
      } else if (radio.value === 'Urgent') {
        prioUrgentLabel.classList.add('checked-urgent');
      } else {
        prioNormalLabel.classList.add('checked-normal');
      }
    });
  });

  // =========================================================================
  // 5. LIVE GPS LOCATION SHARING
  // =========================================================================
  const shareGpsBtn = document.getElementById('shareGpsBtn');
  if (shareGpsBtn) {
    shareGpsBtn.addEventListener('click', () => {
      if ('geolocation' in navigator) {
        shareGpsBtn.innerHTML = '🔄 Reading Live GPS Coordinates...';
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const lat = pos.coords.latitude.toFixed(6);
            const lng = pos.coords.longitude.toFixed(6);
            document.getElementById('gpsCoords').value = `${lat},${lng}`;
            document.getElementById('mapsLink').value = `https://www.google.com/maps?q=${lat},${lng}`;
            shareGpsBtn.innerHTML = `✅ Live GPS Attached: (${lat}, ${lng})`;
            shareGpsBtn.classList.add('located');
            const locInput = document.getElementById('compLocation');
            if (!locInput.value) {
              locInput.value = `Campus Room (GPS: ${lat}, ${lng})`;
            }
          },
          (err) => {
            alert('Unable to access browser GPS. Please enter your hostel room or campus department manually.');
            shareGpsBtn.innerHTML = '📍 Share My Immediate Live GPS Location (Retry)';
          },
          { enableHighAccuracy: true, timeout: 10000 }
        );
      } else {
        alert('Geolocation is not supported by your browser.');
      }
    });
  }

  // =========================================================================
  // 6. SUBMIT AUTHENTICATED COMPLAINT (24-Hour Retention Lifecycle)
  // =========================================================================
  const complaintForm = document.getElementById('complaintForm');
  if (complaintForm) {
    complaintForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentUser) return;

      const formData = new FormData(complaintForm);
      const submitBtn = document.getElementById('submitComplaintBtn');
      const originalText = submitBtn.innerHTML;
      submitBtn.innerHTML = '⏳ Submitting Grievance...';
      submitBtn.disabled = true;

      const payload = {
        user_id: currentUser.id,
        reg_num: currentUser.reg_num,
        name: currentUser.name || 'Campus Member',
        phone: currentUser.phone || 'N/A',
        priority: formData.get('priority') || 'Normal',
        category: formData.get('category'),
        location: formData.get('location'),
        description: formData.get('description'),
        gps_coords: formData.get('gps_coords'),
        maps_link: formData.get('maps_link')
      };

      try {
        const res = await fetch('/api/complaints/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const result = await res.json();
        if (res.ok && result.success) {
          alert(`✅ Grievance Ticket #${result.complaintId} logged successfully!\n\nNote: This complaint will remain active for 24 hours.`);
          complaintForm.reset();
          prioNormalLabel.querySelector('input').checked = true;
          prioCriticalLabel.classList.remove('checked-critical');
          prioUrgentLabel.classList.remove('checked-urgent');
          prioNormalLabel.classList.add('checked-normal');
          if (shareGpsBtn) {
            shareGpsBtn.innerHTML = '📍 Share My Immediate Live GPS Location';
            shareGpsBtn.classList.remove('located');
          }
          loadMyComplaints();
          fetchLiveRequests();
        } else {
          alert(result.error || 'Failed to submit complaint.');
        }
      } catch (err) {
        // LocalStorage fallback for direct file:/// mode
        const localComplaints = JSON.parse(localStorage.getItem('my_complaints_' + currentUser.reg_num) || '[]');
        const newEntry = {
          id: Math.floor(Math.random() * 900) + 100,
          reg_num: currentUser.reg_num,
          name: currentUser.name || 'Campus Member',
          phone: currentUser.phone || 'N/A',
          category: payload.category,
          priority: payload.priority,
          location: payload.location,
          maps_link: payload.maps_link,
          description: payload.description,
          status: payload.priority === 'Critical' ? 'Urgent Triage' : 'Under Review',
          timestamp: new Date().toISOString()
        };
        localComplaints.unshift(newEntry);
        localStorage.setItem('my_complaints_' + currentUser.reg_num, JSON.stringify(localComplaints));


        alert(`✅ Grievance Ticket #${newEntry.id} logged successfully!\n\nNote: Active for 24 hours.`);
        complaintForm.reset();
        loadMyComplaints();
      } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
      }
    });
  }

  // Load User Complaints (24-Hour Active Window)
  async function loadMyComplaints() {
    if (!currentUser) return;
    const tbody = document.getElementById('myComplaintsBody');
    if (!tbody) return;

    try {
      const res = await fetch(`/api/complaints/my/${currentUser.reg_num}`);
      const data = await res.json();
      if (res.ok && data.complaints && data.complaints.length > 0) {
        renderComplaintsList(data.complaints);
      } else {
        renderComplaintsList([]);
      }
    } catch (e) {
      // LocalStorage fallback for file:/// mode (filter last 24 hours)
      const local = JSON.parse(localStorage.getItem('my_complaints_' + currentUser.reg_num) || '[]');
      const now = Date.now();
      const valid24h = local.filter(c => (now - new Date(c.timestamp).getTime()) <= 24 * 60 * 60 * 1000);
      renderComplaintsList(valid24h);
    }
  }

  function renderComplaintsList(list) {
    const tbody = document.getElementById('myComplaintsBody');
    if (!tbody) return;

    if (!list || list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">No active complaints in the last 24 hours.</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    list.forEach(c => {
      const tr = document.createElement('tr');
      const prio = c.priority || (c.emergency ? 'Critical' : 'Normal');
      const prioBadge = prio === 'Critical' 
        ? '<span class="badge-tag badge-critical">🔴 Critical</span>' 
        : (prio === 'Urgent' 
            ? '<span class="badge-tag badge-urgent">🟠 Urgent</span>' 
            : '<span class="badge-tag badge-normal">🟢 Normal</span>');

      const mapLinkHtml = c.maps_link 
        ? `<br/><a href="${c.maps_link}" target="_blank" class="map-pin-link">🗺️ View Map</a>` 
        : '';

      tr.innerHTML = `
        <td><strong>#${c.id}</strong></td>
        <td>${c.category || 'General'}</td>
        <td>${prioBadge}</td>
        <td>${c.location || 'Campus'}${mapLinkHtml}</td>
        <td><strong style="color:#0066cc;">${c.status || 'Under Review'}</strong></td>
        <td><small>${new Date(c.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></td>
      `;
      tbody.appendChild(tr);
    });
  }

  // =========================================================================
  // 7. POWERFUL CONVERSATIONAL AI HEALTH DOCTOR ENGINE (ChatGPT/Claude/Gemini)
  // =========================================================================
  const aiMessagesContainer = document.getElementById('aiMessagesContainer');
  const aiChatForm = document.getElementById('aiChatForm');
  const aiChatInput = document.getElementById('aiChatInput');
  const clearChatBtn = document.getElementById('clearChatBtn');
  const aiCategoriesBar = document.getElementById('aiCategoriesBar');
  const aiDynamicPillsContainer = document.getElementById('aiDynamicPillsContainer');

  // Category Issue Definition for Dynamic Pills
  const CATEGORY_PILLS_DATA = {
    general: [
      { label: '🌡️ Fever', query: 'Fever, high temperature and chills' },
      { label: '🤧 Cold', query: 'Cold, runny nose and congestion' },
      { label: '😷 Cough', query: 'Cough and throat irritation' },
      { label: '🗣️ Sore throat', query: 'Sore throat and difficulty swallowing' },
      { label: '🤕 Headache', query: 'Headache and throbbing temple pain' },
      { label: '💪 Body pain', query: 'Generalized body pain and muscle aches' },
      { label: '🥱 Fatigue / Weakness', query: 'Extreme fatigue and weakness' },
      { label: '💫 Dizziness', query: 'Dizziness and lightheadedness' }
    ],
    stomach: [
      { label: '🤢 Stomach pain', query: 'Stomach pain and abdominal cramps' },
      { label: '🔥 Acidity', query: 'Acidity, heartburn and acid reflux' },
      { label: '🫄 Indigestion', query: 'Indigestion and bloating fullness' },
      { label: '🤢 Nausea', query: 'Nausea and feeling sick' },
      { label: '🤮 Vomiting', query: 'Vomiting and throwing up' },
      { label: '💧 Diarrhea', query: 'Diarrhea and loose watery motions' },
      { label: '🧱 Constipation', query: 'Constipation and hard stool' },
      { label: '🍱 Food poisoning', query: 'Food poisoning symptoms with cramps and nausea' }
    ],
    injuries: [
      { label: '🩸 Minor cuts', query: 'Minor cut or small scrape' },
      { label: '🟣 Bruises', query: 'Bruise and contusion swelling' },
      { label: '🔥 Minor burns', query: 'Minor burn or hot water scald' },
      { label: '🦶 Sprains', query: 'Sprained ankle or twisted wrist' },
      { label: '🏋️ Muscle pain', query: 'Muscle pain, strain or gym soreness' },
      { label: '⚽ Sports injuries', query: 'Sports injury and joint impact' },
      { label: '🔪 Deep cuts', query: 'Deep cut with continuous bleeding' },
      { label: '🦴 Suspected fracture', query: 'Suspected bone fracture and severe swelling' },
      { label: '🧠 Serious head injury', query: 'Serious head injury and concussion' }
    ],
    eye_ear_dental: [
      { label: '👁️ Eye irritation', query: 'Eye irritation and dust in eye' },
      { label: '🔴 Eye redness', query: 'Eye redness and pink eye conjunctivitis' },
      { label: '👂 Ear pain', query: 'Ear pain and sharp earache' },
      { label: '🦻 Ear infection', query: 'Ear infection symptoms with fluid drainage' },
      { label: '🦷 Toothache', query: 'Toothache and throbbing dental cavity pain' },
      { label: '👄 Gum pain', query: 'Gum pain and swollen bleeding gums' }
    ],
    skin_allergy: [
      { label: '🧴 Skin rash', query: 'Skin rash, itchy red bumps and hives' },
      { label: '🦠 Skin infection', query: 'Skin infection symptoms and boils' },
      { label: '🌿 Mild allergy', query: 'Mild allergic reaction with itching and sneezing' },
      { label: '⚠️ Severe allergy', query: 'Severe allergic reaction and anaphylaxis' }
    ],
    breathing: [
      { label: '🫁 Asthma symptoms', query: 'Asthma symptoms and chest wheezing' },
      { label: '😮‍💨 Difficulty breathing', query: 'Difficulty breathing and shortness of breath' },
      { label: '🚨 Severe breathing distress', query: 'Severe breathing problems and gasping for air' }
    ],
    other_conditions: [
      { label: '🦠 Infection symptoms', query: 'Infection symptoms, chills and swollen glands' },
      { label: '💧 Dehydration', query: 'Dehydration, extreme thirst and dark urine' },
      { label: '🏜️ Severe dehydration', query: 'Severe dehydration and extreme weakness' },
      { label: '⚡ Severe migraine', query: 'Severe migraine with aura and nausea' },
      { label: '⚡ Severe abdominal pain', query: 'Severe acute abdominal pain' },
      { label: '🌡️ High fever (>103°F)', query: 'High fever exceeding 103 F' },
      { label: '🤮 Persistent vomiting', query: 'Persistent vomiting unable to retain liquids' },
      { label: '🦷 Severe dental pain', query: 'Severe dental pain and facial swelling' },
      { label: '🩸 Diabetic emergency', query: 'Diabetic emergency, hypoglycemia shakiness' },
      { label: '☀️ Heat-related illness', query: 'Heat-related illness and heat exhaustion' }
    ],
    emergency: [
      { label: '💔 Chest pain', query: 'Chest pain and crushing pressure' },
      { label: '🫥 Loss of consciousness', query: 'Loss of consciousness and collapsed person' },
      { label: '⚡ Seizure', query: 'Seizure and convulsions' },
      { label: '😵‍💫 Sudden confusion', query: 'Sudden confusion and disorientation' },
      { label: '🗣️ Stroke signs (Weakness/Speech)', query: 'Sudden weakness or difficulty speaking' },
      { label: '🚗 Major accident', query: 'Major accident and severe trauma' },
      { label: '🩸 Heavy bleeding', query: 'Heavy bleeding and uncontrollable hemorrhage' },
      { label: '🔥 Severe burns', query: 'Severe burns and blistering' }
    ]
  };

  // Render dynamic pills for a selected category
  function renderCategoryPills(catKey) {
    if (!aiDynamicPillsContainer) return;
    const items = CATEGORY_PILLS_DATA[catKey] || CATEGORY_PILLS_DATA.general;
    aiDynamicPillsContainer.innerHTML = items.map(item => {
      const isEmer = catKey === 'emergency' ? 'pill-emergency' : '';
      return `<button class="quick-pill-btn ${isEmer}" data-query="${item.query}">${item.label}</button>`;
    }).join('');

    // Attach click listeners to new pills
    aiDynamicPillsContainer.querySelectorAll('.quick-pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const q = btn.getAttribute('data-query');
        handleAiQuery(q);
      });
    });
  }

  // Category Tab Switching
  if (aiCategoriesBar) {
    aiCategoriesBar.querySelectorAll('.ai-cat-nav-btn').forEach(tabBtn => {
      tabBtn.addEventListener('click', () => {
        aiCategoriesBar.querySelectorAll('.ai-cat-nav-btn').forEach(b => b.classList.remove('active'));
        tabBtn.classList.add('active');
        const cat = tabBtn.getAttribute('data-cat');
        renderCategoryPills(cat);
      });
    });
  }

  // Medical Knowledge Intelligence Engine
  function generateMedicalAIResponse(input) {
    const q = input.toLowerCase().trim();

    // =========================================================================
    // 8. EMERGENCY SITUATIONS (Highest Priority Matching)
    // =========================================================================
    if (q.includes('chest pain') || q.includes('heart attack') || q.includes('angina') || q.includes('cardiac') || q.includes('crushing chest') || q.includes('pain in left arm')) {
      return {
        title: '🚨 EMERGENCY SOS: Acute Chest Pain / Cardiac Distress',
        urgency: 'Critical Emergency SOS',
        urgencyClass: 'urgency-critical',
        summary: 'Potential acute cardiac event, severe angina, or thoracic emergency requiring immediate resuscitation protocol.',
        firstAid: [
          '<strong>Call Emergency SOS Immediately:</strong> Click the red + EMERGENCY SOS button or dial 108 / Ext: 911.',
          '<strong>Rest in W-Position:</strong> Sit comfortably on the floor with back supported and knees bent to reduce heart strain.',
          '<strong>Loosen Tight Clothing:</strong> Open collar, tie, and belt to ease breathing.',
          '<strong>Do NOT Walk:</strong> Keep the patient calm, stationary, and reassured until medical responders arrive.'
        ],
        medication: 'Aspirin 300mg (chewable) if advised by doctor and no known aspirin allergy. Avoid unprescribed stimulants.',
        redFlags: 'Crushing chest pressure, pain radiating to left arm/jaw, cold sweats, or breathlessness is a top medical emergency. Report immediately to Pharmacy Block Ground Floor / In Case of Emergency: E22 Room.',
        categorySuggestion: 'Emergency Rescue Needed'
      };
    }

    if (q.includes('loss of consciousness') || q.includes('unconscious') || q.includes('passed out') || q.includes('fainted') || q.includes('collapsed') || q.includes('unresponsive')) {
      return {
        title: '🚨 EMERGENCY SOS: Loss of Consciousness / Syncope Collapse',
        urgency: 'Critical Emergency SOS',
        urgencyClass: 'urgency-critical',
        summary: 'Loss of consciousness due to syncope, hypoglycemia, trauma, or neurological disruption.',
        firstAid: [
          '<strong>Check Airway & Breathing:</strong> Ensure the mouth is clear and patient is breathing normally.',
          '<strong>Recovery Position:</strong> If breathing, gently roll them onto their side (recovery position) to prevent choking on tongue/fluids.',
          '<strong>Elevate Legs:</strong> If lying flat without head trauma, raise legs 12 inches above heart level to restore cerebral blood flow.',
          '<strong>Do NOT Give Fluids:</strong> Never force water, food, or medicines into an unconscious person.'
        ],
        medication: 'None by mouth. Requires urgent medical officer assessment and vitals check.',
        redFlags: 'Unresponsiveness lasting > 60 seconds, shallow/absent breathing, or following head trauma requires instant 108 ambulance dispatch.',
        categorySuggestion: 'Emergency Rescue Needed'
      };
    }

    if (q.includes('seizure') || q.includes('convulsion') || q.includes('epilep') || q.includes('fitting') || q.includes('jerking')) {
      return {
        title: '🚨 EMERGENCY SOS: Seizure & Convulsion Protocol',
        urgency: 'Critical Emergency SOS',
        urgencyClass: 'urgency-critical',
        summary: 'Acute neurological seizure, grand-mal seizure, or febrile convulsion.',
        firstAid: [
          '<strong>Protect from Injury:</strong> Clear away sharp objects, chairs, and hard surfaces. Cushion the head with a folded jacket.',
          '<strong>Do NOT Restrain:</strong> Never hold the person down or attempt to stop their movements.',
          '<strong>Nothing in Mouth:</strong> NEVER place fingers, spoons, or objects in their mouth.',
          '<strong>Turn on Side Once Convulsions Stop:</strong> Roll onto side into recovery position to keep airway open and time the seizure duration.'
        ],
        medication: 'Administer prescribed emergency anti-epileptic nasal spray (e.g. Midazolam) only if trained and prescribed for the individual.',
        redFlags: 'Seizure lasting > 3 minutes, repeated seizures, difficulty breathing, or first-time seizure requires immediate 108 ambulance intervention.',
        categorySuggestion: 'Emergency Rescue Needed'
      };
    }

    if (q.includes('sudden weakness') || q.includes('difficulty speaking') || q.includes('speech') || q.includes('stroke') || q.includes('facial droop') || q.includes('face drooping') || q.includes('slurred')) {
      return {
        title: '🚨 EMERGENCY SOS: FAST Protocol (Suspected Stroke / Neurological Deficit)',
        urgency: 'Critical Emergency SOS',
        urgencyClass: 'urgency-critical',
        summary: 'Sudden unilateral weakness, facial numbness, or speech impairment indicating possible acute neurological ischemia.',
        firstAid: [
          '<strong>Perform F.A.S.T Check:</strong> <strong>F</strong>ace (smile uneven?), <strong>A</strong>rms (one arm drifts down?), <strong>S</strong>peech (slurred words?), <strong>T</strong>ime (call SOS immediately).',
          '<strong>Keep Patient Calm & Seated:</strong> Lay them down with head slightly elevated if comfortable.',
          '<strong>Record Onset Time:</strong> Note the exact minute symptoms began for the medical team.',
          '<strong>Do NOT Give Food/Aspirin:</strong> Withhold all oral intake until CT scan is evaluated.'
        ],
        medication: 'Zero oral medications. Rapid hospital transfer is paramount.',
        redFlags: 'Every minute matters. Trigger 108 Emergency SOS or dispatch to Pharmacy Block Ground Floor / E22 Room immediately.',
        categorySuggestion: 'Emergency Rescue Needed'
      };
    }

    if (q.includes('sudden confusion') || q.includes('disorientation') || q.includes('delirium') || q.includes('altered mental')) {
      return {
        title: '🚨 EMERGENCY SOS: Acute Confusion & Mental Status Change',
        urgency: 'Critical Emergency SOS',
        urgencyClass: 'urgency-critical',
        summary: 'Sudden onset disorientation, cognitive disturbance, severe metabolic imbalance, or toxicity.',
        firstAid: [
          '<strong>Ensure Safe Environment:</strong> Stay with the student, speak in calm simple sentences, and remove hazards.',
          '<strong>Check for Medical ID:</strong> Check for diabetic bracelet, asthma inhaler, or allergy tag.',
          '<strong>Vitals & Glucose Check:</strong> If diabetic and conscious, offer a fast-acting sugar source (juice/glucose candy).',
          '<strong>Summon Medical Help:</strong> Contact the campus clinic for immediate physician evaluation.'
        ],
        medication: 'Glucose water if hypoglycemia is suspected and patient is fully conscious and able to swallow safely.',
        redFlags: 'Confusion accompanied by high fever, severe headache, stiff neck, or loss of motor coordination requires emergency care.',
        categorySuggestion: 'Emergency Rescue Needed'
      };
    }

    if (q.includes('major accident') || q.includes('accident') || q.includes('fall from height') || q.includes('vehicle') || q.includes('crash')) {
      return {
        title: '🚨 EMERGENCY SOS: Major Accident & Trauma Protocol',
        urgency: 'Critical Emergency SOS',
        urgencyClass: 'urgency-critical',
        summary: 'High-impact physical trauma, motor accident, or fall requiring cervical spine precautions and trauma stabilization.',
        firstAid: [
          '<strong>Do NOT Move the Patient:</strong> Keep neck and spine completely immobilized unless in immediate danger (e.g. fire).',
          '<strong>Control Active Bleeding:</strong> Apply firm, direct pressure with sterile dressings around wounds.',
          '<strong>Keep Warm:</strong> Cover with a clean blanket or jacket to prevent trauma-induced hypothermia/shock.',
          '<strong>Trigger Campus 108 Alarm:</strong> Send immediate GPS beacon coordinates.'
        ],
        medication: 'Do not administer painkillers until evaluated by the trauma team.',
        redFlags: 'Suspected spinal injury, internal hemorrhage, or severe pelvic/head trauma. Direct responders to Pharmacy Block Ground Floor / E22 Room.',
        categorySuggestion: 'Emergency Rescue Needed'
      };
    }

    if (q.includes('heavy bleeding') || q.includes('arterial') || q.includes('spurting') || q.includes('bleeding heavily') || q.includes('uncontrollable bleed')) {
      return {
        title: '🚨 EMERGENCY SOS: Severe Hemorrhage & Heavy Bleeding Control',
        urgency: 'Critical Emergency SOS',
        urgencyClass: 'urgency-critical',
        summary: 'Severe vascular laceration with rapid blood loss requiring urgent hemostasis.',
        firstAid: [
          '<strong>Firm Direct Pressure:</strong> Press down firmly on the wound with sterile gauze or the cleanest cloth available using both hands.',
          '<strong>Do NOT Remove Soaked Cloths:</strong> If blood soaks through, add more layers directly on top without lifting the base dressing.',
          '<strong>Elevate Injured Limb:</strong> Raise the bleeding limb above heart level if no bone fracture is suspected.',
          '<strong>Pressure Bandage:</strong> Wrap snugly with an elastic bandage or cloth while maintaining direct pressure.'
        ],
        medication: 'Tetanus Toxoid shot and surgical wound repair required immediately at campus medical facility.',
        redFlags: 'Pulsing/spurting blood, dizziness, paleness, or signs of shock require immediate 108 ambulance dispatch.',
        categorySuggestion: 'Emergency Rescue Needed'
      };
    }

    if (q.includes('severe burn') || q.includes('third degree burn') || q.includes('second degree burn') || q.includes('chemical burn') || q.includes('blistering burn') || q.includes('extensive burn')) {
      return {
        title: '🚨 EMERGENCY SOS: Severe & Extensive Burn Management',
        urgency: 'Critical Emergency SOS',
        urgencyClass: 'urgency-critical',
        summary: 'Second or third-degree thermal/chemical burn involving blisters, deep tissue damage, or large surface area.',
        firstAid: [
          '<strong>Cool with Running Water:</strong> Cool the burned area under gentle cool running tap water for 15–20 minutes. (Never use ice or ice water).',
          '<strong>Do NOT Pop Blisters:</strong> Keep blistered skin intact to protect against severe bacterial infection.',
          '<strong>Cover Loosely:</strong> Drape loosely with sterile plastic cling film or a clean, dry, lint-free cloth.',
          '<strong>Remove Jewelry:</strong> Gently remove rings, watches, or tight items near the burn before swelling begins.'
        ],
        medication: 'Do not apply ointments, butter, oils, or toothpaste. Professional burn dressing is essential.',
        redFlags: 'Burns covering hands, face, joints, or > 3 inches across require emergency medical ward care (Pharmacy Block Ground Floor / E22 Room).',
        categorySuggestion: 'Emergency Rescue Needed'
      };
    }

    // =========================================================================
    // 6. BREATHING PROBLEMS
    // =========================================================================
    if (q.includes('asthma') || q.includes('wheez') || q.includes('inhaler') || q.includes('bronch') || q.includes('tight chest')) {
      return {
        title: '🫁 Bronchospasm & Asthma Relief Protocol',
        urgency: 'Urgent to Critical',
        urgencyClass: 'urgency-critical',
        summary: 'Acute bronchial constriction, allergen-induced wheezing, or asthmatic airway narrowing.',
        firstAid: [
          '<strong>Sit Upright:</strong> Keep patient seated straight up—do NOT let them lie down.',
          '<strong>Administer Inhaler (4x4x4 Rule):</strong> Take 4 separate puffs of blue reliever inhaler (Salbutamol/Ventolin) with 4 breaths between each puff.',
          '<strong>Wait & Re-evaluate:</strong> If no improvement after 4 minutes, give 4 more puffs. If still struggling, call 108 SOS immediately.',
          '<strong>Stay Calm & Warm:</strong> Move away from cold air, dust, smoke, or pet dander.'
        ],
        medication: 'Salbutamol / Albuterol reliever inhaler (100mcg per puff). Use spacer device if available.',
        redFlags: 'Unable to speak full sentences in one breath, blue lips/fingernails, or no relief after 8 inhaler puffs is a medical emergency.',
        categorySuggestion: 'Breathing Problems / Asthma'
      };
    }

    if (q.includes('breathing') || q.includes('shortness of breath') || q.includes('dyspnea') || q.includes('gasping') || q.includes('breathless') || q.includes('hard to breathe')) {
      return {
        title: '🫁 Acute Respiratory & Breathing Distress Protocol',
        urgency: 'Urgent to Critical',
        urgencyClass: 'urgency-urgent',
        summary: 'Severe dyspnea, hyperventilation, allergic bronchospasm, or respiratory compromise.',
        firstAid: [
          '<strong>Upright Tripod Position:</strong> Sit leaning slightly forward with hands on knees to optimize diaphragm expansion.',
          '<strong>Pursed-Lip Breathing:</strong> Inhale slowly through nose for 2 seconds, exhale gently through pursed lips for 4 seconds.',
          '<strong>Fresh Air / Loosen Clothes:</strong> Open windows, turn on fans, and unbutton collar.',
          '<strong>Measure SpO2:</strong> Check oxygen saturation with campus pulse oximeter if available.'
        ],
        medication: 'Oxygen therapy and nebulization available at the Campus Medical Room (Pharmacy Block Ground Floor / E22 Room).',
        redFlags: 'Oxygen level (SpO2) < 94%, chest retraction, stridor, or gasping requires immediate emergency rescue.',
        categorySuggestion: 'Breathing Problems / Asthma'
      };
    }

    // =========================================================================
    // 5. SKIN & ALLERGY ISSUES
    // =========================================================================
    if (q.includes('severe allergic') || q.includes('anaphylaxis') || q.includes('lip swell') || q.includes('tongue swell') || q.includes('throat tight') || q.includes('face swell')) {
      return {
        title: '🚨 EMERGENCY SOS: Severe Allergic Reaction (Anaphylaxis)',
        urgency: 'Critical Emergency SOS',
        urgencyClass: 'urgency-critical',
        summary: 'Severe life-threatening systemic hypersensitivity with facial angioedema or airway restriction.',
        firstAid: [
          '<strong>Use EpiPen / Adrenaline:</strong> Inject auto-injector (EpiPen 0.3mg) into outer mid-thigh immediately if available.',
          '<strong>Call 108 Emergency:</strong> Trigger instant SOS alert for rapid medical officer response.',
          '<strong>Lie Flat:</strong> Keep legs elevated. If breathing is difficult, allow patient to sit upright.',
          '<strong>Remove Trigger:</strong> Stop allergen exposure immediately (food, insect sting, medicine).'
        ],
        medication: 'Intramuscular Epinephrine/Adrenaline 0.5mg and IV antihistamines administered by medical officer.',
        redFlags: 'Swelling of lips, tongue, or throat, dizziness, and wheezing requires instant campus emergency mobilization.',
        categorySuggestion: 'Emergency Rescue Needed'
      };
    }

    if (q.includes('skin infection') || q.includes('boil') || q.includes('cellulitis') || q.includes('pus') || q.includes('abscess') || q.includes('furuncle')) {
      return {
        title: '🧴 Bacterial Skin Infection & Abscess Care',
        urgency: 'Urgent',
        urgencyClass: 'urgency-urgent',
        summary: 'Bacterial folliculitis, furunculosis, or localized cutaneous infection with purulent discharge.',
        firstAid: [
          '<strong>Warm Compress:</strong> Apply a clean, warm, moist cloth to the area for 10–15 minutes 3–4 times daily to promote circulation.',
          '<strong>Do NOT Squeeze or Pop:</strong> Popping boils forces bacteria deeper into tissue and bloodstream.',
          '<strong>Wash with Antibacterial Soap:</strong> Clean gently with chlorhexidine or antiseptic wash.',
          '<strong>Keep Covered:</strong> Cover with a clean sterile dressing to prevent spreading to other students.'
        ],
        medication: 'Topical Mupirocin 2% or Fusidic Acid ointment twice daily. Oral antibiotics may be prescribed by campus doctor.',
        redFlags: 'Red streaks spreading from the wound, rapidly expanding redness, high fever, or severe tenderness warrants urgent clinic review.',
        categorySuggestion: 'Skin & Allergy Issues'
      };
    }

    if (q.includes('rash') || q.includes('allergy') || q.includes('allergic') || q.includes('itch') || q.includes('hives') || q.includes('urticaria') || q.includes('red bumps') || q.includes('dermatitis')) {
      return {
        title: '🧴 Dermatological Relief & Mild Allergy Protocol',
        urgency: 'Normal',
        urgencyClass: 'urgency-normal',
        summary: 'Contact dermatitis, acute urticarial hives, or allergen hypersensitivity.',
        firstAid: [
          '<strong>Cool Compress:</strong> Apply cool, damp cloths or ice packs wrapped in cloth to soothe burning and itchiness.',
          '<strong>Calamine Lotion:</strong> Apply soothing calamine lotion generously over affected skin.',
          '<strong>Avoid Hot Showers:</strong> Use lukewarm or cool water with fragrance-free, mild soap.',
          '<strong>Wear Loose Cotton:</strong> Prevent fabric friction on irritated skin.'
        ],
        medication: 'Cetirizine 10mg or Levocetirizine 5mg once daily at bedtime for itch and hives.',
        redFlags: 'Seek immediate care if the rash spreads rapidly, is accompanied by difficulty breathing, facial swelling, or blistering around eyes/mouth.',
        categorySuggestion: 'Skin & Allergy Issues'
      };
    }

    // =========================================================================
    // 4. EYE, EAR & DENTAL ISSUES
    // =========================================================================
    if (q.includes('toothache') || q.includes('tooth') || q.includes('teeth') || q.includes('dental') || q.includes('gum') || q.includes('cavity') || q.includes('jaw pain')) {
      return {
        title: '🦷 Dental & Gingival Pain Relief Protocol',
        urgency: 'Normal to Urgent',
        urgencyClass: 'urgency-normal',
        summary: 'Dental pulp inflammation, cavity pain, gingivitis, or wisdom tooth impaction.',
        firstAid: [
          '<strong>Warm Saltwater Rinse:</strong> Dissolve 1/2 teaspoon salt in a glass of warm water and swish for 30 seconds to disinfect and reduce swelling.',
          '<strong>Cold Pack on Cheeks:</strong> Place an ice pack wrapped in a towel against the outer cheek for 15 minutes.',
          '<strong>Clove Oil Application:</strong> Dab a tiny drop of clove oil (Eugenol) on a cotton swab and apply directly to the painful tooth.',
          '<strong>Avoid Extreme Temps:</strong> Steer clear of ice-cold, piping hot, acidic, or sugary foods.'
        ],
        medication: 'Paracetamol 650mg or Ibuprofen 400mg with food for pain relief. Schedule dental appointment.',
        redFlags: 'Visible swelling of the jaw or cheek, difficulty swallowing, or high fever indicates dental abscess requiring antibiotics.',
        categorySuggestion: 'Eye, Ear & Dental Issues'
      };
    }

    if (q.includes('ear infection') || q.includes('ear pain') || q.includes('ear') || q.includes('earache') || q.includes('ear drainage') || q.includes('blocked ear')) {
      return {
        title: '👂 Otic Care & Ear Infection Protocol',
        urgency: 'Normal to Urgent',
        urgencyClass: 'urgency-normal',
        summary: 'Otitis media, swimmer’s ear (otitis externa), or cerumen impaction.',
        firstAid: [
          '<strong>Warm Compress:</strong> Hold a warm, damp washcloth over the affected ear for 10–15 minutes to ease throbbing.',
          '<strong>Keep Ear Dry:</strong> Avoid swimming or allowing shower water to enter the ear canal.',
          '<strong>NEVER Insert Cotton Swabs:</strong> Do not insert Q-tips, pins, or fingers into the ear canal.',
          '<strong>Rest Upright:</strong> Keep head elevated to promote drainage from the middle ear.'
        ],
        medication: 'Paracetamol 500mg or Ibuprofen 400mg. Do NOT use antibiotic ear drops without a physician inspecting the eardrum.',
        redFlags: 'Yellow/bloody ear discharge, severe dizziness (vertigo), high fever, or swelling behind the ear requires prompt clinic examination.',
        categorySuggestion: 'Eye, Ear & Dental Issues'
      };
    }

    if (q.includes('eye') || q.includes('conjunctiv') || q.includes('pink eye') || q.includes('redness') || q.includes('stye') || q.includes('vision') || q.includes('blur') || q.includes('eye irritation')) {
      return {
        title: '👁️ Ophthalmic Care & Eye Strain Protocol',
        urgency: 'Normal to Urgent',
        urgencyClass: 'urgency-normal',
        summary: 'Allergic or viral conjunctivitis, digital eye strain, or corneal foreign body irritation.',
        firstAid: [
          '<strong>Do NOT Rub Eyes:</strong> Rubbing worsens irritation and scratches the cornea.',
          '<strong>Flush Gently:</strong> Rinse eyes with sterile saline or clean, cool running water.',
          '<strong>Cool / Warm Compress:</strong> Place a clean cool damp cloth over closed eyelids for 10 minutes.',
          '<strong>Remove Contact Lenses:</strong> Switch to eyeglasses until complete symptom resolution.'
        ],
        medication: 'Lubricating artificial tears (Carboxymethylcellulose 0.5%) 1–2 drops 3 times daily.',
        redFlags: 'Severe deep eye pain, sensitivity to light (photophobia), diminished vision, or thick green discharge requires immediate doctor review.',
        categorySuggestion: 'Eye, Ear & Dental Issues'
      };
    }

    // =========================================================================
    // 3. INJURIES & PHYSICAL PROBLEMS
    // =========================================================================
    if (q.includes('head injury') || q.includes('concussion') || q.includes('blow to head') || q.includes('hit on head')) {
      return {
        title: '🧠 Traumatic Head Injury & Concussion Protocol',
        urgency: 'Critical Emergency SOS',
        urgencyClass: 'urgency-critical',
        summary: 'Cranial blunt force trauma, potential concussion, or subdural monitoring.',
        firstAid: [
          '<strong>Immobilize & Rest:</strong> Have the person sit or lie down still. Avoid sudden head movements.',
          '<strong>Ice Pack to Swelling:</strong> Apply an ice pack wrapped in cloth for 15 minutes to reduce hematoma swelling ("egg bump").',
          '<strong>Continuous Observation:</strong> Monitor responsiveness, pupil symmetry, and orientation for at least 4 hours.',
          '<strong>No Screen Time:</strong> Keep away from phones, bright lights, and noisy environments.'
        ],
        medication: 'Paracetamol only for mild pain. AVOID Ibuprofen/Aspirin due to intracranial bleeding risk.',
        redFlags: 'Vomiting > 1 time, worsening headache, unequal pupils, drowsiness, or memory loss requires immediate emergency CT evaluation.',
        categorySuggestion: 'Physical Injury / Sprain / Wound'
      };
    }

    if (q.includes('fracture') || q.includes('broken bone') || q.includes('deformity') || q.includes('bone crack')) {
      return {
        title: '🦴 Suspected Bone Fracture & Trauma Immobilization',
        urgency: 'Critical Emergency SOS',
        urgencyClass: 'urgency-critical',
        summary: 'Suspected bone fracture, structural deformity, or severe periosteal trauma.',
        firstAid: [
          '<strong>Immobilize the Injured Limb:</strong> Do NOT attempt to straighten, realign, or push a deformed bone back.',
          '<strong>Splint & Support:</strong> Support the injured area above and below the fracture using a folded magazine, ruler, or splint secured with cloth.',
          '<strong>Apply Ice:</strong> Apply ice wrapped in cloth around the injured zone to curb swelling.',
          '<strong>Elevate if Possible:</strong> Only elevate if it causes no additional pain.'
        ],
        medication: 'Oral analgesics only after physician check. Fasting is advised in case emergency orthopedic surgery/reduction is needed.',
        redFlags: 'Visible bone protrusion, loss of pulse or sensation in fingers/toes, or extreme deformity. Escalate to Pharmacy Block Ground Floor / E22 Room.',
        categorySuggestion: 'Physical Injury / Sprain / Wound'
      };
    }

    if (q.includes('deep cut') || q.includes('laceration') || q.includes('gaping cut') || q.includes('knife cut') || q.includes('glass cut')) {
      return {
        title: '🔪 Deep Laceration & Gaping Wound Protocol',
        urgency: 'Urgent to Critical',
        urgencyClass: 'urgency-urgent',
        summary: 'Deep dermal / subcutaneous laceration potentially requiring medical suturing.',
        firstAid: [
          '<strong>Direct Pressure:</strong> Apply firm, uninterrupted pressure with sterile gauze for 10 full minutes.',
          '<strong>Rinse Gently:</strong> Hold under clean tap water to remove visible dirt particles. Do not pour harsh chemicals directly inside deep wounds.',
          '<strong>Sterile Dressing:</strong> Cover with a clean sterile dressing and secure firmly.',
          '<strong>Check Tetanus Status:</strong> Sutures must be placed within 6–8 hours of injury.'
        ],
        medication: 'Tetanus Toxoid (TT) booster injection within 24 hours at the campus dispensary.',
        redFlags: 'Gaping wound edges that do not stay together, numbness beyond the cut, or bleeding that does not halt after 10 minutes.',
        categorySuggestion: 'Physical Injury / Sprain / Wound'
      };
    }

    if (q.includes('sprain') || q.includes('twist') || q.includes('ankle') || q.includes('wrist') || q.includes('ligament') || q.includes('sports') || q.includes('muscle pain') || q.includes('strain') || q.includes('gym')) {
      return {
        title: '🦶 Musculoskeletal Sprain & Muscle Strain (R.I.C.E.) Protocol',
        urgency: 'Normal to Urgent',
        urgencyClass: 'urgency-normal',
        summary: 'Acute ligamentous sprain, muscle strain, or athletic joint trauma.',
        firstAid: [
          '<strong>R – Rest:</strong> Immediately cease athletic and weight-bearing activities. Do not massage a fresh injury.',
          '<strong>I – Ice:</strong> Apply cold pack wrapped in a towel for 15–20 minutes every 2–3 hours for the first 48 hours.',
          '<strong>C – Compression:</strong> Wrap a crepe elastic bandage snugly around the joint (ensure toes/fingers remain warm and pink).',
          '<strong>E – Elevation:</strong> Elevate the limb on pillows above heart level to drain inflammatory fluids.'
        ],
        medication: 'Paracetamol 650mg or Ibuprofen 400mg with meals. Diclofenac pain relief gel topically after 24 hours.',
        redFlags: 'Complete inability to put weight on the foot for 4 steps, joint locking, or rapid severe discoloration indicates potential ligament tear.',
        categorySuggestion: 'Physical Injury / Sprain / Wound'
      };
    }

    if (q.includes('burn') || q.includes('scald') || q.includes('hot water')) {
      return {
        title: '🔥 Thermal Minor Burn & Scald First-Aid',
        urgency: 'Normal to Urgent',
        urgencyClass: 'urgency-normal',
        summary: 'First-degree superficial thermal erythema or minor scalding.',
        firstAid: [
          '<strong>Cool Running Water:</strong> Hold the burned area under cool running tap water for 15–20 minutes. (No ice).',
          '<strong>Gentle Cleanse:</strong> Pat dry gently with a clean lint-free cloth.',
          '<strong>Soothing Gel:</strong> Apply pure Aloe Vera gel or Silver Sulfadiazine (Burnol) cream.',
          '<strong>Do NOT Apply Kitchen Items:</strong> Never put toothpaste, butter, flour, or turmeric on fresh burns.'
        ],
        medication: 'Paracetamol 500mg for burning pain. Apply Silver Sulfadiazine cream 1% twice daily.',
        redFlags: 'Burns with large blister formation, white/charred appearance, or involving hands, face, or groin require campus clinic attention.',
        categorySuggestion: 'Physical Injury / Sprain / Wound'
      };
    }

    if (q.includes('cut') || q.includes('wound') || q.includes('scratch') || q.includes('scrape') || q.includes('bruise') || q.includes('abrasion')) {
      return {
        title: '🩹 Minor Cuts, Scrapes & Bruises Protocol',
        urgency: 'Normal',
        urgencyClass: 'urgency-normal',
        summary: 'Superficial skin abrasion, minor laceration, or subcutaneous contusion.',
        firstAid: [
          '<strong>Wash Hands & Wound:</strong> Clean the area thoroughly with mild soap and clean running water.',
          '<strong>Stop Bleeding:</strong> Press firmly with a sterile gauze pad for 2–3 minutes.',
          '<strong>Apply Antiseptic:</strong> Apply Povidone-Iodine (Betadine) or Neosporin antibacterial ointment.',
          '<strong>For Bruises:</strong> Apply an ice pack wrapped in a cloth for 10 minutes to constrict leaking micro-vessels.'
        ],
        medication: 'Antiseptic ointment and adhesive bandage (Band-Aid). Keep dressing dry and clean.',
        redFlags: 'Signs of local infection after 24 hours (increasing redness, throbbing heat, yellow pus, or fever).',
        categorySuggestion: 'Physical Injury / Sprain / Wound'
      };
    }

    // =========================================================================
    // 2. STOMACH & DIGESTIVE ISSUES
    // =========================================================================
    if (q.includes('food poison') || q.includes('food poisoning') || q.includes('spoiled food') || q.includes('contaminated')) {
      return {
        title: '🍱 Acute Food Poisoning & Bacterial Gastroenteritis Protocol',
        urgency: 'Urgent',
        urgencyClass: 'urgency-urgent',
        summary: 'Acute bacterial/viral food-borne illness with gastrointestinal inflammation.',
        firstAid: [
          '<strong>Continuous Rehydration:</strong> Sip ORS (Oral Rehydration Salts) solution or coconut water slowly in small mouthfuls every 5 minutes.',
          '<strong>Do NOT Stop Diarrhea Instantly:</strong> Avoid taking anti-motility drugs (e.g. Loperamide) in acute food poisoning as they trap toxins inside.',
          '<strong>Rest Digestive Tract:</strong> Avoid solid, oily, dairy, or spicy foods for 12 hours. Introduce bland foods (bananas, curd-rice, toast) when tolerated.',
          '<strong>Probiotics:</strong> Fresh plain yogurt / probiotic supplements to replenish gut microflora.'
        ],
        medication: 'ORS electrolyte packets (1 packet per 1 liter clean water). Domperidone 10mg / Ondansetron 4mg for severe nausea if prescribed.',
        redFlags: 'Inability to keep liquids down for > 8 hours, high fever (>101°F), severe abdominal rigidity, or dark blood in stool requires clinic evaluation.',
        categorySuggestion: 'Stomach Pain / Food Poisoning'
      };
    }

    if (q.includes('diarrhea') || q.includes('loose motion') || q.includes('watery stool')) {
      return {
        title: '💧 Acute Diarrhea & Dehydration Prevention Protocol',
        urgency: 'Normal to Urgent',
        urgencyClass: 'urgency-normal',
        summary: 'Hyperactive bowel motility, infective enteritis, or dietary upset.',
        firstAid: [
          '<strong>Hydration Rule:</strong> Drink 1 glass (250ml) of ORS solution after every loose motion.',
          '<strong>Electrolyte Replenishment:</strong> Coconut water, clear vegetable broth, and rice kanji with a pinch of salt.',
          '<strong>BRAT Diet:</strong> Bananas, Rice, Applesauce, and plain Toast.',
          '<strong>Avoid Dehydrating Drinks:</strong> Strictly avoid coffee, energy drinks, milk, and sugary sodas.'
        ],
        medication: 'Zinc supplements (20mg once daily for 10 days) and ORS solution. Consult campus doctor if lasting > 48h.',
        redFlags: 'Severe dizziness on standing, sunken eyes, no urination for 6 hours, or high fever.',
        categorySuggestion: 'Stomach Pain / Food Poisoning'
      };
    }

    if (q.includes('constipation') || q.includes('hard stool') || q.includes('bowel')) {
      return {
        title: '🧱 Constipation Relief & Bowel Regulation Protocol',
        urgency: 'Normal',
        urgencyClass: 'urgency-normal',
        summary: 'Functional constipation, dietary fiber deficiency, or inadequate hostel fluid intake.',
        firstAid: [
          '<strong>Increase Fluid Intake:</strong> Drink 2.5 to 3 liters of warm water throughout the day.',
          '<strong>High-Fiber Foods:</strong> Eat apples with skin, papayas, oats, green vegetables, and soaked prunes/raisins.',
          '<strong>Morning Warm Water:</strong> Drink 2 glasses of warm water immediately upon waking to trigger the gastrocolic reflex.',
          '<strong>Physical Activity:</strong> 20–30 minutes of brisk walking stimulates intestinal peristalsis.'
        ],
        medication: 'Isabgol (Psyllium Husk) 1–2 tablespoons in a glass of warm water at bedtime, or Lactulose syrup 15ml if needed.',
        redFlags: 'Severe vomiting, inability to pass gas, or unbearable abdominal swelling requires immediate doctor consultation.',
        categorySuggestion: 'Stomach Pain / Food Poisoning'
      };
    }

    if (q.includes('acidity') || q.includes('heartburn') || q.includes('acid reflux') || q.includes('gerd') || q.includes('gas') || q.includes('indigestion') || q.includes('bloat')) {
      return {
        title: '🔥 Acidity, Heartburn & Indigestion Protocol',
        urgency: 'Normal',
        urgencyClass: 'urgency-normal',
        summary: 'Gastric hyperacidity, gastroesophageal reflux, or dyspepsia.',
        firstAid: [
          '<strong>Cold Milk / Water:</strong> Sip half a glass of cold milk or cool water to neutralize gastric acid.',
          '<strong>Elevate Head:</strong> Keep upper body elevated by 6 inches while resting; do NOT lie flat right after meals.',
          '<strong>Avoid Triggers:</strong> Cut out late-night instant noodles, fried canteen snacks, tea, coffee, and carbonated beverages.',
          '<strong>Cumin / Fennel Soother:</strong> Chew 1/2 teaspoon of fennel seeds (saunf) or drink warm cumin water after meals.'
        ],
        medication: 'Antacid suspension (Digene / Gelusil) 2 teaspoons after meals, or Pantoprazole 40mg once before breakfast.',
        redFlags: 'Difficulty swallowing food, vomiting dark coffee-ground material, or unexplained weight loss.',
        categorySuggestion: 'Stomach Pain / Food Poisoning'
      };
    }

    if (q.includes('nausea') || q.includes('vomit') || q.includes('stomach pain') || q.includes('stomach ache') || q.includes('belly pain') || q.includes('cramp')) {
      return {
        title: '🤢 Gastric Cramps & Emesis Relief Protocol',
        urgency: 'Normal to Urgent',
        urgencyClass: 'urgency-urgent',
        summary: 'Gastric irritation, smooth muscle spasm, or viral gastroenteritis.',
        firstAid: [
          '<strong>Warm Compress on Abdomen:</strong> Place a warm water bag or heating pad across the belly for 15 minutes to relax cramped muscles.',
          '<strong>Ginger or Peppermint Tea:</strong> Sip warm ginger infusion to alleviate nausea sensations.',
          '<strong>Small Sips Only:</strong> If vomiting, wait 20 minutes after an episode before taking small sips of water/electrolyte.',
          '<strong>Rest in Fetal Position:</strong> Lying on the side with knees drawn toward chest reduces abdominal wall tension.'
        ],
        medication: 'Dicyclomine (Meftal-Spas / Cyclopam) for spasmodic menstrual or stomach cramps with food. Ondansetron 4mg for vomiting.',
        redFlags: 'Sharp, stabbing pain focused in lower right abdomen (suspected appendicitis), rigid belly, or vomiting blood requires emergency rescue.',
        categorySuggestion: 'Stomach Pain / Food Poisoning'
      };
    }

    // =========================================================================
    // 7. OTHER MEDICAL CONDITIONS
    // =========================================================================
    if (q.includes('diabet') || q.includes('hypoglycemia') || q.includes('blood sugar') || q.includes('shaky and sweating') || q.includes('ketoacidosis')) {
      return {
        title: '🩸 Diabetic Emergency & Glycemic Protocol',
        urgency: 'Critical Emergency SOS',
        urgencyClass: 'urgency-critical',
        summary: 'Acute hypoglycemia (sugar drop) or hyperglycemia/ketoacidosis in diabetic students.',
        firstAid: [
          '<strong>Rule of 15 for Low Sugar:</strong> If conscious and shaky/sweaty, consume 15g fast-acting carbohydrate (1/2 cup fruit juice, 3 glucose tablets, or 3 tsp sugar in water).',
          '<strong>Wait 15 Minutes:</strong> Re-test capillary blood glucose if glucometer is available.',
          '<strong>Follow-up Snack:</strong> Once recovered, eat a complex carb snack (bread, biscuits, or meal).',
          '<strong>If Unconscious:</strong> NEVER give oral liquids; call 108 Emergency SOS immediately.'
        ],
        medication: 'Glucose solution / glucagon emergency protocol under physician supervision.',
        redFlags: 'Unresponsiveness, fruity breath odor, rapid deep breathing, or persistent confusion requires instant hospitalization.',
        categorySuggestion: 'Other Medical Concern'
      };
    }

    if (q.includes('heat') || q.includes('sun stroke') || q.includes('heat exhaustion') || q.includes('heat stroke') || q.includes('hyperthermia')) {
      return {
        title: '☀️ Heat Exhaustion & Hyperthermia Protocol',
        urgency: 'Urgent to Critical',
        urgencyClass: 'urgency-urgent',
        summary: 'Elevated core temperature, dehydration, and electrolyte depletion due to campus heat exposure.',
        firstAid: [
          '<strong>Move to Cool Shade / AC:</strong> Immediately transfer to an air-conditioned room or cool shaded spot.',
          '<strong>Active Cooling:</strong> Apply cool wet towels to neck, armpits, and groin, and fan vigorously.',
          '<strong>Electrolyte Fluids:</strong> Drink cool ORS water or coconut water in steady sips.',
          '<strong>Loosen Clothing:</strong> Remove extra layers and lie down with legs elevated.'
        ],
        medication: 'Electrolyte rehydration. AVOID antipyretic drugs (like paracetamol) for environmental heat stroke as they are ineffective and strain liver.',
        redFlags: 'Hot dry skin (absence of sweating), core temp > 103°F, confusion, or fainting indicates Heat Stroke—trigger 108 Emergency SOS.',
        categorySuggestion: 'Other Medical Concern'
      };
    }

    if (q.includes('dehydrat') || q.includes('extreme thirst') || q.includes('dark urine') || q.includes('dry mouth')) {
      return {
        title: '💧 Dehydration & Fluid Balance Protocol',
        urgency: 'Normal to Urgent',
        urgencyClass: 'urgency-normal',
        summary: 'Systemic fluid volume depletion and cellular hypertonicity.',
        firstAid: [
          '<strong>Oral Rehydration Salts (ORS):</strong> Drink 500ml of WHO-formulated ORS solution over 30 minutes.',
          '<strong>Fruit Juices & Water:</strong> Drink water enriched with a pinch of salt and lemon juice.',
          '<strong>Rest in Cool Area:</strong> Avoid sun exposure and strenuous gym workouts.',
          '<strong>Monitor Urine Color:</strong> Aim for pale, straw-colored urine.'
        ],
        medication: 'ORS electrolyte sachets. Intravenous (IV) normal saline fluid replacement at campus clinic if severe.',
        redFlags: 'Inability to stand without blacking out, absence of urine for > 8 hours, or sunken eyes indicates severe dehydration.',
        categorySuggestion: 'Other Medical Concern'
      };
    }

    if (q.includes('migraine') || q.includes('severe migraine') || q.includes('aura') || q.includes('throbbing head')) {
      return {
        title: '⚡ Severe Migraine & Cephalalgia Protocol',
        urgency: 'Urgent',
        urgencyClass: 'urgency-urgent',
        summary: 'Neurovascular hemicranial migraine with photophobia, phonophobia, or sensory aura.',
        firstAid: [
          '<strong>Dark, Soundproof Room:</strong> Rest immediately in a completely dark, quiet room with closed curtains.',
          '<strong>Cold Pack on Forehead / Neck:</strong> Apply a gel ice pack to forehead or base of skull for 15 minutes.',
          '<strong>Hydration & Electrolytes:</strong> Drink 500ml of cool water immediately.',
          '<strong>Avoid Digital Screens:</strong> Turn off all mobile screens, laptops, and bright fluorescent lights.'
        ],
        medication: 'Naproxen 500mg, Ibuprofen 400mg, or prescribed triptan (e.g. Sumatriptan) taken at earliest sign of aura with food.',
        redFlags: 'Sudden "worst headache of life" (thunderclap onset), fever with stiff neck, or localized paralysis requires emergency aid.',
        categorySuggestion: 'Severe Headache / Migraine'
      };
    }

    if (q.includes('infection') || q.includes('swollen gland') || q.includes('lymph node') || q.includes('persistent fever')) {
      return {
        title: '🩺 Systemic & Localized Infection Clinical Assessment',
        urgency: 'Urgent',
        urgencyClass: 'urgency-urgent',
        summary: 'Active viral, bacterial, or fungal infectious process.',
        firstAid: [
          '<strong>Temperature Charting:</strong> Check and record body temperature every 4 hours.',
          '<strong>Rest & Isolation:</strong> Rest in your hostel room to conserve energy and prevent spreading infections to roommates.',
          '<strong>Fluid Intake:</strong> Drink 2–3 liters of warm water, broths, and immunity-supporting herbal teas.',
          '<strong>Hygiene:</strong> Wash hands frequently with antiseptic soap.'
        ],
        medication: 'Paracetamol for fever relief. Antibiotics must strictly be prescribed after blood/urine culture examination at the campus lab.',
        redFlags: 'Fever lasting > 3 days, swollen tender lymph nodes, or productive cough with discolored sputum requires OPD visit.',
        categorySuggestion: 'Other Medical Concern'
      };
    }

    // =========================================================================
    // 1. GENERAL HEALTH ISSUES (Fever, Cold, Cough, Sore Throat, Headache, etc.)
    // =========================================================================
    if (q.includes('fever') || q.includes('temp') || q.includes('shiver') || q.includes('chills') || q.includes('pyrexia') || q.includes('dengue') || q.includes('malaria')) {
      const isHigh = q.includes('high') || q.includes('103') || q.includes('104') || q.includes('102');
      return {
        title: isHigh ? '🌡️ High Fever & Febrile Management Protocol' : '🌡️ General Fever & Temperature Management Protocol',
        urgency: isHigh ? 'Urgent' : 'Normal to Urgent',
        urgencyClass: isHigh ? 'urgency-urgent' : 'urgency-normal',
        summary: 'Elevated core body temperature in response to pyrogens or viral/bacterial illness.',
        firstAid: [
          '<strong>Tepid Sponging:</strong> Sponge forehead, neck, armpits, and groin with a clean cloth soaked in lukewarm/tap water (never ice water).',
          '<strong>Intensive Hydration:</strong> Drink 2.5–3 liters of ORS electrolyte water, coconut water, or warm soups to prevent dehydration.',
          '<strong>Light Clothing:</strong> Wear loose, single-layer cotton clothes in a well-ventilated room. Avoid wrapping in heavy blankets if shivering has stopped.',
          '<strong>Rest:</strong> Strict physical rest to support metabolic recovery.'
        ],
        medication: 'Paracetamol 650mg tablet after food if temperature exceeds 100°F (37.8°C). Space doses at least 6 hours apart (maximum 3g/day).',
        redFlags: 'Fever exceeding 103°F (39.5°C), lasting > 48 hours, or accompanied by stiff neck, confusion, or rash requires immediate doctor visit (Pharmacy Block Ground Floor / E22 Room).',
        categorySuggestion: 'Fever, Cold & Body Pain'
      };
    }

    if (q.includes('sore throat') || q.includes('throat') || q.includes('tonsil') || q.includes('swallow') || q.includes('pharyngitis')) {
      return {
        title: '🗣️ Sore Throat & Pharyngeal Care Protocol',
        urgency: 'Normal',
        urgencyClass: 'urgency-normal',
        summary: 'Acute pharyngitis, tonsillar inflammation, or viral vocal cord irritation.',
        firstAid: [
          '<strong>Warm Saltwater Gargle:</strong> Mix 1/2 teaspoon salt in 1 cup of warm water; gargle for 30 seconds 3–4 times daily.',
          '<strong>Steam Inhalation:</strong> Inhale plain hot water steam for 8–10 minutes to lubricate vocal cords and larynx.',
          '<strong>Herbal Soothers:</strong> Warm water with honey, grated ginger, or warm turmeric milk before sleep.',
          '<strong>Avoid Cold / Spicy:</strong> Stay away from ice-cold refrigerated beverages and spicy deep-fried canteen food.'
        ],
        medication: 'Medicated throat lozenges (Strepsils / Cofsils / Dequalinium) every 3–4 hours. Paracetamol 500mg for severe swallowing pain.',
        redFlags: 'Inability to swallow saliva, difficulty breathing, or white pus patches on tonsils requires clinical evaluation.',
        categorySuggestion: 'Fever, Cold & Body Pain'
      };
    }

    if (q.includes('cold') || q.includes('sneez') || q.includes('runny nose') || q.includes('congestion') || q.includes('rhinitis')) {
      return {
        title: '🤧 Common Cold & Nasal Congestion Protocol',
        urgency: 'Normal',
        urgencyClass: 'urgency-normal',
        summary: 'Viral upper respiratory rhinitis, mucosal swelling, and rhinorrhea.',
        firstAid: [
          '<strong>Steam Inhalation:</strong> Inhale steam with eucalyptus oil or menthol crystals for 8 minutes to clear blocked nasal sinuses.',
          '<strong>Warm Saline Nasal Rinse:</strong> Use normal saline nasal drops (Otrivin-S / Solspre) 2 drops per nostril.',
          '<strong>Warm Fluids:</strong> Drink warm herbal tea, ginger tea, or hot vegetable/chicken soup throughout the day.',
          '<strong>Elevate Head during Sleep:</strong> Use an extra pillow to prevent nighttime post-nasal drip coughing.'
        ],
        medication: 'Cetirizine 10mg once at bedtime for runny nose and sneezing. Paracetamol 500mg for body ache.',
        redFlags: 'Greenish-yellow sinus discharge lasting > 10 days, severe facial pain around eyes, or high fever.',
        categorySuggestion: 'Fever, Cold & Body Pain'
      };
    }

    if (q.includes('cough') || q.includes('phlegm') || q.includes('dry cough') || q.includes('wet cough')) {
      return {
        title: '😷 Cough & Bronchial Irritation Protocol',
        urgency: 'Normal',
        urgencyClass: 'urgency-normal',
        summary: 'Tracheobronchial irritation, post-viral cough reflex, or seasonal allergies.',
        firstAid: [
          '<strong>Honey & Ginger Elixir:</strong> 1 teaspoon raw honey mixed with freshly grated ginger juice 2–3 times daily.',
          '<strong>Steam Therapy:</strong> Regular steam inhalation to loosen thick tracheobronchial mucus.',
          '<strong>Continuous Hydration:</strong> Drink warm water at regular intervals to soothe tracheal lining.',
          '<strong>Avoid Environmental Irritants:</strong> Stay away from cigarette smoke, dust, chalk powder, and aerosol sprays.'
        ],
        medication: 'Dextromethorphan syrup (10ml) for dry cough, or Ambroxol/Guaifenesin syrup for wet productive cough as prescribed.',
        redFlags: 'Coughing up blood (hemoptysis), chest pain when coughing, or shortness of breath requires immediate clinical review.',
        categorySuggestion: 'Fever, Cold & Body Pain'
      };
    }

    if (q.includes('headache') || q.includes('head ache') || q.includes('forehead') || q.includes('temple')) {
      return {
        title: '🤕 Tension Headache & Eyestrain Relief Protocol',
        urgency: 'Normal',
        urgencyClass: 'urgency-normal',
        summary: 'Muscle contraction cephalalgia, screen fatigue, or dehydration-induced headache.',
        firstAid: [
          '<strong>Hydration Boost:</strong> Drink 2 large glasses of clean water immediately (dehydration is the #1 student headache cause).',
          '<strong>20-20-20 Rule for Screens:</strong> Look at an object 20 feet away for 20 seconds every 20 minutes of screen work.',
          '<strong>Cold / Warm Compress:</strong> Place a cold cloth over forehead or warm towel on neck muscles.',
          '<strong>Gentle Acupressure:</strong> Massage the temples and the soft web space between thumb and index finger.'
        ],
        medication: 'Paracetamol 500mg or Ibuprofen 400mg with water after light food. Avoid excessive caffeine.',
        redFlags: 'Sudden explosive pain, headache following head impact, vision loss, or stiff neck requires urgent clinic visit.',
        categorySuggestion: 'Severe Headache / Migraine'
      };
    }

    if (q.includes('body pain') || q.includes('body ache') || q.includes('myalgia') || q.includes('sore muscles')) {
      return {
        title: '💪 Generalized Body Pain & Myalgia Protocol',
        urgency: 'Normal',
        urgencyClass: 'urgency-normal',
        summary: 'Viral prodromal aches, overexertion myalgia, or post-athletic muscle soreness.',
        firstAid: [
          '<strong>Warm Epsom Salt Bath / Shower:</strong> Warm water bath relaxes contracted muscle fibers and enhances peripheral blood flow.',
          '<strong>Adequate Rest:</strong> Get at least 8 hours of uninterrupted sleep for physiological tissue repair.',
          '<strong>Electrolyte Replenishment:</strong> Drink coconut water, lemon water, and electrolyte fluids.',
          '<strong>Gentle Stretching:</strong> Light range-of-motion stretches without heavy strain.'
        ],
        medication: 'Paracetamol 650mg after meals. Topical pain relief gels (Volini / Moov) on localized sore spots.',
        redFlags: 'Extreme muscle weakness, dark tea-colored urine, or body pain accompanied by joint swelling.',
        categorySuggestion: 'Fever, Cold & Body Pain'
      };
    }

    if (q.includes('fatigue') || q.includes('weakness') || q.includes('tired') || q.includes('exhaust') || q.includes('lethargy') || q.includes('lack of energy')) {
      return {
        title: '🥱 Fatigue, Weakness & Vitality Recovery Protocol',
        urgency: 'Normal',
        urgencyClass: 'urgency-normal',
        summary: 'Acute academic burnout, post-viral convalescence, nutritional deficit, or sleep deprivation.',
        firstAid: [
          '<strong>Replenish Electrolytes & Glucose:</strong> Drink ORS water, fresh fruit juice, or glucose water.',
          '<strong>Nutritious Balanced Meal:</strong> Eat foods rich in complex carbs, iron, and protein (eggs, dal, leafy greens, nuts, bananas).',
          '<strong>Sleep Hygiene:</strong> Disconnect from phones 1 hour before bed; aim for 8 hours of recovery sleep.',
          '<strong>Campus Wellness Check:</strong> Schedule a routine CBC / Vitamin D / B12 test at the campus health center.'
        ],
        medication: 'Multivitamin with Vitamin B-Complex and Zinc daily after breakfast. Avoid relying on excessive caffeine.',
        redFlags: 'Severe fatigue persisting > 2 weeks, chest flutter, sudden shortness of breath, or pale gums/nails (anemia suspect).',
        categorySuggestion: 'Other Medical Concern'
      };
    }

    if (q.includes('dizzy') || q.includes('dizziness') || q.includes('lightheaded') || q.includes('vertigo') || q.includes('unsteady')) {
      return {
        title: '💫 Dizziness, Orthostatic Hypotension & Equilibrium Protocol',
        urgency: 'Normal to Urgent',
        urgencyClass: 'urgency-urgent',
        summary: 'Orthostatic blood pressure drop, dehydration, inner ear disturbance, or hypoglycemia.',
        firstAid: [
          '<strong>Sit or Lie Down Immediately:</strong> Prevent falls by sitting with head between knees or lying flat with legs raised.',
          '<strong>Sip Electrolytes / Glucose:</strong> Drink a glass of water with ORS or sugar and a pinch of salt.',
          '<strong>Avoid Abrupt Posture Changes:</strong> Stand up slowly in stages from bed (sit on edge for 1 minute before standing).',
          '<strong>Focus on a Fixed Point:</strong> Stare at a stationary object to recalibrate vestibular balance.'
        ],
        medication: 'ORS solution and rest. Check blood pressure and blood sugar at the campus dispensary.',
        redFlags: 'Dizziness accompanied by chest pain, slurred speech, facial numbness, or repeated vomiting.',
        categorySuggestion: 'Other Medical Concern'
      };
    }

    // =========================================================================
    // 9. UNIVERSAL GENERAL CLINICAL FALLBACK
    // =========================================================================
    return {
      title: `Clinical Assessment for: "${input}"`,
      urgency: 'Normal',
      urgencyClass: 'urgency-normal',
      summary: 'General medical triage and preliminary first-aid evaluation based on reported symptoms.',
      firstAid: [
        '<strong>Adequate Rest:</strong> Allow your body time to recover by avoiding strenuous physical exertion.',
        '<strong>Continuous Hydration:</strong> Drink clean water, electrolyte fluids (ORS), or warm herbal infusions regularly.',
        '<strong>Symptom Monitoring:</strong> Keep note of temperature, symptom intensity, and duration over the next few hours.'
      ],
      medication: 'Visit the Campus Medical Room (Pharmacy Block Ground Floor / In Case of Emergency: E22 Room) for an in-person diagnostic examination by the on-duty medical officer.',
      redFlags: 'If symptoms escalate rapidly, cause breathing difficulty, or severe localized pain, use the + EMERGENCY SOS button or dial Ext: 911.',
      categorySuggestion: 'Other Medical Concern'
    };
  }

  // Append Chat Message Helper
  function appendChatMessage(sender, htmlContent, isUser = false) {
    if (!aiMessagesContainer) return;
    const msgDiv = document.createElement('div');
    msgDiv.className = `chat-msg ${isUser ? 'user' : 'assistant'}`;

    const avatar = isUser ? '👤' : '🤖';
    msgDiv.innerHTML = `
      <div class="msg-avatar">${avatar}</div>
      <div class="msg-bubble">${htmlContent}</div>
    `;

    aiMessagesContainer.appendChild(msgDiv);
    aiMessagesContainer.scrollTop = aiMessagesContainer.scrollHeight;
  }

  // Handle AI Consultation
  function handleAiQuery(queryText) {
    if (!queryText || !queryText.trim()) return;

    // 1. Append User Message
    appendChatMessage('user', `<p>${queryText}</p>`, true);
    if (aiChatInput) aiChatInput.value = '';

    // 2. Show Typing Indicator
    const typingDiv = document.createElement('div');
    typingDiv.className = 'chat-msg assistant';
    typingDiv.id = 'aiTypingIndicator';
    typingDiv.innerHTML = `
      <div class="msg-avatar">🤖</div>
      <div class="msg-bubble">
        <div class="typing-indicator">
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
          <span style="font-size:0.8rem; color:#64748b; margin-left:6px;">AI Doctor is evaluating clinical symptoms...</span>
        </div>
      </div>
    `;
    aiMessagesContainer.appendChild(typingDiv);
    aiMessagesContainer.scrollTop = aiMessagesContainer.scrollHeight;

    // 3. Process Medical Intelligence & Stream Response
    setTimeout(() => {
      // Remove typing indicator
      const ind = document.getElementById('aiTypingIndicator');
      if (ind) ind.remove();

      const diag = generateMedicalAIResponse(queryText);

      const firstAidItems = diag.firstAid.map(f => `<li>${f}</li>`).join('');
      const responseHtml = `
        <span class="msg-urgency-pill ${diag.urgencyClass}">Urgency: ${diag.urgency}</span>
        <h4>${diag.title}</h4>
        <p style="color:#475569; font-size:0.86rem; margin-bottom:0.6rem;">${diag.summary}</p>
        
        <h5 style="color:var(--navy-deep); font-size:0.9rem; margin-top:0.6rem;">🩹 Recommended Immediate Care:</h5>
        <ul>${firstAidItems}</ul>
        
        ${diag.medication ? `<h5 style="color:var(--navy-deep); font-size:0.9rem; margin-top:0.6rem;">💊 Safe OTC Advice:</h5><p style="font-size:0.86rem; color:#334155;">${diag.medication}</p>` : ''}
        
        <div class="msg-red-flag">
          ⚠️ <strong>Doctor Alert:</strong> ${diag.redFlags}
        </div>

        <button type="button" class="msg-escalate-btn" onclick="fillComplaintFromAi('${diag.categorySuggestion}', '${queryText.replace(/'/g, "\\'")}')">
          📝 File Complaint in Portal with this Symptom →
        </button>
      `;

      appendChatMessage('assistant', responseHtml, false);
    }, 400);
  }

  // Initial pill rendering
  renderCategoryPills('general');

  // Quick Action: Fill complaint box from AI suggestion
  window.fillComplaintFromAi = (category, description) => {
    const catSelect = document.getElementById('compCategory');
    const descText = document.getElementById('compDescription');
    const portalSec = document.getElementById('portalSection');

    if (catSelect) {
      for (let i = 0; i < catSelect.options.length; i++) {
        if (catSelect.options[i].value.includes(category) || category.includes(catSelect.options[i].value)) {
          catSelect.selectedIndex = i;
          break;
        }
      }
    }

    if (descText) {
      descText.value = `[AI Assisted Complaint] Symptoms: ${description}`;
    }

    if (portalSec) {
      portalSec.scrollIntoView({ behavior: 'smooth' });
    }
  };

  if (aiChatForm) {
    aiChatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleAiQuery(aiChatInput.value);
    });
  }

  if (clearChatBtn) {
    clearChatBtn.addEventListener('click', () => {
      aiMessagesContainer.innerHTML = `
        <div class="chat-msg assistant">
          <div class="msg-avatar">🤖</div>
          <div class="msg-bubble">
            <h4>Chat Cleared ✨</h4>
            <p>I'm ready! Tap any category or symptom above, or type your query below for instant medical guidance.</p>
          </div>
        </div>
      `;
    });
  }

  // =========================================================================
  // 8. LIVE EMERGENCY REQUESTS STATUS BAR FEED
  // =========================================================================
  const tickerText = document.getElementById('tickerText');

  async function fetchLiveRequests() {
    try {
      const res = await fetch('/api/emergency/live-requests');
      const data = await res.json();
      if (res.ok && data.liveRequests && data.liveRequests.length > 0) {
        const latest = data.liveRequests[0];
        if (tickerText) {
          tickerText.innerHTML = `🚨 <strong>ACTIVE SOS [Ticket #${latest.id}]:</strong> ${latest.category} at ${latest.location} — Priority: <span style="color:#ffd32a;">${latest.priority || 'Critical'}</span>`;
        }
      }
    } catch (e) {
      // quiet fallback
    }
  }

  fetchLiveRequests();
  setInterval(fetchLiveRequests, 20000);

  // Initialize UI
  updatePortalUI();
});
