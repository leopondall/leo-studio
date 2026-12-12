const todoForm = document.querySelector("#todoForm");
const taskInput = document.querySelector("#taskInput");
const todoList = document.querySelector("#todoList");
const taskSummary = document.querySelector("#taskSummary");
const filterButtons = document.querySelectorAll(".filter");
const clearCompletedButton = document.querySelector("#clearCompleted");
const installButton = document.querySelector("#installButton");
const reminderButton = document.querySelector("#reminderToggle");
const reminderStatus = document.querySelector("#reminderStatus");
const reminderEnabledKey = "todoBrowserRemindersEnabled";
const nextReminderKey = "todoBrowserNextReminderAt";
const reminderInterval = 8 * 60 * 60 * 1000;

let tasks = loadTasks();
let currentFilter = "all";
let installPrompt = null;
let reminderTimeout = null;

function loadTasks() {
    try {
        return JSON.parse(localStorage.getItem("todoTasks")) || [];
    } catch {
        return [];
    }
}

function saveTasks() {
    localStorage.setItem("todoTasks", JSON.stringify(tasks));
    updateBrowserReminderSchedule();
}

function areBrowserRemindersEnabled() {
    return localStorage.getItem(reminderEnabledKey) === "true";
}

function setReminderStatus(message) {
    reminderStatus.textContent = message;
}

function clearReminderTimeout() {
    if (reminderTimeout !== null) {
        window.clearTimeout(reminderTimeout);
        reminderTimeout = null;
    }
}

async function showBrowserReminder(remainingTasks) {
    const options = {
        body: `You have ${remainingTasks} unfinished task${remainingTasks === 1 ? "" : "s"}. Open My Todo to review them.`,
        icon: "./todo-icon.svg",
        tag: "todo-reminder"
    };

    if ("serviceWorker" in navigator) {
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification("My Todo reminder", options);
        return;
    }

    new Notification("My Todo reminder", options);
}

async function sendBrowserReminder() {
    reminderTimeout = null;
    if (!areBrowserRemindersEnabled()) return;

    const remainingTasks = tasks.filter((task) => !task.completed).length;
    if (remainingTasks === 0) {
        updateBrowserReminderSchedule();
        return;
    }

    try {
        await showBrowserReminder(remainingTasks);
        localStorage.setItem(nextReminderKey, String(Date.now() + reminderInterval));
        updateBrowserReminderSchedule();
    } catch (error) {
        console.error("Could not show browser reminder:", error);
        setReminderStatus("Could not show a notification. Check your browser notification settings.");
    }
}

function updateBrowserReminderSchedule() {
    clearReminderTimeout();

    if (!("Notification" in window) || !window.isSecureContext) {
        reminderButton.disabled = true;
        setReminderStatus("Browser notifications need a supported browser and a secure connection (HTTPS or localhost).");
        return;
    }

    reminderButton.disabled = false;
    const enabled = areBrowserRemindersEnabled();
    reminderButton.textContent = enabled && Notification.permission === "granted"
        ? "Turn off reminders"
        : "Enable browser reminders";

    if (!enabled) {
        setReminderStatus("Get a notification every 8 hours while tasks are unfinished. Keep this app open; overdue reminders are checked when you reopen it.");
        return;
    }

    if (Notification.permission !== "granted") {
        setReminderStatus(Notification.permission === "denied"
            ? "Notifications are blocked. Allow them in your browser settings to receive reminders."
            : "Select Enable browser reminders and allow notifications to get started.");
        return;
    }

    const remainingTasks = tasks.filter((task) => !task.completed).length;
    if (remainingTasks === 0) {
        localStorage.removeItem(nextReminderKey);
        setReminderStatus("Reminders are on. The 8-hour schedule starts when you have unfinished tasks.");
        return;
    }

    let nextReminderAt = Number(localStorage.getItem(nextReminderKey));
    if (!Number.isFinite(nextReminderAt) || nextReminderAt <= 0) {
        nextReminderAt = Date.now() + reminderInterval;
        localStorage.setItem(nextReminderKey, String(nextReminderAt));
    }

    setReminderStatus("Reminders are on for unfinished tasks. They run while this app is open.");
    reminderTimeout = window.setTimeout(sendBrowserReminder, Math.max(0, nextReminderAt - Date.now()));
}

async function toggleBrowserReminders() {
    if (areBrowserRemindersEnabled() && Notification.permission === "granted") {
        localStorage.setItem(reminderEnabledKey, "false");
        localStorage.removeItem(nextReminderKey);
        updateBrowserReminderSchedule();
        return;
    }

    try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
            setReminderStatus(permission === "denied"
                ? "Notifications are blocked. Allow them in your browser settings to receive reminders."
                : "Allow notifications to enable browser reminders.");
            return;
        }

        localStorage.setItem(reminderEnabledKey, "true");
        localStorage.removeItem(nextReminderKey);
        updateBrowserReminderSchedule();
    } catch (error) {
        console.error("Could not enable browser reminders:", error);
        setReminderStatus("Could not enable browser notifications. Check your browser settings.");
    }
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

reminderButton.addEventListener("click", toggleBrowserReminders);
updateBrowserReminderSchedule();
renderTasks();
