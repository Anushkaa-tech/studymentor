// modules/quiz.js
import { StorageManager } from './storage.js';

export const QuizManager = {
    // Builder State
    editingQuizId: null,
    editingQuestions: [],
    activeQuestionIdx: 0,

    // Gameplay State
    activeQuiz: null,
    gameQuestions: [],
    gameIndex: 0,
    gameScore: 0,
    historyLogs: [],

    init() {
        this.loadHistory();
        this.setupEventListeners();
        this.renderQuizzes();
        this.renderHistory();
        this.loadReminderSettings();
    },

    loadHistory() {
        this.historyLogs = StorageManager.getData('aether_quiz_history_logs', []);
    },

    saveHistory(log) {
        this.historyLogs.unshift(log); // Add to beginning
        if (this.historyLogs.length > 20) this.historyLogs.pop(); // Keep last 20
        StorageManager.saveData('aether_quiz_history_logs', this.historyLogs);
        this.renderHistory();
    },

    setupEventListeners() {
        // Main view triggers
        const createQuizBtn = document.getElementById('btn-create-quiz-trigger');
        if (createQuizBtn) {
            createQuizBtn.addEventListener('click', () => this.openQuizBuilder(null));
        }

        // Quiz Builder Back Button
        const backBtn = document.getElementById('btn-quiz-builder-back');
        if (backBtn) {
            backBtn.addEventListener('click', () => this.exitQuizBuilder(false));
        }

        // Builder: Add Question Button
        const addQBtn = document.getElementById('btn-builder-add-new-q');
        if (addQBtn) {
            addQBtn.addEventListener('click', () => this.addNewQuestionToBuilder());
        }

        // Builder: Question Form Submit
        const qForm = document.getElementById('quiz-question-detail-form');
        if (qForm) {
            qForm.addEventListener('submit', (e) => this.handleSaveQuestion(e));
        }

        // Builder: Save Quiz Pool button
        const saveQuizBtn = document.getElementById('btn-quiz-save-complete');
        if (saveQuizBtn) {
            saveQuizBtn.addEventListener('click', () => this.saveQuizPoolComplete());
        }

        // Builder: Delete Quiz Button
        const deleteQuizBtn = document.getElementById('btn-delete-quiz');
        if (deleteQuizBtn) {
            deleteQuizBtn.addEventListener('click', () => this.deleteQuizInBuilder());
        }

        // Gameplay: Next Question button
        const nextQBtn = document.getElementById('btn-game-next-q');
        if (nextQBtn) {
            nextQBtn.addEventListener('click', () => this.advanceGameQuestion());
        }

        // Gameplay: Quit Quiz button
        const quitGameBtn = document.getElementById('btn-quiz-gameplay-quit');
        if (quitGameBtn) {
            quitGameBtn.addEventListener('click', () => {
                if (confirm('Are you sure you want to quit the quiz? Your progress will not be saved.')) {
                    this.exitGameplay();
                }
            });
        }

        // Scorecard Buttons
        const retryBtn = document.getElementById('btn-scorecard-retry');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => this.startQuizSession(this.activeQuiz));
        }

        const exitScoreBtn = document.getElementById('btn-scorecard-exit');
        if (exitScoreBtn) {
            exitScoreBtn.addEventListener('click', () => this.exitGameplay());
        }

        // Reminder settings event change listeners
        const intervalToggle = document.getElementById('settings-interval-quiz-toggle');
        const intervalGroup = document.getElementById('quiz-interval-duration-group');
        if (intervalToggle && intervalGroup) {
            intervalToggle.addEventListener('change', (e) => {
                intervalGroup.style.display = e.target.checked ? 'block' : 'none';
                this.saveReminderSettings();
            });
        }

        const pomoQuizToggle = document.getElementById('settings-pomo-quiz-toggle');
        if (pomoQuizToggle) {
            pomoQuizToggle.addEventListener('change', () => this.saveReminderSettings());
        }

        const intervalInput = document.getElementById('settings-quiz-interval-minutes');
        if (intervalInput) {
            intervalInput.addEventListener('change', () => this.saveReminderSettings());
        }
    },

    loadReminderSettings() {
        const settings = StorageManager.getSettings();
        const intervalToggle = document.getElementById('settings-interval-quiz-toggle');
        const pomoQuizToggle = document.getElementById('settings-pomo-quiz-toggle');
        const intervalInput = document.getElementById('settings-quiz-interval-minutes');
        const intervalGroup = document.getElementById('quiz-interval-duration-group');

        if (pomoQuizToggle) pomoQuizToggle.checked = settings.quizTriggerAfterPomo !== false;
        if (intervalToggle) {
            intervalToggle.checked = !!settings.quizIntervalTrigger;
            if (intervalGroup) {
                intervalGroup.style.display = settings.quizIntervalTrigger ? 'block' : 'none';
            }
        }
        if (intervalInput) intervalInput.value = settings.quizIntervalMinutes || 30;
    },

    saveReminderSettings() {
        const settings = StorageManager.getSettings();
        const intervalToggle = document.getElementById('settings-interval-quiz-toggle');
        const pomoQuizToggle = document.getElementById('settings-pomo-quiz-toggle');
        const intervalInput = document.getElementById('settings-quiz-interval-minutes');

        settings.quizTriggerAfterPomo = pomoQuizToggle ? pomoQuizToggle.checked : true;
        settings.quizIntervalTrigger = intervalToggle ? intervalToggle.checked : false;
        settings.quizIntervalMinutes = intervalInput ? parseInt(intervalInput.value) || 30 : 30;

        StorageManager.saveSettings(settings);
        
        // Dispatch event for interval timer restart in main app.js
        window.dispatchEvent(new CustomEvent('aether-reminder-settings-updated'));
    },

    // --- QUIZ VIEW LIST ---
    renderQuizzes() {
        const container = document.getElementById('quizzes-list-container');
        if (!container) return;

        const quizzes = StorageManager.getQuizzes();

        if (quizzes.length === 0) {
            container.innerHTML = `<div class="empty-state" style="grid-column: 1/-1;">No custom quizzes found. Create one!</div>`;
            return;
        }

        container.innerHTML = '';
        quizzes.forEach(quiz => {
            const card = document.createElement('div');
            card.className = 'quiz-card';
            card.innerHTML = `
                <div class="quiz-card-top">
                    <h5>${quiz.title}</h5>
                    <span class="quiz-card-qcount">${quiz.questions.length} Questions</span>
                </div>
                <div class="quiz-card-actions">
                    <button class="btn btn-secondary btn-study" style="padding: 0.4rem 0.8rem; font-size: 0.8rem;" ${quiz.questions.length === 0 ? 'disabled' : ''}>Start</button>
                    <button class="icon-btn btn-edit" style="width: 32px; height: 32px; border-radius: 8px;" title="Edit quiz">
                        <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                </div>
            `;

            // Start Event
            card.querySelector('.btn-study').addEventListener('click', () => {
                this.startQuizSession(quiz);
            });

            // Edit Event
            card.querySelector('.btn-edit').addEventListener('click', () => {
                this.openQuizBuilder(quiz.id);
            });

            container.appendChild(card);
        });
    },

    renderHistory() {
        const container = document.getElementById('quiz-history-log');
        if (!container) return;

        if (this.historyLogs.length === 0) {
            container.innerHTML = `<div class="empty-state">No quiz logs available yet.</div>`;
            return;
        }

        container.innerHTML = '';
        this.historyLogs.forEach(log => {
            const item = document.createElement('div');
            item.className = 'history-item';
            
            const isPassing = log.scorePercent >= 60;
            const scoreClass = isPassing ? 'score-pass' : 'score-fail';
            const formattedDate = new Date(log.date).toLocaleDateString(undefined, {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'});

            item.innerHTML = `
                <div class="history-left">
                    <span class="history-title">${log.quizTitle}</span>
                    <span class="history-date">${formattedDate}</span>
                </div>
                <div class="history-score ${scoreClass}">
                    ${log.scoreFraction} (${log.scorePercent}%)
                </div>
            `;
            container.appendChild(item);
        });
    },

    // --- QUIZ BUILDER SUBVIEW ---
    openQuizBuilder(quizId = null) {
        this.editingQuizId = quizId;
        this.editingQuestions = [];
        this.activeQuestionIdx = 0;

        const flows = document.querySelectorAll('.quizzes-flow');
        flows.forEach(f => f.classList.remove('active'));
        document.getElementById('quizzes-builder').classList.add('active');

        const nameInput = document.getElementById('quiz-name-input');
        const builderHeader = document.getElementById('quiz-builder-title');
        const deleteQuizBtn = document.getElementById('btn-delete-quiz');

        if (quizId) {
            builderHeader.textContent = 'Edit Custom Quiz';
            deleteQuizBtn.style.display = 'inline-flex';
            
            const quizzes = StorageManager.getQuizzes();
            const quiz = quizzes.find(q => q.id === quizId);
            if (quiz) {
                nameInput.value = quiz.title;
                this.editingQuestions = [...quiz.questions];
            }
        } else {
            builderHeader.textContent = 'Create Custom Quiz';
            nameInput.value = '';
            deleteQuizBtn.style.display = 'none';
            // Start with one blank question
            this.editingQuestions.push({
                question: '',
                options: ['', '', '', ''],
                correctAnswer: 0
            });
        }

        this.renderBuilderQuestionsNav();
        this.loadActiveQuestionEditor();
    },

    renderBuilderQuestionsNav() {
        const countSpan = document.getElementById('builder-questions-count');
        const listWrapper = document.getElementById('builder-questions-index-list');
        if (!countSpan || !listWrapper) return;

        countSpan.textContent = this.editingQuestions.length;
        listWrapper.innerHTML = '';

        this.editingQuestions.forEach((q, idx) => {
            const btn = document.createElement('button');
            btn.className = `builder-q-nav-item ${idx === this.activeQuestionIdx ? 'active' : ''}`;
            btn.textContent = `Q${idx + 1}: ${q.question || 'New Question'}`;
            btn.addEventListener('click', () => {
                this.activeQuestionIdx = idx;
                this.renderBuilderQuestionsNav();
                this.loadActiveQuestionEditor();
            });
            listWrapper.appendChild(btn);
        });
    },

    loadActiveQuestionEditor() {
        const q = this.editingQuestions[this.activeQuestionIdx];
        if (!q) return;

        document.getElementById('active-q-header').textContent = `Question ${this.activeQuestionIdx + 1} Details`;
        document.getElementById('q-text-input').value = q.question;

        const optInputs = document.querySelectorAll('.opt-text-input');
        const radioSelects = document.querySelectorAll('input[name="correct-opt-select"]');

        for (let i = 0; i < 4; i++) {
            if (optInputs[i]) {
                optInputs[i].value = q.options[i] || '';
            }
        }

        radioSelects.forEach(radio => {
            radio.checked = parseInt(radio.value) === q.correctAnswer;
        });
    },

    addNewQuestionToBuilder() {
        this.editingQuestions.push({
            question: '',
            options: ['', '', '', ''],
            correctAnswer: 0
        });
        this.activeQuestionIdx = this.editingQuestions.length - 1;
        
        this.renderBuilderQuestionsNav();
        this.loadActiveQuestionEditor();
    },

    handleSaveQuestion(e) {
        e.preventDefault();
        const text = document.getElementById('q-text-input').value.trim();
        const optInputs = document.querySelectorAll('.opt-text-input');
        const radioChecked = document.querySelector('input[name="correct-opt-select"]:checked');

        if (!text) {
            window.showToast('Please type a question prompt.', 'error');
            return;
        }

        const options = [];
        let filledCount = 0;
        
        for (let i = 0; i < 4; i++) {
            const val = optInputs[i] ? optInputs[i].value.trim() : '';
            options.push(val);
            if (val) filledCount++;
        }

        if (filledCount < 2) {
            window.showToast('Please provide at least 2 options.', 'error');
            return;
        }

        const correctAns = radioChecked ? parseInt(radioChecked.value) : 0;
        
        if (options[correctAns] === '') {
            window.showToast('The correct option choice cannot be empty.', 'error');
            return;
        }

        // Save back to state
        this.editingQuestions[this.activeQuestionIdx] = {
            question: text,
            options,
            correctAnswer: correctAns
        };

        window.showToast('Question details saved.', 'success');
        this.renderBuilderQuestionsNav();
    },

    saveQuizPoolComplete() {
        const titleInput = document.getElementById('quiz-name-input');
        const title = titleInput.value.trim();

        if (!title) {
            window.showToast('Please enter a quiz title.', 'error');
            return;
        }

        // Validate that we have at least one question and that questions are saved
        if (this.editingQuestions.length === 0) {
            window.showToast('Please add at least one question.', 'error');
            return;
        }

        const validQuestions = this.editingQuestions.filter(q => q.question && q.options.filter(o => o).length >= 2);
        if (validQuestions.length !== this.editingQuestions.length) {
            window.showToast('Please complete and save all questions in the list first.', 'error');
            return;
        }

        let quizzes = StorageManager.getQuizzes();
        if (this.editingQuizId) {
            // Update
            const index = quizzes.findIndex(q => q.id === this.editingQuizId);
            if (index > -1) {
                quizzes[index].title = title;
                quizzes[index].questions = this.editingQuestions;
            }
        } else {
            // Create
            const newQuiz = {
                id: 'quiz-' + Date.now(),
                title,
                questions: this.editingQuestions
            };
            quizzes.push(newQuiz);
        }

        StorageManager.saveQuizzes(quizzes);
        window.showToast('Quiz saved successfully!', 'success');
        this.exitQuizBuilder(true);
    },

    deleteQuizInBuilder() {
        if (!this.editingQuizId) return;
        
        if (confirm('Are you sure you want to delete this entire quiz?')) {
            let quizzes = StorageManager.getQuizzes();
            quizzes = quizzes.filter(q => q.id !== this.editingQuizId);
            StorageManager.saveQuizzes(quizzes);
            
            window.showToast('Quiz deleted.', 'info');
            this.exitQuizBuilder(true);
        }
    },

    exitQuizBuilder(reload = false) {
        const flows = document.querySelectorAll('.quizzes-flow');
        flows.forEach(f => f.classList.remove('active'));
        document.getElementById('quizzes-main-layout').classList.add('active');

        this.editingQuizId = null;
        this.editingQuestions = [];
        this.activeQuestionIdx = 0;

        if (reload) {
            this.renderQuizzes();
            window.dispatchEvent(new CustomEvent('aether-stats-change'));
        }
    },

    // --- QUIZ GAMEPLAY HUB ---
    startQuizSession(quiz) {
        if (!quiz.questions || quiz.questions.length === 0) {
            window.showToast('This quiz has no questions.', 'error');
            return;
        }

        this.activeQuiz = quiz;
        this.gameQuestions = [...quiz.questions].sort(() => Math.random() - 0.5);
        this.gameIndex = 0;
        this.gameScore = 0;

        const flows = document.querySelectorAll('.quizzes-flow');
        flows.forEach(f => f.classList.remove('active'));
        document.getElementById('quizzes-gameplay').classList.add('active');

        document.getElementById('gameplay-quiz-title').textContent = quiz.title;

        // Hide Modal Overlay reminder if quiz starts from modal trigger
        const overlay = document.getElementById('quiz-reminder-modal-overlay');
        if (overlay) overlay.style.display = 'none';

        this.renderGameQuestion();
    },

    renderGameQuestion() {
        const q = this.gameQuestions[this.gameIndex];
        if (!q) return;

        // Setup Header Stats
        document.getElementById('game-q-current').textContent = this.gameIndex + 1;
        document.getElementById('game-q-total').textContent = this.gameQuestions.length;
        document.getElementById('game-score-display').textContent = `${this.gameScore}/${this.gameQuestions.length}`;

        // Progress bar
        const percent = Math.round((this.gameIndex / this.gameQuestions.length) * 100);
        document.getElementById('game-progressbar-inner').style.width = `${percent}%`;

        // Load content
        document.getElementById('game-question-text').textContent = q.question;

        // Load Option list
        const optionsList = document.getElementById('game-options-list');
        optionsList.innerHTML = '';

        q.options.forEach((optText, index) => {
            if (!optText) return; // Skip empty option fields
            
            const btn = document.createElement('button');
            btn.className = 'game-option-tile';
            btn.textContent = optText;
            btn.addEventListener('click', () => this.handleOptionClicked(index, btn));
            optionsList.appendChild(btn);
        });

        // Hide Feedback overlay alert
        document.getElementById('game-feedback-box').style.display = 'none';
    },

    handleOptionClicked(selectedIndex, clickedBtn) {
        const q = this.gameQuestions[this.gameIndex];
        const isCorrect = selectedIndex === q.correctAnswer;

        // Lock all options
        const optionButtons = document.querySelectorAll('.game-option-tile');
        optionButtons.forEach(btn => btn.disabled = true);

        // Highlight correct/incorrect answers
        if (isCorrect) {
            clickedBtn.classList.add('selected-correct');
            this.gameScore++;
            document.getElementById('game-score-display').textContent = `${this.gameScore}/${this.gameQuestions.length}`;
            this.showGameFeedback(true, q.options[q.correctAnswer]);
        } else {
            clickedBtn.classList.add('selected-wrong');
            // Show correct answer option
            optionButtons.forEach((btn, idx) => {
                if (idx === q.correctAnswer) {
                    btn.classList.add('selected-correct');
                }
            });
            this.showGameFeedback(false, q.options[q.correctAnswer]);
        }
    },

    showGameFeedback(isCorrect, correctAnsText) {
        const box = document.getElementById('game-feedback-box');
        const icon = document.getElementById('game-feedback-icon');
        const headline = document.getElementById('game-feedback-headline');
        const explanation = document.getElementById('game-feedback-explanation');
        const nextBtn = document.getElementById('btn-game-next-q');

        box.className = `feedback-overlay-alert ${isCorrect ? 'correct' : 'incorrect'}`;
        
        if (isCorrect) {
            icon.textContent = '✓';
            headline.textContent = 'Correct Answer!';
            explanation.textContent = 'Well done! Your concept understanding is spot-on.';
        } else {
            icon.textContent = '✗';
            headline.textContent = 'Incorrect';
            explanation.textContent = `The correct answer was: "${correctAnsText}"`;
        }

        if (this.gameIndex === this.gameQuestions.length - 1) {
            nextBtn.textContent = 'Finish Quiz';
        } else {
            nextBtn.textContent = 'Next Question';
        }

        box.style.display = 'flex';
    },

    advanceGameQuestion() {
        this.gameIndex++;
        
        if (this.gameIndex >= this.gameQuestions.length) {
            this.renderScorecard();
        } else {
            this.renderGameQuestion();
        }
    },

    renderScorecard() {
        const flows = document.querySelectorAll('.quizzes-flow');
        flows.forEach(f => f.classList.remove('active'));
        document.getElementById('quizzes-scorecard').classList.add('active');

        const scorePercent = Math.round((this.gameScore / this.gameQuestions.length) * 100);
        
        document.getElementById('scorecard-subtext').textContent = `You completed: ${this.activeQuiz.title}`;
        document.getElementById('scorecard-correct-fraction').textContent = `${this.gameScore}/${this.gameQuestions.length}`;
        document.getElementById('scorecard-percent').textContent = `${scorePercent}%`;

        const illustration = document.querySelector('.scorecard-illustration');
        if (scorePercent >= 80) {
            illustration.textContent = '🏆';
        } else if (scorePercent >= 60) {
            illustration.textContent = '🥈';
        } else {
            illustration.textContent = '📚';
        }

        // Record stats details
        StorageManager.recordQuizTaken(scorePercent);

        // Save history item log
        this.saveHistory({
            quizId: this.activeQuiz.id,
            quizTitle: this.activeQuiz.title,
            scoreFraction: `${this.gameScore}/${this.gameQuestions.length}`,
            scorePercent,
            date: new Date().toISOString()
        });

        // Trigger updates across dashboard stats
        window.dispatchEvent(new CustomEvent('aether-stats-change'));
    },

    exitGameplay() {
        const flows = document.querySelectorAll('.quizzes-flow');
        flows.forEach(f => f.classList.remove('active'));
        document.getElementById('quizzes-main-layout').classList.add('active');

        this.activeQuiz = null;
        this.gameQuestions = [];
        this.gameIndex = 0;
        this.gameScore = 0;

        this.renderQuizzes();
        this.renderHistory();
    }
};
