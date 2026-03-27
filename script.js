const form = document.getElementById("comeback-form");
const submitButton = document.getElementById("submit-button");
const resetButton = document.getElementById("reset-button");
const statusMessage = document.getElementById("status-message");
const resultsSection = document.getElementById("results");
const dailyResetResultsSection = document.getElementById("daily-reset-results");
const planOutput = document.getElementById("plan-output");
const routineOutput = document.getElementById("routine-output");
const motivationOutput = document.getElementById("motivation-output");
const dailyResetPlanOutput = document.getElementById("daily-reset-plan-output");
const dailyResetMotivationOutput = document.getElementById(
  "daily-reset-motivation-output"
);

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = getFormValues();

  setLoadingState("plan", true);
  setStatus("Creating your personalized comeback plan...", "success");
  resultsSection.classList.add("hidden");

  try {
    const data = await postJson("/api/comeback-plan", payload);

    renderNumberedList(planOutput, data.plan);
    renderNumberedList(routineOutput, data.dailyRoutine);
    motivationOutput.textContent = data.motivation;

    resultsSection.classList.remove("hidden");
    setStatus("Your comeback plan is ready.", "success");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    setLoadingState("plan", false);
  }
});

resetButton.addEventListener("click", async () => {
  const payload = getFormValues();

  if (!payload.situation || !payload.goals || !payload.challenges) {
    setStatus(
      "Please fill in your current situation, goals, and challenges before using Daily Reset.",
      "error"
    );
    return;
  }

  setLoadingState("reset", true);
  setStatus("Creating a fresh daily reset for you...", "success");
  dailyResetResultsSection.classList.add("hidden");

  try {
    const data = await postJson("/api/daily-reset", payload);

    renderNumberedList(dailyResetPlanOutput, data.dailyPlan);
    dailyResetMotivationOutput.textContent = data.motivation;

    dailyResetResultsSection.classList.remove("hidden");
    setStatus("Your daily reset is ready.", "success");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    setLoadingState("reset", false);
  }
});

function getFormValues() {
  const formData = new FormData(form);

  return {
    situation: formData.get("situation").trim(),
    goals: formData.get("goals").trim(),
    challenges: formData.get("challenges").trim(),
  };
}

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong while contacting the server.");
  }

  return data;
}

function setLoadingState(action, isLoading) {
  if (action === "plan") {
    submitButton.disabled = isLoading;
    submitButton.textContent = isLoading
      ? "Creating Your Plan..."
      : "Create My Comeback Plan";
  }

  if (action === "reset") {
    resetButton.disabled = isLoading;
    resetButton.textContent = isLoading ? "Resetting Your Day..." : "Daily Reset";
  }
}

function setStatus(message, type) {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type}`;
}

function renderNumberedList(container, items) {
  container.innerHTML = "";

  items.forEach((item, index) => {
    const wrapper = document.createElement("div");
    wrapper.className = "output-item";

    const number = document.createElement("div");
    number.className = "output-number";
    number.textContent = index + 1;

    const content = document.createElement("p");
    content.className = "output-content";
    content.textContent = item;

    wrapper.append(number, content);
    container.appendChild(wrapper);
  });
}
