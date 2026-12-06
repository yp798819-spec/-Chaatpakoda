const totalQuestionsInput = document.getElementById('totalQuestions');
const posMarksInput = document.getElementById('posMarks');
const negMarksInput = document.getElementById('negMarks');
const buildBtn = document.getElementById('buildBtn');
const themeBtn = document.getElementById('themeBtn');
const calcBtn = document.getElementById('calcBtn');
const resetBtn = document.getElementById('resetBtn');
const omrGrid = document.getElementById('omrGrid');
const resultBar = document.getElementById('resultBar');
const modeHint = document.getElementById('modeHint');

let currentMode = 'student'; // 'student' | 'key'
let studentAnswers = {};
let answerKey = {};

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
function setupFileUpload(inputId, placeholderId, pdfFrameId, imgWrapId, imgId, targetTab) {
  const input = document.getElementById(inputId);
  const placeholder = document.getElementById(placeholderId);
  const pdfFrame = document.getElementById(pdfFrameId);
  const imgWrap = document.getElementById(imgWrapId);
  const img = document.getElementById(imgId);

  input.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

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

setupFileUpload('paperInput', 'paperPlaceholder', 'paperPdfFrame', 'paperImgWrap', 'paperImg', 'paperViewer');
setupFileUpload('omrPhotoInput', 'omrPhotoPlaceholder', 'omrPdfFrame', 'omrImgWrap', 'omrImg', 'omrPhotoViewer');

// Mode Switch (Student OMR vs Answer Key)
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentMode = btn.dataset.mode;

    modeHint.innerHTML =
      currentMode === 'student'
        ? 'अभी आप <strong>अपने उत्तर (Student OMR)</strong> भर रहे हैं।'
        : 'अब आप <strong>सही Answer Key</strong> मार्क कर रहे हैं (नीले रंग में दिखेगा)।';

    renderGrid();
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
  renderGrid();
});

buildBtn.addEventListener('click', renderGrid);

// Initial load
renderGrid();
