let state = {
  notesData: { subjects: [], notes: [] },
  flashcardsData: { decks: [] },
  portals: [],
  settings: {
    activePortalId: 'classroom',
    portalPanelOpen: false,
    portalPanelWidth: 520,
    theme: 'dark'
  },
  activeSubjectId: 'general',
  activeNoteId: null,
  activeDeckId: null,
  studyIndex: 0,
  studyFlipped: false,
  noteSearch: ''
};

let saveTimer = null;

function uid(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getActivePortal() {
  return state.portals.find((p) => p.id === state.settings.activePortalId) || state.portals[0];
}

function applyTheme() {
  const isLight = state.settings.theme === 'light';
  document.body.classList.toggle('theme-light', isLight);
  document.body.classList.toggle('theme-dark', !isLight);
  const themeBtn = document.getElementById('menu-toggle-theme-btn');
  if (themeBtn) {
    themeBtn.textContent = isLight ? 'Switch to Dark Theme' : 'Switch to Light Theme';
  }
}

function openInputModal({ title, label1, placeholder1 = '', value1 = '', label2 = null, placeholder2 = '', value2 = '' }) {
  return new Promise((resolve) => {
    const backdrop = document.getElementById('generic-modal');
    const titleEl = document.getElementById('generic-modal-title');
    const f1Label = document.getElementById('generic-field-1-label');
    const f1Input = document.getElementById('generic-field-1-input');
    const f2Wrap = document.getElementById('generic-field-2-wrap');
    const f2Label = document.getElementById('generic-field-2-label');
    const f2Input = document.getElementById('generic-field-2-input');
    const form = document.getElementById('generic-modal-form');
    const cancelBtn = document.getElementById('generic-cancel-btn');

    titleEl.textContent = title;
    f1Label.textContent = label1;
    f1Input.value = value1;
    f1Input.placeholder = placeholder1;

    if (label2) {
      f2Wrap.classList.remove('hidden');
      f2Label.textContent = label2;
      f2Input.value = value2;
      f2Input.placeholder = placeholder2;
      f2Input.required = true;
    } else {
      f2Wrap.classList.add('hidden');
      f2Input.value = '';
      f2Input.required = false;
    }

    const cleanup = () => {
      backdrop.classList.add('hidden');
      form.removeEventListener('submit', onSubmit);
      cancelBtn.removeEventListener('click', onCancel);
    };

    const onSubmit = (e) => {
      e.preventDefault();
      const v1 = f1Input.value.trim();
      const v2 = f2Input.value.trim();
      cleanup();
      resolve(label2 ? { v1, v2 } : { v1 });
    };

    const onCancel = () => {
      cleanup();
      resolve(null);
    };

    form.addEventListener('submit', onSubmit);
    cancelBtn.addEventListener('click', onCancel);
    backdrop.classList.remove('hidden');
    f1Input.focus();
  });
}

async function persistSettings() {
  state.settings = await window.studentyAPI.saveSettings(state.settings);
}

async function persistNotes() {
  const statusEl = document.getElementById('note-save-status');
  statusEl.textContent = 'Saving...';
  await window.studentyAPI.saveNotes(state.notesData);
  statusEl.textContent = `Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

function scheduleNotesSave() {
  clearTimeout(saveTimer);
  document.getElementById('note-save-status').textContent = 'Saving...';
  saveTimer = setTimeout(() => {
    persistNotes();
  }, 300);
}

async function persistFlashcards() {
  await window.studentyAPI.saveFlashcards(state.flashcardsData);
}

async function persistPortals() {
  state.portals = await window.studentyAPI.savePortals(state.portals);
}

// --- Navigation ---
function switchSection(sectionName) {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    const active = btn.dataset.section === sectionName;
    btn.classList.toggle('active', active);
    if (active) {
      document.getElementById('header-section-title').textContent = btn.dataset.label || 'Studenty';
    }
  });
  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `section-${sectionName}`);
  });
}

// --- Portal Slide-Over & Settings ---
function renderPortalUI() {
  const active = getActivePortal();
  if (!active) return;

  document.getElementById('header-portal-name').textContent = active.name;
  document.getElementById('header-portal-dot').style.background = active.color || '#3b82f6';
  document.getElementById('portal-home-title').textContent = active.name;
  document.getElementById('portal-home-url').textContent = active.url;
  document.getElementById('portal-home-dot').style.background = active.color || '#3b82f6';
  document.getElementById('portal-panel-title').textContent = `${active.name} — ${active.url}`;

  const panel = document.getElementById('portal-panel');
  const label = document.getElementById('panel-state-label');
  if (state.settings.portalPanelOpen) {
    panel.classList.remove('collapsed');
    panel.style.width = `${state.settings.portalPanelWidth || 520}px`;
    label.textContent = 'Hide';
  } else {
    panel.classList.add('collapsed');
    label.textContent = 'Open';
  }

  const webview = document.getElementById('portal-webview');
  if (state.settings.portalPanelOpen && !webview.getAttribute('src')) {
    webview.setAttribute('src', active.url);
  }

  // Settings dropdown list
  const settingsList = document.getElementById('settings-portal-list');
  settingsList.innerHTML = '';
  state.portals.forEach((portal) => {
    const btn = document.createElement('button');
    btn.className = `settings-portal-item ${portal.id === active.id ? 'active' : ''}`;
    btn.innerHTML = `<span>${portal.name}</span><span>${portal.id === active.id ? '✓' : ''}</span>`;
    btn.addEventListener('click', () => {
      selectPortal(portal.id, true);
      document.getElementById('settings-menu').classList.add('hidden');
    });
    settingsList.appendChild(btn);
  });

  // Portal Home quick cards & Portals management grid
  const quickGrid = document.getElementById('portal-home-quick-grid');
  const manageGrid = document.getElementById('portals-manage-grid');
  quickGrid.innerHTML = '';
  manageGrid.innerHTML = '';

  state.portals.forEach((portal) => {
    const isActive = portal.id === active.id;

    const qCard = document.createElement('div');
    qCard.className = `portal-card ${isActive ? 'active' : ''}`;
    qCard.innerHTML = `
      <strong>${portal.name}</strong>
      <span class="muted-text">${portal.url}</span>
      <div class="portal-card-actions">
        <button class="primary-btn">${isActive ? 'Open Panel' : 'Switch & Open'}</button>
      </div>
    `;
    qCard.querySelector('button').addEventListener('click', () => selectPortal(portal.id, true));
    quickGrid.appendChild(qCard);

    const mCard = document.createElement('div');
    mCard.className = `portal-card ${isActive ? 'active' : ''}`;
    mCard.innerHTML = `
      <strong>${portal.name}</strong>
      <span class="muted-text">${portal.url}</span>
      <div class="portal-card-actions">
        <button class="primary-btn use-btn">${isActive ? 'Active' : 'Use Portal'}</button>
        ${portal.builtin ? '' : '<button class="danger-btn del-btn">Remove</button>'}
      </div>
    `;
    mCard.querySelector('.use-btn').addEventListener('click', () => selectPortal(portal.id, true));
    const delBtn = mCard.querySelector('.del-btn');
    if (delBtn) {
      delBtn.addEventListener('click', async () => {
        state.portals = state.portals.filter((p) => p.id !== portal.id);
        if (state.settings.activePortalId === portal.id) {
          state.settings.activePortalId = state.portals[0]?.id || 'classroom';
        }
        await persistPortals();
        await persistSettings();
        renderPortalUI();
      });
    }
    manageGrid.appendChild(mCard);
  });
}

async function selectPortal(portalId, openPanel = true) {
  state.settings.activePortalId = portalId;
  if (openPanel) {
    state.settings.portalPanelOpen = true;
  }
  await persistSettings();
  const webview = document.getElementById('portal-webview');
  const active = getActivePortal();
  if (active) {
    webview.setAttribute('src', active.url);
  }
  renderPortalUI();
}

async function addCustomPortal(name, url) {
  const cleanName = name.trim();
  let cleanUrl = url.trim();
  if (!cleanName || !cleanUrl) return;
  if (!/^https?:\/\//i.test(cleanUrl)) {
    cleanUrl = `https://${cleanUrl}`;
  }

  const newPortal = {
    id: uid('portal'),
    name: cleanName,
    url: cleanUrl,
    builtin: false,
    color: '#06b6d4'
  };
  state.portals.push(newPortal);
  await persistPortals();
  await selectPortal(newPortal.id, true);
}

// --- Notebook ---
function updateWordCount(text) {
  const trimmed = (text || '').trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  document.getElementById('note-word-count').textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
}

function renderNotebook() {
  const subjectList = document.getElementById('subject-list');
  subjectList.innerHTML = '';

  state.notesData.subjects.forEach((subj) => {
    const count = state.notesData.notes.filter((n) => n.subjectId === subj.id).length;
    const row = document.createElement('div');
    row.className = `list-item ${subj.id === state.activeSubjectId ? 'active' : ''}`;
    row.innerHTML = `
      <span class="subj-label">${subj.name} <span class="muted-text">(${count})</span></span>
      <span class="list-item-actions">
        <button class="inline-icon-btn rename-subj-btn" title="Rename">✎</button>
        ${state.notesData.subjects.length > 1 ? '<button class="inline-icon-btn del-subj-btn" title="Delete">×</button>' : ''}
      </span>
    `;
    row.addEventListener('click', (e) => {
      if (e.target.closest('.inline-icon-btn')) return;
      state.activeSubjectId = subj.id;
      const firstNote = state.notesData.notes.find((n) => n.subjectId === subj.id);
      state.activeNoteId = firstNote ? firstNote.id : null;
      renderNotebook();
    });
    row.querySelector('.rename-subj-btn').addEventListener('click', async () => {
      const res = await openInputModal({
        title: 'Rename Subject',
        label1: 'Subject Name',
        value1: subj.name
      });
      if (!res || !res.v1) return;
      subj.name = res.v1;
      await persistNotes();
      renderNotebook();
    });
    const delSubjBtn = row.querySelector('.del-subj-btn');
    if (delSubjBtn) {
      delSubjBtn.addEventListener('click', async () => {
        state.notesData.subjects = state.notesData.subjects.filter((s) => s.id !== subj.id);
        state.notesData.notes = state.notesData.notes.filter((n) => n.subjectId !== subj.id);
        if (state.activeSubjectId === subj.id) {
          state.activeSubjectId = state.notesData.subjects[0]?.id || 'general';
          state.activeNoteId = null;
        }
        await persistNotes();
        renderNotebook();
      });
    }
    subjectList.appendChild(row);
  });

  const noteList = document.getElementById('note-list');
  noteList.innerHTML = '';
  const query = state.noteSearch.toLowerCase();
  const filteredNotes = state.notesData.notes.filter(
    (n) =>
      n.subjectId === state.activeSubjectId &&
      (!query || n.title.toLowerCase().includes(query) || n.content.toLowerCase().includes(query))
  );

  if (!state.activeNoteId || !filteredNotes.some((n) => n.id === state.activeNoteId)) {
    state.activeNoteId = filteredNotes[0]?.id || null;
  }

  filteredNotes.forEach((note) => {
    const btn = document.createElement('button');
    btn.className = `list-item ${note.id === state.activeNoteId ? 'active' : ''}`;
    btn.textContent = note.title || 'Untitled Note';
    btn.addEventListener('click', () => {
      state.activeNoteId = note.id;
      renderNotebook();
    });
    noteList.appendChild(btn);
  });

  const activeNote = state.notesData.notes.find((n) => n.id === state.activeNoteId);
  const titleInput = document.getElementById('note-title-input');
  const contentInput = document.getElementById('note-content-input');
  const attachmentsArea = document.getElementById('note-attachments-area');
  const imagesGrid = document.getElementById('note-images-grid');
  imagesGrid.innerHTML = '';

  if (activeNote) {
    titleInput.disabled = false;
    contentInput.disabled = false;
    titleInput.value = activeNote.title || '';
    contentInput.value = activeNote.content || '';
    updateWordCount(activeNote.content);

    const imgs = activeNote.images || [];
    attachmentsArea.classList.toggle('hidden', imgs.length === 0);
    imgs.forEach((img) => {
      const card = document.createElement('div');
      card.className = 'image-card';
      card.innerHTML = `
        <img src="${img.fileUrl}" alt="${img.originalName || 'Attachment'}" />
        <button class="image-remove-btn" title="Remove image">×</button>
      `;
      card.querySelector('img').addEventListener('click', () => {
        document.getElementById('lightbox-img').src = img.fileUrl;
        document.getElementById('image-lightbox').classList.remove('hidden');
      });
      card.querySelector('.image-remove-btn').addEventListener('click', async (e) => {
        e.stopPropagation();
        activeNote.images = activeNote.images.filter((i) => i.id !== img.id);
        await window.studentyAPI.deleteImage(img.fileName);
        await persistNotes();
        renderNotebook();
      });
      imagesGrid.appendChild(card);
    });
  } else {
    titleInput.disabled = true;
    contentInput.disabled = true;
    titleInput.value = '';
    contentInput.value = '';
    updateWordCount('');
    attachmentsArea.classList.add('hidden');
  }
}

// --- Flashcards ---
function renderFlashcards() {
  const deckList = document.getElementById('deck-list');
  deckList.innerHTML = '';

  if (!state.activeDeckId || !state.flashcardsData.decks.some((d) => d.id === state.activeDeckId)) {
    state.activeDeckId = state.flashcardsData.decks[0]?.id || null;
  }

  state.flashcardsData.decks.forEach((deck) => {
    const btn = document.createElement('button');
    btn.className = `list-item ${deck.id === state.activeDeckId ? 'active' : ''}`;
    btn.textContent = deck.title;
    btn.addEventListener('click', () => {
      state.activeDeckId = deck.id;
      state.studyIndex = 0;
      state.studyFlipped = false;
      document.getElementById('study-stage').classList.add('hidden');
      renderFlashcards();
    });
    deckList.appendChild(btn);
  });

  const activeDeck = state.flashcardsData.decks.find((d) => d.id === state.activeDeckId);
  const titleEl = document.getElementById('active-deck-title');
  const countEl = document.getElementById('deck-card-count');
  const cardsList = document.getElementById('cards-list');
  cardsList.innerHTML = '';

  if (!activeDeck) {
    titleEl.textContent = 'No Deck Selected';
    countEl.textContent = '0 cards';
    return;
  }

  const masteredCount = activeDeck.cards.filter((c) => c.mastered).length;
  titleEl.textContent = activeDeck.title;
  countEl.textContent = `${activeDeck.cards.length} cards · ${masteredCount} mastered`;

  activeDeck.cards.forEach((card) => {
    const item = document.createElement('div');
    item.className = 'card-item';
    item.innerHTML = `
      <strong>${card.front}</strong>
      <span class="muted-text">${card.back}</span>
      <div class="card-item-footer">
        <span class="${card.mastered ? 'mastered-pill' : 'muted-text'}">${card.mastered ? 'Mastered' : 'Review'}</span>
        <button class="small-btn remove-card-btn">Delete</button>
      </div>
    `;
    item.querySelector('.remove-card-btn').addEventListener('click', async () => {
      activeDeck.cards = activeDeck.cards.filter((c) => c.id !== card.id);
      await persistFlashcards();
      renderFlashcards();
    });
    cardsList.appendChild(item);
  });

  renderStudyStage();
}

function renderStudyStage() {
  const stage = document.getElementById('study-stage');
  if (stage.classList.contains('hidden')) return;
  const deck = state.flashcardsData.decks.find((d) => d.id === state.activeDeckId);
  if (!deck || !deck.cards.length) {
    stage.classList.add('hidden');
    return;
  }

  if (state.studyIndex >= deck.cards.length) state.studyIndex = 0;
  if (state.studyIndex < 0) state.studyIndex = deck.cards.length - 1;

  const card = deck.cards[state.studyIndex];
  document.getElementById('flashcard-front-text').textContent = card.front;
  document.getElementById('flashcard-back-text').textContent = card.back;
  document.getElementById('flashcard-inner').classList.toggle('flipped', state.studyFlipped);
  document.getElementById('study-progress-label').textContent = `Card ${state.studyIndex + 1} of ${deck.cards.length}`;
  document.getElementById('study-progress-fill').style.width = `${((state.studyIndex + 1) / deck.cards.length) * 100}%`;
}

// --- Event Wiring ---
function setupEvents() {
  // Window controls
  document.getElementById('win-min-btn').addEventListener('click', () => window.studentyAPI.windowMinimize());
  document.getElementById('win-max-btn').addEventListener('click', () => window.studentyAPI.windowMaximize());
  document.getElementById('win-close-btn').addEventListener('click', () => window.studentyAPI.windowClose());
  document.getElementById('menu-quit-btn').addEventListener('click', () => window.studentyAPI.appQuit());

  // Global keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'q') {
      e.preventDefault();
      window.studentyAPI.appQuit();
    }
    const studyVisible = !document.getElementById('study-stage').classList.contains('hidden');
    if (studyVisible && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      if (e.code === 'Space') {
        e.preventDefault();
        state.studyFlipped = !state.studyFlipped;
        renderStudyStage();
      } else if (e.key === 'ArrowRight') {
        state.studyIndex += 1;
        state.studyFlipped = false;
        renderStudyStage();
      } else if (e.key === 'ArrowLeft') {
        state.studyIndex -= 1;
        state.studyFlipped = false;
        renderStudyStage();
      }
    }
  });

  // Nav items
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchSection(btn.dataset.section));
  });

  // Top bar portal toggle
  document.getElementById('toggle-portal-btn').addEventListener('click', async () => {
    state.settings.portalPanelOpen = !state.settings.portalPanelOpen;
    await persistSettings();
    renderPortalUI();
  });

  document.getElementById('close-portal-btn').addEventListener('click', async () => {
    state.settings.portalPanelOpen = false;
    await persistSettings();
    renderPortalUI();
  });

  // Portal Home buttons
  document.getElementById('portal-home-open-btn').addEventListener('click', async () => {
    state.settings.portalPanelOpen = true;
    await persistSettings();
    renderPortalUI();
  });

  document.getElementById('portal-home-switch-btn').addEventListener('click', () => {
    switchSection('portals');
  });

  // Settings menu
  const settingsBtn = document.getElementById('settings-btn');
  const settingsMenu = document.getElementById('settings-menu');
  settingsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    settingsMenu.classList.toggle('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!settingsMenu.contains(e.target) && e.target !== settingsBtn) {
      settingsMenu.classList.add('hidden');
    }
  });

  document.getElementById('menu-add-portal-btn').addEventListener('click', () => {
    settingsMenu.classList.add('hidden');
    document.getElementById('portal-modal').classList.remove('hidden');
  });

  document.getElementById('menu-toggle-theme-btn').addEventListener('click', async () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    await persistSettings();
    settingsMenu.classList.add('hidden');
  });

  // Modal for custom portal
  document.getElementById('modal-cancel-btn').addEventListener('click', () => {
    document.getElementById('portal-modal').classList.add('hidden');
  });

  document.getElementById('modal-portal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('modal-portal-name').value;
    const url = document.getElementById('modal-portal-url').value;
    await addCustomPortal(name, url);
    e.target.reset();
    document.getElementById('portal-modal').classList.add('hidden');
  });

  // Lightbox close
  document.getElementById('lightbox-close-btn').addEventListener('click', () => {
    document.getElementById('image-lightbox').classList.add('hidden');
  });
  document.getElementById('image-lightbox').addEventListener('click', (e) => {
    if (e.target.id === 'image-lightbox') {
      document.getElementById('image-lightbox').classList.add('hidden');
    }
  });

  // Portals & Websites form
  document.getElementById('add-portal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('custom-portal-name').value;
    const url = document.getElementById('custom-portal-url').value;
    await addCustomPortal(name, url);
    e.target.reset();
  });

  // Webview controls & loading indicator
  const webview = document.getElementById('portal-webview');
  const loadingBar = document.getElementById('webview-loading-bar');
  webview.addEventListener('did-start-loading', () => loadingBar.classList.remove('hidden'));
  webview.addEventListener('did-stop-loading', () => loadingBar.classList.add('hidden'));

  document.getElementById('webview-back-btn').addEventListener('click', () => {
    if (webview.canGoBack()) webview.goBack();
  });
  document.getElementById('webview-forward-btn').addEventListener('click', () => {
    if (webview.canGoForward()) webview.goForward();
  });
  document.getElementById('webview-reload-btn').addEventListener('click', () => {
    webview.reload();
  });
  document.getElementById('webview-home-btn').addEventListener('click', () => {
    const active = getActivePortal();
    if (active) webview.setAttribute('src', active.url);
  });
  document.getElementById('webview-external-btn').addEventListener('click', () => {
    const active = getActivePortal();
    window.studentyAPI.openExternal(webview.getURL() || active?.url);
  });

  // Resizable right panel
  const resizer = document.getElementById('panel-resizer');
  const panel = document.getElementById('portal-panel');
  let resizing = false;

  resizer.addEventListener('mousedown', () => {
    resizing = true;
  });

  window.addEventListener('mousemove', (e) => {
    if (!resizing) return;
    const newWidth = Math.max(340, Math.min(window.innerWidth * 0.74, window.innerWidth - e.clientX));
    panel.style.width = `${Math.round(newWidth)}px`;
    state.settings.portalPanelWidth = Math.round(newWidth);
  });

  window.addEventListener('mouseup', () => {
    if (resizing) {
      resizing = false;
      persistSettings();
    }
  });

  // Notebook events
  document.getElementById('add-subject-btn').addEventListener('click', async () => {
    const res = await openInputModal({
      title: 'Add Subject',
      label1: 'Subject Name',
      placeholder1: 'e.g., History'
    });
    if (!res || !res.v1) return;
    const subject = { id: uid('subj'), name: res.v1, color: '#3b82f6' };
    state.notesData.subjects.push(subject);
    state.activeSubjectId = subject.id;
    state.activeNoteId = null;
    await persistNotes();
    renderNotebook();
  });

  document.getElementById('add-note-btn').addEventListener('click', async () => {
    const note = {
      id: uid('note'),
      subjectId: state.activeSubjectId,
      title: 'New Note',
      content: '',
      images: [],
      updatedAt: Date.now()
    };
    state.notesData.notes.unshift(note);
    state.activeNoteId = note.id;
    await persistNotes();
    renderNotebook();
  });

  document.getElementById('note-search-input').addEventListener('input', (e) => {
    state.noteSearch = e.target.value;
    renderNotebook();
  });

  document.getElementById('note-title-input').addEventListener('input', (e) => {
    const note = state.notesData.notes.find((n) => n.id === state.activeNoteId);
    if (!note) return;
    note.title = e.target.value;
    note.updatedAt = Date.now();
    scheduleNotesSave();
  });

  const contentInput = document.getElementById('note-content-input');
  contentInput.addEventListener('input', (e) => {
    const note = state.notesData.notes.find((n) => n.id === state.activeNoteId);
    if (!note) return;
    note.content = e.target.value;
    note.updatedAt = Date.now();
    updateWordCount(note.content);
    scheduleNotesSave();
  });

  // Paste image directly into note
  contentInput.addEventListener('paste', async (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((i) => i.type.startsWith('image/'));
    if (!imgItem) return;
    const note = state.notesData.notes.find((n) => n.id === state.activeNoteId);
    if (!note) return;
    const blob = imgItem.getAsFile();
    if (!blob) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const base64Data = String(reader.result).split(',')[1];
      const saved = await window.studentyAPI.saveClipboardImage({
        base64Data,
        ext: `.${blob.type.split('/')[1] || 'png'}`,
        originalName: `pasted-${Date.now()}.png`
      });
      if (saved) {
        note.images = [...(note.images || []), saved];
        note.updatedAt = Date.now();
        await persistNotes();
        renderNotebook();
      }
    };
    reader.readAsDataURL(blob);
  });

  // Quick formatting buttons
  document.querySelectorAll('.format-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const note = state.notesData.notes.find((n) => n.id === state.activeNoteId);
      if (!note) return;
      const start = contentInput.selectionStart;
      const end = contentInput.selectionEnd;
      const val = contentInput.value;
      if (btn.dataset.insert) {
        const prefix = btn.dataset.insert;
        contentInput.value = val.slice(0, start) + prefix + val.slice(end);
        contentInput.setSelectionRange(start + prefix.length, start + prefix.length);
      } else if (btn.dataset.wrap) {
        const w = btn.dataset.wrap;
        const selected = val.slice(start, end) || 'text';
        contentInput.value = val.slice(0, start) + w + selected + w + val.slice(end);
        contentInput.setSelectionRange(start + w.length, start + w.length + selected.length);
      }
      note.content = contentInput.value;
      note.updatedAt = Date.now();
      updateWordCount(note.content);
      scheduleNotesSave();
      contentInput.focus();
    });
  });

  document.getElementById('attach-image-btn').addEventListener('click', async () => {
    const note = state.notesData.notes.find((n) => n.id === state.activeNoteId);
    if (!note) return;
    const added = await window.studentyAPI.attachImage();
    if (added.length) {
      note.images = [...(note.images || []), ...added];
      note.updatedAt = Date.now();
      await persistNotes();
      renderNotebook();
    }
  });

  document.getElementById('delete-note-btn').addEventListener('click', async () => {
    if (!state.activeNoteId) return;
    const note = state.notesData.notes.find((n) => n.id === state.activeNoteId);
    if (note?.images?.length) {
      for (const img of note.images) {
        await window.studentyAPI.deleteImage(img.fileName);
      }
    }
    state.notesData.notes = state.notesData.notes.filter((n) => n.id !== state.activeNoteId);
    state.activeNoteId = null;
    await persistNotes();
    renderNotebook();
  });

  // Flashcards events
  document.getElementById('add-deck-btn').addEventListener('click', async () => {
    const res = await openInputModal({
      title: 'Create Study Deck',
      label1: 'Deck Title',
      placeholder1: 'e.g., Biology Chapter 4'
    });
    if (!res || !res.v1) return;
    const deck = { id: uid('deck'), subjectId: state.activeSubjectId, title: res.v1, cards: [] };
    state.flashcardsData.decks.push(deck);
    state.activeDeckId = deck.id;
    await persistFlashcards();
    renderFlashcards();
  });

  document.getElementById('add-card-btn').addEventListener('click', async () => {
    const deck = state.flashcardsData.decks.find((d) => d.id === state.activeDeckId);
    if (!deck) return;
    const res = await openInputModal({
      title: 'Add Study Card',
      label1: 'Front (Question)',
      placeholder1: 'Enter question or term',
      label2: 'Back (Answer)',
      placeholder2: 'Enter answer or definition'
    });
    if (!res || !res.v1 || !res.v2) return;
    deck.cards.push({ id: uid('card'), front: res.v1, back: res.v2, mastered: false });
    await persistFlashcards();
    renderFlashcards();
  });

  document.getElementById('shuffle-deck-btn').addEventListener('click', async () => {
    const deck = state.flashcardsData.decks.find((d) => d.id === state.activeDeckId);
    if (!deck || deck.cards.length < 2) return;
    for (let i = deck.cards.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck.cards[i], deck.cards[j]] = [deck.cards[j], deck.cards[i]];
    }
    state.studyIndex = 0;
    state.studyFlipped = false;
    await persistFlashcards();
    renderFlashcards();
  });

  document.getElementById('delete-deck-btn').addEventListener('click', async () => {
    if (!state.activeDeckId) return;
    state.flashcardsData.decks = state.flashcardsData.decks.filter((d) => d.id !== state.activeDeckId);
    state.activeDeckId = null;
    await persistFlashcards();
    renderFlashcards();
  });

  document.getElementById('study-mode-btn').addEventListener('click', () => {
    const deck = state.flashcardsData.decks.find((d) => d.id === state.activeDeckId);
    if (!deck || !deck.cards.length) return;
    state.studyIndex = 0;
    state.studyFlipped = false;
    document.getElementById('study-stage').classList.remove('hidden');
    renderStudyStage();
  });

  document.getElementById('flashcard-box').addEventListener('click', () => {
    state.studyFlipped = !state.studyFlipped;
    renderStudyStage();
  });

  document.getElementById('flip-card-btn').addEventListener('click', () => {
    state.studyFlipped = !state.studyFlipped;
    renderStudyStage();
  });

  document.getElementById('mark-mastered-btn').addEventListener('click', async () => {
    const deck = state.flashcardsData.decks.find((d) => d.id === state.activeDeckId);
    if (!deck || !deck.cards.length) return;
    deck.cards[state.studyIndex].mastered = true;
    state.studyIndex += 1;
    state.studyFlipped = false;
    await persistFlashcards();
    renderFlashcards();
  });

  document.getElementById('mark-review-btn').addEventListener('click', async () => {
    const deck = state.flashcardsData.decks.find((d) => d.id === state.activeDeckId);
    if (!deck || !deck.cards.length) return;
    deck.cards[state.studyIndex].mastered = false;
    state.studyIndex += 1;
    state.studyFlipped = false;
    await persistFlashcards();
    renderFlashcards();
  });

  document.getElementById('prev-card-btn').addEventListener('click', () => {
    state.studyIndex -= 1;
    state.studyFlipped = false;
    renderStudyStage();
  });

  document.getElementById('next-card-btn').addEventListener('click', () => {
    state.studyIndex += 1;
    state.studyFlipped = false;
    renderStudyStage();
  });

  document.getElementById('exit-study-btn').addEventListener('click', () => {
    document.getElementById('study-stage').classList.add('hidden');
  });
}

async function init() {
  const loaded = await window.studentyAPI.loadAll();
  state.notesData = loaded.notesData;
  state.flashcardsData = loaded.flashcardsData;
  state.portals = loaded.portals;
  state.settings = loaded.settings;
  state.activeSubjectId = state.notesData.subjects[0]?.id || 'general';
  state.activeNoteId = state.notesData.notes[0]?.id || null;
  state.activeDeckId = state.flashcardsData.decks[0]?.id || null;

  const backendInfo = document.getElementById('settings-backend-info');
  if (loaded.platformInfo?.platform === 'linux') {
    backendInfo.textContent = loaded.platformInfo.wayland ? 'Display: Wayland Native' : 'Display: Linux Desktop';
  } else {
    backendInfo.textContent = 'Display: Desktop';
  }

  applyTheme();
  setupEvents();
  renderNotebook();
  renderFlashcards();
  renderPortalUI();
}

init();
