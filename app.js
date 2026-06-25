// App State
const state = {
  theme: 'light',
  audio: {
    context: null,
    isPlaying: false,
    source: 'mp3', // 'mp3' or 'tts'
    analyser: null,
    audioSourceNode: null,
    animationFrameId: null,
    tempo: 100, // BPM
    beatInterval: null,
    currentBeat: 0,
    synthNodes: [],
    speechQueue: [],
    currentLineIndex: -1,
    speechActive: false
  },
  dragGame: {
    score: 0,
    totalItems: 6,
    completed: false
  },
  quiz: {
    currentIndex: 0,
    score: 0,
    answers: []
  },
  timeline: {
    items: [
      { id: 1, text: "Despertarse", icon: "⏰", order: 0 },
      { id: 2, text: "Desayunar", icon: "🍳", order: 1 },
      { id: 3, text: "Estudiar en clase", icon: "🏫", order: 2 },
      { id: 4, text: "Almorzar", icon: "🥪", order: 3 }
    ]
  }
};

// Song Lyrics Database structured and timed exactly to the user's MP3 vocals timeline
const songLyrics = [
  { 
    text: "Antes de comer me lavo las manos, limpio limpio con agua y jabón. Después de comer limpio los platos y queda todo brillante como el sol. Antes es primero,", 
    type: "verse", 
    hasKeyword: "antes-despues", 
    start: 14.52, 
    end: 53.41 
  },
  { 
    text: "después viene luego, después viene luego.", 
    type: "chorus", 
    hasKeyword: "despues", 
    start: 53.41, 
    end: 58.51 
  },
  { 
    text: "Aprender español.", 
    type: "chorus", 
    hasKeyword: "none", 
    start: 58.51, 
    end: 63.92 
  },
  { 
    text: "Es como un gran juego. Es como un gran juego.", 
    type: "chorus", 
    hasKeyword: "none", 
    start: 63.92, 
    end: 72.64 
  },
  { 
    text: "Antes de dormir, me cepillo los dientes. Limpios y blancos, listos para soñar. Después de despertar saludo a la gente. Hola, buenos días, listos para empezar.", 
    type: "verse", 
    hasKeyword: "antes-despues", 
    start: 72.64, 
    end: 106.90 
  },
  { 
    text: "Antes es primero, después viene luego. Después viene luego. Aprender español es como un gran juego.", 
    type: "chorus", 
    hasKeyword: "antes-despues", 
    start: 106.90, 
    end: 123.67 
  },
  { 
    text: "Antes y después en mi día a día. Ordeno mis tareas con mucha alegría. Con mucha alegría.", 
    type: "chorus", 
    hasKeyword: "antes-despues", 
    start: 123.67, 
    end: 155.00 
  }
];

// Drag & Drop Items definition
const dragItems = [
  { id: "d1", text: "🧼 Lavarse las manos", category: "antes" },
  { id: "d2", text: "🍳 Cocinar la comida", category: "antes" },
  { id: "d3", text: "🍽️ Poner la mesa", category: "antes" },
  { id: "d4", text: "🧼 Lavar los platos", category: "despues" },
  { id: "d5", text: "🧹 Limpiar la mesa", category: "despues" },
  { id: "d6", text: "🍨 Comer el postre", category: "despues" }
];

// Quiz Questions
const quizQuestions = [
  {
    sentence: "___ de comer una manzana, la lavo con agua.",
    translation: "(Before eating an apple, I wash it with water.)",
    options: ["Antes", "Después"],
    correctIndex: 0
  },
  {
    sentence: "Me cepillo los dientes ___ de desayunar.",
    translation: "(I brush my teeth after having breakfast.)",
    options: ["antes", "después"],
    correctIndex: 1
  },
  {
    sentence: "___ de correr en el parque, tomo una ducha.",
    translation: "(After running in the park, I take a shower.)",
    options: ["Antes de", "Después de"],
    correctIndex: 1
  },
  {
    sentence: "Me pongo los zapatos ___ de salir a la calle.",
    translation: "(I put on my shoes before going out to the street.)",
    options: ["antes", "después"],
    correctIndex: 0
  },
  {
    sentence: "___ de apagar la luz, me duermo inmediatamente.",
    translation: "(After turning off the light, I fall asleep immediately.)",
    options: ["Antes de", "Después de"],
    correctIndex: 1
  }
];

// --- Audio Engine (Web Audio API) ---

function initAudioContext() {
  if (!state.audio.context) {
    state.audio.context = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (state.audio.context.state === 'suspended') {
    state.audio.context.resume();
  }
}

// Custom Synth: Play a kick drum sound
function playKickSound(time) {
  const ctx = state.audio.context;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  osc.frequency.setValueAtTime(150, time);
  osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.15);
  
  gain.gain.setValueAtTime(1, time);
  gain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);
  
  osc.start(time);
  osc.stop(time + 0.16);
  
  state.audio.synthNodes.push(osc);
}

// Custom Synth: Play a soft synth chord note
function playSynthNote(freq, time, duration, vol = 0.15) {
  const ctx = state.audio.context;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, time);
  
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(800, time);
  filter.frequency.exponentialRampToValueAtTime(300, time + duration);
  
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(vol, time + 0.05);
  gain.gain.setValueAtTime(vol, time + duration - 0.05);
  gain.gain.linearRampToValueAtTime(0, time + duration);
  
  osc.start(time);
  osc.stop(time + duration + 0.02);
  
  state.audio.synthNodes.push(osc);
}

// Play feedback beep sound (Chime / Buzzer)
function playFeedbackSound(isCorrect) {
  try {
    initAudioContext();
    const ctx = state.audio.context;
    const now = ctx.currentTime;
    
    if (isCorrect) {
      // Happy chime arpeggio
      playSynthNote(523.25, now, 0.1, 0.2); // C5
      playSynthNote(659.25, now + 0.08, 0.1, 0.2); // E5
      playSynthNote(783.99, now + 0.16, 0.2, 0.2); // G5
    } else {
      // Disappointed buzzer
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.linearRampToValueAtTime(130, now + 0.25);
      
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.25);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  } catch (e) {
    console.error("Audio feedback error:", e);
  }
}

// Synth Sequencer logic
function playSequencer() {
  if (!state.audio.isPlaying) return;
  
  const ctx = state.audio.context;
  const tempo = state.audio.tempo;
  const beatDuration = 60 / tempo; // Duration of one beat in seconds
  
  // Schedule sounds ahead
  const scheduleAheadTime = 0.1;
  let nextBeatTime = ctx.currentTime;
  
  state.audio.beatInterval = setInterval(() => {
    const now = ctx.currentTime;
    while (nextBeatTime < now + scheduleAheadTime) {
      scheduleBeat(state.audio.currentBeat, nextBeatTime);
      nextBeatTime += beatDuration;
      state.audio.currentBeat = (state.audio.currentBeat + 1) % 16;
    }
  }, 50);
}

// Define the beats and chord progression
// Chords: C (261.63, 329.63, 392.00) | G (196.00, 246.94, 293.66) | Am (220.00, 261.63, 440.00) | F (174.61, 220.00, 349.23)
const progressions = [
  [261.63, 329.63, 392.00], // C major (Beats 0-3)
  [196.00, 246.94, 293.66], // G major (Beats 4-7)
  [220.00, 261.63, 329.63], // A minor (Beats 8-11)
  [174.61, 220.00, 261.63]  // F major (Beats 12-15)
];

function scheduleBeat(beat, time) {
  // 1. Kick on 0, 4, 8, 12
  if (beat % 4 === 0) {
    playKickSound(time);
  }
  
  // 2. Play backing synth chords/notes rhythmically
  const currentChord = progressions[Math.floor(beat / 4)];
  if (beat % 2 === 0) {
    // Play root and fifth
    playSynthNote(currentChord[0], time, 0.2, 0.1);
    playSynthNote(currentChord[2], time, 0.2, 0.08);
  } else if (beat % 4 === 3) {
    // Play full chord short accent
    playSynthNote(currentChord[0], time, 0.1, 0.08);
    playSynthNote(currentChord[1], time, 0.1, 0.08);
    playSynthNote(currentChord[2], time, 0.1, 0.08);
  }
}

// --- Text To Speech Song Karaoke logic ---

function getSpanishVoice() {
  const voices = window.speechSynthesis.getVoices();
  // Try Spanish voices in order of preference
  const preferences = ['Microsoft Helena', 'Google español', 'es-ES', 'es-MX', 'es-'];
  for (const pref of preferences) {
    const found = voices.find(v => v.name.includes(pref) || v.lang.startsWith(pref));
    if (found) return found;
  }
  return voices.find(v => v.lang.startsWith('es')) || null;
}

function speakSongLine(index) {
  if (!state.audio.isPlaying || index >= songLyrics.length) {
    if (index >= songLyrics.length) {
      stopSong();
    }
    return;
  }
  
  state.audio.currentLineIndex = index;
  highlightLyricsLine(index);
  
  const line = songLyrics[index];
  const utterance = new SpeechSynthesisUtterance(line.text);
  
  // Set voice options
  const voice = getSpanishVoice();
  if (voice) utterance.voice = voice;
  utterance.lang = 'es-ES';
  
  // Adjust rate according to playback speed setting
  const speed = parseFloat(document.getElementById('speed-slider').value) || 1;
  utterance.rate = speed * 0.9; // Slightly slower than normal for A1 learners
  utterance.pitch = 1.1; // Make it cute/cheerful
  
  utterance.onstart = () => {
    state.audio.speechActive = true;
  };
  
  utterance.onend = () => {
    state.audio.speechActive = false;
    // Brief pause before next line to let the beat shine
    if (state.audio.isPlaying) {
      setTimeout(() => {
        speakSongLine(index + 1);
      }, 1500 / speed);
    }
  };
  
  utterance.onerror = (e) => {
    console.error("SpeechSynthesis error:", e);
    state.audio.speechActive = false;
    if (state.audio.isPlaying) {
      setTimeout(() => {
        speakSongLine(index + 1);
      }, 2000);
    }
  };
  
  window.speechSynthesis.speak(utterance);
}

function highlightLyricsLine(index) {
  const container = document.getElementById('lyrics-box');
  const lines = container.getElementsByClassName('lyrics-line');
  
  for (let i = 0; i < lines.length; i++) {
    lines[i].classList.remove('active');
  }
  
  if (lines[index]) {
    lines[index].classList.add('active');
    // Scroll active line into view smoothly
    lines[index].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

// Start Song playing
function startSong() {
  initAudioContext();
  state.audio.isPlaying = true;
  state.audio.currentBeat = 0;
  
  document.getElementById('play-song-btn').innerHTML = '⏸️ Pausar';
  document.getElementById('vinyl-disc').classList.add('playing');
  
  if (state.audio.source === 'mp3') {
    // MP3 Playback mode
    const audioEl = document.getElementById('gemini-audio');
    const speed = parseFloat(document.getElementById('speed-slider').value) || 1;
    audioEl.playbackRate = speed;
    
    const isLocalFile = window.location.protocol === 'file:';
    
    if (isLocalFile) {
      // Bypassing AudioContext routing to avoid CORS file:// security blocks
      console.log("Local protocol file:// detected. Running in offline fallback mode.");
      audioEl.play().catch(err => console.error("Playback error:", err));
      animateFallbackVisualizer();
    } else {
      try {
        // Connect Web Audio Analyser for real bouncing spectrum visualization
        if (!state.audio.audioSourceNode) {
          const ctx = state.audio.context;
          state.audio.audioSourceNode = ctx.createMediaElementSource(audioEl);
          state.audio.analyser = ctx.createAnalyser();
          state.audio.analyser.fftSize = 32;
          state.audio.audioSourceNode.connect(state.audio.analyser);
          state.audio.analyser.connect(ctx.destination);
        }
        audioEl.play().catch(err => console.error("Playback error:", err));
        animateRealVisualizer();
      } catch (e) {
        console.warn("Web Audio Routing blocked. Running in offline fallback mode.", e);
        audioEl.play().catch(err => console.error("Playback error:", err));
        animateFallbackVisualizer();
      }
    }
  } else {
    // Robotic Synthesizer & Speech mode
    window.speechSynthesis.cancel();
    playSequencer();
    speakSongLine(0);
  }
}

// Visualizer animation loop using Web Audio frequency analysis
function animateRealVisualizer() {
  if (!state.audio.isPlaying || state.audio.source !== 'mp3' || !state.audio.analyser) {
    return;
  }
  
  const bufferLength = state.audio.analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);
  state.audio.analyser.getByteFrequencyData(dataArray);
  
  const bars = document.querySelectorAll('.visualizer .bar');
  for (let i = 0; i < bars.length; i++) {
    // Read corresponding frequency bucket
    const val = dataArray[i] || 0;
    // Map scale from 0-255 to height 4px-26px
    const targetHeight = 4 + (val / 255) * 22;
    bars[i].style.height = `${targetHeight}px`;
  }
  
  state.audio.animationFrameId = requestAnimationFrame(animateRealVisualizer);
}

// Fallback visualizer animation (procedural bouncing) when running on local file:// protocol
function animateFallbackVisualizer() {
  if (!state.audio.isPlaying || state.audio.source !== 'mp3') {
    return;
  }
  
  const bars = document.querySelectorAll('.visualizer .bar');
  bars.forEach((bar, idx) => {
    // Generate organic pseudo-random heights for the bars
    const t = Date.now() * 0.005 + idx;
    const val = Math.abs(Math.sin(t * 1.5) * 0.5 + Math.cos(t * 0.7) * 0.5);
    const targetHeight = 4 + val * 22;
    bar.style.height = `${targetHeight}px`;
  });
  
  state.audio.animationFrameId = requestAnimationFrame(animateFallbackVisualizer);
}

// Pause/Stop Song
function stopSong() {
  state.audio.isPlaying = false;
  
  document.getElementById('play-song-btn').innerHTML = '▶️ Escuchar Canción';
  document.getElementById('vinyl-disc').classList.remove('playing');
  
  // Pause MP3 if playing
  const audioEl = document.getElementById('gemini-audio');
  audioEl.pause();
  
  if (state.audio.animationFrameId) {
    cancelAnimationFrame(state.audio.animationFrameId);
    state.audio.animationFrameId = null;
  }
  
  // Clear visualizer bars to flat
  const bars = document.querySelectorAll('.visualizer .bar');
  bars.forEach(bar => bar.style.height = '4px');
  
  // Clear sequencer clock
  if (state.audio.beatInterval) {
    clearInterval(state.audio.beatInterval);
    state.audio.beatInterval = null;
  }
  
  // Cancel speech
  window.speechSynthesis.cancel();
  state.audio.speechActive = false;
  
  // Stop existing node oscillators
  state.audio.synthNodes.forEach(node => {
    try { node.stop(); } catch(e) {}
  });
  state.audio.synthNodes = [];
}

// --- Drag & Drop Game Engine ---

function setupDragGame() {
  const pool = document.getElementById('draggable-pool');
  const columnAntes = document.getElementById('col-antes');
  const columnDespues = document.getElementById('col-despues');
  const feedback = document.getElementById('drag-feedback');
  
  pool.innerHTML = '';
  columnAntes.querySelectorAll('.drag-card').forEach(el => el.remove());
  columnDespues.querySelectorAll('.drag-card').forEach(el => el.remove());
  feedback.className = 'feedback-message';
  feedback.textContent = '';
  
  state.dragGame.score = 0;
  state.dragGame.completed = false;
  
  // Shuffle cards
  const shuffledItems = [...dragItems].sort(() => Math.random() - 0.5);
  
  shuffledItems.forEach(item => {
    const card = document.createElement('div');
    card.className = 'drag-card';
    card.id = item.id;
    card.draggable = true;
    card.textContent = item.text;
    card.setAttribute('data-category', item.category);
    
    // Drag Start
    card.addEventListener('dragstart', (e) => {
      card.classList.add('dragging');
      e.dataTransfer.setData('text/plain', item.id);
    });
    
    // Drag End
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
    });
    
    // Click-to-Move handler for ultimate tablet accessibility
    card.addEventListener('click', () => {
      handleCardClick(card);
    });
    
    pool.appendChild(card);
  });
}

// Make column drops operational
function setupDropZones() {
  const columns = document.querySelectorAll('.drag-column');
  const pool = document.getElementById('draggable-pool');
  
  columns.forEach(col => {
    col.addEventListener('dragover', (e) => {
      e.preventDefault();
      col.classList.add('drag-over');
    });
    
    col.addEventListener('dragleave', () => {
      col.classList.remove('drag-over');
    });
    
    col.addEventListener('drop', (e) => {
      e.preventDefault();
      col.classList.remove('drag-over');
      const cardId = e.dataTransfer.getData('text/plain');
      const card = document.getElementById(cardId);
      if (card) {
        handleDrop(card, col);
      }
    });
  });
  
  // Allow dropping back to pool
  pool.addEventListener('dragover', (e) => {
    e.preventDefault();
  });
  
  pool.addEventListener('drop', (e) => {
    e.preventDefault();
    const cardId = e.dataTransfer.getData('text/plain');
    const card = document.getElementById(cardId);
    if (card) {
      pool.appendChild(card);
      checkDragGameCompletion();
    }
  });
}

// Accessible click matching (Click card, then it alternates column, or click highlights card)
let selectedDragCard = null;

function handleCardClick(card) {
  // Remove selection from previous
  if (selectedDragCard && selectedDragCard !== card) {
    selectedDragCard.style.outline = 'none';
  }
  
  if (selectedDragCard === card) {
    // Deselect
    selectedDragCard.style.outline = 'none';
    selectedDragCard = null;
  } else {
    selectedDragCard = card;
    selectedDragCard.style.outline = '3px solid var(--primary)';
    
    // Suggest visual helper text
    const feedback = document.getElementById('drag-feedback');
    feedback.className = 'feedback-message success-message';
    feedback.textContent = '💡 Haz clic en la columna "Antes" o "Después" para mover la tarjeta.';
  }
}

// Add click listeners to columns to receive selected card
document.querySelectorAll('.drag-column').forEach(col => {
  col.addEventListener('click', (e) => {
    // Avoid triggering if clicking inside card
    if (selectedDragCard && !e.target.closest('.drag-card')) {
      handleDrop(selectedDragCard, col);
      selectedDragCard.style.outline = 'none';
      selectedDragCard = null;
    }
  });
});

// Main drop execution
function handleDrop(card, column) {
  const targetCategory = column.getAttribute('data-target');
  const cardCategory = card.getAttribute('data-category');
  const feedback = document.getElementById('drag-feedback');
  
  // Append card visually
  column.appendChild(card);
  
  // Verify correct column
  if (cardCategory === targetCategory) {
    feedback.className = 'feedback-message success-message';
    feedback.textContent = '¡Correcto! Excelente orden.';
    playFeedbackSound(true);
  } else {
    feedback.className = 'feedback-message error-message';
    feedback.textContent = '¡Oh, no! Piensa bien el orden de la rutina.';
    playFeedbackSound(false);
  }
  
  checkDragGameCompletion();
}

function checkDragGameCompletion() {
  const colAntes = document.getElementById('col-antes');
  const colDespues = document.getElementById('col-despues');
  const feedback = document.getElementById('drag-feedback');
  
  const countAntes = colAntes.querySelectorAll('.drag-card').length;
  const countDespues = colDespues.querySelectorAll('.drag-card').length;
  
  if (countAntes + countDespues === state.dragGame.totalItems) {
    // Verify everything is placed correctly
    let allCorrect = true;
    
    colAntes.querySelectorAll('.drag-card').forEach(card => {
      if (card.getAttribute('data-category') !== 'antes') allCorrect = false;
    });
    
    colDespues.querySelectorAll('.drag-card').forEach(card => {
      if (card.getAttribute('data-category') !== 'despues') allCorrect = false;
    });
    
    if (allCorrect) {
      feedback.className = 'feedback-message success-message celebrate';
      feedback.textContent = '🎉 ¡Enhorabuena! Has clasificado todas las rutinas correctamente.';
      state.dragGame.completed = true;
    } else {
      feedback.className = 'feedback-message error-message';
      feedback.textContent = 'Algunas actividades no están en el lugar correcto. ¡Inténtalo de nuevo!';
    }
  }
}

// --- Quiz Engine ---

function loadQuizQuestion() {
  const progressFill = document.getElementById('quiz-progress');
  const sentence = document.getElementById('quiz-sentence');
  const translation = document.getElementById('quiz-translation');
  const optionsGrid = document.getElementById('quiz-options');
  
  // Update progress bar
  const progressPercent = (state.quiz.currentIndex / quizQuestions.length) * 100;
  progressFill.style.width = `${progressPercent}%`;
  
  if (state.quiz.currentIndex >= quizQuestions.length) {
    showQuizResults();
    return;
  }
  
  const question = quizQuestions[state.quiz.currentIndex];
  
  // Insert placeholder in sentence
  sentence.innerHTML = question.sentence.replace('___', '<span class="quiz-blank" id="quiz-blank">...</span>');
  translation.textContent = question.translation;
  optionsGrid.innerHTML = '';
  
  question.options.forEach((opt, idx) => {
    const btn = document.createElement('button');
    btn.className = 'quiz-opt-btn';
    btn.textContent = opt;
    btn.addEventListener('click', () => handleQuizAnswer(idx, btn));
    optionsGrid.appendChild(btn);
  });
}

function handleQuizAnswer(selectedIdx, btnElement) {
  const question = quizQuestions[state.quiz.currentIndex];
  const blank = document.getElementById('quiz-blank');
  const buttons = document.querySelectorAll('.quiz-opt-btn');
  
  // Disable all buttons to prevent double clicking
  buttons.forEach(btn => btn.style.pointerEvents = 'none');
  
  // Update blank text
  blank.textContent = question.options[selectedIdx];
  blank.style.color = 'var(--text-main)';
  blank.style.borderBottom = '3px solid var(--success)';
  
  const isCorrect = selectedIdx === question.correctIndex;
  
  if (isCorrect) {
    btnElement.classList.add('correct');
    state.quiz.score++;
    playFeedbackSound(true);
  } else {
    btnElement.classList.add('incorrect');
    // Highlight correct one
    buttons[question.correctIndex].classList.add('correct');
    blank.style.borderBottom = '3px solid var(--error)';
    playFeedbackSound(false);
  }
  
  // Wait before loading next question
  setTimeout(() => {
    state.quiz.currentIndex++;
    loadQuizQuestion();
  }, 1800);
}

function showQuizResults() {
  const sentence = document.getElementById('quiz-sentence');
  const translation = document.getElementById('quiz-translation');
  const optionsGrid = document.getElementById('quiz-options');
  const progressFill = document.getElementById('quiz-progress');
  
  progressFill.style.width = '100%';
  
  sentence.textContent = `📊 ¡Has completado la actividad!`;
  translation.textContent = `Tu puntuación es ${state.quiz.score} de ${quizQuestions.length}.`;
  
  optionsGrid.innerHTML = `
    <button class="btn-primary" style="grid-column: span 2;" onclick="resetQuiz()">
      🔄 Intentar de nuevo
    </button>
  `;
}

function resetQuiz() {
  state.quiz.currentIndex = 0;
  state.quiz.score = 0;
  loadQuizQuestion();
}

// --- Timeline Activity ---

function renderTimeline() {
  const container = document.getElementById('timeline-list');
  container.innerHTML = '';
  
  // Sort items based on their current order state
  const sortedItems = [...state.timeline.items].sort((a, b) => a.order - b.order);
  
  sortedItems.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'timeline-row';
    
    const dot = document.createElement('div');
    dot.className = 'timeline-dot';
    dot.textContent = index + 1;
    
    const card = document.createElement('div');
    card.className = 'timeline-card';
    
    const content = document.createElement('div');
    content.className = 'timeline-card-content';
    
    const mainText = document.createElement('span');
    mainText.className = 'timeline-main-text';
    mainText.textContent = `${item.icon} ${item.text}`;
    
    const subText = document.createElement('span');
    subText.className = 'timeline-sub-text';
    subText.textContent = index === 0 ? "Primero de la rutina" : `Paso ${index + 1}`;
    
    content.appendChild(mainText);
    content.appendChild(subText);
    
    const btnGroup = document.createElement('div');
    btnGroup.className = 'timeline-btn-group';
    
    // Up Button
    const btnUp = document.createElement('button');
    btnUp.className = 'timeline-nav-btn';
    btnUp.innerHTML = '▲';
    btnUp.disabled = index === 0;
    btnUp.addEventListener('click', () => moveTimelineItem(index, -1));
    
    // Down Button
    const btnDown = document.createElement('button');
    btnDown.className = 'timeline-nav-btn';
    btnDown.innerHTML = '▼';
    btnDown.disabled = index === sortedItems.length - 1;
    btnDown.addEventListener('click', () => moveTimelineItem(index, 1));
    
    btnGroup.appendChild(btnUp);
    btnGroup.appendChild(btnDown);
    
    card.appendChild(content);
    card.appendChild(btnGroup);
    
    row.appendChild(dot);
    row.appendChild(card);
    
    container.appendChild(row);
  });
  
  updateTimelineSentences(sortedItems);
}

function moveTimelineItem(index, direction) {
  const sortedItems = [...state.timeline.items].sort((a, b) => a.order - b.order);
  
  // Swap orders
  const targetIndex = index + direction;
  const tempOrder = sortedItems[index].order;
  sortedItems[index].order = sortedItems[targetIndex].order;
  sortedItems[targetIndex].order = tempOrder;
  
  renderTimeline();
  playFeedbackSound(true);
}

function updateTimelineSentences(sortedItems) {
  const sentenceBox = document.getElementById('timeline-sentences');
  
  // Pick pairs for Antes/Después demonstration
  // E.g., Item 0 & Item 1
  const item1 = sortedItems[0].text.toLowerCase();
  const item2 = sortedItems[1].text.toLowerCase();
  const item3 = sortedItems[2].text.toLowerCase();
  const item4 = sortedItems[3].text.toLowerCase();
  
  sentenceBox.innerHTML = `
    <h4>Gramática en tiempo real:</h4>
    <p>1. <span class="highlight-antes">Antes de</span> <strong>${item2}</strong>, yo suelo <strong>${item1}</strong>.</p>
    <p style="margin-top: 0.5rem;">2. <span class="highlight-despues">Después de</span> <strong>${item2}</strong>, yo voy a <strong>${item3}</strong>.</p>
    <p style="margin-top: 0.5rem;">3. <span class="highlight-antes">Antes de</span> <strong>${item4}</strong>, tengo que <strong>${item3}</strong>.</p>
  `;
}

// --- Navigation & Theme ---

function setupTabs() {
  const buttons = document.querySelectorAll('.tab-btn');
  const contents = document.querySelectorAll('.tab-content');
  
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabTarget = btn.getAttribute('data-tab');
      
      buttons.forEach(b => b.classList.remove('active'));
      contents.forEach(c => c.classList.remove('active'));
      
      btn.classList.add('active');
      document.getElementById(tabTarget).classList.add('active');
      
      // Stop the song if user navigates away from singing tab
      if (tabTarget !== 'tab-cantamos' && state.audio.isPlaying) {
        stopSong();
      }
    });
  });
}

function toggleTheme() {
  const html = document.documentElement;
  const btn = document.getElementById('theme-toggle-btn');
  
  if (state.theme === 'light') {
    state.theme = 'dark';
    html.setAttribute('data-theme', 'dark');
    btn.textContent = '☀️';
    localStorage.setItem('theme', 'dark');
  } else {
    state.theme = 'light';
    html.removeAttribute('data-theme');
    btn.textContent = '🌙';
    localStorage.setItem('theme', 'light');
  }
}

function loadSavedTheme() {
  const saved = localStorage.getItem('theme');
  if (saved === 'dark') {
    state.theme = 'dark';
    document.documentElement.setAttribute('data-theme', 'dark');
    document.getElementById('theme-toggle-btn').textContent = '☀️';
  }
}

// Populate the lyrics HTML elements once
function populateLyrics() {
  const container = document.getElementById('lyrics-box');
  container.innerHTML = '';
  
  songLyrics.forEach((line, index) => {
    const p = document.createElement('p');
    p.className = 'lyrics-line';
    
    // Highlight syntax keywords safely without matching inside tags
    let innerHtml = line.text;
    if (line.hasKeyword === 'antes') {
      innerHtml = innerHtml.replace(/antes(?![^<>]*>)/gi, (match) => `<span class="highlight-antes">${match}</span>`);
    } else if (line.hasKeyword === 'despues') {
      innerHtml = innerHtml.replace(/después(?![^<>]*>)/gi, (match) => `<span class="highlight-despues">${match}</span>`);
    } else if (line.hasKeyword === 'antes-despues') {
      innerHtml = innerHtml.replace(/después(?![^<>]*>)/gi, (match) => `<span class="highlight-despues">${match}</span>`);
      innerHtml = innerHtml.replace(/antes(?![^<>]*>)/gi, (match) => `<span class="highlight-antes">${match}</span>`);
    }
    
    p.innerHTML = innerHtml;
    
    // Clicking a line highlights it and seeks audio in MP3 mode, or skips speech in TTS mode
    p.addEventListener('click', () => {
      if (state.audio.source === 'mp3') {
        const audioEl = document.getElementById('gemini-audio');
        audioEl.currentTime = line.start;
        highlightLyricsLine(index);
      } else {
        if (state.audio.isPlaying) {
          window.speechSynthesis.cancel();
          speakSongLine(index);
        } else {
          highlightLyricsLine(index);
        }
      }
    });
    
    container.appendChild(p);
  });
}

// Global setup
document.addEventListener('DOMContentLoaded', () => {
  // Theme load
  loadSavedTheme();
  
  // Binding static events
  document.getElementById('theme-toggle-btn').addEventListener('click', toggleTheme);
  
  document.getElementById('play-song-btn').addEventListener('click', () => {
    if (state.audio.isPlaying) {
      stopSong();
    } else {
      startSong();
    }
  });
  
  document.getElementById('reset-drag-btn').addEventListener('click', setupDragGame);
  
  // Setup MP3 vs TTS Toggle buttons
  const btnMp3 = document.getElementById('source-mp3');
  const btnTts = document.getElementById('source-tts');
  
  btnMp3.addEventListener('click', () => {
    stopSong();
    state.audio.source = 'mp3';
    btnMp3.classList.add('active');
    btnTts.classList.remove('active');
  });
  
  btnTts.addEventListener('click', () => {
    stopSong();
    state.audio.source = 'tts';
    btnTts.classList.add('active');
    btnMp3.classList.remove('active');
  });

  // Track MP3 playback time for karaoke highlights
  const audioEl = document.getElementById('gemini-audio');
  audioEl.addEventListener('timeupdate', () => {
    if (state.audio.isPlaying && state.audio.source === 'mp3') {
      const curTime = audioEl.currentTime;
      const activeIdx = songLyrics.findIndex(line => curTime >= line.start && curTime < line.end);
      if (activeIdx !== -1 && activeIdx !== state.audio.currentLineIndex) {
        state.audio.currentLineIndex = activeIdx;
        highlightLyricsLine(activeIdx);
      }
    }
  });

  // Setup MP3 ended event handler
  audioEl.addEventListener('ended', () => {
    if (state.audio.source === 'mp3') {
      stopSong();
    }
  });

  // Handle live speed slider adjustment
  document.getElementById('speed-slider').addEventListener('input', (e) => {
    if (state.audio.isPlaying && state.audio.source === 'mp3') {
      audioEl.playbackRate = parseFloat(e.target.value) || 1;
    }
  });
  
  // Init modules
  populateLyrics();
  setupTabs();
  setupDragGame();
  setupDropZones();
  loadQuizQuestion();
  renderTimeline();
});

// Cleanup speech if window is closed
window.addEventListener('beforeunload', () => {
  window.speechSynthesis.cancel();
});
