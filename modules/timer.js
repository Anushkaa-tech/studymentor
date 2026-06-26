// modules/timer.js
import { StorageManager } from './storage.js';
import { TasksManager } from './tasks.js';

export const TimerManager = {
    mode: 'work', // 'work', 'short', 'long'
    timeLeft: 0,
    duration: 0,
    isRunning: false,
    timerId: null,
    activeTaskId: null,
    audioEnabled: true,
    
    init() {
        this.loadSettings();
        this.setupEventListeners();
        this.resetTimer();
        this.renderSelectorList();
        
        // Listen for task select broadcasts
        window.addEventListener('aether-focus-task', (e) => {
            this.setActiveTask(e.detail.taskId);
        });

        // Listen for general task changes to keep list fresh
        TasksManager.registerCallback(() => {
            this.renderSelectorList();
            this.updateActiveTaskDisplay();
        });
    },

    loadSettings() {
        const settings = StorageManager.getSettings();
        this.workMinutes = settings.workDuration || 25;
        this.shortMinutes = settings.shortBreakDuration || 5;
        this.longMinutes = settings.longBreakDuration || 15;
        this.soundVolume = settings.soundVolume !== undefined ? settings.soundVolume : 0.5;
        this.audioEnabled = localStorage.getItem('aether_audio_enabled') !== 'false';
        this.updateVolumeToggleUI();
    },

    setupEventListeners() {
        // Toggle play/pause
        const toggleBtn = document.getElementById('btn-timer-toggle');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => this.toggleTimer());
        }

        // Reset
        const resetBtn = document.getElementById('btn-timer-reset');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => this.resetTimer());
        }

        // Skip
        const skipBtn = document.getElementById('btn-timer-skip');
        if (skipBtn) {
            skipBtn.addEventListener('click', () => this.skipSession());
        }

        // Timer mode tab selection
        const modeButtons = document.querySelectorAll('.timer-mode-btn');
        modeButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                modeButtons.forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.changeMode(e.target.getAttribute('data-mode'));
            });
        });

        // Volume control in header
        const volBtn = document.getElementById('volume-toggle-btn');
        if (volBtn) {
            volBtn.addEventListener('click', () => {
                this.audioEnabled = !this.audioEnabled;
                localStorage.setItem('aether_audio_enabled', this.audioEnabled);
                this.updateVolumeToggleUI();
                window.showToast(this.audioEnabled ? 'Audio alerts enabled.' : 'Audio alerts muted.', 'info');
            });
        }
    },

    updateVolumeToggleUI() {
        const volBtn = document.getElementById('volume-toggle-btn');
        if (!volBtn) return;
        const icon = document.getElementById('volume-icon');
        if (this.audioEnabled) {
            volBtn.classList.remove('muted');
            icon.innerHTML = `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>`;
        } else {
            volBtn.classList.add('muted');
            icon.innerHTML = `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line>`;
        }
    },

    changeMode(newMode) {
        this.stopTimer();
        this.mode = newMode;
        
        const modeButtons = document.querySelectorAll('.timer-mode-btn');
        modeButtons.forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-mode') === newMode);
        });

        const label = document.getElementById('timer-mode-label');
        if (label) {
            if (newMode === 'work') label.textContent = 'WORK SESSION';
            else if (newMode === 'short') label.textContent = 'SHORT BREAK';
            else if (newMode === 'long') label.textContent = 'LONG BREAK';
        }

        this.resetTimer();
    },

    resetTimer() {
        this.stopTimer();
        this.loadSettings();

        if (this.mode === 'work') {
            this.timeLeft = this.workMinutes * 60;
        } else if (this.mode === 'short') {
            this.timeLeft = this.shortMinutes * 60;
        } else if (this.mode === 'long') {
            this.timeLeft = this.longMinutes * 60;
        }
        
        this.duration = this.timeLeft;
        this.updateClockDisplay();
    },

    toggleTimer() {
        if (this.isRunning) {
            this.stopTimer();
        } else {
            this.startTimer();
        }
    },

    startTimer() {
        if (this.isRunning) return;
        this.isRunning = true;
        
        // Active streak activity updates
        StorageManager.updateStreak();

        // Update UI
        const playIcon = document.getElementById('btn-timer-toggle');
        if (playIcon) {
            playIcon.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
            playIcon.classList.add('playing');
        }

        this.timerId = setInterval(() => {
            this.timeLeft--;
            this.updateClockDisplay();

            if (this.timeLeft <= 0) {
                this.handleSessionCompleted();
            }
        }, 1000);
    },

    stopTimer() {
        if (!this.isRunning) return;
        this.isRunning = false;
        clearInterval(this.timerId);
        
        const playIcon = document.getElementById('btn-timer-toggle');
        if (playIcon) {
            playIcon.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`;
            playIcon.classList.remove('playing');
        }
    },

    skipSession() {
        this.stopTimer();
        this.handleSessionCompleted(true);
    },

    handleSessionCompleted(skipped = false) {
        this.stopTimer();
        
        if (!skipped) {
            this.playAlertSound();
            
            if (this.mode === 'work') {
                // Focus work completed
                StorageManager.incrementCompletedPomo();
                StorageManager.updateFocusTime(this.workMinutes);
                
                // Increment specific task pomo completed count
                if (this.activeTaskId) {
                    TasksManager.incrementTaskPomo(this.activeTaskId);
                }

                window.showToast('Great job! Work session completed.', 'success');
                
                // Check if settings trigger quiz after pomo
                const settings = StorageManager.getSettings();
                if (settings.quizTriggerAfterPomo) {
                    // Trigger custom event to show quiz reminder
                    setTimeout(() => {
                        window.dispatchEvent(new CustomEvent('aether-pomo-quiz-trigger'));
                    }, 1000);
                }

                // Switch to short break by default
                this.changeMode('short');
            } else {
                // Break completed
                window.showToast('Break time is over. Ready to focus?', 'info');
                this.changeMode('work');
            }
        } else {
            // Skips
            if (this.mode === 'work') {
                this.changeMode('short');
            } else {
                this.changeMode('work');
            }
        }
    },

    updateClockDisplay() {
        const clock = document.getElementById('timer-clock');
        if (!clock) return;

        const minutes = Math.floor(this.timeLeft / 60);
        const seconds = this.timeLeft % 60;
        const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        clock.textContent = formattedTime;

        // Sync with browser tab title
        const modeText = this.mode === 'work' ? 'Focus' : 'Break';
        document.title = `(${formattedTime}) ${modeText} — Aether`;

        // SVG progress ring math
        // stroke-dasharray is 848
        const progressFill = document.querySelector('.timer-fill');
        if (progressFill && this.duration > 0) {
            const fraction = this.timeLeft / this.duration;
            const dashoffset = 848 - (fraction * 848);
            progressFill.style.strokeDashoffset = dashoffset;
            
            // Subtle color shift based on mode
            if (this.mode === 'work') {
                progressFill.style.stroke = '#7c3aed'; // Violet glow
            } else {
                progressFill.style.stroke = '#10b981'; // Mint Green break glow
            }
        }
    },

    setActiveTask(taskId) {
        this.activeTaskId = taskId;
        this.updateActiveTaskDisplay();
        this.renderSelectorList();
    },

    updateActiveTaskDisplay() {
        const container = document.getElementById('current-task-focus-container');
        if (!container) return;

        if (!this.activeTaskId) {
            container.innerHTML = `
                <div class="no-task-selected-alert">
                    <p>Select a task from the list below to focus on during your session.</p>
                </div>`;
            return;
        }

        const tasks = StorageManager.getTasks();
        const activeTask = tasks.find(t => t.id === this.activeTaskId);

        if (!activeTask || activeTask.completed) {
            this.activeTaskId = null;
            this.updateActiveTaskDisplay();
            return;
        }

        container.innerHTML = `
            <div class="active-focus-card">
                <div class="focus-active-head">
                    <span class="focus-active-title">${activeTask.title}</span>
                    <span class="focus-active-pomo-count">${activeTask.completedPomos}/${activeTask.estPomos} Pomos</span>
                </div>
                <div class="task-meta-row" style="margin-top: 0;">
                    <span class="meta-badge compact-task-cat">${TasksManager.getCategoryEmoji(activeTask.category)} ${activeTask.category}</span>
                </div>
            </div>
        `;
    },

    renderSelectorList() {
        const container = document.getElementById('timer-task-selector-list');
        if (!container) return;

        const pendingTasks = StorageManager.getTasks().filter(t => !t.completed);

        if (pendingTasks.length === 0) {
            container.innerHTML = `<div class="empty-state">No pending tasks to select.</div>`;
            return;
        }

        container.innerHTML = '';
        pendingTasks.forEach(task => {
            const tile = document.createElement('div');
            tile.className = `timer-task-selector-tile ${task.id === this.activeTaskId ? 'active' : ''}`;
            tile.innerHTML = `
                <span class="mini-card-front" style="font-weight: 550; max-width: 70%; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">
                    ${task.title}
                </span>
                <span style="font-size: 0.8rem; color: var(--text-secondary);">
                    ${task.completedPomos}/${task.estPomos} Pomos
                </span>
            `;
            tile.addEventListener('click', () => {
                this.setActiveTask(task.id);
            });
            container.appendChild(tile);
        });
    },

    playAlertSound() {
        if (!this.audioEnabled) return;
        
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const now = ctx.currentTime;
            
            // Dual harp note chime: C5 (523.25 Hz) then E5 (659.25 Hz)
            const osc1 = ctx.createOscillator();
            const gain1 = ctx.createGain();
            
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(523.25, now);
            gain1.gain.setValueAtTime(this.soundVolume, now);
            gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
            
            osc1.connect(gain1);
            gain1.connect(ctx.destination);
            osc1.start(now);
            osc1.stop(now + 0.6);
            
            const osc2 = ctx.createOscillator();
            const gain2 = ctx.createGain();
            
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(659.25, now + 0.25);
            gain2.gain.setValueAtTime(0, now);
            gain2.gain.setValueAtTime(this.soundVolume, now + 0.25);
            gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
            
            osc2.connect(gain2);
            gain2.connect(ctx.destination);
            osc2.start(now + 0.25);
            osc2.stop(now + 0.8);
        } catch (e) {
            console.error('Error generating audio chime', e);
        }
    }
};
