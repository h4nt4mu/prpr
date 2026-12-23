const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 4000;
const DB_PATH = path.join(__dirname, 'db.json');
const UPLOAD_DIR = path.join(__dirname, 'uploads');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const readDb = () => JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
const writeDb = (data) => {
  const tmp = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, DB_PATH);
};

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOAD_DIR),
  filename: (_, file, cb) => {
    const ext = path.extname(file.originalname || '.png').toLowerCase();
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});
const upload = multer({ storage });

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOAD_DIR));

app.post('/api/upload', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Файл не передан' });
  res.json({ url: `/uploads/${req.file.filename}` });
});

['news', 'articles'].forEach((collection) => {
  app.get(`/api/${collection}`, (_, res) => {
    res.json(readDb()[collection] || []);
  });

  app.post(`/api/${collection}`, (req, res) => {
    const db = readDb();
    const item = { id: String(Date.now()), ...req.body };
    db[collection] = [item, ...(db[collection] || [])];
    writeDb(db);
    res.status(201).json(item);
  });

  app.patch(`/api/${collection}/:id`, (req, res) => {
    const db = readDb();
    const list = db[collection] || [];
    const idx = list.findIndex((x) => String(x.id) === String(req.params.id));
    if (idx === -1) return res.status(404).json({ error: 'Не найдено' });
    list[idx] = { ...list[idx], ...req.body };
    writeDb(db);
    res.json(list[idx]);
  });

  app.delete(`/api/${collection}/:id`, (req, res) => {
    const db = readDb();
    db[collection] = (db[collection] || []).filter((x) => String(x.id) !== String(req.params.id));
    writeDb(db);
    res.status(204).end();
  });
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
