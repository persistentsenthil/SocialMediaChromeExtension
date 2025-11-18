const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const os = require('os');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

app.use(cors());
app.use(express.json());

mongoose.connect(process.env.MONGO_URI);

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true }
});

const User = mongoose.model('User', userSchema);

const timerEntrySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  duration: { type: Number, required: true },
  mode: String,
  allowedUrl: String,
  timeSet: { type: Date, default: Date.now }
});

const TimerEntry = mongoose.model('TimerEntry', timerEntrySchema);

// Routes
app.post('/api/signup', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) return res.status(400).json({ message: "All fields required" });

    const existing = await User.findOne({ $or: [{ username }, { email }] });
    if (existing) return res.status(400).json({ message: "Username or email already exists" });

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ username, email, password: hashed });
    res.json({ message: "User created successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ message: "Invalid credentials" });

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || "fallback_secret_super_secret", { expiresIn: '30d' });
    res.json({ token, username: user.username });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

const authenticateToken = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ message: "No token" });

  const token = header.split(' ')[1];
  jwt.verify(token, process.env.JWT_SECRET || "fallback_secret_super_secret", (err, decoded) => {
    if (err) return res.status(403).json({ message: "Invalid token" });
    req.userId = decoded.userId;
    next();
  });
};

app.get('/api/me', authenticateToken, async (req, res) => {
  const user = await User.findById(req.userId);
  res.json({ username: user.username, email: user.email });
});

app.get('/api/timer-entries', authenticateToken, async (req, res) => {
  const entries = await TimerEntry.find({ user: req.userId }).sort({ timeSet: -1 });
  res.json(entries);
});

app.post('/api/timer-entries', authenticateToken, async (req, res) => {
  const { duration, mode, allowedUrl } = req.body;
  const entry = await TimerEntry.create({
    user: req.userId,
    duration,
    mode,
    allowedUrl,
  });
  res.json(entry);
});

// Socket.io JWT auth
io.use((socket, next) => {
  const token = socket.handshake.query?.token;
  if (!token) return next(new Error('Authentication error'));

  jwt.verify(token, process.env.JWT_SECRET || "fallback_secret_super_secret", (err, decoded) => {
    if (err) return next(new Error('Authentication error'));
    socket.userId = decoded.userId;
    next();
  });
});

io.on('connection', async (socket) => {
  try {
    const user = await User.findById(socket.userId);
    if (!user) return socket.disconnect();

    const username = user.username;
    const ip = socket.handshake.address;

    console.log(`New client connected: ${username} (${ip})`);

    socket.broadcast.emit('notification', {
      message: `${username} joined the network.`
    });

    socket.on('activity', (data) => {
      io.emit('notification', { ...data, from: username });
    });

    socket.on('disconnect', () => {
      io.emit('notification', { message: `${username} left the network.` });
    });
  } catch (e) {
    socket.disconnect();
  }
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running at http://${getLocalIP()}:${PORT}`));