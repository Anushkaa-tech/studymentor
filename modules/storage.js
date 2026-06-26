// modules/storage.js

const STORAGE_KEYS = {
    TASKS: 'aether_tasks',
    DECKS: 'aether_flashcard_decks',
    QUIZZES: 'aether_quizzes',
    STATS: 'aether_stats',
    SETTINGS: 'aether_settings'
};

const DEFAULT_STATS = {
    focusStreak: 0,
    lastActiveDate: null,
    totalMinutesFocus: 0,
    completedPomos: 0,
    completedTasks: 0,
    quizzesTaken: 0,
    averageQuizScore: 0
};

const DEFAULT_SETTINGS = {
    workDuration: 25,
    shortBreakDuration: 5,
    longBreakDuration: 15,
    quizTriggerAfterPomo: true,
    quizIntervalMinutes: 30,
    soundVolume: 0.5
};

const DEFAULT_QUIZZES = [
    {
        id: 'default-quiz-1',
        title: 'General Science & Tech Quiz',
        questions: [
            {
                question: 'Which subatomic particle has a negative electric charge?',
                options: ['Proton', 'Neutron', 'Electron', 'Positron'],
                correctAnswer: 2
            },
            {
                question: 'What is the speed of light in a vacuum, approximately?',
                options: ['150,000 km/s', '300,000 km/s', '450,000 km/s', '600,000 km/s'],
                correctAnswer: 1
            },
            {
                question: 'What is the main gas that makes up the Earth\'s atmosphere?',
                options: ['Oxygen', 'Carbon Dioxide', 'Nitrogen', 'Hydrogen'],
                correctAnswer: 2
            }
        ]
    }
];

const DEFAULT_DECKS = [
    {
        id: 'default-deck-1',
        name: 'JavaScript Core Basics',
        cards: [
            { id: 'c1', question: 'What is a closure in JavaScript?', answer: 'A closure is the combination of a function bundled together with references to its surrounding state (the lexical environment).' },
            { id: 'c2', question: 'Difference between let and var?', answer: 'var is function-scoped and hoisted, whereas let is block-scoped and not initialized until its definition is evaluated.' },
            { id: 'c3', question: 'What are the 7 primitive data types in JS?', answer: 'string, number, bigint, boolean, undefined, symbol, and null.' }
        ]
    }
];

export const StorageManager = {
    getData(key, defaultValue = []) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : defaultValue;
        } catch (e) {
            console.error(`Error loading key: ${key}`, e);
            return defaultValue;
        }
    },

    saveData(key, data) {
        try {
            localStorage.setItem(key, JSON.stringify(data));
        } catch (e) {
            console.error(`Error saving key: ${key}`, e);
        }
    },

    // Tasks API
    getTasks() {
        return this.getData(STORAGE_KEYS.TASKS, []);
    },
    saveTasks(tasks) {
        this.saveData(STORAGE_KEYS.TASKS, tasks);
    },

    // Flashcards Decks API
    getDecks() {
        return this.getData(STORAGE_KEYS.DECKS, DEFAULT_DECKS);
    },
    saveDecks(decks) {
        this.saveData(STORAGE_KEYS.DECKS, decks);
    },

    // Quizzes API
    getQuizzes() {
        return this.getData(STORAGE_KEYS.QUIZZES, DEFAULT_QUIZZES);
    },
    saveQuizzes(quizzes) {
        this.saveData(STORAGE_KEYS.QUIZZES, quizzes);
    },

    // Stats API
    getStats() {
        const stats = this.getData(STORAGE_KEYS.STATS, DEFAULT_STATS);
        this.checkStreak(stats);
        return stats;
    },
    saveStats(stats) {
        this.saveData(STORAGE_KEYS.STATS, stats);
    },
    updateFocusTime(minutes) {
        const stats = this.getStats();
        stats.totalMinutesFocus += minutes;
        this.saveStats(stats);
    },
    incrementCompletedPomo() {
        const stats = this.getStats();
        stats.completedPomos += 1;
        this.saveStats(stats);
    },
    incrementCompletedTask() {
        const stats = this.getStats();
        stats.completedTasks += 1;
        this.saveStats(stats);
    },
    recordQuizTaken(scorePercentage) {
        const stats = this.getStats();
        const totalScore = (stats.averageQuizScore * stats.quizzesTaken) + scorePercentage;
        stats.quizzesTaken += 1;
        stats.averageQuizScore = Math.round(totalScore / stats.quizzesTaken);
        this.saveStats(stats);
    },
    checkStreak(stats) {
        if (!stats.lastActiveDate) return;
        const today = new Date().toDateString();
        const lastActive = new Date(stats.lastActiveDate).toDateString();
        if (today === lastActive) return;

        const diffTime = Math.abs(new Date(today) - new Date(lastActive));
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 1) {
            // Consecutive day
            stats.focusStreak += 1;
        } else if (diffDays > 1) {
            // Streak broken
            stats.focusStreak = 1;
        }
        stats.lastActiveDate = today;
    },
    updateStreak() {
        const stats = this.getStats();
        const today = new Date().toDateString();
        if (stats.lastActiveDate !== today) {
            if (!stats.lastActiveDate) {
                stats.focusStreak = 1;
            } else {
                this.checkStreak(stats);
            }
            stats.lastActiveDate = today;
            this.saveStats(stats);
        }
    },

    // Settings API
    getSettings() {
        return this.getData(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
    },
    saveSettings(settings) {
        this.saveData(STORAGE_KEYS.SETTINGS, settings);
    }
};
