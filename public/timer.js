// timer.js — runs in the standalone window

function format(seconds) {
    const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
    const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  }
  
  // public/timer.js
function showBreathingInTab() {
    chrome.tabs.create({
      url: chrome.runtime.getURL("breathing.html"),
      active: true
    });
    // Optional: close timer window or show message
    document.body.innerHTML = `
      <div style="padding:50px;text-align:center;">
        <h2>Time's Up!</h2>
        <p>Breathing exercise opened in a new tab</p>
        <button onclick="window.close()" style="padding:12px 24px;margin-top:20px;">
          Close Timer
        </button>
      </div>
    `;
  }
  
  function update() {
    chrome.storage.local.get(['timerEndTime', 'timerMode', 'hasExtended'], (data) => {
      if (!data.timerEndTime) return;
  
      const remaining = Math.max(0, Math.floor((data.timerEndTime - Date.now()) / 1000));
      document.getElementById('timer').textContent = format(remaining);
  
      if (remaining === 0) {
        if (data.timerMode === 'easy' && !data.hasExtended) {
          showBreathingInTab();  // Opens in new tab
        } else {
          document.body.innerHTML = `<h2>Time's Up!</h2><p>YouTube closed.</p>`;
          chrome.runtime.sendMessage({ action: "closeYouTube" });
        }
      }
    });
  }
  
  function showMeditation() {
    document.body.innerHTML = `
      <div style="height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#000;">
        <div style="width:180px;height:180px;background:#3b82f6;border-radius:50%;animation:breathe 8s infinite;"></div>
        <h1 style="font-size:4rem;margin:40px 0;" id="breathText">BREATHE IN</h1>
        <p>Take a deep breath. You earned a break.</p>
        <button onclick="extendTime()" style="margin-top:40px;padding:16px 32px;font-size:1.3rem;background:#22c55e;color:white;border:none;border-radius:12px;cursor:pointer;">
          Continue (+5 min)
        </button>
      </div>
  
      <style>
        @keyframes breathe {
          0%   { transform: scale(0.9); }
          40%  { transform: scale(1.3); }
          100% { transform: scale(0.9); }
        }
      </style>
    `;
  
    const text = document.getElementById('breathText');
    setInterval(() => {
      text.textContent = text.textContent === 'BREATHE IN' ? 'BREATHE OUT' : 'BREATHE IN';
    }, 4000);
  }
  
  function extendTime() {
    chrome.runtime.sendMessage({ action: "extendTimer", extraSeconds: 300 });
    location.reload();
  }
  
  setInterval(update, 500);
  update();