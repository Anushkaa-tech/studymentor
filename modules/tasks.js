// modules/tasks.js
import { StorageManager } from './storage.js';

export const TasksManager = {
    currentFilter: 'pending',
    searchQuery: '',
    sortBy: 'priority',
    onTasksChangedCallbacks: [],

    init() {
        this.setupEventListeners();
        this.render();
    },

    registerCallback(callback) {
        this.onTasksChangedCallbacks.push(callback);
    },

    notifyCallbacks() {
        this.onTasksChangedCallbacks.forEach(cb => cb());
    },

    setupEventListeners() {
        const form = document.getElementById('add-task-form');
        if (form) {
            form.addEventListener('submit', (e) => this.handleAddTask(e));
        }

        // Pomo spinner buttons
        const decBtn = document.getElementById('pomo-dec');
        const incBtn = document.getElementById('pomo-inc');
        const estInput = document.getElementById('task-est-pomos');
        
        if (decBtn && incBtn && estInput) {
            decBtn.addEventListener('click', () => {
                let val = parseInt(estInput.value);
                if (val > 1) estInput.value = val - 1;
            });
            incBtn.addEventListener('click', () => {
                let val = parseInt(estInput.value);
                if (val < 10) estInput.value = val + 1;
            });
        }

        // Filter tabs
        const tabBtns = document.querySelectorAll('.tab-btn');
        tabBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                tabBtns.forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.currentFilter = e.target.getAttribute('data-filter');
                this.render();
            });
        });

        // Search and Sort
        const searchInput = document.getElementById('task-search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchQuery = e.target.value.toLowerCase().trim();
                this.render();
            });
        }

        const sortSelect = document.getElementById('task-sort-select');
        if (sortSelect) {
            sortSelect.addEventListener('change', (e) => {
                this.sortBy = e.target.value;
                this.render();
            });
        }
    },

    handleAddTask(e) {
        e.preventDefault();
        const titleInput = document.getElementById('task-title');
        const descInput = document.getElementById('task-desc');
        const catSelect = document.getElementById('task-category');
        const prioSelect = document.getElementById('task-priority');
        const estInput = document.getElementById('task-est-pomos');

        if (!titleInput.value.trim()) return;

        const newTask = {
            id: 'task-' + Date.now(),
            title: titleInput.value.trim(),
            description: descInput.value.trim(),
            category: catSelect.value,
            priority: prioSelect.value,
            estPomos: parseInt(estInput.value) || 2,
            completedPomos: 0,
            completed: false,
            createdAt: new Date().toISOString()
        };

        const tasks = StorageManager.getTasks();
        tasks.push(newTask);
        StorageManager.saveTasks(tasks);

        // Reset form
        titleInput.value = '';
        descInput.value = '';
        estInput.value = '2';
        catSelect.selectedIndex = 0;
        prioSelect.value = 'Medium';

        // Show Toast Notification
        window.showToast('Task added successfully!', 'success');

        this.render();
        this.notifyCallbacks();
    },

    toggleTask(id) {
        const tasks = StorageManager.getTasks();
        const task = tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            if (task.completed) {
                StorageManager.incrementCompletedTask();
                window.showToast('Task completed! Keep it up!', 'success');
            }
            StorageManager.saveTasks(tasks);
            this.render();
            this.notifyCallbacks();
        }
    },

    deleteTask(id) {
        let tasks = StorageManager.getTasks();
        tasks = tasks.filter(t => t.id !== id);
        StorageManager.saveTasks(tasks);
        window.showToast('Task removed.', 'info');
        this.render();
        this.notifyCallbacks();
    },

    incrementTaskPomo(id) {
        const tasks = StorageManager.getTasks();
        const task = tasks.find(t => t.id === id);
        if (task) {
            task.completedPomos += 1;
            StorageManager.saveTasks(tasks);
            this.render();
            this.notifyCallbacks();
        }
    },

    getFilteredTasks() {
        let tasks = StorageManager.getTasks();

        // 1. Filter by status tab
        if (this.currentFilter === 'pending') {
            tasks = tasks.filter(t => !t.completed);
        } else if (this.currentFilter === 'completed') {
            tasks = tasks.filter(t => t.completed);
        }

        // 2. Filter by search query
        if (this.searchQuery) {
            tasks = tasks.filter(t => 
                t.title.toLowerCase().includes(this.searchQuery) ||
                t.description.toLowerCase().includes(this.searchQuery)
            );
        }

        // 3. Sorting
        const priorityWeight = { 'High': 3, 'Medium': 2, 'Low': 1 };
        if (this.sortBy === 'priority') {
            tasks.sort((a, b) => priorityWeight[b.priority] - priorityWeight[a.priority]);
        } else if (this.sortBy === 'date-new') {
            tasks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        } else if (this.sortBy === 'date-old') {
            tasks.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        } else if (this.sortBy === 'pomos') {
            tasks.sort((a, b) => b.estPomos - a.estPomos);
        }

        return tasks;
    },

    render() {
        const container = document.getElementById('main-task-list');
        if (!container) return;

        const filtered = this.getFilteredTasks();
        const allTasks = StorageManager.getTasks();
        
        // Update stats badges in planner tab header
        const pendingCount = allTasks.filter(t => !t.completed).length;
        const completedCount = allTasks.filter(t => t.completed).length;
        
        const pendingSpan = document.getElementById('count-pending');
        const completedSpan = document.getElementById('count-completed');
        if (pendingSpan) pendingSpan.textContent = pendingCount;
        if (completedSpan) completedSpan.textContent = completedCount;

        if (filtered.length === 0) {
            container.innerHTML = `<div class="empty-state">No matching tasks found.</div>`;
            return;
        }

        container.innerHTML = '';
        filtered.forEach(task => {
            const taskDiv = document.createElement('div');
            taskDiv.className = `task-item ${task.completed ? 'task-completed' : ''}`;
            taskDiv.id = `task-el-${task.id}`;

            // Pomo tomato counts visualization
            let pomosHtml = '';
            for (let i = 0; i < task.estPomos; i++) {
                if (i < task.completedPomos) {
                    pomosHtml += '<span class="tomato-icon" title="Completed Pomodoro">🍅</span>';
                } else {
                    pomosHtml += '<span class="tomato-icon" style="opacity: 0.2;" title="Estimated Pomodoro">🍅</span>';
                }
            }

            const priorityClass = `priority-${task.priority.toLowerCase()}`;
            const categoryEmoji = this.getCategoryEmoji(task.category);

            taskDiv.innerHTML = `
                <div class="task-left-block">
                    <label class="custom-checkbox-container">
                        <input type="checkbox" ${task.completed ? 'checked' : ''}>
                        <span class="checkmark"></span>
                    </label>
                    <div class="task-info-block">
                        <span class="task-item-title">${task.title}</span>
                        ${task.description ? `<span class="task-item-desc">${task.description}</span>` : ''}
                        <div class="task-meta-row">
                            <span class="meta-badge compact-task-cat">${categoryEmoji} ${task.category}</span>
                            <span class="meta-badge ${priorityClass}">${task.priority} Priority</span>
                            <div class="meta-pomo-est">
                                ${pomosHtml}
                                <span style="font-size: 0.75rem; margin-left: 0.25rem;">(${task.completedPomos}/${task.estPomos})</span>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="task-actions">
                    ${!task.completed ? `
                        <button class="task-action-btn focus-btn" title="Focus on this task in Pomodoro">
                            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"></circle><polygon points="10 8 16 12 10 16 10 8"></polygon></svg>
                        </button>
                    ` : ''}
                    <button class="task-action-btn delete-btn" title="Delete task">
                        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                    </button>
                </div>
            `;

            // Checkbox event
            const checkbox = taskDiv.querySelector('input[type="checkbox"]');
            checkbox.addEventListener('change', () => this.toggleTask(task.id));

            // Focus button event
            const focusBtn = taskDiv.querySelector('.focus-btn');
            if (focusBtn) {
                focusBtn.addEventListener('click', () => {
                    this.triggerFocusOnTask(task.id);
                });
            }

            // Delete button event
            const deleteBtn = taskDiv.querySelector('.delete-btn');
            deleteBtn.addEventListener('click', () => this.deleteTask(task.id));

            container.appendChild(taskDiv);
        });
    },

    getCategoryEmoji(cat) {
        switch (cat) {
            case 'Study': return '📚';
            case 'Coding': return '💻';
            case 'Writing': return '✍️';
            case 'Revision': return '🔄';
            default: return '⚙️';
        }
    },

    triggerFocusOnTask(taskId) {
        // Broadcast custom event that timer component listens to
        const event = new CustomEvent('aether-focus-task', { detail: { taskId } });
        window.dispatchEvent(event);
        
        // Router navigation shortcut
        window.location.hash = '#focus';
    }
};
