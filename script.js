const totalQuestionsInput = document.getElementById('totalQuestions');
const posMarksInput = document.getElementById('posMarks');
const negMarksInput = document.getElementById('negMarks');
const apiKeyInput = document.getElementById('apiKeyInput');
const buildBtn = document.getElementById('buildBtn');
const themeBtn = document.getElementById('themeBtn');
const aiKeyBtn = document.getElementById('aiKeyBtn');
const calcBtn = document.getElementById('calcBtn');
const resetBtn = document.getElementById('resetBtn');
const omrGrid = document.getElementById('omrGrid');
const resultBar = document.getElementById('resultBar');
const modeHint = document.getElementById('modeHint');
const aiStatus = document.getElementById('aiStatus');

const API_KEY_STORAGE = 'omr_gemini_api_key';

let currentMode = 'student'; // 'student' | 'key'
let studentAnswers = {};
let answerKey = {};
let uploadedPaperFile = null;

// Load saved Gemini API key if available
const savedApiKey = localStorage.getItem(API_KEY_STORAGE);
if (savedApiKey && apiKeyInput) {
  apiKeyInput.value = savedApiKey;
}

if (apiKeyInput) {
  apiKeyInput.addEventListener('change', () => {
    localStorage.setItem(API_KEY_STORAGE, apiKeyInput.value.trim());
  });
}

// Theme Toggle
themeBtn.addEventListener('click', () => {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  document.documentElement.setAttribute('data-theme', isDark ? 'light' : 'dark');
});

// Viewer Tabs (Question Paper vs OMR/Key Photo)
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.viewer-box').forEach((v) => v.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(tab.dataset.target).classList.add('active');
  });
});

// Handle File Uploads (PDF or Photo)
function setupFileUpload(inputId, placeholderId, pdfFrameId, imgWrapId, imgId, targetTab, isPaper = false) {
  const input = document.getElementById(inputId);
  const placeholder = document.getElementById(placeholderId);
  const pdfFrame = document.getElementById(pdfFrameId);
  const imgWrap = document.getElementById(imgWrapId);
  const img = document.getElementById(imgId);

  input.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (isPaper) {
      uploadedPaperFile = file;
      if (aiStatus) aiStatus.textContent = `Paper ready: ${file.name}`;
    }

    // Switch automatically to the uploaded viewer tab
    document.querySelector(`.tab[data-target="${targetTab}"]`).click();

    const fileURL = URL.createObjectURL(file);
    placeholder.classList.add('hidden');

    if (file.type === 'application/pdf') {
      imgWrap.classList.add('hidden');
      pdfFrame.src = fileURL;
      pdfFrame.classList.remove('hidden');
    } else {
      pdfFrame.classList.add('hidden');
      img.src = fileURL;
      imgWrap.classList.remove('hidden');
    }
  });
}

setupFileUpload('paperInput', 'paperPlaceholder', 'paperPdfFrame', 'paperImgWrap', 'paperImg', 'paperViewer', true);
setupFileUpload('omrPhotoInput', 'omrPhotoPlaceholder', 'omrPdfFrame', 'omrImgWrap', 'omrImg', 'omrPhotoViewer', false);

// Mode Switch (Student OMR vs Answer Key)
function setMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.mode-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === mode);
  });

  modeHint.innerHTML =
    currentMode === 'student'
      ? 'अभी आप <strong>अपने उत्तर (Student OMR)</strong> भर रहे हैं।'
      : 'अब आप <strong>सही Answer Key</strong> मार्क कर रहे हैं (नीले रंग में दिखेगा)।';

  renderGrid();
}

document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    setMode(btn.dataset.mode);
  });
});

// Build OMR Bubbles
function renderGrid() {
  const total = Math.min(Math.max(parseInt(totalQuestionsInput.value) || 100, 1), 250);
  omrGrid.innerHTML = '';

  for (let i = 1; i <= total; i++) {
    const row = document.createElement('div');
    row.className = 'q-row';
    row.id = `q-row-${i}`;

    const num = document.createElement('span');
    num.className = 'q-num';
    num.textContent = `${i}.`;

    const bubbles = document.createElement('div');
    bubbles.className = 'bubbles';

    ['A', 'B', 'C', 'D'].forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bubble';
      btn.textContent = opt;

      if (currentMode === 'student' && studentAnswers[i] === opt) {
        btn.classList.add('selected-student');
      } else if (currentMode === 'key' && answerKey[i] === opt) {
        btn.classList.add('selected-key');
      }

      btn.addEventListener('click', () => {
        if (currentMode === 'student') {
          studentAnswers[i] = studentAnswers[i] === opt ? null : opt;
        } else {
          answerKey[i] = answerKey[i] === opt ? null : opt;
        }
        renderGrid();
      });

      bubbles.appendChild(btn);
    });

    row.appendChild(num);
    row.appendChild(bubbles);
    omrGrid.appendChild(row);
  }
}

// Convert File to Base64 for Gemini API
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1];
      if (!base64) {
        reject(new Error('File encode nahi ho saki.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('File padhne mein dikkat aayi.'));
    reader.readAsDataURL(file);
  });
}

// Generate Answer Key automatically from uploaded Question Paper using AI
async function generateAnswerKeyWithAI() {
  const apiKey = apiKeyInput ? apiKeyInput.value.trim() : '';
  if (!apiKey) {
    if (aiStatus) aiStatus.textContent = 'पहले ऊपर Gemini API Key डालें।';
    return;
  }
  localStorage.setItem(API_KEY_STORAGE, apiKey);

  if (!uploadedPaperFile) {
    if (aiStatus) aiStatus.textContent = 'पहले Paper (PDF/Photo) अपलोड करें।';
    return;
  }

  const total = Math.min(Math.max(parseInt(totalQuestionsInput.value) || 100, 1), 250);

  if (aiKeyBtn) aiKeyBtn.disabled = true;
  if (aiStatus) aiStatus.textContent = 'AI Question Paper पढ़ कर सही उत्तर निकाल रहा है...';

  try {
    const base64Data = await fileToBase64(uploadedPaperFile);
    const mimeType = uploadedPaperFile.type || 'image/jpeg';

    const prompt = [
      `Read this multiple-choice question paper carefully and determine the most accurate answer option ("A", "B", "C", or "D") for questions 1 to ${total}.`,
      `Return ONLY a valid JSON object mapping question number strings to "A", "B", "C", or "D".`,
      `Example: {"1":"C","2":"A","3":"B"}. Do not include markdown code fences or extra explanations.`
    ].join(' ');

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: base64Data
                }
              }
            ]
          }
        ]
      })
    });

    if (!response.ok) {
      throw new Error(`Gemini API error (${response.status})`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/```json|```/gi, '').trim();
    const parsed = JSON.parse(cleaned);

    answerKey = {};
    let countFilled = 0;

    for (let i = 1; i <= total; i++) {
      const val = String(parsed[String(i)] || parsed[i] || '').trim().toUpperCase();
      if (['A', 'B', 'C', 'D'].includes(val)) {
        answerKey[i] = val;
        countFilled++;
      }
    }

    setMode('key');
    if (aiStatus) {
      aiStatus.textContent = `AI ने ${countFilled}/${total} प्रश्नों की Answer Key भर दी।`;
    }
  } catch (err) {
    if (aiStatus) {
      aiStatus.textContent = `AI Key error: ${err.message}`;
    }
  } finally {
    if (aiKeyBtn) aiKeyBtn.disabled = false;
  }
}

if (aiKeyBtn) {
  aiKeyBtn.addEventListener('click', generateAnswerKeyWithAI);
}

// Calculate Result
calcBtn.addEventListener('click', () => {
  const total = Math.min(Math.max(parseInt(totalQuestionsInput.value) || 100, 1), 250);
  const pos = parseFloat(posMarksInput.value) || 0;
  const neg = parseFloat(negMarksInput.value) || 0;

  let correct = 0;
  let wrong = 0;
  let skipped = 0;

  for (let i = 1; i <= total; i++) {
    const row = document.getElementById(`q-row-${i}`);
    row.classList.remove('is-correct', 'is-wrong');

    const stu = studentAnswers[i];
    const key = answerKey[i];

    if (!stu) {
      skipped++;
    } else if (key) {
      if (stu === key) {
        correct++;
        row.classList.add('is-correct');
      } else {
        wrong++;
        row.classList.add('is-wrong');
      }
    }
  }

  const score = (correct * pos - wrong * neg).toFixed(2);
  document.getElementById('finalScore').textContent = score;
  document.getElementById('correctCount').textContent = correct;
  document.getElementById('wrongCount').textContent = wrong;
  document.getElementById('skipCount').textContent = skipped;
  resultBar.classList.remove('hidden');
});

// Reset All
resetBtn.addEventListener('click', () => {
  studentAnswers = {};
  answerKey = {};
  resultBar.classList.add('hidden');
  if (aiStatus) aiStatus.textContent = '';
  renderGrid();
});

buildBtn.addEventListener('click', renderGrid);

// Initial load
renderGrid();
