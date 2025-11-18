/* global chrome */
import './App.css';
import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';

let socket = null;
const SERVER_URL = 'http://192.168.1.5:5000'; 

const TimerDisplay = ({ hours, minutes, seconds }) => (
  <div className="timer-display">
    <span>{hours}:</span>
    <span>{minutes}:</span>
    <span>{seconds}</span>
  </div>
);

const Overlay = ({ onExtend, onClose }) => {
  useEffect(() => {
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    } else if (Notification.permission === 'granted') {
      new Notification('Timer Expired', { body: 'Your time is up!' });
    }
  }, []);

  return (
    <div className="overlay">
      <div className="overlay-message">Your timer has expired!</div>
      <div className="overlay-buttons">
        <button className="overlay-button extend-button" onClick={onExtend}>
          Extend Time
        </button>
        <button className="overlay-button close-button" onClick={onClose}>
          Close YouTube
        </button>
      </div>
    </div>
  );
};

const Meditation = ({ count, onContinue, onClose }) => {
  const [text, setText] = useState("BREATH IN");
  const [animation, setAnimation] = useState("animate-growDown");
  const rectRef = useRef(null);

  useEffect(() => {
    const rect = rectRef.current;
    if (!rect) return;

    const handleAnimationEnd = () => {
      setText(prev => prev === "BREATH IN" ? "BREATH OUT" : "BREATH IN");
      setAnimation(prev => prev === "animate-growDown" ? "animate-growTop" : "animate-growDown");
    };

    rect.addEventListener("animationend", handleAnimationEnd);
    return () => rect.removeEventListener("animationend", handleAnimationEnd);
  }, []);

  return (
    <div className="meditation-container">
      <div ref={rectRef} className={`meditation-rect ${animation}`}></div>
      <h1 className="meditation-text">{text}</h1>
      <p className="meditation-count">
        You've needed {count} breathing session{count !== 1 ? 's' : ''} today
      </p>
      <div className="meditation-buttons">
        <button className="meditation-button close-button" onClick={onClose}>
          Close YouTube
        </button>
      </div>
    </div>
  );
};

const Results = ({ timerEntries }) => (
  <div className="results-container">
    <h1 className="results-title">Your Timer History</h1>
    <table className="results-table">
      <thead>
        <tr className="results-table-header">
          <th className="results-table-cell">Duration (seconds)</th>
          <th className="results-table-cell">Started At</th>
        </tr>
      </thead>
      <tbody>
        {timerEntries.map((entry, i) => (
          <tr key={i} className="results-table-row">
            <td className="results-table-cell">{entry.duration}</td>
            <td className="results-table-cell">{entry.timeSet}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const Popup = ({ onStart, onViewResults }) => {
  const [duration, setDuration] = useState('');
  const [allowedUrl, setAllowedUrl] = useState('https://www.youtube.com');

  const handleStart = () => {
    const secs = parseInt(duration, 10);
    if (!secs || secs <= 0) return alert('Enter valid seconds');
    if (!allowedUrl.trim()) return alert('Enter a URL');

    const mode = prompt('Mode: easy or hard?', 'easy')?.trim().toLowerCase();
    if (!['easy', 'hard'].includes(mode)) return alert('Mode must be easy or hard');

    onStart(secs, mode, allowedUrl);
   
  
    // Tell background to start the timer
    chrome.runtime.sendMessage({
      action: "startTimer",
      duration,
      mode,
      allowedUrl
    });
  
  };

  return (
    <div className="popup-container" style={{ padding: '20px', textAlign: 'center' }}>
      <TimerDisplay hours="00" minutes="00" seconds="00" />
      <input
        type="number"
        placeholder="Seconds (e.g. 1800 = 30 min)"
        value={duration}
        onChange={e => setDuration(e.target.value)}
        className="popup-input"
      />
      <input
        type="text"
        placeholder="Allowed site (e.g. https://youtube.com)"
        value={allowedUrl}
        onChange={e => setAllowedUrl(e.target.value)}
        className="popup-input"
        style={{ marginTop: '10px' }}
      />
      <div className="popup-buttons">
        <button className="popup-button start-button" onClick={handleStart}>Start Timer</button>
        <button className="popup-button results-button" onClick={onViewResults}>View History</button>
      </div>
    </div>
  );
};

const AuthView = ({ onLogin }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    if (!username || !password || (!isLogin && !email)) {
      setError('All fields required');
      return;
    }

    const endpoint = isLogin ? '/api/login' : '/api/signup';
    const body = isLogin ? { username, password } : { username, email, password };

    try {
      const res = await fetch(SERVER_URL + endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message || 'Failed');

      if (!isLogin) {
        setError('Account created! Now log in.');
        setIsLogin(true);
        setEmail('');
        return;
      }

      chrome.storage.local.set({ token: data.token, username: data.username });
      onLogin(data.token, data.username);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="popup-container" style={{ padding: '30px', textAlign: 'center' }}>
      <h2>{isLogin ? 'Login' : 'Create Account'}</h2>
      {error && <p style={{ color: isLogin ? 'red' : 'green' }}>{error}</p>}
      <input placeholder="Username" value={username} onChange={e => setUsername(e.target.value)} style={{ display: 'block', margin: '10px auto', width: '80%', padding: '8px' }} />
      <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} style={{ display: 'block', margin: '10px auto', width: '80%', padding: '8px' }} />
      {!isLogin && <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} style={{ display: 'block', margin: '10px auto', width: '80%', padding: '8px' }} />}
      <button onClick={submit} className="popup-button start-button" style={{ margin: '10px' }}>
        {isLogin ? 'Login' : 'Sign Up'}
      </button>
      <br />
      <button onClick={() => setIsLogin(!isLogin)} style={{ background: 'none', border: 'none', color: 'blue', textDecoration: 'underline', cursor: 'pointer' }}>
        {isLogin ? "Need an account? Sign up" : "Already have account? Login"}
      </button>
    </div>
  );
};

function App() {
  const [view, setView] = useState('auth');
  const [token, setToken] = useState(null);
  const [username, setUsername] = useState('');
  const [timerEntries, setTimerEntries] = useState([]);
  const [count, setCount] = useState(0);
  const [hours, setHours] = useState('00');
  const [minutes, setMinutes] = useState('00');
  const [seconds, setSeconds] = useState('00');
  const [showOverlay, setShowOverlay] = useState(false);

  const timerRef = useRef(null);
  const modeRef = useRef('easy');
  const hasExtendedRef = useRef(false);

  const loadHistory = async (tk) => {
    try {
      const res = await fetch(`${SERVER_URL}/api/timer-entries`, {
        headers: { Authorization: `Bearer ${tk || token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const formatted = data.map(e => ({
          duration: e.duration,
          timeSet: new Date(e.timeSet).toLocaleString()
        }));
        setTimerEntries(formatted);
        setCount(formatted.length);
      }
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    chrome.storage.local.get(['token', 'username'], (res) => {
      if (res.token) {
        setToken(res.token);
        setUsername(res.username || 'User');
        setView('popup');
        loadHistory(res.token);
      }
    });
  }, []);

  useEffect(() => {
    if (token && username) {
      socket = io(SERVER_URL, { query: { token } });
      socket.emit('activity', { message: `${username} is focused` });

      socket.on('notification', (data) => {
        console.log('Notification:', data.message || data);
      });

      loadHistory(token);

      return () => socket && socket.disconnect();
    }
  }, [token, username]);

  const startTimer = (duration, mode) => {
    if (timerRef.current) clearInterval(timerRef.current);
    modeRef.current = mode;
    hasExtendedRef.current = false;

    let timeLeft = duration;

    const interval = setInterval(() => {
      timeLeft--;
      const h = String(Math.floor(timeLeft / 3600)).padStart(2, '0');
      const m = String(Math.floor((timeLeft % 3600) / 60)).padStart(2, '0');
      const s = String(timeLeft % 60).padStart(2, '0');
      setHours(h);
      setMinutes(m);
      setSeconds(s);

      if (timeLeft <= 0) {
        clearInterval(interval);
        timerRef.current = null;

        if (mode === 'easy' && !hasExtendedRef.current) {
          setView('meditation');
        } else {
          setShowOverlay(true);
        }
      }
    }, 1000);

    timerRef.current = interval;
  };

  const handleStart = async (duration, mode, allowedUrl) => {
    try {
      await fetch(`${SERVER_URL}/api/timer-entries`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ duration, mode, allowedUrl })
      });

      loadHistory();
      startTimer(duration, mode);

      chrome.runtime.sendMessage({ action: 'startTimer', duration, mode, allowedUrl });
      chrome.storage.local.set({ allowedUrl });
    } catch (e) {
      alert('Failed to save timer');
    }
  };

  const closeYouTube = () => {
    chrome.tabs.query({ url: "*://*.youtube.com/*" }, (tabs) => {
      tabs.forEach(tab => chrome.tabs.remove(tab.id));
    });
    setShowOverlay(false);
    setView('popup');
  };

  const handleExtendOrContinue = () => {
    const extra = prompt('How many extra seconds?');
    const num = parseInt(extra, 10);
    if (num > 0) {
      hasExtendedRef.current = true;
      const current = parseInt(hours) * 3600 + parseInt(minutes) * 60 + parseInt(seconds);
      startTimer(current + num, modeRef.current);
      setShowOverlay(false);
      setView('popup');
    }
  };

  if (!token) {
    return <AuthView onLogin={(tk, user) => {
      setToken(tk);
      setUsername(user);
      setView('popup');
      loadHistory(tk);
    }} />;
  }

  return (
    <div className="app-container">
      <div style={{ padding: '10px', fontSize: '14px', textAlign: 'center' }}>
        Hi <strong>{username}</strong> •{" "}
        <button style={{ fontSize: '12px' }} onClick={() => {
          chrome.storage.local.clear();
          setToken(null);
          setView('auth');
          if (socket) socket.disconnect();
        }}>Logout</button>
      </div>

      {view === 'popup' && <Popup onStart={handleStart} onViewResults={() => setView('results')} />}
      {view === 'meditation' && <Meditation count={count} onContinue={handleExtendOrContinue} onClose={closeYouTube} />}
      {view === 'results' && (
        <>
          <button onClick={() => setView('popup')} style={{ margin: '10px' }}>← Back</button>
          <Results timerEntries={timerEntries} />
        </>
      )}
      {showOverlay && <Overlay onExtend={handleExtendOrContinue} onClose={closeYouTube} />}
      {view === 'popup' && timerRef.current && (
        <TimerDisplay hours={hours} minutes={minutes} seconds={seconds} />
      )}
    </div>
  );
}

export default App;