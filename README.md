# Study Mentor (formerly Aether Study Hub)

A sleek, beautiful, and feature-rich Study Planner Suite designed to boost your productivity. Study Mentor combines task management, time tracking, active recall, and knowledge testing into a single, seamless application.

## 🌟 Features

- **📝 Task Planner**: Manage your tasks effectively, set priorities, and stay organized.
- **⏱️ Pomodoro Timer**: Use the proven Pomodoro technique to maintain focus and track study sessions.
- **📇 Flashcards**: Create and study with digital flashcards utilizing active recall principles.
- **🧠 Interactive Quizzes**: Test your knowledge and track your progress with customizable quizzes.
- **📊 Analytics & Streaks**: Visualize your progress with daily focus minutes, task completion stats, and streak tracking.

## 🏗️ Architecture & Flow Diagram

The application is built using vanilla JavaScript modules and bundled with Vite. It follows a client-side single-page application (SPA) architecture with hash-based routing.

```mermaid
graph TD
    A[app.js - Core Controller] --> B(Router)
    A --> C(StorageManager)
    A --> D(TasksManager)
    A --> E(TimerManager)
    A --> F(FlashcardsManager)
    A --> G(QuizManager)

    B --> H[Dashboard View]
    B --> I[Planner View]
    B --> J[Focus/Timer View]
    B --> K[Flashcards View]
    B --> L[Quizzes View]
    B --> M[Settings View]

    C -.->|Local Storage Data| D
    C -.->|Local Storage Data| E
    C -.->|Local Storage Data| F
    C -.->|Local Storage Data| G
```

## 🔄 Core Workflows

### 1. The Study Workflow

```mermaid
sequenceDiagram
    participant User
    participant App
    participant Timer
    participant Storage

    User->>App: Navigates to Planner
    App->>Storage: Save new task
    User->>App: Clicks "Focus on Task"
    App->>Timer: Route to #focus & Start Pomodoro
    Timer->>User: 25 minutes timer runs
    Timer->>Storage: Update focus minutes & streaks
    Timer->>App: Trigger "aether-pomo-quiz-trigger"
    App->>User: Show Quiz Reminder Overlay
```

### 2. Active Recall Workflow

```mermaid
flowchart LR
    A[Create Deck] --> B[Add Flashcards]
    B --> C[Study Mode]
    C --> D{Know the answer?}
    D -- Yes --> E[Mark Correct]
    D -- No --> F[Mark Incorrect]
    E --> G[Update Deck Stats]
    F --> G
```

## 🚀 Getting Started

### Prerequisites
Make sure you have Node.js installed on your machine.

### Installation

1. Clone this repository:
   ```bash
   git clone https://github.com/Anushkaa-tech/studymentor.git
   ```
2. Navigate to the project directory:
   ```bash
   cd project
   ```
3. Install dependencies:
   ```bash
   npm install
   ```

### Development

To start the development server with hot-reloading:
```bash
npm run dev
```

### Build for Production

To create a production build:
```bash
npm run build
```

## 🛠️ Technologies Used
- HTML5 & CSS3 (Vanilla)
- JavaScript (ES6 Modules)
- Vite (Bundler)

## 📄 License
MIT License
