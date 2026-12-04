const imageInput = document.getElementById("imageInput");
const preview = document.getElementById("preview");
const previewImage = document.getElementById("previewImage");
const captureBtn = document.getElementById("captureBtn");
const chooseBtn = document.getElementById("chooseBtn");
const analyzeBtn = document.getElementById("analyzeBtn");
const consent = document.getElementById("consent");
const question = document.getElementById("question");
const result = document.getElementById("result");
const statusText = document.getElementById("statusText");
const speakBtn = document.getElementById("speakBtn");
const stopBtn = document.getElementById("stopBtn");
let selectedFile = null;
let previewUrl = null;
let answerText = "";

const loginGate = document.getElementById("loginGate");
const appShell = document.getElementById("appShell");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
async function checkSession() {
  try {
    const response = await fetch("/api/session");
    const data = await response.json();
    loginGate.hidden = data.authenticated;
    appShell.hidden = !data.authenticated;
  } catch {
    loginGate.hidden = false;
    appShell.hidden = true;
    loginError.textContent = "Não foi possível verificar o acesso. Atualize a página.";
  }
}
loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  loginError.textContent = "";
  const button = loginForm.querySelector("button");
  button.disabled = true;
  try {
    const response = await fetch("/api/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: document.getElementById("loginPassword").value })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível entrar.");
    loginForm.reset();
    await checkSession();
  } catch (error) { loginError.textContent = error.message; }
  finally { button.disabled = false; }
});
checkSession();

captureBtn.addEventListener("click", () => imageInput.click());
chooseBtn.addEventListener("click", () => imageInput.click());
imageInput.addEventListener("change", () => {
  const file = imageInput.files?.[0];
  if (!file) return;
  if (file.size > 8 * 1024 * 1024) {
    setStatus("A imagem ultrapassa 8 MB. Escolha uma imagem menor.", true);
    imageInput.value = "";
    return;
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    setStatus("Formato não suportado. Use JPG, PNG ou WEBP.", true);
    imageInput.value = "";
    return;
  }

  // Consentimento deve ser renovado para cada imagem selecionada.
  consent.checked = false;
  updateButton();
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  selectedFile = file;
  previewUrl = URL.createObjectURL(file);
  previewImage.src = previewUrl;
  preview.classList.add("has-image");
  answerText = "";
  setResult("A resposta aparecerá aqui após a análise.", true);
  speakBtn.disabled = true;
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  stopBtn.disabled = true;
  setStatus("Imagem selecionada. Autorize o envio desta imagem para continuar.");
});

consent.addEventListener("change", updateButton);
function updateButton() {
  analyzeBtn.disabled = !(selectedFile && consent.checked);
}
function setStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.classList.toggle("error", isError);
}
function setResult(message, isEmpty = false) {
  result.textContent = message;
  result.classList.toggle("empty", isEmpty);
}

analyzeBtn.addEventListener("click", async () => {
  if (!selectedFile || !consent.checked) return;
  analyzeBtn.disabled = true;
  captureBtn.disabled = true;
  chooseBtn.disabled = true;
  speakBtn.disabled = true;
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  stopBtn.disabled = true;
  setResult("Analisando a imagem…");
  setStatus("Enviando imagem para análise segura. Isso pode levar alguns segundos.");
  const form = new FormData();
  form.append("image", selectedFile);
  form.append("question", question.value.trim());
  try {
    const response = await fetch("/api/analyze", { method: "POST", body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível analisar a imagem.");
    answerText = data.answer;
    setResult(answerText);
    speakBtn.disabled = !("speechSynthesis" in window);
    setStatus("Análise concluída. A imagem não foi salva pelo aplicativo.");
  } catch (error) {
    setResult(error.message, true);
    setStatus("Não foi possível concluir a análise.", true);
  } finally {
    analyzeBtn.disabled = !(selectedFile && consent.checked);
    captureBtn.disabled = false;
    chooseBtn.disabled = false;
  }
});

speakBtn.addEventListener("click", () => {
  if (!answerText || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(answerText);
  utterance.lang = "pt-BR";
  utterance.rate = 1;
  utterance.onstart = () => { stopBtn.disabled = false; };
  utterance.onend = () => { stopBtn.disabled = true; };
  utterance.onerror = () => { stopBtn.disabled = true; };
  window.speechSynthesis.speak(utterance);
});
stopBtn.addEventListener("click", () => {
  window.speechSynthesis.cancel();
  stopBtn.disabled = true;
});
