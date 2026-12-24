(() => {
  const STORAGE_KEY = 'torre_sabesp_current_note_v1';
  const THEME_KEY = 'torre_sabesp_theme_v1';

  const noteSheet = document.getElementById('noteSheet');
  const noteTitle = document.getElementById('noteTitle');
  const noteContent = document.getElementById('noteContent');
  const noteStats = document.getElementById('noteStats');
  const saveStatus = document.getElementById('saveStatus');
  const saveStatusText = document.getElementById('saveStatusText');
  const downloadBtn = document.getElementById('downloadBtn');
  const newNoteBtn = document.getElementById('newNoteBtn');
  const themeBtn = document.getElementById('themeBtn');
  const toast = document.getElementById('toast');
  const toastText = document.getElementById('toastText');
  const toastUndoBtn = document.getElementById('toastUndoBtn');

  let saveTimer = null;
  let toastTimer = null;
  let discardedSnapshot = null;

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
    } catch (_) {}

    if (saved === 'dark' || saved === 'light') {
      document.documentElement.setAttribute('data-theme', saved);
    }
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (_) {}
  }

  function loadNote() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      noteTitle.value = typeof data.title === 'string' ? data.title : '';
      noteContent.value = typeof data.content === 'string' ? data.content : '';
    } catch (_) {}
  }

  function persistNote() {
    const title = noteTitle.value;
    const content = noteContent.value;

    try {
      if (!title && !content) {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ title, content }));
      }
    } catch (_) {}

    saveStatus.classList.remove('is-saving');
    saveStatusText.textContent = title || content ? 'Salvo' : 'Pronto';
  }

  function scheduleSave() {
    saveStatus.classList.add('is-saving');
    saveStatusText.textContent = 'Salvando...';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistNote, 260);
  }

  function updateStats() {
    const text = noteContent.value;
    const chars = text.length;
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const lines = text ? text.split(/\r\n|\r|\n/).length : 0;

    const lineLabel = lines === 1 ? 'linha' : 'linhas';
    const wordLabel = words === 1 ? 'palavra' : 'palavras';
    const charLabel = chars === 1 ? 'caractere' : 'caracteres';

    noteStats.textContent = `${lines} ${lineLabel} · ${words} ${wordLabel} · ${chars} ${charLabel}`;
  }

  function showToast(message, { undo = false, duration = 3400 } = {}) {
    clearTimeout(toastTimer);
    toastText.textContent = message;
    toastUndoBtn.hidden = !undo;
    toast.hidden = false;

    toastTimer = setTimeout(() => {
      toast.hidden = true;
      toastUndoBtn.hidden = true;
      if (undo) {
        discardedSnapshot = null;
      }
    }, duration);
  }

  function sanitizeFilename(name) {
    return name
      .trim()
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 80);
  }

  function formatTimestamp(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(date.getMinutes())}`;
  }

  function downloadCurrentNote() {
    const title = noteTitle.value.trim();
    const content = noteContent.value;

    if (!title && !content.trim()) {
      showToast('O bloco está vazio.');
      noteContent.focus();
      return;
    }

    const fileBody = title ? (content ? `${title}\n\n${content}` : title) : content;
    const baseName = sanitizeFilename(title) || `torre-sabesp-${formatTimestamp(new Date())}`;
    const filename = `${baseName}.txt`;

    const blob = new Blob([fileBody], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Baixado: ${filename}`);
  }

  function playNewSheetAnimation() {
    noteSheet.classList.remove('sheet-enter');
    // Força reflow para reiniciar a animação
    void noteSheet.offsetWidth;
    noteSheet.classList.add('sheet-enter');
  }

  function createNewNote() {
    const hadContent = Boolean(noteTitle.value.trim() || noteContent.value.trim());

    if (hadContent) {
      discardedSnapshot = {
        title: noteTitle.value,
        content: noteContent.value
      };
    } else {
      discardedSnapshot = null;
    }

    clearTimeout(saveTimer);
    noteTitle.value = '';
    noteContent.value = '';

    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}

    updateStats();
    saveStatus.classList.remove('is-saving');
    saveStatusText.textContent = 'Pronto';
    playNewSheetAnimation();
    noteContent.focus();

    if (hadContent) {
      showToast('Bloco anterior removido. Novo bloco aberto.', { undo: true, duration: 6000 });
    } else {
      showToast('Novo bloco aberto.');
    }
  }

  function undoNewNote() {
    if (!discardedSnapshot) return;
    noteTitle.value = discardedSnapshot.title;
    noteContent.value = discardedSnapshot.content;
    discardedSnapshot = null;

    clearTimeout(toastTimer);
    toast.hidden = true;
    toastUndoBtn.hidden = true;

    updateStats();
    persistNote();
    noteContent.focus();
    showToast('Bloco anterior restaurado.');
  }

  // Eventos
  noteTitle.addEventListener('input', scheduleSave);
  noteContent.addEventListener('input', () => {
    updateStats();
    scheduleSave();
  });

  downloadBtn.addEventListener('click', downloadCurrentNote);
  newNoteBtn.addEventListener('click', createNewNote);
  themeBtn.addEventListener('click', toggleTheme);
  toastUndoBtn.addEventListener('click', undoNewNote);

  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      downloadCurrentNote();
      return;
    }

    if (event.altKey && event.key.toLowerCase() === 'n') {
      event.preventDefault();
      createNewNote();
    }
  });

  // Inicialização
  initTheme();
  loadNote();
  updateStats();
  persistNote();
  noteContent.focus();
})();
