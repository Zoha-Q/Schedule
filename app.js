const STORAGE_KEY = "ramadan-quest-tracker-v1";

const rankLevels = [
  { name: "Rookie", minXP: 0 },
  { name: "Bronze", minXP: 200 },
  { name: "Silver", minXP: 450 },
  { name: "Gold", minXP: 800 },
  { name: "Platinum", minXP: 1200 },
  { name: "Legend", minXP: 1700 },
];

const state = loadState();
const els = {
  rankLabel: document.getElementById("rankLabel"),
  xpLabel: document.getElementById("xpLabel"),
  streakLabel: document.getElementById("streakLabel"),
  coinsLabel: document.getElementById("coinsLabel"),
  taskList: document.getElementById("taskList"),
  taskTemplate: document.getElementById("taskTemplate"),
  taskForm: document.getElementById("taskForm"),
  resetBtn: document.getElementById("resetBtn"),
};

els.taskForm.addEventListener("submit", onAddTask);
els.resetBtn.addEventListener("click", onReset);

setInterval(() => {
  applyMissPenalty();
  render();
  persist();
}, 1000 * 30);

render();

function loadState() {
  const fallback = { xp: 0, coins: 0, streak: 0, lastCompletedDate: null, tasks: [] };
  const data = localStorage.getItem(STORAGE_KEY);
  if (!data) return fallback;
  try {
    return { ...fallback, ...JSON.parse(data) };
  } catch {
    return fallback;
  }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getRank(xp) {
  let rank = rankLevels[0].name;
  for (const level of rankLevels) {
    if (xp >= level.minXP) rank = level.name;
  }
  return rank;
}

function onAddTask(e) {
  e.preventDefault();
  const title = document.getElementById("taskTitle").value.trim();
  const due = document.getElementById("taskDue").value;
  const reward = Number(document.getElementById("taskReward").value || 50);

  if (!title || !due) return;

  state.tasks.push({
    id: crypto.randomUUID(),
    title,
    due,
    reward,
    status: "active",
    penaltyApplied: false,
  });

  els.taskForm.reset();
  render();
  persist();
}

function onCompleteTask(id) {
  const task = state.tasks.find((t) => t.id === id);
  if (!task || task.status !== "active") return;
  task.status = "done";

  const bonus = isSameDay(new Date(), new Date(task.due)) ? 20 : 0;
  state.xp += task.reward + bonus;
  state.coins += Math.floor(task.reward / 10) + (bonus ? 2 : 0);

  const today = new Date().toDateString();
  state.streak = state.lastCompletedDate === today ? state.streak : state.streak + 1;
  state.lastCompletedDate = today;

  render();
  persist();
}

function onRemoveTask(id) {
  state.tasks = state.tasks.filter((t) => t.id !== id);
  render();
  persist();
}

function applyMissPenalty() {
  const now = Date.now();
  for (const task of state.tasks) {
    if (task.status !== "active" || task.penaltyApplied) continue;
    if (new Date(task.due).getTime() < now) {
      task.status = "missed";
      task.penaltyApplied = true;
      state.xp = Math.max(0, state.xp - Math.max(20, Math.floor(task.reward / 2)));
      state.coins = Math.max(0, state.coins - 3);
      state.streak = 0;
    }
  }
}

function render() {
  applyMissPenalty();
  els.rankLabel.textContent = getRank(state.xp);
  els.xpLabel.textContent = `${state.xp} XP`;
  els.streakLabel.textContent = `${state.streak} days`;
  els.coinsLabel.textContent = `${state.coins} coins`;

  els.taskList.innerHTML = "";
  const tasks = [...state.tasks].sort((a, b) => new Date(a.due) - new Date(b.due));

  for (const task of tasks) {
    const node = els.taskTemplate.content.firstElementChild.cloneNode(true);
    node.querySelector(".task-title").textContent = task.title;

    const dueDate = new Date(task.due);
    const isOverdue = task.status === "missed" || (task.status === "active" && dueDate < new Date());
    node.classList.toggle("overdue", isOverdue);

    const statusLabel =
      task.status === "done" ? "Completed" : task.status === "missed" ? "Missed" : "Active";
    node.querySelector(".task-meta").textContent = `${statusLabel} • Due ${dueDate.toLocaleString()} • Reward ${task.reward} XP`;

    const completeBtn = node.querySelector(".complete");
    completeBtn.disabled = task.status !== "active";
    completeBtn.addEventListener("click", () => onCompleteTask(task.id));

    const removeBtn = node.querySelector(".remove");
    removeBtn.addEventListener("click", () => onRemoveTask(task.id));

    els.taskList.appendChild(node);
  }
}

function onReset() {
  if (!confirm("Reset all progress, quests, and rank?")) return;
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
}

function isSameDay(a, b) {
  return a.toDateString() === b.toDateString();
}
