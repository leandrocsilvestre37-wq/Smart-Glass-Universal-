const express = require("express");
const helmet = require("helmet");
const multer = require("multer");
const { rateLimit } = require("express-rate-limit");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

app.disable("x-powered-by");
// Render runs behind a reverse proxy; trust its first proxy hop so
// per-IP rate limiting uses the visitor IP instead of the shared proxy IP.
app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'"],
      mediaSrc: ["'self'", "blob:"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: null
    }
  }
}));
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"] }));

// Stateless, signed session cookie. No password or session token is stored in the browser JS.
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const cookieName = "uag_session";
function sign(value) {
  return crypto.createHmac("sha256", process.env.SESSION_SECRET).update(value).digest("base64url");
}
function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
function readSession(req) {
  const raw = (req.headers.cookie || "").split(";").map(v => v.trim()).find(v => v.startsWith(cookieName + "="));
  if (!raw || !process.env.SESSION_SECRET) return false;
  const token = decodeURIComponent(raw.slice(cookieName.length + 1));
  const dot = token.lastIndexOf(".");
  if (dot < 1) return false;
  const payload = token.slice(0, dot);
  if (!safeEqual(token.slice(dot + 1), sign(payload))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return Number.isInteger(data.exp) && data.exp > Math.floor(Date.now() / 1000);
  } catch { return false; }
}
function setSessionCookie(res, value, maxAge) {
  const secure = process.env.NODE_ENV === "production";
  res.setHeader("Set-Cookie", `${cookieName}=${encodeURIComponent(value)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure ? "; Secure" : ""}`);
}
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Muitas tentativas de login. Aguarde 15 minutos." }
});
app.post("/api/login", loginLimiter, (req, res) => {
  const password = process.env.APP_PASSWORD;
  if (!password || !process.env.SESSION_SECRET) return res.status(503).json({ error: "Autenticação ainda não configurada no servidor." });
  if (!safeEqual(req.body?.password || "", password)) return res.status(401).json({ error: "Senha incorreta." });
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS })).toString("base64url");
  setSessionCookie(res, `${payload}.${sign(payload)}`, SESSION_TTL_SECONDS);
  res.json({ authenticated: true });
});
app.get("/api/session", (req, res) => res.json({ authenticated: readSession(req) }));
app.post("/api/logout", (_req, res) => {
  res.setHeader("Set-Cookie", `${cookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
  res.json({ authenticated: false });
});
function requireAuth(req, res, next) {
  if (!process.env.APP_PASSWORD || !process.env.SESSION_SECRET) return res.status(503).json({ error: "Autenticação ainda não configurada no servidor." });
  if (!readSession(req)) return res.status(401).json({ error: "Faça login para utilizar o aplicativo." });
  next();
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      return cb(new Error("Formato não suportado. Use JPG, PNG ou WEBP."));
    }
    cb(null, true);
  }
});

const analyzeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Muitas tentativas. Aguarde um minuto e tente novamente." }
});

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    app: "UNIVERSAL AI GLASSES MVP",
    aiConfigured: Boolean(process.env.OPENAI_API_KEY)
  });
});

app.post("/api/analyze", requireAuth, analyzeLimiter, upload.single("image"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Capture ou selecione uma imagem primeiro." });
    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ error: "A IA ainda não foi configurada no servidor. O protótipo está online, mas falta adicionar OPENAI_API_KEY nas variáveis privadas do Render." });
    }

    const question = String(req.body.question || "Descreva o que você vê e destaque o que é mais importante.").trim().slice(0, 1200);
    const imageData = req.file.buffer.toString("base64");
    const imageUrl = `data:${req.file.mimetype};base64,${imageData}`;

    const aiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        instructions: "Você é o assistente visual do UNIVERSAL AI GLASSES. Responda em português do Brasil, de forma clara, objetiva e útil. Não invente detalhes que não estejam visíveis. Se houver incerteza, diga isso.",
        input: [{
          role: "user",
          content: [
            { type: "input_text", text: question },
            { type: "input_image", image_url: imageUrl, detail: "high" }
          ]
        }],
        max_output_tokens: 500
      })
    });

    const payload = await aiResponse.json();
    if (!aiResponse.ok) {
      const message = payload?.error?.message || "Não foi possível concluir a análise de IA.";
      return res.status(aiResponse.status === 429 ? 429 : 502).json({ error: message });
    }

    let answer = payload.output_text;
    if (!answer && Array.isArray(payload.output)) {
      answer = payload.output.flatMap(item => item.content || [])
        .filter(item => item.type === "output_text")
        .map(item => item.text)
        .join("\n");
    }
    if (!answer) return res.status(502).json({ error: "A IA retornou uma resposta vazia. Tente novamente." });

    res.json({ answer: answer.trim() });
  } catch (error) {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "A imagem ultrapassa o limite de 8 MB." });
    }
    console.error("Falha na análise:", error.message);
    res.status(500).json({ error: error.message || "Erro interno. Tente novamente." });
  }
});

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || "Requisição inválida." });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`UNIVERSAL AI GLASSES MVP ativo na porta ${PORT}`);
});
