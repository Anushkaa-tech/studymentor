// modules/flashcards.js
import { StorageManager } from './storage.js';

export const FlashcardsManager = {
    editingDeckId: null,
    editingCards: [],
    
    // Study Player State
    studyDeck: null,
    studyCards: [],
    studyIndex: 0,
    
    init() {
        this.setupEventListeners();
        this.renderDecks();
    },

    setupEventListeners() {
        // Main view buttons
        const createDeckBtn = document.getElementById('btn-create-deck-trigger');
        if (createDeckBtn) {
            createDeckBtn.addEventListener('click', () => this.openDeckEditor(null));
        }

        // Back to Decks button in builder
        const backBtn = document.getElementById('btn-editor-back');
        if (backBtn) {
            backBtn.addEventListener('click', () => this.exitDeckEditor(false));
        }

        // Card builder save card form
        const addCardForm = document.getElementById('add-flashcard-form');
        if (addCardForm) {
            addCardForm.addEventListener('submit', (e) => this.handleSaveCard(e));
        }

        // Cancel edit card
        const cancelEditCardBtn = document.getElementById('btn-cancel-edit-card');
        if (cancelEditCardBtn) {
            cancelEditCardBtn.addEventListener('click', () => this.resetCardForm());
        }

        // Save Deck button
        const saveDeckBtn = document.getElementById('btn-save-deck-complete');
        if (saveDeckBtn) {
            saveDeckBtn.addEventListener('click', () => this.saveDeckComplete());
        }

        // Study Mode: Exit button
        const exitStudyBtns = document.querySelectorAll('.study-exit-btn');
        exitStudyBtns.forEach(btn => {
            btn.addEventListener('click', () => this.exitStudyMode());
        });

        // Click flashcard to flip
        const cardStage = document.getElementById('active-study-flashcard');
        if (cardStage) {
            cardStage.addEventListener('click', () => this.flipCard());
        }

        // Reveal answer button
        const revealBtn = document.getElementById('btn-study-reveal');
        if (revealBtn) {
            revealBtn.addEventListener('click', () => this.revealCardAnswer());
        }

        // Difficulty rating buttons
        const rateBtns = document.querySelectorAll('.rate-btn');
        rateBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const button = e.currentTarget;
                const difficulty = button.getAttribute('data-rate'); // again, good, easy
                this.handleCardRating(difficulty);
            });
        });
    },

    // --- DECKS VIEW LIST ---
    renderDecks() {
        const grid = document.getElementById('decks-grid');
        if (!grid) return;

        const decks = StorageManager.getDecks();

        if (decks.length === 0) {
            grid.innerHTML = `<div class="empty-state" style="grid-column: 1/-1;">No flashcard decks created. Create your first one to start studying!</div>`;
            return;
        }

        grid.innerHTML = '';
        decks.forEach(deck => {
            const card = document.createElement('div');
            card.className = 'deck-card';
            card.innerHTML = `
                <div class="deck-top">
                    <h4>${deck.name}</h4>
                    <span class="deck-card-count">${deck.cards.length} Cards</span>
                </div>
                <div class="deck-bottom-row">
                    <button class="btn btn-secondary btn-study" ${deck.cards.length === 0 ? 'disabled' : ''}>Study</button>
                    <div class="deck-actions-wrap">
                        <button class="icon-btn btn-edit" title="Edit deck">
                            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                        </button>
                        <button class="icon-btn btn-delete" title="Delete deck">
                            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                        </button>
                    </div>
                </div>
            `;

            // Bindings
            const studyBtn = card.querySelector('.btn-study');
            if (studyBtn) {
                studyBtn.addEventListener('click', () => this.startStudySession(deck));
            }

            const editBtn = card.querySelector('.btn-edit');
            editBtn.addEventListener('click', () => this.openDeckEditor(deck.id));

            const deleteBtn = card.querySelector('.btn-delete');
            deleteBtn.addEventListener('click', () => this.deleteDeck(deck.id));

            grid.appendChild(card);
        });
    },

    deleteDeck(deckId) {
        if (confirm('Are you sure you want to delete this deck? This will remove all associated cards.')) {
            let decks = StorageManager.getDecks();
            decks = decks.filter(d => d.id !== deckId);
            StorageManager.saveDecks(decks);
            this.renderDecks();
            window.showToast('Flashcard deck deleted.', 'info');
            
            // Dispatch event to update stats on dashboard
            window.dispatchEvent(new CustomEvent('aether-stats-change'));
        }
    },

    // --- DECK EDITOR SUBVIEW ---
    openDeckEditor(deckId = null) {
        this.editingDeckId = deckId;
        this.editingCards = [];
        this.resetCardForm();

        const flows = document.querySelectorAll('.flashcards-flow');
        flows.forEach(f => f.classList.remove('active'));
        document.getElementById('flashcards-deck-editor').classList.add('active');

        const titleInput = document.getElementById('deck-title-input');
        const headerTitle = document.getElementById('deck-editor-title');

        if (deckId) {
            headerTitle.textContent = 'Edit Flashcard Deck';
            const decks = StorageManager.getDecks();
            const deck = decks.find(d => d.id === deckId);
            if (deck) {
                titleInput.value = deck.name;
                this.editingCards = [...deck.cards];
            }
        } else {
            headerTitle.textContent = 'Create New Deck';
            titleInput.value = '';
        }

        this.renderEditorCardsList();
    },

    renderEditorCardsList() {
        const listContainer = document.getElementById('editor-cards-list');
        const countSpan = document.getElementById('editor-card-count');
        if (!listContainer || !countSpan) return;

        countSpan.textContent = this.editingCards.length;

        if (this.editingCards.length === 0) {
            listContainer.innerHTML = `<div class="empty-state">No cards in this deck yet. Add one on the right.</div>`;
            return;
        }

        listContainer.innerHTML = '';
        this.editingCards.forEach((card, index) => {
            const tile = document.createElement('div');
            tile.className = 'card-mini-preview-tile';
            tile.innerHTML = `
                <div class="card-mini-text-wrap">
                    <div class="mini-card-front">${card.question}</div>
                    <div class="mini-card-back">${card.answer}</div>
                </div>
                <div class="deck-actions-wrap">
                    <button type="button" class="task-action-btn btn-edit-mini" title="Edit Card">
                        <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                    <button type="button" class="task-action-btn delete-btn btn-delete-mini" title="Delete Card">
                        <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </div>
            `;

            tile.querySelector('.btn-edit-mini').addEventListener('click', () => this.editCardInline(index));
            tile.querySelector('.btn-delete-mini').addEventListener('click', () => this.deleteCardInline(index));

            listContainer.appendChild(tile);
        });
    },

    handleSaveCard(e) {
        e.preventDefault();
        const frontInput = document.getElementById('card-front-input');
        const backInput = document.getElementById('card-back-input');
        const editIdxInput = document.getElementById('edit-card-index');

        const front = frontInput.value.trim();
        const back = backInput.value.trim();
        const editIdx = parseInt(editIdxInput.value);

        if (!front || !back) return;

        if (editIdx > -1) {
            // Edit existing card
            this.editingCards[editIdx] = {
                ...this.editingCards[editIdx],
                question: front,
                answer: back
            };
            window.showToast('Card updated.', 'success');
        } else {
            // Create new card
            const newCard = {
                id: 'card-' + Date.now(),
                question: front,
                answer: back,
                difficulty: 'again'
            };
            this.editingCards.push(newCard);
            window.showToast('Card added to deck.', 'success');
        }

        this.resetCardForm();
        this.renderEditorCardsList();
    },

    editCardInline(index) {
        const card = this.editingCards[index];
        if (!card) return;

        document.getElementById('card-front-input').value = card.question;
        document.getElementById('card-back-input').value = card.answer;
        document.getElementById('edit-card-index').value = index;

        document.getElementById('card-form-title').textContent = 'Edit Flashcard';
        document.getElementById('btn-save-card').textContent = 'Save Card';
        document.getElementById('btn-cancel-edit-card').style.display = 'inline-flex';
    },

    deleteCardInline(index) {
        this.editingCards.splice(index, 1);
        window.showToast('Card deleted from list.', 'info');
        this.resetCardForm();
        this.renderEditorCardsList();
    },

    resetCardForm() {
        document.getElementById('card-front-input').value = '';
        document.getElementById('card-back-input').value = '';
        document.getElementById('edit-card-index').value = '-1';

        document.getElementById('card-form-title').textContent = 'Add Flashcard';
        document.getElementById('btn-save-card').textContent = 'Add Card';
        document.getElementById('btn-cancel-edit-card').style.display = 'none';
    },

    saveDeckComplete() {
        const titleInput = document.getElementById('deck-title-input');
        const deckName = titleInput.value.trim();

        if (!deckName) {
            window.showToast('Please enter a deck name.', 'error');
            return;
        }

        let decks = StorageManager.getDecks();
        if (this.editingDeckId) {
            // Update
            const index = decks.findIndex(d => d.id === this.editingDeckId);
            if (index > -1) {
                decks[index].name = deckName;
                decks[index].cards = this.editingCards;
            }
        } else {
            // New
            const newDeck = {
                id: 'deck-' + Date.now(),
                name: deckName,
                cards: this.editingCards
            };
            decks.push(newDeck);
        }

        StorageManager.saveDecks(decks);
        window.showToast('Deck saved successfully!', 'success');
        this.exitDeckEditor(true);
    },

    exitDeckEditor(needsReload = false) {
        const flows = document.querySelectorAll('.flashcards-flow');
        flows.forEach(f => f.classList.remove('active'));
        document.getElementById('flashcards-main-layout').classList.add('active');

        this.editingDeckId = null;
        this.editingCards = [];

        if (needsReload) {
            this.renderDecks();
            window.dispatchEvent(new CustomEvent('aether-stats-change'));
        }
    },

    // --- FLASHCARD STUDY PLAYER ---
    startStudySession(deck) {
        if (!deck.cards || deck.cards.length === 0) {
            window.showToast('Cannot study empty deck.', 'error');
            return;
        }

        this.studyDeck = deck;
        // Shuffle cards for study mode
        this.studyCards = [...deck.cards].sort(() => Math.random() - 0.5);
        this.studyIndex = 0;

        const flows = document.querySelectorAll('.flashcards-flow');
        flows.forEach(f => f.classList.remove('active'));
        document.getElementById('flashcards-study-player').classList.add('active');

        document.getElementById('study-deck-title').textContent = `Studying: ${deck.name}`;

        this.renderActiveStudyCard();
    },

    renderActiveStudyCard() {
        const card = this.studyCards[this.studyIndex];
        if (!card) return;

        // Reset flip card transforms to normal (front face visible)
        const wrapper = document.getElementById('active-study-flashcard');
        if (wrapper) {
            wrapper.classList.remove('flipped');
        }

        // Render card content
        const frontEl = document.getElementById('study-card-front-content');
        const backEl = document.getElementById('study-card-back-content');
        
        frontEl.textContent = card.question;
        backEl.textContent = card.answer;

        // Show Reveal button, hide difficulty rating rows
        document.getElementById('btn-study-reveal').style.display = 'inline-flex';
        document.getElementById('study-rating-controls').style.display = 'none';

        // Update Study Progress Stats
        const total = this.studyCards.length;
        const currentIdx = this.studyIndex + 1;
        document.getElementById('study-current-index').textContent = currentIdx;
        document.getElementById('study-total-cards').textContent = total;

        const percent = Math.round((this.studyIndex / total) * 100);
        document.getElementById('study-percent-complete').textContent = `${percent}%`;
        document.getElementById('study-progressbar-inner').style.width = `${percent}%`;
    },

    flipCard() {
        const wrapper = document.getElementById('active-study-flashcard');
        if (!wrapper) return;
        
        const isFlipped = wrapper.classList.toggle('flipped');
        
        if (isFlipped) {
            // If flipped, automatically show ratings controls
            document.getElementById('btn-study-reveal').style.display = 'none';
            document.getElementById('study-rating-controls').style.display = 'block';
        } else {
            // Flipped back to front
            document.getElementById('btn-study-reveal').style.display = 'inline-flex';
            document.getElementById('study-rating-controls').style.display = 'none';
        }
    },

    revealCardAnswer() {
        const wrapper = document.getElementById('active-study-flashcard');
        if (!wrapper) return;
        
        wrapper.classList.add('flipped');
        document.getElementById('btn-study-reveal').style.display = 'none';
        document.getElementById('study-rating-controls').style.display = 'block';
    },

    handleCardRating(difficulty) {
        // Here we could implement advanced Spaced Repetition algorithms (e.g. SuperMemo SM-2)
        // For simplicity: cards marked "Again" gets pushed to back of queue to study again this session
        const currentCard = this.studyCards[this.studyIndex];
        
        if (difficulty === 'again') {
            this.studyCards.push(currentCard); // Re-queue it
            window.showToast('Re-queued card for practice.', 'info');
        }

        // Save card difficulty ratings back to storage
        let decks = StorageManager.getDecks();
        const dIdx = decks.findIndex(d => d.id === this.studyDeck.id);
        if (dIdx > -1) {
            const cardIdx = decks[dIdx].cards.findIndex(c => c.id === currentCard.id);
            if (cardIdx > -1) {
                decks[dIdx].cards[cardIdx].difficulty = difficulty;
                StorageManager.saveDecks(decks);
            }
        }

        this.studyIndex++;

        if (this.studyIndex >= this.studyCards.length) {
            // End of Deck
            this.finishStudySession();
        } else {
            this.renderActiveStudyCard();
        }
    },

    finishStudySession() {
        // Complete progress display
        document.getElementById('study-percent-complete').textContent = `100%`;
        document.getElementById('study-progressbar-inner').style.width = `100%`;
        
        window.showToast('Excellent! You completed all study cards in this deck!', 'success');
        
        setTimeout(() => {
            this.exitStudyMode();
        }, 1200);
    },

    exitStudyMode() {
        const flows = document.querySelectorAll('.flashcards-flow');
        flows.forEach(f => f.classList.remove('active'));
        document.getElementById('flashcards-main-layout').classList.add('active');

        this.studyDeck = null;
        this.studyCards = [];
        this.studyIndex = 0;
        
        this.renderDecks();
        window.dispatchEvent(new CustomEvent('aether-stats-change'));
    }
};
