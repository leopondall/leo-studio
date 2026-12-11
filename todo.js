const todoForm = document.querySelector("#todoForm");
const taskInput = document.querySelector("#taskInput");
const todoList = document.querySelector("#todoList");
const taskSummary = document.querySelector("#taskSummary");
const filterButtons = document.querySelectorAll(".filter");
const clearCompletedButton = document.querySelector("#clearCompleted");
const installButton = document.querySelector("#installButton");

let tasks = loadTasks();
let currentFilter = "all";
let installPrompt = null;

function loadTasks() {
    try {
        return JSON.parse(localStorage.getItem("todoTasks")) || [];
    } catch {
        return [];
    }
}

function saveTasks() {
    localStorage.setItem("todoTasks", JSON.stringify(tasks));
}

function updateSummary() {
    const remaining = tasks.filter((task) => !task.completed).length;
    const completed = tasks.length - remaining;

    if (tasks.length === 0) {
        taskSummary.textContent = "No tasks yet";
    } else if (remaining === 0) {
        taskSummary.textContent = `All ${tasks.length} tasks completed`;
    } else {
        taskSummary.textContent = `${remaining} remaining · ${completed} completed`;
    }
}

function getVisibleTasks() {
    if (currentFilter === "active") {
        return tasks.filter((task) => !task.completed);
    }

    if (currentFilter === "completed") {
        return tasks.filter((task) => task.completed);
    }

    return tasks;
}

function renderTasks() {
    todoList.replaceChildren();

    const visibleTasks = getVisibleTasks();

    if (visibleTasks.length === 0) {
        const emptyItem = document.createElement("li");
        emptyItem.className = "empty-state";
        emptyItem.textContent = currentFilter === "all"
            ? "Your task list is empty."
            : `No ${currentFilter} tasks.`;
        todoList.appendChild(emptyItem);
    }

    visibleTasks.forEach((task) => {
        const item = document.createElement("li");
        item.className = `todo-item${task.completed ? " completed" : ""}`;
        item.dataset.id = task.id;

        const checkButton = document.createElement("button");
        checkButton.type = "button";
        checkButton.className = "check-button";
        checkButton.setAttribute("aria-label", task.completed ? "Mark task active" : "Complete task");

        const text = document.createElement("span");
        text.className = "task-text";
        text.textContent = task.text;

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "delete-button";
        deleteButton.setAttribute("aria-label", `Delete ${task.text}`);
        deleteButton.textContent = "×";

        item.append(checkButton, text, deleteButton);
        todoList.appendChild(item);
    });

    updateSummary();
}

function isIOSDevice() {
    return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function isStandaloneApp() {
    return window.matchMedia("(display-mode: standalone)").matches
        || window.navigator.standalone === true;
}

if (installButton && !isStandaloneApp()) {
    installButton.hidden = false;

    installButton.addEventListener("click", async () => {
        if (installPrompt) {
            installPrompt.prompt();
            await installPrompt.userChoice;
            installPrompt = null;
            installButton.hidden = true;
            return;
        }

        if (isIOSDevice()) {
            alert("On iPhone or iPad: tap Share, then choose 'Add to Home Screen'.");
        } else {
            alert("To download My Todo, open your browser menu and choose 'Install app' or 'Add to Home Screen'.");
        }
    });
}

window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;

    if (installButton) {
        installButton.hidden = false;
    }
});

window.addEventListener("appinstalled", () => {
    installPrompt = null;
    if (installButton) {
        installButton.hidden = true;
    }
});

if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("./service-worker.js").catch(() => {});
    });
}

todoForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const text = taskInput.value.trim();
    if (!text) {
        taskInput.focus();
        return;
    }

    tasks.unshift({
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        text,
        completed: false
    });

    taskInput.value = "";
    saveTasks();
    renderTasks();
    taskInput.focus();
});

todoList.addEventListener("click", (event) => {
    const item = event.target.closest(".todo-item");
    if (!item) return;

    const taskId = item.dataset.id;

    if (event.target.classList.contains("check-button")) {
        const task = tasks.find((entry) => entry.id === taskId);
        if (task) task.completed = !task.completed;
    }

    if (event.target.classList.contains("delete-button")) {
        tasks = tasks.filter((entry) => entry.id !== taskId);
    }

    saveTasks();
    renderTasks();
});

filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
        currentFilter = button.dataset.filter;

        filterButtons.forEach((filterButton) => {
            filterButton.classList.toggle("active", filterButton === button);
        });

        renderTasks();
    });
});

clearCompletedButton.addEventListener("click", () => {
    tasks = tasks.filter((task) => !task.completed);
    saveTasks();
    renderTasks();
});

renderTasks();
