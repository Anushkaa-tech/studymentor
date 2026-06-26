// app.js
import { StorageManager } from './modules/storage.js';
import { TasksManager } from './modules/tasks.js';
import { TimerManager } from './modules/timer.js';
import { FlashcardsManager } from './modules/flashcards.js';
import { QuizManager } from './modules/quiz.js';

const MOTIVATION_QUOTES = [
    `"The secret of getting ahead is getting started." — Mark Twain`,
    `"It always seems impossible until it's done." — Nelson Mandela`,
    `"Focus is a matter of deciding what things you're not going to do." — John Carmack`,
    `"Productivity is being able to do things that you were never able to do before." — Franz Kafka`,
    `"Do the hard jobs first. The easy jobs will take care of themselves." — Dale Carnegie`,
    `"Energy and persistence conquer all things." — Benjamin Franklin`,
    `"Deep work is the superpower of the 21st century." — Cal Newport`
];

let intervalQuizTimerId = null;

// --- GLOBAL TOAST SYSTEM ---
window.showToast = function(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let emoji = '💡';
    if (type === 'success') emoji = '✓';
    else if (type === 'error') emoji = '✗';
    else if (type === 'info') emoji = 'ℹ️';

    toast.innerHTML = `
        <span class="toast-emoji">${emoji}</span>
        <span class="toast-msg">${message}</span>
    `;

    container.appendChild(toast);

    // Auto fadeout after 3 seconds
    setTimeout(() => {
        toast.style.animation = 'fadeOut 0.3s forwards';
        setTimeout(() => {
            if (toast.parentNode === container) {
                container.removeChild(toast);
            }
        }, 300);
    }, 3000);
};

// --- ROUTER SYSTEM ---
const Router = {
    init() {
        window.addEventListener('hashchange', () => this.handleRouting());
        this.handleRouting(); // First load routing
    },

    handleRouting() {
        const hash = window.location.hash || '#dashboard';
        const viewId = 'view-' + hash.substring(1);
        
        const views = document.querySelectorAll('.app-view');
        const navItems = document.querySelectorAll('.nav-item');
        
        let targetView = document.getElementById(viewId);
        if (!targetView) {
            // Fallback to dashboard
            window.location.hash = '#dashboard';
            return;
        }

        // Hide all views and remove active class from navigation
        views.forEach(v => {
            v.classList.remove('active');
        });
        navItems.forEach(item => {
            item.classList.remove('active');
        });

        // Show active view and highlight nav
        targetView.classList.add('active');
        
        const activeNav = document.getElementById('nav-' + hash.substring(1));
        if (activeNav) {
            activeNav.classList.add('active');
        }

        // View specific refresh actions
        if (hash === '#dashboard') {
            App.renderDashboard();
        } else if (hash === '#settings') {
            App.loadSettingsIntoForm();
        }
    }
};

// --- APP CORE CONTROLLER ---
const App = {
    init() {
        // Initial setup
        StorageManager.updateStreak();
        
        // Modules init
        TasksManager.init();
        TimerManager.init();
        FlashcardsManager.init();
        QuizManager.init();

        // Router
        Router.init();

        // App-level events
        this.setupAppEventListeners();
        this.setupReminderQuizLogic();
        this.setupIntervalQuizTimer();
        this.renderDashboard();
        this.loadMotivationalQuote();
    },

    setupAppEventListeners() {
        // Listening to custom stats trigger events
        window.addEventListener('aether-stats-change', () => {
            this.updateHeaderStats();
            this.renderDashboard();
        });

        // Wire tasks selection changes back to dashboard high-prio refresh
        TasksManager.registerCallback(() => {
            this.renderDashboard();
            this.updateHeaderStats();
        });

        // Dashboard Hero Banner focus button shortcut
        const heroBtn = document.getElementById('btn-hero-start-focus');
        if (heroBtn) {
            heroBtn.addEventListener('click', () => {
                window.location.hash = '#focus';
                setTimeout(() => {
                    TimerManager.toggleTimer();
                }, 100);
            });
        }

        // Dashboard quick action hub button clicks
        document.getElementById('tile-flashcard-study')?.addEventListener('click', () => {
            window.location.hash = '#flashcards';
        });
        document.getElementById('tile-quiz-start')?.addEventListener('click', () => {
            window.location.hash = '#quizzes';
        });
        document.getElementById('tile-add-task')?.addEventListener('click', () => {
            window.location.hash = '#planner';
            setTimeout(() => {
                document.getElementById('task-title')?.focus();
            }, 100);
        });
        document.getElementById('tile-open-settings')?.addEventListener('click', () => {
            window.location.hash = '#settings';
        });

        // Settings Preferences form submits
        const settingsForm = document.getElementById('settings-preferences-form');
        if (settingsForm) {
            settingsForm.addEventListener('submit', (e) => this.handleSavePreferences(e));
        }

        // Settings play test sound
        const testSoundBtn = document.getElementById('btn-test-chime');
        if (testSoundBtn) {
            testSoundBtn.addEventListener('click', () => {
                const volInput = document.getElementById('settings-sound-volume');
                if (volInput) {
                    TimerManager.soundVolume = parseFloat(volInput.value);
                }
                TimerManager.playAlertSound();
            });
        }

        // Settings reset app data
        const resetBtn = document.getElementById('btn-reset-app-data');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (confirm('CAUTION: This will wipe out all tasks, quizzes, flashcards, statistics, and settings. This cannot be undone! Are you absolutely sure?')) {
                    localStorage.clear();
                    window.showToast('All application data has been wiped.', 'info');
                    setTimeout(() => {
                        window.location.reload();
                    }, 1000);
                }
            });
        }

        // Listen for reminder settings updates to refresh interval timers
        window.addEventListener('aether-reminder-settings-updated', () => {
            this.setupIntervalQuizTimer();
        });
    },

    loadMotivationalQuote() {
        const quoteEl = document.getElementById('motivation-quote');
        if (!quoteEl) return;
        const randomQuote = MOTIVATION_QUOTES[Math.floor(Math.random() * MOTIVATION_QUOTES.length)];
        quoteEl.textContent = randomQuote;
    },

    updateHeaderStats() {
        const stats = StorageManager.getStats();
        
        const headerPomos = document.getElementById('header-focus-minutes');
        if (headerPomos) headerPomos.textContent = `${stats.totalMinutesFocus}m`;

        const streakBadgeCount = document.getElementById('sidebar-streak-count');
        if (streakBadgeCount) streakBadgeCount.textContent = stats.focusStreak;
    },

    renderDashboard() {
        this.updateHeaderStats();
        
        const stats = StorageManager.getStats();
        const decks = StorageManager.getDecks();

        // Update stats metric cards
        const pomosVal = document.getElementById('dash-stat-pomos');
        const tasksVal = document.getElementById('dash-stat-tasks');
        const flashVal = document.getElementById('dash-stat-flashcards');
        const quizVal = document.getElementById('dash-stat-quiz');

        if (pomosVal) pomosVal.textContent = stats.completedPomos;
        if (tasksVal) tasksVal.textContent = stats.completedTasks;
        if (flashVal) flashVal.textContent = decks.length;
        if (quizVal) quizVal.textContent = `${stats.averageQuizScore || 0}%`;

        // Render high priority tasks preview on dashboard
        const dashboardList = document.getElementById('dash-task-list');
        if (!dashboardList) return;

        const priorityHighTasks = StorageManager.getTasks().filter(t => !t.completed && t.priority === 'High');

        if (priorityHighTasks.length === 0) {
            dashboardList.innerHTML = `<div class="empty-state" style="padding: 1.5rem;">No pending high priority tasks. Focus on a breakout break!</div>`;
            return;
        }

        dashboardList.innerHTML = '';
        // Display maximum 4 tasks
        priorityHighTasks.slice(0, 4).forEach(task => {
            const item = document.createElement('div');
            item.className = 'task-compact-item';
            
            const categoryEmoji = TasksManager.getCategoryEmoji(task.category);

            item.innerHTML = `
                <div class="compact-task-main">
                    <label class="custom-checkbox-container">
                        <input type="checkbox">
                        <span class="checkmark"></span>
                    </label>
                    <span class="compact-task-title">${task.title}</span>
                </div>
                <div class="compact-task-right">
                    <span class="compact-task-cat">${categoryEmoji} ${task.category}</span>
                    <button class="task-action-btn focus-btn" style="width: 28px; height: 28px; border-radius: 6px;" title="Focus on this task">
                        <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"></circle><polygon points="10 8 16 12 10 16 10 8"></polygon></svg>
                    </button>
                </div>
            `;

            // Bind checkbox
            item.querySelector('input[type="checkbox"]').addEventListener('change', () => {
                TasksManager.toggleTask(task.id);
            });

            // Bind Focus button
            item.querySelector('.focus-btn').addEventListener('click', () => {
                TasksManager.triggerFocusOnTask(task.id);
            });

            dashboardList.appendChild(item);
        });
    },

    loadSettingsIntoForm() {
        const settings = StorageManager.getSettings();
        
        const workInput = document.getElementById('settings-work-duration');
        const shortInput = document.getElementById('settings-short-break');
        const longInput = document.getElementById('settings-long-break');
        const volInput = document.getElementById('settings-sound-volume');

        if (workInput) workInput.value = settings.workDuration || 25;
        if (shortInput) shortInput.value = settings.shortBreakDuration || 5;
        if (longInput) longInput.value = settings.longBreakDuration || 15;
        if (volInput) volInput.value = settings.soundVolume !== undefined ? settings.soundVolume : 0.5;
    },

    handleSavePreferences(e) {
        e.preventDefault();
        
        const workInput = document.getElementById('settings-work-duration');
        const shortInput = document.getElementById('settings-short-break');
        const longInput = document.getElementById('settings-long-break');
        const volInput = document.getElementById('settings-sound-volume');

        const settings = StorageManager.getSettings();
        
        settings.workDuration = parseInt(workInput.value) || 25;
        settings.shortBreakDuration = parseInt(shortInput.value) || 5;
        settings.longBreakDuration = parseInt(longInput.value) || 15;
        settings.soundVolume = parseFloat(volInput.value) !== undefined ? parseFloat(volInput.value) : 0.5;

        StorageManager.saveSettings(settings);

        // Reload Settings into Timer Module and current settings view
        TimerManager.loadSettings();
        TimerManager.resetTimer();

        window.showToast('App preferences saved successfully!', 'success');
    },

    // --- REMINDER QUIZ OVERLAY LOGIC ---
    setupReminderQuizLogic() {
        const overlay = document.getElementById('quiz-reminder-modal-overlay');
        const closeBtn = document.getElementById('btn-close-reminder-modal');
        const skipBtn = document.getElementById('btn-reminder-skip-quiz');
        const startBtn = document.getElementById('btn-reminder-start-quiz');

        const showReminderModal = () => {
            const quizzes = StorageManager.getQuizzes();
            if (quizzes.length === 0) {
                // Cannot suggest quiz if none created yet
                return;
            }

            // Populate dropdown selector list
            const dropdown = document.getElementById('reminder-quiz-dropdown');
            if (dropdown) {
                dropdown.innerHTML = '';
                quizzes.forEach(q => {
                    const opt = document.createElement('option');
                    opt.value = q.id;
                    opt.textContent = q.title;
                    dropdown.appendChild(opt);
                });
            }

            if (overlay) {
                overlay.style.display = 'flex';
            }
        };

        // Listen for focus timer finished triggers
        window.addEventListener('aether-pomo-quiz-trigger', () => {
            showReminderModal();
        });

        // Listen for internal system timer alarms
        window.addEventListener('aether-alarm-quiz-trigger', () => {
            showReminderModal();
        });

        // Modal Action Closes
        if (closeBtn) closeBtn.addEventListener('click', () => overlay.style.display = 'none');
        if (skipBtn) skipBtn.addEventListener('click', () => overlay.style.display = 'none');
        if (startBtn) {
            startBtn.addEventListener('click', () => {
                const dropdown = document.getElementById('reminder-quiz-dropdown');
                if (dropdown && dropdown.value) {
                    const quizzes = StorageManager.getQuizzes();
                    const quiz = quizzes.find(q => q.id === dropdown.value);
                    if (quiz) {
                        // Navigate to Quiz Section and start gameplay
                        window.location.hash = '#quizzes';
                        QuizManager.startQuizSession(quiz);
                    }
                }
            });
        }
    },

    setupIntervalQuizTimer() {
        if (intervalQuizTimerId) {
            clearInterval(intervalQuizTimerId);
            intervalQuizTimerId = null;
        }

        const settings = StorageManager.getSettings();
        if (!settings.quizIntervalTrigger) return; // Feature disabled

        const intervalMs = (settings.quizIntervalMinutes || 30) * 60 * 1000;
        
        intervalQuizTimerId = setInterval(() => {
            // Check if user is not in gameplay currently before triggering alarm
            const isPlaying = document.getElementById('quizzes-gameplay').classList.contains('active');
            if (!isPlaying) {
                window.dispatchEvent(new CustomEvent('aether-alarm-quiz-trigger'));
            }
        }, intervalMs);
    }
};

// Start application
window.addEventListener('DOMContentLoaded', () => {
    App.init();
});
